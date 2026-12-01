import { afterEach, describe, expect, it, vi } from "vitest";

import { searchWeb } from "@/server/ai/search";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchWeb", () => {
  it("calls the DeepSeek Search API with the chat key and maps results", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        results: [
          {
            title: "นมถั่วเหลือง แลคตาซอย โภชนาการ",
            url: "https://example.com/soy",
            snippet: "นมถั่วเหลือง 300 มล. ให้พลังงาน 150 kcal",
            summary: "ข้อมูลโภชนาการต่อหนึ่งกล่อง 150 kcal โปรตีน 9 กรัม",
            content: "ตารางโภชนาการโดยละเอียด",
            site_name: "Example",
            date: "2026-01-02T00:00:00Z",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const results = await searchWeb("โภชนาการ แลคตาซอย นมถั่วเหลือง");

    expect(results).toHaveLength(1);
    expect(results[0].title).toContain("แลคตาซอย");
    expect(results[0].summary).toContain("150 kcal");

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/v1/tools/search");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-deepseek-key",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      query: "โภชนาการ แลคตาซอย นมถั่วเหลือง",
      count: 5,
      need_content: true,
    });
  });

  it("truncates long page content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          results: [
            {
              title: "Long page",
              url: "https://example.com/long",
              content: "ก".repeat(5000),
            },
          ],
        }),
      ),
    );

    const results = await searchWeb("คำค้นยาวทดสอบ");

    expect(results[0].content).toHaveLength(2000);
  });

  it("returns an empty array on empty results or an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ results: [] })));
    expect(await searchWeb("ไม่พบผลลัพธ์")).toEqual([]);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("busy", { status: 429 })),
    );
    expect(await searchWeb("คำค้นที่โดนจำกัด")).toEqual([]);
  });
});
