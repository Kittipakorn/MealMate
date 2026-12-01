import { validateSignature } from "@line/bot-sdk";
import { after } from "next/server";

import { createChatProvider, createVisionProvider } from "../ai/provider";
import { webhookLimiter } from "../auth/rate-limit";
import { getDb } from "../db/client";
import { getEnv, lineAllowedUserIds, lineConfigured } from "../env";
import { BodyTooLargeError, clientIp, readBodyWithLimit } from "../http";
import { filterAllowedLineEvents } from "./access";
import { createLineClient } from "./client";
import { handleLineEvents } from "./handler";
import { WebhookParseError, parseWebhook } from "./webhook";

const MAX_WEBHOOK_BYTES = 1024 * 1024;

/**
 * Shared by the public `/webhook` endpoint (the URL registered with LINE) and
 * the versioned `/api/v1/line/webhook` alias.
 */
export async function handleLineWebhookRequest(request: Request): Promise<Response> {
  if (!lineConfigured()) {
    return Response.json({ detail: "LINE is not configured" }, { status: 503 });
  }

  const ip = clientIp(request);
  if (!webhookLimiter.allow(ip)) {
    return Response.json(
      { detail: "too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(webhookLimiter.retryAfterSeconds(ip)) },
      },
    );
  }

  let rawBody: Buffer;
  try {
    rawBody = await readBodyWithLimit(request, MAX_WEBHOOK_BYTES);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return Response.json({ detail: "payload too large" }, { status: 413 });
    }
    throw error;
  }

  const env = getEnv();
  const signature = request.headers.get("x-line-signature") ?? "";
  if (!validateSignature(rawBody, env.LINE_CHANNEL_SECRET, signature)) {
    console.warn("[line] rejected webhook with invalid signature");
    return Response.json({ detail: "invalid signature" }, { status: 403 });
  }

  let events;
  try {
    events = parseWebhook(rawBody.toString("utf8"));
  } catch (error) {
    if (error instanceof WebhookParseError) {
      return Response.json({ detail: "malformed webhook payload" }, { status: 400 });
    }
    throw error;
  }

  const { allowed: permitted, blocked } = filterAllowedLineEvents(
    events,
    lineAllowedUserIds(),
  );
  if (blocked > 0) {
    console.warn(`[line] ignored ${blocked} event(s) from unlisted users or groups`);
  }

  if (permitted.length > 0) {
    const db = await getDb();
    const run = async () => {
      try {
        const processed = await handleLineEvents(db, permitted, {
          client: createLineClient(),
          storageDir: env.STORAGE_DIR,
          maxUploadBytes: env.MAX_UPLOAD_BYTES,
          ai: createChatProvider(),
          vision: createVisionProvider(),
        });
        console.info(`[line] webhook: ${permitted.length} event(s), ${processed} processed`);
      } catch (error) {
        console.error("[line] failed to process webhook events", error);
      }
    };

    // LINE expects a fast 200. The AI agent can take several seconds, so finish
    // the work after the response; the reply token stays valid for about a minute.
    try {
      after(run);
    } catch {
      await run();
    }
  }

  return new Response(null, { status: 200 });
}
