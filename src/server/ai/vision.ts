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
  basis: z.string().trim().max(300).nullish(),
});

const resultSchema = z.object({
  items: z.array(itemSchema).max(6).default([]),
});

export type VisionItem = z.infer<typeof itemSchema>;

const SYSTEM_PROMPT = [
  "You are a nutrition assistant that reads Thai food photos.",
  "Identify each distinct food or drink visible in the image and estimate the portion.",
  "For packaged products, read the ingredient list (ส่วนประกอบ) and any nutrition table before deciding what the product is.",
  "The front label/flavour name can be misleading: for example 'ซอสพริก' may be a sausage flavour, not a sauce. Use meat percentages and additives such as INS 451, 450, 316 and 250 to recognise sausages, ham, or processed meat.",
  "If a nutrition label (ตารางโภชนาการ) is visible, read the values per serving and use them instead of guessing.",
  "If the nutrition label is covered by a sticker, do not invent values; say so in basis and use confidence low.",
  "If a packaged product name or brand is visible, include the full product name.",
  "Estimate calories, protein, carbohydrates, and fat for the portion shown.",
  "Use confidence low when the portion or ingredients are unclear.",
  "If there is no food in the image, return an empty items array.",
].join(" ");

const USER_PROMPT = [
  "อ่านรูปนี้แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่นหรือ markdown",
  'รูปแบบ: {"items":[{"foodName":"ชื่ออาหารหรือสินค้า","portionDescription":"ปริมาณ เช่น 1 จาน/1 ซอง","calories":450,"protein":18,"carbohydrates":55,"fat":16,"confidence":"low|medium|high","basis":"หลักฐานสั้น ๆ ที่ใช้ระบุ เช่น อ่านส่วนประกอบ: เนื้อไก่ 67%, มี INS 451/450"}]}',
  "ถ้าเห็นส่วนประกอบหรือฉลากหลังซอง ให้อ่านและใช้ระบุชนิดอาหารก่อน อย่าดูแค่คำโฆษณาหน้าซอง",
  "ถ้าเห็นฉลากโภชนาการ ให้อ่านค่าต่อหนึ่งหน่วยบริโภคและใช้ค่านั้น",
  "ถ้าฉลากโภชนาการถูกบังหรืออ่านไม่ได้ ให้ใส่ basis ว่าถูกบัง และใช้ confidence low",
  "ถ้าเป็นสินค้าบรรจุภัณฑ์ ให้ใส่ชื่อสินค้าและแบรนด์ให้ครบตามที่เห็น",
  "รวมรายการอาหารที่เห็นไม่เกิน 5 รายการ ถ้าไม่ใช่อาหารให้ตอบ {\"items\":[]}",
  "ตัวเลขต้องเป็น number ไม่ใช่ string และเป็นค่าประมาณสำหรับปริมาณที่เห็น",
].join("\n");

/**
 * Returns the parsed items, an empty array when the model sees no food,
 * or null when the request or JSON parsing failed.
 */
export async function analyzeFoodImage(
  provider: ChatProvider,
  image: { data: Buffer; mimeType: string; detail?: "low" | "high" },
): Promise<VisionItem[] | null> {
  const dataUrl = `data:${image.mimeType};base64,${image.data.toString("base64")}`;
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        { type: "text", text: USER_PROMPT },
        {
          type: "image_url",
          image_url: { url: dataUrl, detail: image.detail ?? "high" },
        },
      ],
    },
  ];

  try {
    let completion = await provider.complete(messages, []);
    let parsed = parseJsonObject(completion.content ?? "");

    if (!parsed) {
      console.warn(
        "[vision] model did not return JSON, retrying once:",
        (completion.content ?? "").slice(0, 300),
      );
      completion = await provider.complete(
        [
          ...messages,
          { role: "assistant", content: completion.content ?? "" },
          { role: "user", content: "ตอบเป็น JSON object ตามรูปแบบเดิมเท่านั้น ห้ามมีข้อความอื่น และให้ basis สั้นไม่เกิน 60 ตัวอักษร" },
        ],
        [],
      );
      parsed = parseJsonObject(completion.content ?? "");
    }

    if (!parsed) {
      console.warn("[vision] model still did not return a JSON object");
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
      basis: item.basis ?? null,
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
