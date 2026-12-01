import { createHash, timingSafeEqual } from "node:crypto";

import { SignJWT, jwtVerify } from "jose";

import { getEnv, isProduction } from "../env";

export const SESSION_COOKIE = "mealmate_session";
const ALGORITHM = "HS256";

export class SessionConfigError extends Error {
  constructor() {
    super("SESSION_SECRET is not configured");
  }
}

function signingKey(): Uint8Array {
  const { SESSION_SECRET } = getEnv();
  if (!SESSION_SECRET) {
    throw new SessionConfigError();
  }
  return new TextEncoder().encode(SESSION_SECRET);
}

export async function issueSession(): Promise<{ token: string; expiresAt: Date }> {
  const env = getEnv();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAtSeconds = nowSeconds + env.SESSION_TTL_HOURS * 3600;

  const token = await new SignJWT({ scope: "dashboard" })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuedAt(nowSeconds)
    .setExpirationTime(expiresAtSeconds)
    .sign(signingKey());

  return { token, expiresAt: new Date(expiresAtSeconds * 1000) };
}

export async function verifySession(token: string | null | undefined): Promise<boolean> {
  if (!token) {
    return false;
  }
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      algorithms: [ALGORITHM],
    });
    return payload.scope === "dashboard";
  } catch {
    return false;
  }
}

export function verifyPasscode(passcode: string): boolean {
  const expected = getEnv().DASHBOARD_PASSCODE;
  if (!expected) {
    return false;
  }
  // Hash both values so comparison time does not leak the real length.
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(passcode).digest();
  return timingSafeEqual(a, b);
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction(),
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
