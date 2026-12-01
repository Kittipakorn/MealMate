import { addDays, bangkokDateKey, bangkokDayRange, startOfBangkokDay } from "@/lib/date";
import { formatThaiMonthDay } from "@/lib/format";

import type { DbExecutor } from "./db/client";
import {
  dailySeries,
  dailyTotals,
  listFoodLogs,
  topFoods,
  type FoodLogRow,
  type NutritionTotals,
} from "./food-logs";
import { getCurrentGoal, type GoalRow } from "./goals";
import { latestWeight, listWeights, type WeightRow } from "./weight";

export type SeriesPoint = NutritionTotals & {
  date: string;
  label: string;
};

export type DayReport = {
  from: Date;
  to: Date;
  totals: NutritionTotals;
  averageCalories: number;
  averageProtein: number;
  averageCarbohydrates: number;
  averageFat: number;
  series: SeriesPoint[];
  topFoods: Array<{ foodName: string; count: number; calories: number }>;
  goal: GoalRow | null;
  recent: FoodLogRow[];
};

export async function buildSeries(
  db: DbExecutor,
  options: { userId?: string | null; days: number; now?: Date },
): Promise<SeriesPoint[]> {
  const { from, to } = bangkokDayRange(options.days, options.now);
  const byDay = await dailySeries(db, { userId: options.userId, from, to });

  const points: SeriesPoint[] = [];
  for (let index = 0; index < options.days; index += 1) {
    const day = addDays(from, index);
    const key = bangkokDateKey(day);
    const totals = byDay.get(key) ?? {
      calories: 0,
      protein: 0,
      carbohydrates: 0,
      fat: 0,
      entries: 0,
    };
    points.push({
      ...totals,
      date: key,
      label: formatThaiMonthDay(day),
    });
  }
  return points;
}

export async function getDayReport(
  db: DbExecutor,
  options: { userId?: string | null; days: number; now?: Date },
): Promise<DayReport> {
  const now = options.now ?? new Date();
  const { from, to } = bangkokDayRange(options.days, now);
  const series = await buildSeries(db, { userId: options.userId, days: options.days, now });

  const totals = series.reduce<NutritionTotals>(
    (sum, point) => ({
      calories: sum.calories + point.calories,
      protein: round(sum.protein + point.protein),
      carbohydrates: round(sum.carbohydrates + point.carbohydrates),
      fat: round(sum.fat + point.fat),
      entries: sum.entries + point.entries,
    }),
    { calories: 0, protein: 0, carbohydrates: 0, fat: 0, entries: 0 },
  );

  const [tops, goal, recent] = await Promise.all([
    topFoods(db, { userId: options.userId, from, to }),
    options.userId ? getCurrentGoal(db, options.userId, now) : Promise.resolve(null),
    listFoodLogs(db, { userId: options.userId, from, to, limit: 8 }),
  ]);

  return {
    from,
    to,
    totals,
    averageCalories: Math.round(totals.calories / options.days),
    averageProtein: round(totals.protein / options.days),
    averageCarbohydrates: round(totals.carbohydrates / options.days),
    averageFat: round(totals.fat / options.days),
    series,
    topFoods: tops,
    goal,
    recent,
  };
}

export async function getToday(
  db: DbExecutor,
  userId?: string | null,
  now: Date = new Date(),
): Promise<{ totals: NutritionTotals; goal: GoalRow | null; entries: FoodLogRow[] }> {
  const from = startOfBangkokDay(now);
  const to = addDays(from, 1);
  const [totals, goal, entries] = await Promise.all([
    dailyTotals(db, { userId, from, to }),
    userId ? getCurrentGoal(db, userId, now) : Promise.resolve(null),
    listFoodLogs(db, { userId, from, to, limit: 50 }),
  ]);
  return { totals, goal, entries };
}

export async function getWeightTrend(
  db: DbExecutor,
  userId: string,
  days = 30,
  now: Date = new Date(),
): Promise<{ points: WeightRow[]; latest: WeightRow | null; change: number | null }> {
  const from = addDays(startOfBangkokDay(now), -days + 1);
  const [points, latest] = await Promise.all([
    listWeights(db, { userId, from, limit: 120, order: "asc" }),
    latestWeight(db, userId),
  ]);
  const change =
    points.length >= 2
      ? round(points[points.length - 1].weight - points[0].weight)
      : null;
  return { points, latest, change };
}

export function remainingCalories(goal: GoalRow | null, totals: NutritionTotals): number | null {
  return goal ? goal.dailyCalories - totals.calories : null;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
