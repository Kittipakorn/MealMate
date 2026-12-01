import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { AGENT_FALLBACK, runFoodAgent } from "@/server/ai/agent";
import type { ChatCompletion, ChatMessage, ChatProvider, ToolSpec } from "@/server/ai/provider";
import { executeTool } from "@/server/ai/tools";
import type { Database } from "@/server/db/client";
import { conversations, foodLogs, goals, messages, users, weightLogs } from "@/server/db/schema";

import { createTestDatabase, type TestDatabase } from "./helpers/database";

class ScriptedProvider implements ChatProvider {
  calls = 0;

  constructor(private readonly completions: ChatCompletion[]) {}

  async complete(_messages: ChatMessage[], _tools: ToolSpec[]): Promise<ChatCompletion> {
    const completion = this.completions[this.calls] ?? { content: AGENT_FALLBACK, toolCalls: [] };
    this.calls += 1;
    return completion;
  }
}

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

async function seedUser() {
  const [user] = await db
    .insert(users)
    .values({ lineUserId: "U-agent", displayName: "สมชาย" })
    .returning();
  const [conversation] = await db
    .insert(conversations)
    .values({ userId: user.id })
    .returning();
  await db.insert(messages).values({
    conversationId: conversation.id,
    role: "user",
    content: "ข้าวผัดหมู 1 จาน",
  });
  return { user, conversation };
}

describe("runFoodAgent", () => {
  it("executes a tool call and replies with the final content", async () => {
    const { user, conversation } = await seedUser();

    const provider = new ScriptedProvider([
      {
        content: null,
        toolCalls: [
          {
            id: "call-1",
            type: "function",
            function: {
              name: "log_food",
              arguments: JSON.stringify({
                foodName: "ข้าวผัดหมู",
                portionDescription: "1 จาน",
                calories: 450,
                protein: 18,
                carbohydrates: 55,
                fat: 16,
                mealType: "lunch",
                confidence: "medium",
              }),
            },
          },
        ],
      },
      { content: "บันทึกข้าวผัดหมู 450 kcal ให้แล้วครับ", toolCalls: [] },
    ]);

    const result = await runFoodAgent({
      db,
      user,
      conversationId: conversation.id,
      provider,
    });

    expect(result.text).toContain("บันทึก");
    expect(provider.calls).toBe(2);

    const [log] = await db.select().from(foodLogs);
    expect(log.foodName).toBe("ข้าวผัดหมู");
    expect(log.calories).toBe(450);
    expect(log.mealType).toBe("lunch");
    expect(log.createdBy).toBe("line");
  });

  it("falls back when the provider returns no text", async () => {
    const { user, conversation } = await seedUser();
    const provider = new ScriptedProvider([{ content: null, toolCalls: [] }]);

    const result = await runFoodAgent({
      db,
      user,
      conversationId: conversation.id,
      provider,
    });

    expect(result.text).toBe(AGENT_FALLBACK);
  });

  it("returns structured summary data when get_daily_summary runs", async () => {
    const { user, conversation } = await seedUser();
    await executeTool(
      db,
      user,
      "log_food",
      JSON.stringify({
        foodName: "ข้าวผัดหมู",
        calories: 450,
        protein: 18,
        carbohydrates: 55,
        fat: 16,
        mealType: "lunch",
      }),
    );

    const provider = new ScriptedProvider([
      {
        content: null,
        toolCalls: [
          {
            id: "call-summary",
            type: "function",
            function: { name: "get_daily_summary", arguments: "{}" },
          },
        ],
      },
      { content: "สรุปให้แล้วครับ", toolCalls: [] },
    ]);

    const result = await runFoodAgent({
      db,
      user,
      conversationId: conversation.id,
      provider,
    });

    expect(result.text).toBe("สรุปให้แล้วครับ");
    expect(result.summary?.totals.calories).toBe(450);
    expect(result.summary?.entries).toHaveLength(1);
  });
});

describe("executeTool", () => {
  it("logs weight and sets a goal version", async () => {
    const { user } = await seedUser();

    const goalResult = await executeTool(
      db,
      user,
      "set_goal",
      JSON.stringify({
        dailyCalories: 1800,
        protein: 120,
        carbohydrates: 180,
        fat: 60,
        targetWeight: 68,
      }),
    );
    expect(goalResult.ok).toBe(true);

    const weightResult = await executeTool(
      db,
      user,
      "log_weight",
      JSON.stringify({ weight: 72.5 }),
    );
    expect(weightResult.ok).toBe(true);

    expect(await db.select().from(goals)).toHaveLength(1);
    expect(await db.select().from(weightLogs)).toHaveLength(1);
  });

  it("soft-deletes only the user's own entry", async () => {
    const { user } = await seedUser();
    const logResult = await executeTool(
      db,
      user,
      "log_food",
      JSON.stringify({
        foodName: "ส้มตำ",
        calories: 120,
        protein: 3,
        carbohydrates: 20,
        fat: 3,
        mealType: "lunch",
      }),
    );

    const id = (logResult.entry as { id: string }).id;
    const deleted = await executeTool(db, user, "delete_food_log", JSON.stringify({ id }));
    expect(deleted.ok).toBe(true);

    const [row] = await db.select().from(foodLogs);
    expect(row.deletedAt).not.toBeNull();

    const again = await executeTool(db, user, "delete_food_log", JSON.stringify({ id }));
    expect(again.ok).toBe(false);
  });

  it("rejects invalid tool arguments", async () => {
    const { user } = await seedUser();
    const result = await executeTool(
      db,
      user,
      "log_food",
      JSON.stringify({ foodName: "", calories: -5 }),
    );
    expect(result.ok).toBe(false);
  });
});
