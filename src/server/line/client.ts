import type { Readable } from "node:stream";

import { LineBotClient } from "@line/bot-sdk";

import { getEnv } from "../env";

const TEXT_LIMIT = 5000;

export interface LineClientLike {
  replyText(replyToken: string, text: string): Promise<void>;
  replyFlex(
    replyToken: string,
    altText: string,
    contents: Record<string, unknown>,
  ): Promise<void>;
  pushText(to: string, text: string): Promise<void>;
  getDisplayName(userId: string): Promise<string | null>;
  getMessageContent(messageId: string): Promise<Buffer>;
}

async function readableToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export function createLineClient(): LineClientLike {
  const env = getEnv();
  const client = LineBotClient.fromChannelAccessToken({
    channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN,
  });

  return {
    async replyText(replyToken, text) {
      await client.replyMessage({
        replyToken,
        messages: [{ type: "text", text: text.slice(0, TEXT_LIMIT) }],
      });
    },

    async replyFlex(replyToken, altText, contents) {
      type ReplyRequest = Parameters<typeof client.replyMessage>[0];
      await client.replyMessage({
        replyToken,
        messages: [
          { type: "flex", altText, contents },
        ] as unknown as ReplyRequest["messages"],
      });
    },

    async pushText(to, text) {
      await client.pushMessage({
        to,
        messages: [{ type: "text", text: text.slice(0, TEXT_LIMIT) }],
      });
    },

    async getDisplayName(userId) {
      try {
        const profile = await client.getProfile(userId);
        return profile.displayName ?? null;
      } catch (error) {
        console.warn(`[line] could not fetch profile for ${userId}`, error);
        return null;
      }
    },

    async getMessageContent(messageId) {
      const stream = await client.getMessageContent(messageId);
      return readableToBuffer(stream);
    },
  };
}
