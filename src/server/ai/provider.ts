import { getEnv } from "../env";

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ContentPart =
  | { type: "text"; text: string }
  | {
      type: "image_url";
      image_url: { url: string; detail?: "low" | "high" | "auto" };
    };

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | ContentPart[] | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
  name?: string;
};

export type ToolSpec = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ChatCompletion = {
  content: string | null;
  toolCalls: ToolCall[];
};

export interface ChatProvider {
  complete(messages: ChatMessage[], tools: ToolSpec[]): Promise<ChatCompletion>;
}

export class AiProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiProviderError";
  }
}

class DeepSeekProvider implements ChatProvider {
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string,
    private readonly model: string,
    private readonly timeoutMs: number,
    private readonly maxTokens: number = 900,
  ) {}

  async complete(messages: ChatMessage[], tools: ToolSpec[]): Promise<ChatCompletion> {
    const url = `${this.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          ...(tools.length > 0 ? { tools, tool_choice: "auto" } : {}),
          temperature: 0.2,
          max_tokens: this.maxTokens,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new AiProviderError(
        `AI request failed (${this.model}): ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new AiProviderError(
        `AI provider returned ${response.status} (${this.model})${
          detail ? `: ${detail.slice(0, 300)}` : ""
        }`,
      );
    }

    const data = (await response.json().catch(() => null)) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            type?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    } | null;

    const message = data?.choices?.[0]?.message;
    if (!message) {
      throw new AiProviderError(`AI provider returned an empty response (${this.model})`);
    }

    const toolCalls: ToolCall[] = [];
    for (const call of message.tool_calls ?? []) {
      if (!call.id || !call.function?.name) {
        continue;
      }
      toolCalls.push({
        id: call.id,
        type: "function",
        function: {
          name: call.function.name,
          arguments: call.function.arguments ?? "{}",
        },
      });
    }

    return { content: message.content ?? null, toolCalls };
  }
}

/** Returns null when no API key is configured; the bot then uses static replies. */
export function createChatProvider(): ChatProvider | null {
  const env = getEnv();
  if (!env.DEEPSEEK_API_KEY) {
    return null;
  }
  return new DeepSeekProvider(
    env.DEEPSEEK_API_KEY,
    env.DEEPSEEK_BASE_URL,
    env.DEEPSEEK_MODEL,
    env.AI_TIMEOUT_MS,
  );
}

export class FallbackChatProvider implements ChatProvider {
  constructor(private readonly providers: ChatProvider[]) {}

  async complete(messages: ChatMessage[], tools: ToolSpec[]): Promise<ChatCompletion> {
    let lastError: unknown;
    for (const provider of this.providers) {
      try {
        return await provider.complete(messages, tools);
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : "unknown error";
        console.warn(`[ai] model attempt failed: ${message}`);
        // Only retry on model/validation errors; a timeout would just double the wait.
        if (!/\b(400|404|422)\b/.test(message)) {
          throw error;
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new AiProviderError("no AI provider could complete the request");
  }
}

/**
 * Vision requests use the same key and base URL, but a multimodal model.
 * If VISION_MODEL is wrong or retired, we retry once with DEEPSEEK_MODEL so a
 * model-id change does not silently disable photo analysis.
 */
export function createVisionProvider(): ChatProvider | null {
  const env = getEnv();
  if (!env.DEEPSEEK_API_KEY) {
    return null;
  }
  const models = [...new Set([env.VISION_MODEL, env.DEEPSEEK_MODEL].filter(Boolean))];
  return new FallbackChatProvider(
    models.map(
      (model) =>
        new DeepSeekProvider(
          env.DEEPSEEK_API_KEY,
          env.DEEPSEEK_BASE_URL,
          model,
          env.VISION_TIMEOUT_MS,
          // JSON with up to five items plus reasoning needs more room than chat.
          1600,
        ),
    ),
  );
}
