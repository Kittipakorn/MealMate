import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/server/auth/session";
import { listUsers } from "@/server/users";

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifySession(token))) {
    return NextResponse.json({ detail: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  const rows = await listUsers();
  return NextResponse.json(
    rows.map((user) => ({
      id: user.id,
      displayName: user.displayName,
      createdAt: user.createdAt.toISOString(),
    })),
  );
}
