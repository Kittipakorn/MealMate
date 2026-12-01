import { access, mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  conversations,
  messages,
  processedEvents,
  users,
} from "@/server/db/schema";
import type { Database } from "@/server/db/client";
import type { LineClientLike } from "@/server/line/client";
import { handleLineEvents } from "@/server/line/handler";
import * as copy from "@/server/line/messages";
import { parseWebhook, type ParsedLineEvent } from "@/server/line/webhook";

import { createTestDatabase, type TestDatabase } from "./helpers/database";

class FakeLineClient implements LineClientLike {
  replies: Array<{ token: string; text: string }> = [];
  flexes: Array<{ token: string; altText: string; contents: Record<string, unknown> }> = [];
  pushes: Array<{ to: string; text: string }> = [];
  displayName: string | null = "สมชาย";
  image = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]);
  failProfile = false;
  failReply = false;

  async replyText(token: string, text: string): Promise<void> {
    if (this.failReply) {
      throw new Error("reply failed");
    }
    this.replies.push({ token, text });
  }

  async replyFlex(
    token: string,
    altText: string,
    contents: Record<string, unknown>,
  ): Promise<void> {
    this.flexes.push({ token, altText, contents });
  }

  async pushText(to: string, text: string): Promise<void> {
    this.pushes.push({ to, text });
  }

  async getDisplayName(): Promise<string | null> {
    if (this.failProfile) {
      throw new Error("profile failed");
    }
    return this.displayName;
  }

  async getMessageContent(): Promise<Buffer> {
    return this.image;
  }
}

let testDb: TestDatabase;
let db: Database;
let client: FakeLineClient;
let storageDir: string;

const maxUploadBytes = 1024;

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
  storageDir = await mkdtemp(path.join(os.tmpdir(), "mealmate-line-"));
});

function event(overrides: Record<string, unknown> = {}): ParsedLineEvent {
  const [parsed] = parseWebhook(
    JSON.stringify({
      events: [
        {
          type: "message",
          webhookEventId: "evt-1",
          replyToken: "reply-1",
          source: { type: "user", userId: "U123" },
          ...overrides,
        },
      ],
    }),
  );
  return parsed;
}

function textEvent(text: string, overrides: Record<string, unknown> = {}) {
  return event({ message: { id: "42", type: "text", text }, ...overrides });
}

async function run(events: ParsedLineEvent[]): Promise<number> {
  return handleLineEvents(db, events, { client, storageDir, maxUploadBytes });
}

describe("handleLineEvents", () => {
  it("persists a text message and replies with the placeholder", async () => {
    const processed = await run([textEvent("ข้าวผัดหมู 1 จาน")]);

    expect(processed).toBe(1);
    const [user] = await db.select().from(users);
    expect(user.displayName).toBe("สมชาย");

    const [conversation] = await db.select().from(conversations);
    expect(conversation.channel).toBe("line");

    const stored = await db.select().from(messages);
    expect(stored).toHaveLength(2);
    expect(stored.map((message) => message.content)).toEqual(
      expect.arrayContaining(["ข้าวผัดหมู 1 จาน", copy.PHASE_THREE_TEXT_REPLY]),
    );

    expect(client.replies).toEqual([
      { token: "reply-1", text: copy.PHASE_THREE_TEXT_REPLY },
    ]);
  });

  it("ignores a duplicate delivery", async () => {
    const duplicate = textEvent("ข้าวผัดหมู 1 จาน");

    expect(await run([duplicate])).toBe(1);
    expect(await run([duplicate])).toBe(0);

    expect(await db.select().from(processedEvents)).toHaveLength(1);
    expect(await db.select().from(messages)).toHaveLength(2);
    expect(client.replies).toHaveLength(1);
  });

  it("welcomes a new follower", async () => {
    const processed = await run([event({ type: "follow", replyToken: "reply-follow" })]);

    expect(processed).toBe(1);
    const stored = await db.select().from(messages);
    expect(stored).toHaveLength(1);
    expect(stored[0].role).toBe("assistant");
    expect(client.replies).toEqual([{ token: "reply-follow", text: copy.WELCOME }]);
  });

  it("stores an image on disk", async () => {
    const processed = await run([
      event({
        message: { id: "9876543210", type: "image" },
        replyToken: "reply-image",
      }),
    ]);

    expect(processed).toBe(1);
    const [user] = await db.select().from(users);
    const storedPath = path.join(
      storageDir,
      "food-images",
      user.id,
      "9876543210.jpg",
    );
    await expect(access(storedPath)).resolves.toBeUndefined();
    expect(client.replies).toEqual([
      { token: "reply-image", text: copy.IMAGE_RECEIVED },
    ]);
  });

  it("rejects a non-image attachment politely", async () => {
    client.image = Buffer.from("%PDF-1.4 not an image");

    const processed = await run([
      event({
        message: { id: "1231231234", type: "image" },
        replyToken: "reply-image",
      }),
    ]);

    expect(processed).toBe(1);
    expect(client.replies).toEqual([
      { token: "reply-image", text: copy.IMAGE_UNSUPPORTED },
    ]);
  });

  it("rolls back the claim when processing fails", async () => {
    client.failProfile = true;

    const processed = await run([textEvent("สวัสดี")]);

    expect(processed).toBe(0);
    expect(await db.select().from(users)).toHaveLength(0);
    expect(await db.select().from(processedEvents)).toHaveLength(0);
    expect(client.replies).toHaveLength(0);
  });

  it("keeps the event processed when only the reply fails", async () => {
    client.failReply = true;

    expect(await run([textEvent("สวัสดี")])).toBe(1);
    expect(await run([textEvent("สวัสดี")])).toBe(0);
    expect(await db.select().from(messages)).toHaveLength(2);
    expect(client.replies).toHaveLength(0);
  });
});
