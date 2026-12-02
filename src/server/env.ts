import { mkdir } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("pglite://./data/pglite"),
  DASHBOARD_PASSCODE: z.string().default(""),
  SESSION_SECRET: z.string().default(""),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(720),
  LINE_CHANNEL_ACCESS_TOKEN: z.string().default(""),
  LINE_CHANNEL_SECRET: z.string().default(""),
  LINE_ALLOWED_USER_IDS: z.string().default(""),
  DEEPSEEK_API_KEY: z.string().default(""),
  DEEPSEEK_BASE_URL: z.string().url().default("https://api.deepseek.com"),
  DEEPSEEK_MODEL: z.string().default("deepseek-flash"),
  VISION_MODEL: z.string().default("deepseek-flash"),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(25000),
  VISION_TIMEOUT_MS: z.coerce.number().int().positive().default(45000),
  STORAGE_DIR: z.string().default("./storage"),
  IMAGE_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  APP_VERSION: z.string().default("0.4.1"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached === null) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
    }
    cached = parsed.data;
  }
  return cached;
}

/** Tests change process.env between files; production never calls this. */
export function resetEnvCache(): void {
  cached = null;
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === "production";
}

export function lineConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.LINE_CHANNEL_ACCESS_TOKEN && env.LINE_CHANNEL_SECRET);
}

/** LINE user ids allowed to talk to the bot. Empty means "no allowlist". */
export function lineAllowedUserIds(): Set<string> {
  return new Set(
    getEnv()
      .LINE_ALLOWED_USER_IDS.split(/[\s,]+/)
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

export function aiConfigured(): boolean {
  return Boolean(getEnv().DEEPSEEK_API_KEY);
}

export function storageRoot(): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), getEnv().STORAGE_DIR);
}

export async function assertStartupConfig(): Promise<void> {
  const env = getEnv();

  if (env.NODE_ENV === "production") {
    const problems: string[] = [];
    if (env.DASHBOARD_PASSCODE.length < 12) {
      problems.push("DASHBOARD_PASSCODE must be at least 12 characters");
    }
    if (env.SESSION_SECRET.length < 32) {
      problems.push("SESSION_SECRET must be at least 32 characters");
    }
    if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL)) {
      problems.push("DATABASE_URL must point at PostgreSQL in production");
    }
    if (problems.length > 0) {
      throw new Error(
        `Invalid production configuration:\n  - ${problems.join("\n  - ")}`,
      );
    }
  }

  if (!lineConfigured()) {
    console.warn(
      "[mealmate] LINE credentials are missing — /api/v1/line/webhook will return 503",
    );
  } else if (lineAllowedUserIds().size === 0) {
    console.warn(
      "[mealmate] LINE_ALLOWED_USER_IDS is empty — any LINE user who adds the bot can use it",
    );
  }

  if (!aiConfigured()) {
    console.warn(
      "[mealmate] DEEPSEEK_API_KEY is missing — LINE text messages use static replies",
    );
  } else {
    console.info(
      `[mealmate] AI models — text: ${env.DEEPSEEK_MODEL}, vision: ${env.VISION_MODEL} (${env.DEEPSEEK_BASE_URL})`,
    );
  }

  await mkdir(path.join(storageRoot(), "food-images"), { recursive: true });
}
