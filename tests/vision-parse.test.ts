import { describe, expect, it, vi } from "vitest";

import type { ChatCompletion, ChatMessage, ChatProvider, ToolSpec } from "@/server/ai/provider";
import { analyzeFoodImage } from "@/server/ai/vision";

class SequencedProvider implements ChatProvider {
  calls = 0;

  constructor(private readonly outputs: string[]) {}

  async complete(_messages: ChatMessage[], _tools: ToolSpec[]): Promise<ChatCompletion> {
    const content = this.outputs[Math.min(this.calls, this.outputs.length - 1)];
    this.calls += 1;
    return { content, toolCalls: [] };
  }
}

const image = { data: Buffer.from([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" };

const json = JSON.stringify({
  items: [
    {
      foodName: "ไส้กรอก CP",
      portionDescription: "1 ซอง",
      calories: 240,
      protein: 12,
      carbohydrates: 6,
      fat: 18,
      confidence: "high",
      basis: "อ่านส่วนประกอบ: เนื้อไก่ 67%, INS 451/450",
    },
  ],
});

describe("analyzeFoodImage", () => {
  it("asks once more when the model replies with prose instead of JSON", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const provider = new SequencedProvider(["นี่คือไส้กรอกครับ", json]);

    const items = await analyzeFoodImage(provider, image);

    expect(provider.calls).toBe(2);
    expect(items?.[0].foodName).toBe("ไส้กรอก CP");
  });

  it("returns null when the model never produces JSON", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const provider = new SequencedProvider(["ฉันไม่สามารถดูรูปได้"]);

    const items = await analyzeFoodImage(provider, image);

    expect(provider.calls).toBe(2);
    expect(items).toBeNull();
  });
});
