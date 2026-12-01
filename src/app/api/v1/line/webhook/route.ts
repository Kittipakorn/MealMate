import { handleLineWebhookRequest } from "@/server/line/webhook-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Versioned alias of /webhook. */
export const POST = handleLineWebhookRequest;
