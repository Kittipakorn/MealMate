import { resetEnvCache } from "@/server/env";

Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: "pglite://:memory:",
  SESSION_SECRET: `test-session-secret-${"0".repeat(32)}`,
  DASHBOARD_PASSCODE: "test-passcode",
  SESSION_TTL_HOURS: "1",
  LINE_CHANNEL_SECRET: "test-line-channel-secret",
  LINE_CHANNEL_ACCESS_TOKEN: "test-line-access-token",
  DEEPSEEK_API_KEY: "test-deepseek-key",
  STORAGE_DIR: "./storage",
  IMAGE_RETENTION_DAYS: "30",
});

resetEnvCache();
