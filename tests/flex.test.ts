import { describe, expect, it } from "vitest";

import type { DailySummaryResult } from "@/server/ai/tools";
import { buildDailySummaryCard, buildFoodAnalysisCard } from "@/server/line/flex";

function summary(): DailySummaryResult {
  return {
    ok: true,
    date: "2026-12-01T17:00:00.000Z",
    totals: { calories: 700, protein: 22, carbohydrates: 109, fat: 18, entries: 3 },
    entries: [
      {
        id: "1",
        foodName: "แซนวิชแฮมชีส",
        calories: 230,
        mealType: "breakfast",
        eatenAt: "2026-12-02T01:00:00.000Z",
      },
      {
        id: "2",
        foodName: "ข้าวลาบหมู-หมูย่าง",
        calories: 390,
        mealType: "lunch",
        eatenAt: "2026-12-02T05:00:00.000Z",
      },
    ],
    goal: {
      dailyCalories: 2300,
      protein: 95,
      carbohydrates: 300,
      fat: 70,
      targetWeight: 68,
    },
    localTime: "2026-12-02T12:00",
  };
}

describe("buildDailySummaryCard", () => {
  it("contains totals, goal progress, items and buttons", () => {
    const card = buildDailySummaryCard(summary());
    const json = JSON.stringify(card.contents);

    expect(card.altText).toContain("700 kcal");
    expect(card.altText).toContain("2,300 kcal");
    expect(json).toContain("สรุปวันนี้");
    expect(json).toContain("700 / 2,300 kcal");
    expect(json).toContain("เหลืออีก 1,600 kcal");
    expect(json).toContain("ข้าวลาบหมู-หมูย่าง");
    expect(json).toContain("เป้า 95 ก.");
    expect(json).toContain("ดูบันทึกอาหาร");
    expect(json).not.toContain("undefined");
  });

  it("offers a goal button when no goal exists", () => {
    const card = buildDailySummaryCard({ ...summary(), goal: null });
    const json = JSON.stringify(card.contents);

    expect(json).toContain("ยังไม่ได้ตั้งเป้าหมาย");
    expect(json).toContain("ตั้งเป้าหมาย");
    expect(json).not.toContain("undefined");
  });
});

describe("buildFoodAnalysisCard", () => {
  it("lists each item with calories and macros", () => {
    const card = buildFoodAnalysisCard({
      items: [
        {
          foodName: "ข้าวผัดหมู",
          portionDescription: "1 จาน",
          calories: 450,
          protein: 18,
          carbohydrates: 55,
          fat: 16,
          confidence: "medium",
          basis: "อ่านส่วนประกอบ: เนื้อไก่ 67%, มี INS 451/450",
        },
      ],
      eatenAt: new Date("2026-12-02T05:00:00.000Z"),
      mealType: "lunch",
    });
    const json = JSON.stringify(card.contents);

    expect(card.altText).toContain("1 รายการ");
    expect(json).toContain("ข้าวผัดหมู");
    expect(json).toContain("450");
    expect(json).toContain("INS 451");
    expect(json).not.toContain("undefined");
  });
});
