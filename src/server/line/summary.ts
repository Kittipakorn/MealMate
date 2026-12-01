import { bangkokDateTimeInput, startOfBangkokDay } from "@/lib/date";
import { formatNumber } from "@/lib/format";

import type { DailySummaryResult } from "../ai/tools";
import type { DbExecutor } from "../db/client";
import { getToday } from "../reports";

/**
 * A deterministic fast path for the common "สรุปวันนี้" request. It keeps the
 * summary (and its Flex card) working even when the AI provider is down, and
 * avoids spending tokens on a fixed report.
 */
export function isDailySummaryRequest(text: string): boolean {
  const normalized = text
    .trim()
    .replace(/\s+/g, "")
    .replace(/ครับ|ค่ะ|คะ|หน่อย/g, "");
  return /^สรุป(การกิน|อาหาร|ยอด)?(วันนี้)?(?:ให้)?$/.test(normalized);
}

export async function buildDailySummary(
  db: DbExecutor,
  userId: string,
  now: Date = new Date(),
): Promise<DailySummaryResult> {
  const today = await getToday(db, userId, now);
  return {
    ok: true,
    date: startOfBangkokDay(now).toISOString(),
    totals: today.totals,
    entries: today.entries.map((entry) => ({
      id: entry.id,
      foodName: entry.foodName,
      calories: entry.calories,
      mealType: entry.mealType,
      eatenAt: entry.eatenAt.toISOString(),
    })),
    goal: today.goal
      ? {
          dailyCalories: today.goal.dailyCalories,
          protein: today.goal.protein,
          carbohydrates: today.goal.carbohydrates,
          fat: today.goal.fat,
          targetWeight: today.goal.targetWeight,
        }
      : null,
    localTime: bangkokDateTimeInput(now),
  };
}

export function dailySummaryText(summary: DailySummaryResult): string {
  const totals = summary.totals;
  const goal = summary.goal;
  const shown = summary.entries.slice(0, 10);
  const lines = [`สรุปวันนี้ครับ 🍽️ (${summary.entries.length} รายการ)`, ""];

  if (shown.length === 0) {
    lines.push("ยังไม่มีบันทึกอาหารวันนี้");
  } else {
    for (const entry of shown) {
      lines.push(`• ${entry.foodName} — ${formatNumber(Math.round(entry.calories))} kcal`);
    }
    if (summary.entries.length > shown.length) {
      lines.push(`และอีก ${summary.entries.length - shown.length} รายการ`);
    }
  }

  lines.push(
    "",
    `รวม ${formatNumber(Math.round(totals.calories))} kcal`,
    `โปรตีน ${round(totals.protein)} ก. · คาร์บ ${round(totals.carbohydrates)} ก. · ไขมัน ${round(
      totals.fat,
    )} ก.`,
  );

  if (goal) {
    const remaining = goal.dailyCalories - totals.calories;
    lines.push(
      "",
      remaining >= 0
        ? `เป้าหมาย ${formatNumber(goal.dailyCalories)} kcal — เหลืออีก ${formatNumber(
            Math.round(remaining),
          )} kcal`
        : `เป้าหมาย ${formatNumber(goal.dailyCalories)} kcal — เกินไป ${formatNumber(
            Math.abs(Math.round(remaining)),
          )} kcal`,
    );
    const proteinGap = round(goal.protein - totals.protein);
    if (proteinGap > 0) {
      lines.push(`โปรตีนยังขาดอีก ${proteinGap} ก. ควรเพิ่มมื้อโปรตีนครับ 🍳`);
    } else {
      lines.push("โปรตีนถึงเป้าหมายแล้ว เก่งมากครับ 💪");
    }
  } else {
    lines.push("", "ยังไม่ได้ตั้งเป้าหมาย — พิมพ์ “ตั้งเป้าหมาย” เพื่อเริ่มติดตามครับ 🎯");
  }

  return lines.join("\n");
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
