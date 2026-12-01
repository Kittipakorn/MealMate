import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startOfBangkokDay } from "@/lib/date";
import type { Database } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { createFoodLog } from "@/server/food-logs";
import { createGoal } from "@/server/goals";
import {
  buildDailySummary,
  dailySummaryText,
  isDailySummaryRequest,
} from "@/server/line/summary";

import { createTestDatabase, type TestDatabase } from "./helpers/database";

let testDb: TestDatabase;
let db: Database;

beforeAll(async () => {
  testDb = await createTestDatabase();
  db = testDb.db;
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE TABLE users, processed_events CASCADE`);
});

describe("isDailySummaryRequest", () => {
  it("matches the common Thai summary phrases", () => {
    expect(isDailySummaryRequest("สรุปวันนี้")).toBe(true);
    expect(isDailySummaryRequest("สรุปการกินวันนี้ครับ")).toBe(true);
    expect(isDailySummaryRequest("สรุปให้หน่อย")).toBe(true);
    expect(isDailySummaryRequest("  สรุปอาหารวันนี้  ")).toBe(true);
  });

  it("does not hijack normal messages", () => {
    expect(isDailySummaryRequest("สรุปว่าอาหารมื้อนี้ดีไหม")).toBe(false);
    expect(isDailySummaryRequest("ข้าวผัดหมู 1 จาน")).toBe(false);
    expect(isDailySummaryRequest("ตั้งเป้าหมาย 2000")).toBe(false);
  });
});

describe("buildDailySummary", () => {
  it("includes totals, goal progress and readable text", async () => {
    const now = new Date("2026-12-02T05:00:00Z");
    const [user] = await db
      .insert(users)
      .values({ lineUserId: "U-summary", displayName: "สมชาย" })
      .returning();

    await createGoal(db, {
      userId: user.id,
      dailyCalories: 2300,
      protein: 95,
      carbohydrates: 300,
      fat: 70,
      targetWeight: 68,
      createdBy: "dashboard",
      effectiveFrom: new Date(now.getTime() - 1000),
    });

    await createFoodLog(db, {
      userId: user.id,
      foodName: "แซนวิชแฮมชีส",
      portionDescription: "1 ชิ้น",
      calories: 230,
      protein: 12,
      carbohydrates: 28,
      fat: 7,
      mealType: "breakfast",
      eatenAt: new Date(startOfBangkokDay(now).getTime() + 60 * 60 * 1000),
      createdBy: "line",
    });

    const summary = await buildDailySummary(db, user.id, now);
    expect(summary.totals.calories).toBe(230);
    expect(summary.goal?.dailyCalories).toBe(2300);

    const text = dailySummaryText(summary);
    expect(text).toContain("สรุปวันนี้ครับ");
    expect(text).toContain("• แซนวิชแฮมชีส — 230 kcal");
    expect(text).toContain("เป้าหมาย 2,300 kcal — เหลืออีก 2,070 kcal");
    expect(text).toContain("โปรตีนยังขาดอีก");
  });
});
