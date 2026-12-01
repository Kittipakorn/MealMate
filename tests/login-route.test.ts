import { beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/auth/login/route";
import { loginLimiter } from "@/server/auth/rate-limit";

function loginRequest(
  body: unknown,
  headers: Record<string, string> = { "content-type": "application/json" },
): Request {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  loginLimiter.resetAll();
});

describe("POST /api/auth/login", () => {
  it("requires JSON", async () => {
    const response = await POST(loginRequest({ passcode: "test-passcode" }, {}));

    expect(response.status).toBe(415);
  });

  it("rejects a wrong passcode", async () => {
    const response = await POST(loginRequest({ passcode: "wrong" }));

    expect(response.status).toBe(401);
  });

  it("sets an HttpOnly session cookie for the right passcode", async () => {
    const response = await POST(loginRequest({ passcode: "test-passcode" }));

    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("mealmate_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
  });

  it("rejects oversized bodies", async () => {
    const request = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": "100000",
      },
      body: "{}",
    });

    const response = await POST(request);
    expect(response.status).toBe(413);
  });
});
