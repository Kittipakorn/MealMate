import { describe, expect, it } from "vitest";

import {
  issueSession,
  verifyPasscode,
  verifySession,
} from "@/server/auth/session";
import { resetEnvCache } from "@/server/env";

describe("session tokens", () => {
  it("issues a token that verifies", async () => {
    const { token, expiresAt } = await issueSession();

    expect(await verifySession(token)).toBe(true);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("rejects missing, tampered, and foreign tokens", async () => {
    const { token } = await issueSession();
    const tampered = `${token.slice(0, -3)}abc`;

    expect(await verifySession(null)).toBe(false);
    expect(await verifySession("")).toBe(false);
    expect(await verifySession("not-a-token")).toBe(false);
    expect(await verifySession(tampered)).toBe(false);

    const original = process.env.SESSION_SECRET;
    try {
      process.env.SESSION_SECRET = `another-secret-${"1".repeat(32)}`;
      resetEnvCache();
      expect(await verifySession(token)).toBe(false);
    } finally {
      process.env.SESSION_SECRET = original;
      resetEnvCache();
    }
  });
});

describe("passcode", () => {
  it("accepts the configured passcode only", () => {
    expect(verifyPasscode("test-passcode")).toBe(true);
    expect(verifyPasscode("wrong-passcode")).toBe(false);
    expect(verifyPasscode("")).toBe(false);
  });
});
