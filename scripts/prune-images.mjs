import { readdir, rmdir, stat, unlink } from "node:fs/promises";
import path from "node:path";

import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const storageDir = path.resolve(process.cwd(), process.env.STORAGE_DIR ?? "./storage");
const foodImagesDir = path.join(storageDir, "food-images");
const retentionDays = Number(process.env.IMAGE_RETENTION_DAYS ?? "30");

if (!Number.isFinite(retentionDays) || retentionDays <= 0) {
  console.log("IMAGE_RETENTION_DAYS is disabled; nothing to do");
  process.exit(0);
}

const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
const pool = new pg.Pool({ connectionString: url, max: 1 });

let filesDeleted = 0;
let rowsCleared = 0;

async function walk(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath);
      const remaining = await readdir(fullPath).catch(() => []);
      if (remaining.length === 0) {
        await rmdir(fullPath).catch(() => {});
      }
      continue;
    }
    if (entry.name.startsWith(".")) {
      continue;
    }

    const info = await stat(fullPath);
    if (info.mtimeMs >= cutoff) {
      continue;
    }

    const relative = path
      .relative(storageDir, fullPath)
      .split(path.sep)
      .join("/");

    const result = await pool.query(
      "UPDATE food_logs SET image_path = NULL, updated_by = 'system', updated_at = now() WHERE image_path = $1",
      [relative],
    );
    rowsCleared += result.rowCount ?? 0;

    await unlink(fullPath);
    filesDeleted += 1;
  }
}

try {
  await walk(foodImagesDir);
  console.log(
    `pruned ${filesDeleted} file(s), cleared ${rowsCleared} food_log image path(s)`,
  );
} finally {
  await pool.end();
}
