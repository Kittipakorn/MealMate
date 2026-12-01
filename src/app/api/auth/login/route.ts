import { NextResponse } from "next/server";
import { z } from "zod";

import {
  SESSION_COOKIE,
  SessionConfigError,
  issueSession,
  sessionCookieOptions,
  verifyPasscode,
} from "@/server/auth/session";
import { loginLimiter } from "@/server/auth/rate-limit";
import { clientIp } from "@/server/http";

const loginSchema = z.object({
  passcode: z.string().min(1).max(128),
});

const MAX_LOGIN_BODY_BYTES = 4096;

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_LOGIN_BODY_BYTES) {
    return NextResponse.json({ detail: "ข้อมูลใหญ่เกินไป" }, { status: 413 });
  }
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ detail: "ต้องส่งข้อมูลแบบ JSON" }, { status: 415 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ detail: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ detail: "กรุณากรอกรหัสผ่าน" }, { status: 400 });
  }

  const ip = clientIp(request);
  if (!loginLimiter.allow(ip)) {
    return NextResponse.json(
      { detail: "ลองผิดหลายครั้งเกินไป รอสักครู่แล้วลองใหม่ครับ" },
      {
        status: 429,
        headers: { "Retry-After": String(loginLimiter.retryAfterSeconds(ip)) },
      },
    );
  }

  if (!verifyPasscode(parsed.data.passcode)) {
    return NextResponse.json({ detail: "รหัสผ่านไม่ถูกต้อง" }, { status: 401 });
  }

  try {
    const { token, expiresAt } = await issueSession();
    loginLimiter.reset(ip);

    const response = NextResponse.json({ ok: true });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(
      SESSION_COOKIE,
      token,
      sessionCookieOptions(
        Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
      ),
    );
    return response;
  } catch (error) {
    if (error instanceof SessionConfigError) {
      return NextResponse.json(
        { detail: "ระบบยังตั้งค่า SESSION_SECRET ไม่ครบ" },
        { status: 503 },
      );
    }
    throw error;
  }
}
