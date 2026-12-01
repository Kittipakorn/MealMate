import { createHash } from "node:crypto";
import path from "node:path";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";

import { getEnv } from "../env";

const MESSAGE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export class StorageError extends Error {}
export class UnsupportedImageTypeError extends StorageError {}
export class ImageTooLargeError extends StorageError {}

type ImageFormat = { extension: string };

const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
};

/** LINE's image content API does not return a useful content type, so sniff it. */
export function detectImageFormat(data: Buffer): ImageFormat | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return { extension: ".jpg" };
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return { extension: ".png" };
  }
  if (
    data.length >= 12 &&
    data.subarray(0, 4).toString("ascii") === "RIFF" &&
    data.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { extension: ".webp" };
  }
  if (data.length >= 12 && data.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = data.subarray(8, 12).toString("ascii");
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return { extension: ".heic" };
    }
  }
  return null;
}

export function detectImageMime(data: Buffer): string | null {
  const format = detectImageFormat(data);
  return format ? (MIME_BY_EXTENSION[format.extension] ?? null) : null;
}

export async function saveLineImage(input: {
  storageDir: string;
  userId: string;
  messageId: string;
  data: Buffer;
  maxBytes: number;
}): Promise<string> {
  const { storageDir, userId, messageId, data, maxBytes } = input;

  if (!MESSAGE_ID_PATTERN.test(messageId)) {
    throw new StorageError("unexpected message id");
  }
  if (data.length === 0) {
    throw new StorageError("empty image");
  }
  if (data.length > maxBytes) {
    throw new ImageTooLargeError(
      `image is ${data.length} bytes, limit is ${maxBytes}`,
    );
  }

  const format = detectImageFormat(data);
  if (!format) {
    throw new UnsupportedImageTypeError("unsupported image format");
  }

  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), storageDir);
  const folder = path.join(root, "food-images", userId);
  await mkdir(folder, { recursive: true });

  const finalPath = path.join(folder, `${messageId}${format.extension}`);
  const tempPath = path.join(folder, `.${messageId}.part`);
  await writeFile(tempPath, data);
  await rename(tempPath, finalPath);

  return path
    .join("food-images", userId, `${messageId}${format.extension}`)
    .split(path.sep)
    .join("/");
}

export function resolveStoredImage(storageDir: string, relativePath: string): string {
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), storageDir);
  const candidate = path.resolve(/* turbopackIgnore: true */ root, relativePath);
  if (candidate !== root && !candidate.startsWith(`${root}${path.sep}`)) {
    throw new StorageError("path escapes the storage root");
  }
  return candidate;
}

export async function deleteStoredImage(
  storageDir: string,
  relativePath: string,
): Promise<void> {
  await rm(resolveStoredImage(storageDir, relativePath), { force: true });
}

export function imageRetentionDays(): number {
  return getEnv().IMAGE_RETENTION_DAYS;
}

export function storageDigest(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}
