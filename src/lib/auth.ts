import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE, verifySession } from "@/server/auth/session";

export { SESSION_COOKIE };

export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export async function isAuthenticated(): Promise<boolean> {
  return verifySession(await getSessionToken());
}
