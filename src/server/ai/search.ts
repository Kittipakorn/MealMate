import { z } from "zod";

import { getEnv } from "../env";

/**
 * DeepSeek's standalone Search API. It uses the same API key and base URL as
 * the chat model, so no additional provider or env is required. Docs:
 * POST /v1/tools/search -> { results: [...] }
 */

export type WebSearchResult = {
  title: string;
  url: string;
  snippet: string;
  summary: string;
  content: string;
  siteName: string | null;
  date: string | null;
};

const responseSchema = z.object({
  results: z
    .array(
      z.object({
        title: z.string().optional(),
        url: z.string().optional(),
        snippet: z.string().optional(),
        summary: z.string().optional(),
        content: z.string().optional(),
        site_name: z.string().nullish(),
        date: z.string().nullish(),
      }),
    )
    .optional(),
});

const cache = new Map<string, { expires: number; results: WebSearchResult[] }>();
const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const MAX_RESULTS = 5;

export async function searchWeb(query: string): Promise<WebSearchResult[]> {
  const env = getEnv();
  const trimmed = query.trim().slice(0, 128);
  if (!env.DEEPSEEK_API_KEY || !trimmed) {
    return [];
  }

  const cached = cache.get(trimmed);
  if (cached && cached.expires > Date.now()) {
    return cached.results;
  }

  const results = await requestSearch(
    searchEndpoint(env.DEEPSEEK_BASE_URL),
    env.DEEPSEEK_API_KEY,
    trimmed,
    env.AI_TIMEOUT_MS,
  );

  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(trimmed, {
    expires: Date.now() + (results.length > 0 ? CACHE_TTL_MS : 5 * 60 * 1000),
    results,
  });
  return results;
}

function searchEndpoint(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  return base.endsWith("/v1") ? `${base}/tools/search` : `${base}/v1/tools/search`;
}

async function requestSearch(
  endpoint: string,
  apiKey: string,
  query: string,
  timeoutMs: number,
): Promise<WebSearchResult[]> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        count: MAX_RESULTS,
        need_content: true,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      console.warn(`[search] DeepSeek Search returned ${response.status}`);
      return [];
    }

    const data = (await response.json().catch(() => null)) as unknown;
    const parsed = responseSchema.safeParse(data);
    if (!parsed.success) {
      console.warn("[search] unexpected DeepSeek Search response");
      return [];
    }

    const results: WebSearchResult[] = [];
    for (const raw of parsed.data.results ?? []) {
      const url = raw.url?.trim();
      const title = raw.title?.trim();
      if (!url || !title) {
        continue;
      }
      results.push({
        title: title.slice(0, 200),
        url,
        snippet: (raw.snippet ?? "").slice(0, 500),
        summary: (raw.summary ?? "").slice(0, 1200),
        content: (raw.content ?? "").slice(0, 2000),
        siteName: raw.site_name ?? null,
        date: raw.date ?? null,
      });
    }
    return results;
  } catch (error) {
    console.warn("[search] DeepSeek Search failed", error);
    return [];
  }
}
