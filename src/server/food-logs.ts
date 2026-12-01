import { and, desc, eq, gte, isNull, lt } from "drizzle-orm";

import { bangkokDateKey } from "@/lib/date";

import type { DbExecutor } from "./db/client";
import { foodLogs, users } from "./db/schema";
import type { FoodLogFields } from "./validation";

export type FoodLogRow = {
  id: string;
  userId: string;
  displayName: string | null;
  foodName: string;
  portionDescription: string | null;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  imagePath: string | null;
  confidence: "low" | "medium" | "high" | null;
  eatenAt: Date;
  createdBy: "line" | "dashboard" | "system";
  createdAt: Date;
};

export type NutritionTotals = {
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  entries: number;
};

export type DaySeriesPoint = NutritionTotals & { date: string };

type Range = { userId?: string | null; from?: Date; to?: Date; id?: string };

function rangeConditions(range: Range) {
  return [
    isNull(foodLogs.deletedAt),
    range.id ? eq(foodLogs.id, range.id) : undefined,
    range.userId ? eq(foodLogs.userId, range.userId) : undefined,
    range.from ? gte(foodLogs.eatenAt, range.from) : undefined,
    range.to ? lt(foodLogs.eatenAt, range.to) : undefined,
  ];
}

export async function listFoodLogs(
  db: DbExecutor,
  options: Range & { limit?: number } = {},
): Promise<FoodLogRow[]> {
  const rows = await db
    .select({
      id: foodLogs.id,
      userId: foodLogs.userId,
      displayName: users.displayName,
      foodName: foodLogs.foodName,
      portionDescription: foodLogs.portionDescription,
      calories: foodLogs.calories,
      protein: foodLogs.protein,
      carbohydrates: foodLogs.carbohydrates,
      fat: foodLogs.fat,
      mealType: foodLogs.mealType,
      imagePath: foodLogs.imagePath,
      confidence: foodLogs.confidence,
      eatenAt: foodLogs.eatenAt,
      createdBy: foodLogs.createdBy,
      createdAt: foodLogs.createdAt,
    })
    .from(foodLogs)
    .innerJoin(users, eq(users.id, foodLogs.userId))
    .where(and(...rangeConditions(options)))
    .orderBy(desc(foodLogs.eatenAt))
    .limit(options.limit ?? 100);

  return rows.map(toRow);
}

function toRow(row: {
  id: string;
  userId: string;
  displayName: string | null;
  foodName: string;
  portionDescription: string | null;
  calories: number;
  protein: string;
  carbohydrates: string;
  fat: string;
  mealType: FoodLogRow["mealType"];
  imagePath: string | null;
  confidence: FoodLogRow["confidence"];
  eatenAt: Date;
  createdBy: FoodLogRow["createdBy"];
  createdAt: Date;
}): FoodLogRow {
  return {
    ...row,
    protein: Number(row.protein),
    carbohydrates: Number(row.carbohydrates),
    fat: Number(row.fat),
  };
}

export async function getFoodLog(db: DbExecutor, id: string): Promise<FoodLogRow | null> {
  const rows = await listFoodLogs(db, { id, limit: 1 });
  return rows[0] ?? null;
}

export async function createFoodLog(
  db: DbExecutor,
  input: Omit<FoodLogFields, "portionDescription"> & {
    portionDescription?: string | null;
    userId: string;
    eatenAt: Date;
    createdBy?: "line" | "dashboard" | "system";
    imagePath?: string | null;
  },
): Promise<FoodLogRow> {
  const [created] = await db
    .insert(foodLogs)
    .values({
      userId: input.userId,
      foodName: input.foodName,
      portionDescription: input.portionDescription,
      calories: input.calories,
      protein: String(input.protein),
      carbohydrates: String(input.carbohydrates),
      fat: String(input.fat),
      mealType: input.mealType,
      eatenAt: input.eatenAt,
      confidence: input.confidence ?? null,
      createdBy: input.createdBy ?? "line",
      imagePath: input.imagePath ?? null,
    })
    .returning();

  const [row] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, created.userId))
    .limit(1);

  return toRow({ ...created, displayName: row?.displayName ?? null });
}

export async function updateFoodLog(
  db: DbExecutor,
  options: {
    id: string;
    userId?: string;
    updatedBy: "line" | "dashboard";
    fields: Partial<FoodLogFields> & { eatenAt?: Date };
  },
): Promise<FoodLogRow | null> {
  const { id, userId, updatedBy, fields } = options;
  const [updated] = await db
    .update(foodLogs)
    .set({
      ...(fields.foodName !== undefined ? { foodName: fields.foodName } : {}),
      ...(fields.portionDescription !== undefined
        ? { portionDescription: fields.portionDescription }
        : {}),
      ...(fields.calories !== undefined ? { calories: fields.calories } : {}),
      ...(fields.protein !== undefined ? { protein: String(fields.protein) } : {}),
      ...(fields.carbohydrates !== undefined
        ? { carbohydrates: String(fields.carbohydrates) }
        : {}),
      ...(fields.fat !== undefined ? { fat: String(fields.fat) } : {}),
      ...(fields.mealType !== undefined ? { mealType: fields.mealType } : {}),
      ...(fields.confidence !== undefined ? { confidence: fields.confidence ?? null } : {}),
      ...(fields.eatenAt !== undefined ? { eatenAt: fields.eatenAt } : {}),
      updatedBy,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(foodLogs.id, id),
        isNull(foodLogs.deletedAt),
        userId ? eq(foodLogs.userId, userId) : undefined,
      ),
    )
    .returning();

  if (!updated) {
    return null;
  }

  const [row] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, updated.userId))
    .limit(1);

  return toRow({ ...updated, displayName: row?.displayName ?? null });
}

export async function softDeleteFoodLog(
  db: DbExecutor,
  options: { id: string; userId?: string; updatedBy: "line" | "dashboard" },
): Promise<boolean> {
  const [deleted] = await db
    .update(foodLogs)
    .set({ deletedAt: new Date(), updatedBy: options.updatedBy, updatedAt: new Date() })
    .where(
      and(
        eq(foodLogs.id, options.id),
        isNull(foodLogs.deletedAt),
        options.userId ? eq(foodLogs.userId, options.userId) : undefined,
      ),
    )
    .returning({ id: foodLogs.id });

  return Boolean(deleted);
}

export async function dailyTotals(
  db: DbExecutor,
  range: Required<Pick<Range, "from" | "to">> & { userId?: string | null },
): Promise<NutritionTotals> {
  const rows = await db
    .select({
      calories: foodLogs.calories,
      protein: foodLogs.protein,
      carbohydrates: foodLogs.carbohydrates,
      fat: foodLogs.fat,
    })
    .from(foodLogs)
    .where(and(...rangeConditions(range)));

  return sumRows(rows);
}

function sumRows(
  rows: Array<{ calories: number; protein: string; carbohydrates: string; fat: string }>,
): NutritionTotals {
  return rows.reduce<NutritionTotals>(
    (totals, row) => ({
      calories: totals.calories + row.calories,
      protein: round(totals.protein + Number(row.protein)),
      carbohydrates: round(totals.carbohydrates + Number(row.carbohydrates)),
      fat: round(totals.fat + Number(row.fat)),
      entries: totals.entries + 1,
    }),
    { calories: 0, protein: 0, carbohydrates: 0, fat: 0, entries: 0 },
  );
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Aggregates logs into Bangkok calendar days, including days with no logs. */
export async function dailySeries(
  db: DbExecutor,
  options: { userId?: string | null; from: Date; to: Date },
): Promise<Map<string, NutritionTotals>> {
  const rows = await listFoodLogs(db, {
    userId: options.userId,
    from: options.from,
    to: options.to,
    limit: 5000,
  });

  const byDay = new Map<string, NutritionTotals>();
  for (const row of rows) {
    const key = bangkokDateKey(row.eatenAt);
    const current = byDay.get(key) ?? {
      calories: 0,
      protein: 0,
      carbohydrates: 0,
      fat: 0,
      entries: 0,
    };
    byDay.set(key, {
      calories: current.calories + row.calories,
      protein: round(current.protein + row.protein),
      carbohydrates: round(current.carbohydrates + row.carbohydrates),
      fat: round(current.fat + row.fat),
      entries: current.entries + 1,
    });
  }
  return byDay;
}

export async function topFoods(
  db: DbExecutor,
  options: { userId?: string | null; from: Date; to: Date; limit?: number },
): Promise<Array<{ foodName: string; count: number; calories: number }>> {
  const rows = await listFoodLogs(db, {
    userId: options.userId,
    from: options.from,
    to: options.to,
    limit: 5000,
  });

  const counts = new Map<string, { count: number; calories: number }>();
  for (const row of rows) {
    const key = row.foodName.trim();
    const current = counts.get(key) ?? { count: 0, calories: 0 };
    counts.set(key, {
      count: current.count + 1,
      calories: current.calories + row.calories,
    });
  }

  return [...counts.entries()]
    .map(([foodName, value]) => ({ foodName, ...value }))
    .sort((a, b) => b.count - a.count || b.calories - a.calories)
    .slice(0, options.limit ?? 5);
}
