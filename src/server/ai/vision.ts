import { z } from "zod";

import type { ChatMessage, ChatProvider } from "./provider";

const itemSchema = z.object({
  foodName: z.string().trim().min(1).max(255),
  portionDescription: z.string().trim().max(255).nullish(),
  calories: z.coerce.number().int().min(0).max(20000),
  protein: z.coerce.number().min(0).max(2000),
  carbohydrates: z.coerce.number().min(0).max(2000),
  fat: z.coerce.number().min(0).max(2000),
  confidence: z.enum(["low", "medium", "high"]).default("medium"),
});

const resultSchema = z.object({
  items: z.array(itemSchema).max(6).default([]),
});

export type VisionItem = z.infer<typeof itemSchema>;

const SYSTEM_PROMPT = [
  "You are a nutrition assistant that reads Thai food photos.",
  "Identify each distinct food or drink visible in the image and estimate the portion.",
  "Estimate calories, protein, carbohydrates, and fat for the portion shown.",
  "Use confidence low when the portion or ingredients are unclear.",
  "If there is no food in the image, return an empty items array.",
].join(" ");

const USER_PROMPT = [
  "อ่านรูปนี้แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่นหรือ markdown",
  'รูปแบบ: {"items":[{"foodName":"ชื่ออาหารภาษาไทย","portionDescription":"ปริมาณ เช่น 1 จาน","calories":450,"protein":18,"carbohydrates":55,"fat":16,"confidence":"low|medium|high"}]}',
  "รวมรายการอาหารที่เห็นไม่เกิน 5 รายการ ถ้าไม่ใช่อาหารให้ตอบ {\"items\":[]}",
  "ตัวเลขต้องเป็น number ไม่ใช่ string และเป็นค่าประมาณสำหรับปริมาณที่เห็น",
].join("\n");

/**
 * Returns the parsed items, an empty array when the model sees no food,
 * or null when the request or JSON parsing failed.
 */
export async function analyzeFoodImage(
  provider: ChatProvider,
  image: { data: Buffer; mimeType: string },
): Promise<VisionItem[] | null> {
  const dataUrl = `data:${image.mimeType};base64,${image.data.toString("base64")}`;
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        { type: "text", text: USER_PROMPT },
        { type: "image_url", image_url: { url: dataUrl, detail: "high" } },
      ],
    },
  ];

  try {
    const completion = await provider.complete(messages, []);
    const parsed = parseJsonObject(completion.content ?? "");
    if (!parsed) {
      console.warn("[vision] model did not return a JSON object");
      return null;
    }

    const validated = resultSchema.safeParse(parsed);
    if (!validated.success) {
      console.warn("[vision] unexpected JSON shape", validated.error.issues[0]?.message);
      return null;
    }

    return validated.data.items.map((item) => ({
      ...item,
      portionDescription: item.portionDescription ?? null,
    }));
  } catch (error) {
    console.error("[vision] analysis failed", error);
    return null;
  }
}

function parseJsonObject(text: string): unknown {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}
