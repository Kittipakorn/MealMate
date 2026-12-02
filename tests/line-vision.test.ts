import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ChatCompletion, ChatMessage, ChatProvider, ToolSpec } from "@/server/ai/provider";
import type { Database } from "@/server/db/client";
import { foodLogs } from "@/server/db/schema";
import type { LineClientLike } from "@/server/line/client";
import { handleLineEvents } from "@/server/line/handler";
import * as copy from "@/server/line/messages";
import { parseWebhook, type ParsedLineEvent } from "@/server/line/webhook";

import { createTestDatabase, type TestDatabase } from "./helpers/database";

class FakeLineClient implements LineClientLike {
  replies: string[] = [];
  flexes: Array<{ altText: string; contents: Record<string, unknown> }> = [];
  pushes: Array<{ to: string; text: string }> = [];
  failReplies = false;
  image = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02, 0x03]);

  async replyText(_token: string, text: string): Promise<void> {
    if (this.failReplies) {
      throw new Error("reply token expired");
    }
    this.replies.push(text);
  }

  async replyFlex(
    _token: string,
    altText: string,
    contents: Record<string, unknown>,
  ): Promise<void> {
    this.flexes.push({ altText, contents });
  }

  async pushText(to: string, text: string): Promise<void> {
    this.pushes.push({ to, text });
  }

  async getDisplayName(): Promise<string | null> {
    return "สมชาย";
  }

  async getMessageContent(): Promise<Buffer> {
    return this.image;
  }
}

class FakeVision implements ChatProvider {
  constructor(private readonly payload: unknown | "throw") {}

  async complete(_messages: ChatMessage[], _tools: ToolSpec[]): Promise<ChatCompletion> {
    if (this.payload === "throw") {
      throw new Error("vision failed");
    }
    return { content: JSON.stringify(this.payload), toolCalls: [] };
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
  storageDir = await mkdtemp(path.join(os.tmpdir(), "mealmate-vision-"));
});

function imageEvent(overrides: Record<string, unknown> = {}): ParsedLineEvent {
  const [event] = parseWebhook(
    JSON.stringify({
      events: [
        {
          type: "message",
          webhookEventId: "evt-vision-1",
          replyToken: "reply-vision-1",
          timestamp: Date.UTC(2026, 11, 2, 5, 0, 0),
          source: { type: "user", userId: "U-VISION" },
          message: { id: "9876543210", type: "image" },
          ...overrides,
        },
      ],
    }),
  );
  return event;
}

async function run(event: ParsedLineEvent, vision: ChatProvider | null): Promise<number> {
  return handleLineEvents(db, [event], {
    client,
    storageDir,
    maxUploadBytes: 1024,
    vision,
  });
}

describe("LINE image analysis", () => {
  it("logs every item the vision model returns and replies with a summary", async () => {
    const vision = new FakeVision({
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
        {
          foodName: "น้ำเปล่า",
          portionDescription: "1 แก้ว",
          calories: 0,
          protein: 0,
          carbohydrates: 0,
          fat: 0,
          confidence: "high",
        },
      ],
    });

    const processed = await run(imageEvent(), vision);

    expect(processed).toBe(1);
    const logs = await db.select().from(foodLogs);
    expect(logs).toHaveLength(2);
    expect(logs.map((log) => log.foodName)).toEqual(
      expect.arrayContaining(["ข้าวผัดหมู", "น้ำเปล่า"]),
    );
    expect(logs.every((log) => log.createdBy === "line")).toBe(true);
    expect(logs.every((log) => log.mealType === "lunch")).toBe(true);
    expect(logs.every((log) => log.imagePath !== null)).toBe(true);
    expect(logs.find((log) => log.foodName === "ข้าวผัดหมู")?.calories).toBe(450);
    expect(client.replies).toHaveLength(0);
    expect(client.flexes).toHaveLength(1);
    expect(client.flexes[0].altText).toContain("2 รายการ");
    expect(client.flexes[0].altText).toContain("450 kcal");
    expect(client.flexes[0].contents.type).toBe("bubble");
    expect(JSON.stringify(client.flexes[0].contents)).toContain("INS 451");
  });

  it("replies politely when the photo has no food", async () => {
    const processed = await run(imageEvent(), new FakeVision({ items: [] }));

    expect(processed).toBe(1);
    expect(await db.select().from(foodLogs)).toHaveLength(0);
    expect(client.replies).toEqual([copy.IMAGE_NO_FOOD]);
  });

  it("keeps the image but skips logging when the model fails", async () => {
    const processed = await run(imageEvent(), new FakeVision("throw"));

    expect(processed).toBe(1);
    expect(await db.select().from(foodLogs)).toHaveLength(0);
    expect(client.replies).toEqual([copy.IMAGE_ANALYSIS_FAILED]);
  });

  it("falls back to the stored-image reply when vision is not configured", async () => {
    const processed = await run(imageEvent(), null);

    expect(processed).toBe(1);
    expect(await db.select().from(foodLogs)).toHaveLength(0);
    expect(client.replies).toEqual([copy.IMAGE_RECEIVED]);
  });

  it("pushes the reply when the reply token has expired", async () => {
    client.failReplies = true;

    const processed = await run(imageEvent(), null);

    expect(processed).toBe(1);
    expect(client.replies).toHaveLength(0);
    expect(client.pushes).toEqual([{ to: "U-VISION", text: copy.IMAGE_RECEIVED }]);
  });
});
