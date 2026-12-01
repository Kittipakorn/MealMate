import { and, eq } from "drizzle-orm";

import type { Database, DbTransaction } from "../db/client";
import {
  conversations,
  messages,
  processedEvents,
  users,
  type Conversation,
  type User,
} from "../db/schema";
import {
  ImageTooLargeError,
  StorageError,
  UnsupportedImageTypeError,
  saveLineImage,
} from "../storage/images";
import { AGENT_FALLBACK, runFoodAgent } from "../ai/agent";
import type { ChatProvider } from "../ai/provider";
import type { LineClientLike } from "./client";
import * as copy from "./messages";
import { eventDedupeKey, type ParsedLineEvent } from "./webhook";

export type LineHandlerDeps = {
  client: LineClientLike;
  storageDir: string;
  maxUploadBytes: number;
  ai?: ChatProvider | null;
};

type Reply = { token: string; text: string };

type EventOutcome =
  | { handled: false }
  | { handled: true; reply: Reply | null };

/**
 * Process LINE webhook events. Each event is claimed in processed_events inside
 * the same transaction as the rest of its writes, so a duplicate delivery is a
 * no-op and a failed event leaves no claim behind (LINE can retry safely).
 */
export async function handleLineEvents(
  db: Database,
  events: ParsedLineEvent[],
  deps: LineHandlerDeps,
): Promise<number> {
  let processed = 0;

  for (const event of events) {
    const eventId = eventDedupeKey(event);

    let outcome: EventOutcome;
    try {
      outcome = await db.transaction(async (tx) => {
        const claimed = await tx
          .insert(processedEvents)
          .values({ eventId })
          .onConflictDoNothing()
          .returning({ id: processedEvents.id });

        if (claimed.length === 0) {
          return { handled: false } satisfies EventOutcome;
        }

        const reply = await processEvent(tx, event, deps);
        return { handled: true, reply } satisfies EventOutcome;
      });
    } catch (error) {
      console.error(`[line] failed to process event ${eventId}`, error);
      continue;
    }

    if (!outcome.handled) {
      console.info(`[line] skipped duplicate event ${eventId}`);
      continue;
    }

    processed += 1;

    if (outcome.reply) {
      try {
        await deps.client.replyText(outcome.reply.token, outcome.reply.text);
      } catch (error) {
        // Conversation state is already committed; a failed reply must not make
        // LINE redeliver and duplicate the log.
        console.error(`[line] failed to send reply for ${eventId}`, error);
      }
    }
  }

  return processed;
}

async function processEvent(
  tx: DbTransaction,
  event: ParsedLineEvent,
  deps: LineHandlerDeps,
): Promise<Reply | null> {
  if (event.type === "follow") {
    return handleFollow(tx, event, deps);
  }
  if (event.type === "message") {
    return handleMessage(tx, event, deps);
  }
  return null;
}

async function handleFollow(
  tx: DbTransaction,
  event: ParsedLineEvent,
  deps: LineHandlerDeps,
): Promise<Reply | null> {
  const context = await userContext(tx, event, deps.client);
  if (!context) {
    return null;
  }

  await addMessage(tx, context.conversation.id, "assistant", copy.WELCOME);
  return replyFor(event, copy.WELCOME);
}

async function handleMessage(
  tx: DbTransaction,
  event: ParsedLineEvent,
  deps: LineHandlerDeps,
): Promise<Reply | null> {
  const message = event.message;
  if (!message) {
    return null;
  }

  const context = await userContext(tx, event, deps.client);
  if (!context) {
    return null;
  }
  const { user, conversation } = context;

  if (message.type === "text") {
    const text = message.text?.trim();
    if (!text) {
      return null;
    }
    await addMessage(tx, conversation.id, "user", text);

    if (deps.ai) {
      try {
        const replyText = await runFoodAgent({
          db: tx,
          user,
          conversationId: conversation.id,
          provider: deps.ai,
        });
        await addMessage(tx, conversation.id, "assistant", replyText);
        return replyFor(event, replyText);
      } catch (error) {
        console.error("[line] AI agent failed", error);
        await addMessage(tx, conversation.id, "assistant", AGENT_FALLBACK);
        return replyFor(event, AGENT_FALLBACK);
      }
    }

    await addMessage(tx, conversation.id, "assistant", copy.PHASE_THREE_TEXT_REPLY);
    return replyFor(event, copy.PHASE_THREE_TEXT_REPLY);
  }

  if (message.type === "image") {
    return handleImage(tx, event, user, conversation, message.id, deps);
  }

  await addMessage(tx, conversation.id, "user", `[${message.type}]`);
  await addMessage(tx, conversation.id, "assistant", copy.UNSUPPORTED_MESSAGE);
  return replyFor(event, copy.UNSUPPORTED_MESSAGE);
}

async function handleImage(
  tx: DbTransaction,
  event: ParsedLineEvent,
  user: User,
  conversation: Conversation,
  messageId: string,
  deps: LineHandlerDeps,
): Promise<Reply | null> {
  await addMessage(tx, conversation.id, "user", copy.IMAGE_PLACEHOLDER);

  let replyText: string;
  try {
    const data = await deps.client.getMessageContent(messageId);
    const relativePath = await saveLineImage({
      storageDir: deps.storageDir,
      userId: user.id,
      messageId,
      data,
      maxBytes: deps.maxUploadBytes,
    });
    console.info(`[line] stored image ${relativePath} for user ${user.id}`);
    replyText = copy.IMAGE_RECEIVED;
  } catch (error) {
    if (error instanceof UnsupportedImageTypeError || error instanceof ImageTooLargeError) {
      console.warn(`[line] rejected image ${messageId}: ${error.message}`);
      replyText = copy.IMAGE_UNSUPPORTED;
    } else if (error instanceof StorageError) {
      console.error(`[line] could not store image ${messageId}`, error);
      replyText = copy.IMAGE_UNSUPPORTED;
    } else {
      console.error(`[line] could not download image ${messageId}`, error);
      replyText = copy.IMAGE_DOWNLOAD_FAILED;
    }
  }

  await addMessage(tx, conversation.id, "assistant", replyText);
  return replyFor(event, replyText);
}

async function userContext(
  tx: DbTransaction,
  event: ParsedLineEvent,
  client: LineClientLike,
): Promise<{ user: User; conversation: Conversation } | null> {
  const lineUserId = event.source?.userId;
  if (!lineUserId) {
    console.warn("[line] event has no user id");
    return null;
  }

  const user = await ensureUser(tx, lineUserId, client);
  const conversation = await ensureConversation(tx, user.id);
  return { user, conversation };
}

async function ensureUser(
  tx: DbTransaction,
  lineUserId: string,
  client: LineClientLike,
): Promise<User> {
  const [existing] = await tx
    .select()
    .from(users)
    .where(eq(users.lineUserId, lineUserId))
    .limit(1);

  if (existing) {
    if (!existing.displayName) {
      const displayName = await client.getDisplayName(lineUserId);
      if (displayName) {
        const [updated] = await tx
          .update(users)
          .set({ displayName, updatedAt: new Date() })
          .where(eq(users.id, existing.id))
          .returning();
        return updated ?? existing;
      }
    }
    return existing;
  }

  const displayName = await client.getDisplayName(lineUserId);
  const [created] = await tx
    .insert(users)
    .values({ lineUserId, displayName })
    .onConflictDoNothing()
    .returning();

  if (created) {
    return created;
  }

  const [raced] = await tx
    .select()
    .from(users)
    .where(eq(users.lineUserId, lineUserId))
    .limit(1);
  if (!raced) {
    throw new Error("user upsert failed");
  }
  return raced;
}

async function ensureConversation(
  tx: DbTransaction,
  userId: string,
): Promise<Conversation> {
  const [existing] = await tx
    .select()
    .from(conversations)
    .where(and(eq(conversations.userId, userId), eq(conversations.channel, "line")))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await tx
    .insert(conversations)
    .values({ userId, channel: "line" })
    .onConflictDoNothing()
    .returning();

  if (created) {
    return created;
  }

  const [raced] = await tx
    .select()
    .from(conversations)
    .where(and(eq(conversations.userId, userId), eq(conversations.channel, "line")))
    .limit(1);
  if (!raced) {
    throw new Error("conversation upsert failed");
  }
  return raced;
}

async function addMessage(
  tx: DbTransaction,
  conversationId: string,
  role: "user" | "assistant" | "system" | "tool",
  content: string,
): Promise<void> {
  await tx.insert(messages).values({ conversationId, role, content });
}

function replyFor(event: ParsedLineEvent, text: string): Reply | null {
  if (!event.replyToken) {
    return null;
  }
  return { token: event.replyToken, text };
}
