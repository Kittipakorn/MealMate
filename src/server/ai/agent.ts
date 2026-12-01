import { desc, eq } from "drizzle-orm";

import { bangkokDateTimeInput } from "@/lib/date";

import type { DbExecutor } from "../db/client";
import { messages } from "../db/schema";
import type { User } from "../db/schema";
import type { ChatMessage, ChatProvider } from "./provider";
import { executeTool, toolSpecs } from "./tools";

const MAX_TOOL_ROUNDS = 4;
const MAX_HISTORY = 16;
const MAX_REPLY_LENGTH = 4500;

export const AGENT_FALLBACK =
  "ขอโทษครับ ผมประมวลผลข้อความนี้ไม่สำเร็จ\nลองพิมพ์ใหม่อีกครั้ง หรือบอกชื่ออาหารกับปริมาณให้ชัดขึ้นก็ได้ครับ";

export async function runFoodAgent(options: {
  db: DbExecutor;
  user: User;
  conversationId: string;
  provider: ChatProvider;
}): Promise<string> {
  const history = await loadHistory(options.db, options.conversationId);
  const conversation: ChatMessage[] = [
    { role: "system", content: systemPrompt(options.user) },
    ...history,
  ];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const completion = await options.provider.complete(conversation, toolSpecs);

    if (completion.toolCalls.length === 0) {
      return finalText(completion.content);
    }

    conversation.push({
      role: "assistant",
      content: completion.content,
      tool_calls: completion.toolCalls,
    });

    for (const call of completion.toolCalls) {
      const result = await executeTool(
        options.db,
        options.user,
        call.function.name,
        call.function.arguments,
      );
      conversation.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  return AGENT_FALLBACK;
}

async function loadHistory(db: DbExecutor, conversationId: string): Promise<ChatMessage[]> {
  const rows = await db
    .select({ role: messages.role, content: messages.content })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(MAX_HISTORY);

  return rows
    .reverse()
    .filter((row) => row.role === "user" || row.role === "assistant")
    .map((row) => ({
      role: row.role as "user" | "assistant",
      content: row.content,
    }));
}

function finalText(content: string | null): string {
  const trimmed = content?.trim();
  if (!trimmed) {
    return AGENT_FALLBACK;
  }
  return trimmed.length > MAX_REPLY_LENGTH ? `${trimmed.slice(0, MAX_REPLY_LENGTH)}…` : trimmed;
}

function systemPrompt(user: User): string {
  return [
    "คุณคือ \"มีลเมต\" ผู้ช่วยโภชนาการประจำบ้าน ตอบเป็นภาษาไทยเท่านั้น",
    `ตอนนี้คือ ${bangkokDateTimeInput()} (เวลาไทย)`,
    `ผู้ใช้ที่กำลังคุยคือ ${user.displayName ?? "สมาชิกในบ้าน"}`,
    "",
    "หน้าที่:",
    "- ช่วยบันทึกอาหาร ประมาณแคลอรี่และสารอาหารจากข้อความของผู้ใช้",
    "- ตั้งเป้าหมายโภชนาการและบันทึกน้ำหนักให้ผู้ใช้",
    "- สรุปยอดที่กินไปแล้วและแคลอรี่ที่เหลือเมื่อถูกถาม",
    "",
    "กติกา:",
    "- ต้องเรียก tool ทุกครั้งที่ต้องอ่านหรือเขียนข้อมูล ห้ามบอกว่าบันทึกแล้วถ้ายังไม่ได้เรียก log_food",
    "- ถ้าข้อมูลไม่พอ (เช่น ไม่รู้ปริมาณ) ให้ถามสั้น ๆ หนึ่งคำถามก่อนบันทึก",
    "- ประมาณอาหารไทยด้วยความรู้ทั่วไป ระบุชัดว่าเป็นค่าประมาณ และใส่ confidence ต่ำถ้าไม่แน่ใจ",
    "- ก่อนลบอาหาร ต้องเรียก search_food_logs เพื่อดูรายการ แล้วถามยืนยันก่อน ห้ามเรียก delete_food_log ในเทิร์นเดียวกับที่ผู้ใช้ขอ",
    "- ใช้ id จากผลลัพธ์ tool เท่านั้น ห้ามเดา id",
    "- ตอบสั้น กระชับ เหมาะกับ LINE ไม่เกิน 6-8 บรรทัด ไม่ใช้ตาราง markdown",
    "- ถ้า tool ตอบ error ให้ขอโทษและบอกผู้ใช้สั้น ๆ ว่าลองใหม่อีกครั้ง",
  ].join("\n");
}
