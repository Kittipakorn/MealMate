import { and, asc, desc, eq, gte, lt } from "drizzle-orm";

import type { DbExecutor } from "./db/client";
import { users, weightLogs } from "./db/schema";

export type WeightRow = {
  id: string;
  userId: string;
  displayName: string | null;
  weight: number;
  recordedAt: Date;
};

type WeightRecord = {
  id: string;
  userId: string;
  displayName: string | null;
  weight: string;
  recordedAt: Date;
};

function toRow(row: WeightRecord): WeightRow {
  return { ...row, weight: Number(row.weight) };
}

const columns = {
  id: weightLogs.id,
  userId: weightLogs.userId,
  displayName: users.displayName,
  weight: weightLogs.weight,
  recordedAt: weightLogs.recordedAt,
};

export async function addWeight(
  db: DbExecutor,
  input: { userId: string; weight: number; recordedAt: Date },
): Promise<WeightRow> {
  const [created] = await db
    .insert(weightLogs)
    .values({
      userId: input.userId,
      weight: String(input.weight),
      recordedAt: input.recordedAt,
    })
    .returning();

  const [row] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, created.userId))
    .limit(1);

  return toRow({ ...created, displayName: row?.displayName ?? null });
}

export async function listWeights(
  db: DbExecutor,
  options: {
    userId?: string | null;
    from?: Date;
    to?: Date;
    limit?: number;
    order?: "asc" | "desc";
  } = {},
): Promise<WeightRow[]> {
  const rows = await db
    .select(columns)
    .from(weightLogs)
    .innerJoin(users, eq(users.id, weightLogs.userId))
    .where(
      and(
        options.userId ? eq(weightLogs.userId, options.userId) : undefined,
        options.from ? gte(weightLogs.recordedAt, options.from) : undefined,
        options.to ? lt(weightLogs.recordedAt, options.to) : undefined,
      ),
    )
    .orderBy(
      options.order === "asc" ? asc(weightLogs.recordedAt) : desc(weightLogs.recordedAt),
    )
    .limit(options.limit ?? 60);

  return rows.map(toRow);
}

export async function latestWeight(
  db: DbExecutor,
  userId: string,
): Promise<WeightRow | null> {
  const [row] = await listWeights(db, { userId, limit: 1 });
  return row ?? null;
}
