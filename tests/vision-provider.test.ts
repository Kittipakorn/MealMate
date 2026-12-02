import { describe, expect, it, vi } from "vitest";

import {
  AiProviderError,
  FallbackChatProvider,
  type ChatCompletion,
  type ChatMessage,
  type ChatProvider,
  type ToolSpec,
} from "@/server/ai/provider";

class StubProvider implements ChatProvider {
  calls = 0;

  constructor(
    private readonly result: ChatCompletion | Error,
    readonly name: string,
  ) {}

  async complete(_messages: ChatMessage[], _tools: ToolSpec[]): Promise<ChatCompletion> {
    this.calls += 1;
    if (this.result instanceof Error) {
      throw this.result;
    }
    return this.result;
  }
}

const reply: ChatCompletion = { content: '{"items":[]}', toolCalls: [] };

describe("FallbackChatProvider", () => {
  it("retries with the next model when the first model is rejected", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const primary = new StubProvider(
      new AiProviderError("AI provider returned 404 (vision-model): model not found"),
      "vision-model",
    );
    const fallback = new StubProvider(reply, "text-model");

    const provider = new FallbackChatProvider([primary, fallback]);
    const completion = await provider.complete([{ role: "user", content: "hi" }], []);

    expect(completion).toEqual(reply);
    expect(primary.calls).toBe(1);
    expect(fallback.calls).toBe(1);
  });

  it("does not retry on timeouts, so a slow request is not doubled", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const primary = new StubProvider(
      new AiProviderError("AI request failed (vision-model): The operation was aborted due to timeout"),
      "vision-model",
    );
    const fallback = new StubProvider(reply, "text-model");

    const provider = new FallbackChatProvider([primary, fallback]);

    await expect(
      provider.complete([{ role: "user", content: "hi" }], []),
    ).rejects.toThrow(/aborted/);
    expect(fallback.calls).toBe(0);
  });

  it("returns the first successful model", async () => {
    const primary = new StubProvider(reply, "vision-model");
    const fallback = new StubProvider(new Error("should not run"), "text-model");

    const provider = new FallbackChatProvider([primary, fallback]);
    const completion = await provider.complete([{ role: "user", content: "hi" }], []);

    expect(completion).toEqual(reply);
    expect(fallback.calls).toBe(0);
  });
});
