import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ChatCompletion, ChatMessage, ChatProvider, ToolSpec } from "@/server/ai/provider";
import type { Database } from "@/server/db/client";
import { foodLogs, users } from "@/server/db/schema";
import type { LineClientLike } from "@/server/line/client";
import { handleLineEvents } from "@/server/line/handler";
import { parseWebhook } from "@/server/line/webhook";

import { createTestDatabase, type TestDatabase } from "./helpers/database";

class FakeLineClient implements LineClientLike {
  replies: string[] = [];
  flexes: Array<{ altText: string; contents: Record<string, unknown> }> = [];

  async replyText(_token: string, text: string): Promise<void> {
    this.replies.push(text);
  }

  async replyFlex(
    _token: string,
    altText: string,
    contents: Record<string, unknown>,
  ): Promise<void> {
    this.flexes.push({ altText, contents });
  }

  async pushText(): Promise<void> {}

  async getDisplayName(): Promise<string | null> {
    return "สมชาย";
  }

  async getMessageContent(): Promise<Buffer> {
    return Buffer.alloc(0);
  }
}

class FakeAi implements ChatProvider {
  calls = 0;

  async complete(_messages: ChatMessage[], _tools: ToolSpec[]): Promise<ChatCompletion> {
    this.calls += 1;
    if (this.calls === 1) {
      return {
        content: null,
        toolCalls: [
          {
            id: "call-1",
            type: "function",
            function: {
              name: "log_food",
              arguments: JSON.stringify({
                foodName: "ก๋วยเตี๋ยวเรือ",
                calories: 350,
                protein: 20,
                carbohydrates: 40,
                fat: 10,
                mealType: "lunch",
              }),
            },
          },
        ],
      };
    }
    return { content: "บันทึกก๋วยเตี๋ยวเรือให้แล้วครับ", toolCalls: [] };
  }
}

let testDb: TestDatabase;
let db: Database;
let client: FakeLineClient;
let storageDir: string;

beforeAll(async () => {
  testDb = await createTestDatabase();
  db = testDb.db;
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE TABLE users, processed_events CASCADE`);
  client = new FakeLineClient();
  storageDir = await mkdtemp(path.join(os.tmpdir(), "mealmate-ai-"));
});

describe("LINE + AI", () => {
  it("logs food from a text message through the agent", async () => {
    const [event] = parseWebhook(
      JSON.stringify({
        events: [
          {
            type: "message",
            webhookEventId: "evt-ai-1",
            replyToken: "reply-ai-1",
            source: { type: "user", userId: "U-AI" },
            message: { id: "1", type: "text", text: "กินก๋วยเตี๋ยวเรือมาครับ" },
          },
        ],
      }),
    );

    const processed = await handleLineEvents(db, [event], {
      client,
      storageDir,
      maxUploadBytes: 1024,
      ai: new FakeAi(),
    });

    expect(processed).toBe(1);
    const [user] = await db.select().from(users);
    expect(user.lineUserId).toBe("U-AI");
    const [log] = await db.select().from(foodLogs);
    expect(log.foodName).toBe("ก๋วยเตี๋ยวเรือ");
    expect(log.userId).toBe(user.id);
    expect(client.replies).toEqual(["บันทึกก๋วยเตี๋ยวเรือให้แล้วครับ"]);
  });

  it("sends a summary flex card without calling the AI", async () => {
    const [event] = parseWebhook(
      JSON.stringify({
        events: [
          {
            type: "message",
            webhookEventId: "evt-summary-1",
            replyToken: "reply-summary-1",
            source: { type: "user", userId: "U-SUMMARY" },
            message: { id: "2", type: "text", text: "สรุปวันนี้" },
          },
        ],
      }),
    );

    const processed = await handleLineEvents(db, [event], {
      client,
      storageDir,
      maxUploadBytes: 1024,
      ai: null,
    });

    expect(processed).toBe(1);
    expect(client.replies).toHaveLength(0);
    expect(client.flexes).toHaveLength(1);
    expect(client.flexes[0].altText).toContain("สรุปวันนี้");
    expect(client.flexes[0].contents.type).toBe("bubble");
  });
});
