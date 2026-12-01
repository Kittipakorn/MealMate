import { createHash } from "node:crypto";

import { z } from "zod";

export class WebhookParseError extends Error {}

const sourceSchema = z.object({
  type: z.string(),
  userId: z.string().optional(),
});

const messageSchema = z.object({
  id: z.string(),
  type: z.string(),
  text: z.string().optional(),
});

const eventSchema = z.object({
  type: z.string(),
  webhookEventId: z.string().optional(),
  replyToken: z.string().optional(),
  source: sourceSchema.optional(),
  message: messageSchema.optional(),
  timestamp: z.number().optional(),
});

const payloadSchema = z.object({
  events: z.array(eventSchema),
});

export type ParsedLineEvent = z.infer<typeof eventSchema>;

export function parseWebhook(rawBody: string): ParsedLineEvent[] {
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new WebhookParseError("body is not valid JSON");
  }

  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) {
    throw new WebhookParseError("payload has no valid events array");
  }
  return parsed.data.events;
}

export function eventDedupeKey(event: ParsedLineEvent): string {
  if (event.webhookEventId) {
    return event.webhookEventId;
  }
  const digest = createHash("sha256")
    .update(JSON.stringify(event))
    .digest("hex");
  return `sha256:${digest}`;
}
