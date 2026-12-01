"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";
import { getDb } from "@/server/db/client";
import { createGoal } from "@/server/goals";
import { firstIssue, goalFormSchema } from "@/server/validation";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function setGoalAction(formData: FormData): Promise<void> {
  await requireSession();

  const userId = field(formData, "userId");
  const parsed = goalFormSchema.safeParse({
    userId,
    dailyCalories: field(formData, "dailyCalories"),
    protein: field(formData, "protein"),
    carbohydrates: field(formData, "carbohydrates"),
    fat: field(formData, "fat"),
    targetWeight: field(formData, "targetWeight"),
  });

  if (!parsed.success) {
    redirect(`/goals?user=${encodeURIComponent(userId)}&error=${encodeURIComponent(firstIssue(parsed.error))}`);
  }

  const db = await getDb();
  await createGoal(db, {
    userId: parsed.data.userId,
    dailyCalories: parsed.data.dailyCalories,
    protein: parsed.data.protein,
    carbohydrates: parsed.data.carbohydrates,
    fat: parsed.data.fat,
    targetWeight: parsed.data.targetWeight,
    createdBy: "dashboard",
  });

  revalidatePath("/goals");
  revalidatePath("/");
  revalidatePath("/insights");
  redirect(`/goals?user=${encodeURIComponent(parsed.data.userId)}&saved=1`);
}
