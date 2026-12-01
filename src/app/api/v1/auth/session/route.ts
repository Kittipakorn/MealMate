import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/server/auth/session";

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const authenticated = await verifySession(token);

  return NextResponse.json(
    { authenticated },
    { status: authenticated ? 200 : 401 },
  );
}
