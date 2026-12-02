import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/server/db/client";
import { getEnv } from "@/server/env";

export async function GET() {
  let database: "ok" | "error" = "ok";
  try {
    const db = await getDb();
    await db.execute(sql`select 1`);
  } catch (error) {
    console.error("[health] database check failed", error);
    database = "error";
  }

  const env = getEnv();

  return NextResponse.json(
    {
      status: database === "ok" ? "ok" : "degraded",
      database,
      version: env.APP_VERSION,
      ai: {
        configured: Boolean(env.DEEPSEEK_API_KEY),
        textModel: env.DEEPSEEK_MODEL,
        visionModel: env.VISION_MODEL,
      },
      time: new Date().toISOString(),
    },
    { status: database === "ok" ? 200 : 503 },
  );
}
