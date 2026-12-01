import { and, desc, eq, lte } from "drizzle-orm";

import type { DbExecutor } from "./db/client";
import { goals, users } from "./db/schema";
import type { GoalFields } from "./validation";

export type GoalRow = {
  id: string;
  userId: string;
  displayName: string | null;
  dailyCalories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  targetWeight: number | null;
  effectiveFrom: Date;
  createdBy: "line" | "dashboard" | "system";
};

const columns = {
  id: goals.id,
  userId: goals.userId,
  displayName: users.displayName,
  dailyCalories: goals.dailyCalories,
  protein: goals.protein,
  carbohydrates: goals.carbohydrates,
  fat: goals.fat,
  targetWeight: goals.targetWeight,
  effectiveFrom: goals.effectiveFrom,
  createdBy: goals.createdBy,
};

type GoalRecord = {
  id: string;
  userId: string;
  displayName: string | null;
  dailyCalories: number;
  protein: string;
  carbohydrates: string;
  fat: string;
  targetWeight: string | null;
  effectiveFrom: Date;
  createdBy: GoalRow["createdBy"];
};

function toRow(row: GoalRecord): GoalRow {
  return {
    ...row,
    protein: Number(row.protein),
    carbohydrates: Number(row.carbohydrates),
    fat: Number(row.fat),
    targetWeight: row.targetWeight === null ? null : Number(row.targetWeight),
  };
}

export async function getCurrentGoal(
  db: DbExecutor,
  userId: string,
  at: Date = new Date(),
): Promise<GoalRow | null> {
  const [row] = await db
    .select(columns)
    .from(goals)
    .innerJoin(users, eq(users.id, goals.userId))
    .where(and(eq(goals.userId, userId), lte(goals.effectiveFrom, at)))
    .orderBy(desc(goals.effectiveFrom))
    .limit(1);

  return row ? toRow(row) : null;
}

export async function listGoals(
  db: DbExecutor,
  options: { userId?: string | null; limit?: number } = {},
): Promise<GoalRow[]> {
  const rows = await db
    .select(columns)
    .from(goals)
    .innerJoin(users, eq(users.id, goals.userId))
    .where(options.userId ? eq(goals.userId, options.userId) : undefined)
    .orderBy(desc(goals.effectiveFrom))
    .limit(options.limit ?? 20);

  return rows.map(toRow);
}

export async function createGoal(
  db: DbExecutor,
  input: GoalFields & {
    userId: string;
    createdBy: "line" | "dashboard";
    effectiveFrom?: Date;
  },
): Promise<GoalRow> {
  const [created] = await db
    .insert(goals)
    .values({
      userId: input.userId,
      dailyCalories: input.dailyCalories,
      protein: String(input.protein),
      carbohydrates: String(input.carbohydrates),
      fat: String(input.fat),
      targetWeight: input.targetWeight === null ? null : String(input.targetWeight),
      createdBy: input.createdBy,
      effectiveFrom: input.effectiveFrom ?? new Date(),
    })
    .returning();

  const [row] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, created.userId))
    .limit(1);

  return toRow({ ...created, displayName: row?.displayName ?? null });
}
