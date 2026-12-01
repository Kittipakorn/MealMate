import { handleLineWebhookRequest } from "@/server/line/webhook-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Primary endpoint: https://mealmate.<domain>/webhook (register this in LINE). */
export const POST = handleLineWebhookRequest;
