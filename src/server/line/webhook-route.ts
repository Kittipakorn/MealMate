import { validateSignature } from "@line/bot-sdk";

import { webhookLimiter } from "../auth/rate-limit";
import { getDb } from "../db/client";
import { getEnv, lineConfigured } from "../env";
import { BodyTooLargeError, clientIp, readBodyWithLimit } from "../http";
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

  if (events.length > 0) {
    const db = await getDb();
    const processed = await handleLineEvents(db, events, {
      client: createLineClient(),
      storageDir: env.STORAGE_DIR,
      maxUploadBytes: env.MAX_UPLOAD_BYTES,
    });
    console.info(`[line] webhook: ${events.length} event(s), ${processed} processed`);
  }

  return new Response(null, { status: 200 });
}
