import { describe, expect, it } from "vitest";

import { filterAllowedLineEvents } from "@/server/line/access";
import { parseWebhook } from "@/server/line/webhook";

function events() {
  return parseWebhook(
    JSON.stringify({
      events: [
        {
          type: "message",
          webhookEventId: "u1",
          source: { type: "user", userId: "U-owner" },
          message: { id: "1", type: "text", text: "hello" },
        },
        {
          type: "message",
          webhookEventId: "u2",
          source: { type: "user", userId: "U-stranger" },
          message: { id: "2", type: "text", text: "hello" },
        },
        {
          type: "message",
          webhookEventId: "g1",
          source: { type: "group", userId: "U-owner", groupId: "G1" },
          message: { id: "3", type: "text", text: "hello group" },
        },
        {
          type: "follow",
          webhookEventId: "u3",
          source: { type: "user", userId: "U-other" },
        },
      ],
    }),
  );
}

describe("filterAllowedLineEvents", () => {
  it("keeps only 1:1 events from allowlisted users", () => {
    const result = filterAllowedLineEvents(events(), new Set(["U-owner"]));

    expect(result.allowed).toHaveLength(1);
    expect(result.allowed[0].webhookEventId).toBe("u1");
    expect(result.blocked).toBe(3);
  });

  it("drops group events even when the sender is allowlisted", () => {
    const result = filterAllowedLineEvents(events(), new Set(["U-owner"]));

    expect(result.allowed.some((event) => event.source?.type === "group")).toBe(false);
  });

  it("allows everyone when the allowlist is empty", () => {
    const result = filterAllowedLineEvents(events(), new Set());

    expect(result.allowed).toHaveLength(4);
    expect(result.blocked).toBe(0);
  });
});
