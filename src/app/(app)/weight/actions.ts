"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/auth";
import { parseBangkokDateTime } from "@/lib/date";
import { getDb } from "@/server/db/client";
import { addWeight } from "@/server/weight";
import { firstIssue, weightFormSchema } from "@/server/validation";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function addWeightAction(formData: FormData): Promise<void> {
  await requireSession();

  const userId = field(formData, "userId");
  const parsed = weightFormSchema.safeParse({
    userId,
    weight: field(formData, "weight"),
    recordedAt: field(formData, "recordedAt"),
  });

  if (!parsed.success) {
    redirect(`/weight?user=${encodeURIComponent(userId)}&error=${encodeURIComponent(firstIssue(parsed.error))}`);
  }

  const recordedAt = parseBangkokDateTime(parsed.data.recordedAt);
  if (!recordedAt) {
    redirect(`/weight?user=${encodeURIComponent(userId)}&error=${encodeURIComponent("เวลาไม่ถูกต้อง")}`);
  }

  const db = await getDb();
  await addWeight(db, {
    userId: parsed.data.userId,
    weight: parsed.data.weight,
    recordedAt,
  });

  revalidatePath("/weight");
  revalidatePath("/");
  redirect(`/weight?user=${encodeURIComponent(parsed.data.userId)}&saved=1`);
}
