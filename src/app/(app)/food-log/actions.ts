"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";
import { parseBangkokDateTime } from "@/lib/date";
import { getDb } from "@/server/db/client";
import {
  createFoodLog,
  getFoodLog,
  softDeleteFoodLog,
  updateFoodLog,
} from "@/server/food-logs";
import {
  firstIssue,
  foodLogFieldsSchema,
  foodLogFormSchema,
} from "@/server/validation";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function backPath(
  userId: string | undefined,
  range: string | undefined,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams();
  if (userId) {
    params.set("user", userId);
  }
  if (range && /^\d+$/.test(range)) {
    params.set("range", range);
  }
  for (const [key, value] of Object.entries(extra)) {
    params.set(key, value);
  }
  const query = params.toString();
  return query ? `/food-log?${query}` : "/food-log";
}

function fail(userId: string | undefined, range: string | undefined, message: string): never {
  redirect(backPath(userId, range, { error: message }));
}

export async function createFoodLogAction(formData: FormData): Promise<void> {
  await requireSession();

  const parsed = foodLogFormSchema.safeParse({
    userId: field(formData, "userId"),
    foodName: field(formData, "foodName"),
    portionDescription: field(formData, "portionDescription"),
    calories: field(formData, "calories"),
    protein: field(formData, "protein"),
    carbohydrates: field(formData, "carbohydrates"),
    fat: field(formData, "fat"),
    mealType: field(formData, "mealType"),
    eatenAt: field(formData, "eatenAt"),
    confidence: field(formData, "confidence") || undefined,
  });

  if (!parsed.success) {
    fail(field(formData, "userId") || undefined, field(formData, "range"), firstIssue(parsed.error));
  }

  const eatenAt = parseBangkokDateTime(parsed.data.eatenAt);
  if (!eatenAt) {
    fail(parsed.data.userId, field(formData, "range"), "เวลาไม่ถูกต้อง");
  }

  const db = await getDb();
  await createFoodLog(db, {
    userId: parsed.data.userId,
    foodName: parsed.data.foodName,
    portionDescription: parsed.data.portionDescription,
    calories: parsed.data.calories,
    protein: parsed.data.protein,
    carbohydrates: parsed.data.carbohydrates,
    fat: parsed.data.fat,
    mealType: parsed.data.mealType,
    confidence: parsed.data.confidence ?? null,
    eatenAt,
    createdBy: "dashboard",
  });

  revalidatePath("/food-log");
  revalidatePath("/");
  revalidatePath("/insights");
  redirect(backPath(parsed.data.userId, field(formData, "range"), { saved: "1" }));
}

export async function updateFoodLogAction(formData: FormData): Promise<void> {
  await requireSession();

  const id = field(formData, "id");
  const userId = field(formData, "userId");
  const range = field(formData, "range");

  const parsed = foodLogFieldsSchema.safeParse({
    foodName: field(formData, "foodName"),
    portionDescription: field(formData, "portionDescription"),
    calories: field(formData, "calories"),
    protein: field(formData, "protein"),
    carbohydrates: field(formData, "carbohydrates"),
    fat: field(formData, "fat"),
    mealType: field(formData, "mealType"),
    confidence: field(formData, "confidence") || undefined,
  });

  if (!parsed.success) {
    fail(userId || undefined, range, firstIssue(parsed.error));
  }

  const eatenAt = parseBangkokDateTime(field(formData, "eatenAt"));
  if (!eatenAt) {
    fail(userId || undefined, range, "เวลาไม่ถูกต้อง");
  }

  const db = await getDb();
  const existing = await getFoodLog(db, id);
  if (!existing || existing.userId !== userId) {
    fail(userId || undefined, range, "ไม่พบรายการอาหารนี้");
  }

  await updateFoodLog(db, {
    id,
    userId,
    updatedBy: "dashboard",
    fields: {
      ...parsed.data,
      eatenAt,
    },
  });

  revalidatePath("/food-log");
  revalidatePath("/");
  revalidatePath("/insights");
  redirect(backPath(userId, range, { saved: "1" }));
}

export async function deleteFoodLogAction(formData: FormData): Promise<void> {
  await requireSession();

  const id = field(formData, "id");
  const userId = field(formData, "userId");
  const range = field(formData, "range");

  const db = await getDb();
  const existing = await getFoodLog(db, id);
  if (!existing || existing.userId !== userId) {
    fail(userId || undefined, range, "ไม่พบรายการอาหารนี้");
  }

  await softDeleteFoodLog(db, { id, userId, updatedBy: "dashboard" });

  revalidatePath("/food-log");
  revalidatePath("/");
  revalidatePath("/insights");
  redirect(backPath(userId, range, { saved: "1" }));
}
