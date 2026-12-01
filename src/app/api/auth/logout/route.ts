import { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/server/auth/session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return response;
}
