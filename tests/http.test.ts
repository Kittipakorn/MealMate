import { describe, expect, it } from "vitest";

import { BodyTooLargeError, readBodyWithLimit } from "@/server/http";

describe("readBodyWithLimit", () => {
  it("reads a body under the limit", async () => {
    const request = new Request("http://localhost/webhook", {
      method: "POST",
      body: "hello",
    });

    const body = await readBodyWithLimit(request, 1024);
    expect(body.toString("utf8")).toBe("hello");
  });

  it("rejects a body over the limit while streaming", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("0123456789"));
        controller.close();
      },
    });
    const request = new Request("http://localhost/webhook", {
      method: "POST",
      body: stream,
      // @ts-expect-error Node's fetch requires duplex for stream bodies.
      duplex: "half",
    });

    await expect(readBodyWithLimit(request, 4)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
  });

  it("rejects an oversized declared content length", async () => {
    const request = new Request("http://localhost/webhook", {
      method: "POST",
      headers: { "content-length": "99999" },
      body: "small",
    });

    await expect(readBodyWithLimit(request, 10)).rejects.toBeInstanceOf(
      BodyTooLargeError,
    );
  });
});
