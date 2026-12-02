import { desc, eq } from "drizzle-orm";

import { bangkokDateTimeInput } from "@/lib/date";

import type { DbExecutor } from "../db/client";
import { messages } from "../db/schema";
import type { User } from "../db/schema";
import type { ChatMessage, ChatProvider } from "./provider";
import { formatForLine } from "./format";
import { executeTool, toolSpecs, type DailySummaryResult } from "./tools";

const MAX_TOOL_ROUNDS = 4;
const MAX_HISTORY = 16;
const MAX_REPLY_LENGTH = 4500;

export const AGENT_FALLBACK =
  "ขอโทษครับ ผมประมวลผลข้อความนี้ไม่สำเร็จ\nลองพิมพ์ใหม่อีกครั้ง หรือบอกชื่ออาหารกับปริมาณให้ชัดขึ้นก็ได้ครับ";

export type AgentResult = {
  text: string;
  summary?: DailySummaryResult;
};

export async function runFoodAgent(options: {
  db: DbExecutor;
  user: User;
  conversationId: string;
  provider: ChatProvider;
}): Promise<AgentResult> {
  const history = await loadHistory(options.db, options.conversationId);
  const conversation: ChatMessage[] = [
    { role: "system", content: systemPrompt(options.user) },
    ...history,
  ];
  let summary: DailySummaryResult | undefined;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const completion = await options.provider.complete(conversation, toolSpecs);

    if (completion.toolCalls.length === 0) {
      return { text: finalText(completion.content), summary };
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
      if (call.function.name === "get_daily_summary" && result.ok === true) {
        summary = result as unknown as DailySummaryResult;
      }
      conversation.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  return { text: AGENT_FALLBACK, summary };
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
  const formatted = formatForLine(content ?? "");
  if (!formatted) {
    return AGENT_FALLBACK;
  }
  return formatted.length > MAX_REPLY_LENGTH
    ? `${formatted.slice(0, MAX_REPLY_LENGTH)}…`
    : formatted;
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
    "- เมื่อผู้ใช้ขอสรุปวันนี้หรือถามยอดที่กินไป ให้เรียก get_daily_summary ก่อนตอบเสมอ",
    "- ถ้าผู้ใช้บอกชื่อสินค้า/แบรนด์ หรือให้บาร์โค้ด ให้เรียก lookup_product_nutrition ก่อนประมาณ",
    "- ถ้าไม่แน่ใจเรื่องโภชนาการหรือข้อมูลอาหาร ให้ค้นเว็บด้วย lookup_product_nutrition ได้ โดยใส่ชื่อแบรนด์และคำว่าโภชนาการใน query",
    "- ถ้าพบข้อมูล ให้ใช้ค่าต่อหน่วยบริโภคหรือต่อ 100 กรัมจากผลค้นหา คำนวณตามปริมาณจริง และอ้างอิงชื่อเว็บหรือ URL สั้น ๆ",
    "- ถ้าไม่พบสินค้า ให้ประมาณอย่างสมเหตุสมผล ใส่ confidence low และบอกชัดว่าเป็นค่าประมาณ",
    "- รูปอาหารและฉลากที่ผู้ใช้ส่งมาจะถูกระบบวิเคราะห์อัตโนมัติแยกต่างหาก คุณจะไม่เห็นรูปในบทสนทนา ห้ามบอกว่าดูรูปไม่ได้หรือไม่มี tool ดูรูป ให้ขอให้ผู้ใช้ส่งรูปอีกครั้ง หรือถามชื่อสินค้าและปริมาณแทน",
    "- ตอบสั้น กระชับ เหมาะกับ LINE ไม่เกิน 12 บรรทัด",
    "- ถ้า tool ตอบ error ให้ขอโทษและบอกผู้ใช้สั้น ๆ ว่าลองใหม่อีกครั้ง",
    "",
    "รูปแบบข้อความ (สำคัญมาก เพราะ LINE แสดง markdown/ตารางไม่ได้):",
    "- ใช้ข้อความธรรมดาเท่านั้น ห้ามใช้ ** __ # ตาราง | หรือ LaTeX",
    "- อาหารแต่ละรายการขึ้นบรรทัดใหม่ ขึ้นต้นด้วย \"• \"",
    "- เว้นบรรทัดว่างระหว่างกลุ่ม: รายการอาหาร / ยอดรวม / เป้าหมาย",
    "- ใส่ emoji นำหัวข้อได้เล็กน้อย เช่น 🍽️ 🎯 ไม่ต้องใส่ทุกบรรทัด",
    "- ตัวอย่างการสรุปวันนี้:",
    "สรุปวันนี้ครับ 🍽️ (3 รายการ)",
    "",
    "• แซนวิชแฮมชีส — 230 kcal",
    "• ข้าวลาบหมู-หมูย่าง — 390 kcal",
    "• น้ำวิตามินซีองุ่นมัสแคท — 80 kcal",
    "",
    "รวม 700 kcal",
    "โปรตีน 22 ก. · คาร์บ 109 ก. · ไขมัน 18 ก.",
    "",
    "เป้าหมาย 2,300 kcal — เหลืออีก 1,600 kcal",
    "โปรตีนยังน้อย (เป้า 95 ก.) ควรเพิ่มมื้อโปรตีนอีกครับ 🍳",
  ].join("\n");
}
