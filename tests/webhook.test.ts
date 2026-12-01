import { describe, expect, it } from "vitest";

import {
  WebhookParseError,
  eventDedupeKey,
  parseWebhook,
} from "@/server/line/webhook";

describe("parseWebhook", () => {
  it("parses events", () => {
    const events = parseWebhook(
      JSON.stringify({
        destination: "Ubot",
        events: [
          {
            type: "message",
            webhookEventId: "evt-1",
            replyToken: "reply-1",
            source: { type: "user", userId: "U123" },
            message: { id: "42", type: "text", text: "hello" },
          },
        ],
      }),
    );

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("message");
    expect(events[0].message?.text).toBe("hello");
  });

  it("accepts an empty verification payload", () => {
    expect(parseWebhook(JSON.stringify({ events: [] }))).toEqual([]);
  });

  it("rejects invalid JSON and missing events", () => {
    expect(() => parseWebhook("not json")).toThrow(WebhookParseError);
    expect(() => parseWebhook(JSON.stringify({ foo: 1 }))).toThrow(WebhookParseError);
  });
});

describe("eventDedupeKey", () => {
  it("prefers the webhook event id", () => {
    const [event] = parseWebhook(
      JSON.stringify({
        events: [{ type: "follow", webhookEventId: "evt-99" }],
      }),
    );
    expect(eventDedupeKey(event)).toBe("evt-99");
  });

  it("falls back to a stable hash", () => {
    const raw = JSON.stringify({
      events: [{ type: "follow", timestamp: 1, source: { type: "user", userId: "U1" } }],
    });
    const [a] = parseWebhook(raw);
    const [b] = parseWebhook(raw);

    expect(eventDedupeKey(a)).toBe(eventDedupeKey(b));
    expect(eventDedupeKey(a)).toMatch(/^sha256:[a-f0-9]{64}$/);
  });
});
