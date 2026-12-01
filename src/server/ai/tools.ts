import { z } from "zod";

import { addDays, bangkokDateTimeInput, parseBangkokDateTime, startOfBangkokDay } from "@/lib/date";

import type { DbExecutor } from "../db/client";
import type { User } from "../db/schema";
import {
  addWeight,
  listWeights,
} from "../weight";
import {
  listFoodLogs,
  createFoodLog,
  dailyTotals,
  softDeleteFoodLog,
  updateFoodLog,
} from "../food-logs";
import { createGoal, getCurrentGoal } from "../goals";
import { confidenceLevels, mealTypes } from "../validation";
import { searchWeb } from "./search";
import type { ToolSpec } from "./provider";

const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);
const confidenceSchema = z.enum(["low", "medium", "high"]);

const toolSchemas = {
  search_food_logs: z.object({
    from: z.string().optional(),
    to: z.string().optional(),
    limit: z.number().int().min(1).max(50).optional(),
  }),
  log_food: z.object({
    foodName: z.string().min(1).max(255),
    portionDescription: z.string().max(255).optional(),
    calories: z.number().min(0).max(20000),
    protein: z.number().min(0).max(2000),
    carbohydrates: z.number().min(0).max(2000),
    fat: z.number().min(0).max(2000),
    mealType: mealTypeSchema,
    eatenAt: z.string().optional(),
    confidence: confidenceSchema.optional(),
  }),
  update_food_log: z.object({
    id: z.string().uuid(),
    foodName: z.string().min(1).max(255).optional(),
    portionDescription: z.string().max(255).optional(),
    calories: z.number().min(0).max(20000).optional(),
    protein: z.number().min(0).max(2000).optional(),
    carbohydrates: z.number().min(0).max(2000).optional(),
    fat: z.number().min(0).max(2000).optional(),
    mealType: mealTypeSchema.optional(),
    eatenAt: z.string().optional(),
  }),
  delete_food_log: z.object({ id: z.string().uuid() }),
  set_goal: z.object({
    dailyCalories: z.number().int().min(500).max(20000),
    protein: z.number().min(0).max(2000),
    carbohydrates: z.number().min(0).max(2000),
    fat: z.number().min(0).max(2000),
    targetWeight: z.number().min(20).max(400).optional(),
  }),
  log_weight: z.object({
    weight: z.number().min(20).max(400),
    recordedAt: z.string().optional(),
  }),
  get_daily_summary: z.object({ date: z.string().optional() }),
  get_weight_history: z.object({ days: z.number().int().min(1).max(90).optional() }),
  lookup_product_nutrition: z
    .object({
      query: z.string().min(1).max(128).optional(),
      barcode: z.string().regex(/^\d{8,14}$/).optional(),
    })
    .refine((value) => Boolean(value.query || value.barcode), {
      message: "query or barcode is required",
    }),
};

export type ToolName = keyof typeof toolSchemas;

export const toolSpecs: ToolSpec[] = [
  {
    type: "function",
    function: {
      name: "search_food_logs",
      description:
        "List the user's food log entries in a time range. Use before updating or deleting, and when the user asks what they ate. Defaults to today in Bangkok time.",
      parameters: {
        type: "object",
        properties: {
          from: { type: "string", description: "ISO datetime or YYYY-MM-DD (Bangkok). Optional." },
          to: { type: "string", description: "ISO datetime or YYYY-MM-DD (Bangkok). Optional." },
          limit: { type: "integer", minimum: 1, maximum: 50 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_food",
      description:
        "Save one food entry with estimated nutrition. Call only when you have enough detail; otherwise ask a short clarifying question first.",
      parameters: {
        type: "object",
        properties: {
          foodName: { type: "string" },
          portionDescription: { type: "string" },
          calories: { type: "integer", minimum: 0, maximum: 20000 },
          protein: { type: "number", minimum: 0 },
          carbohydrates: { type: "number", minimum: 0 },
          fat: { type: "number", minimum: 0 },
          mealType: { type: "string", enum: [...mealTypes] },
          eatenAt: {
            type: "string",
            description: "ISO datetime or YYYY-MM-DDTHH:mm in Bangkok. Defaults to now.",
          },
          confidence: { type: "string", enum: [...confidenceLevels] },
        },
        required: [
          "foodName",
          "calories",
          "protein",
          "carbohydrates",
          "fat",
          "mealType",
        ],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_food_log",
      description:
        "Edit an existing food entry. Search first to get the id. Only the provided fields change.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Food log id from search_food_logs" },
          foodName: { type: "string" },
          portionDescription: { type: "string" },
          calories: { type: "integer", minimum: 0, maximum: 20000 },
          protein: { type: "number", minimum: 0 },
          carbohydrates: { type: "number", minimum: 0 },
          fat: { type: "number", minimum: 0 },
          mealType: { type: "string", enum: [...mealTypes] },
          eatenAt: { type: "string" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_food_log",
      description:
        "Soft-delete a food entry. Never call this in the same turn as the delete request: first search, show the entry, and ask the user to confirm. Call only after an explicit yes.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Food log id from search_food_logs" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_goal",
      description:
        "Create a new daily nutrition goal version for the user. The latest goal takes effect immediately.",
      parameters: {
        type: "object",
        properties: {
          dailyCalories: { type: "integer", minimum: 500, maximum: 20000 },
          protein: { type: "number", minimum: 0 },
          carbohydrates: { type: "number", minimum: 0 },
          fat: { type: "number", minimum: 0 },
          targetWeight: { type: "number", minimum: 20, maximum: 400 },
        },
        required: ["dailyCalories", "protein", "carbohydrates", "fat"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_weight",
      description: "Record the user's body weight in kilograms. Defaults to now.",
      parameters: {
        type: "object",
        properties: {
          weight: { type: "number", minimum: 20, maximum: 400 },
          recordedAt: { type: "string", description: "ISO datetime or YYYY-MM-DD (Bangkok)." },
        },
        required: ["weight"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_daily_summary",
      description:
        "Totals, goal progress, and entries for one Bangkok day (defaults to today).",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string", description: "YYYY-MM-DD in Bangkok. Optional." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_weight_history",
      description: "Recent weight entries and the change across them.",
      parameters: {
        type: "object",
        properties: { days: { type: "integer", minimum: 1, maximum: 90 } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_product_nutrition",
      description:
        "Search the live web with DeepSeek Search for a packaged product, barcode, nutrition facts, or any food question you cannot answer confidently. Use this before estimating when the user names a specific product/brand, sends a barcode, or asks about values you are not sure of. Results include titles, URLs, summaries and page excerpts.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "Search query (max 128 chars), e.g. 'โภชนาการ แลคตาซอย นมถั่วเหลือง'. Optional when barcode is provided.",
          },
          barcode: {
            type: "string",
            description: "EAN/UPC barcode digits (8-14). Optional.",
          },
        },
      },
    },
  },
];

export type ToolResult = Record<string, unknown>;

export type DailySummaryResult = {
  ok: true;
  date: string;
  totals: {
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    entries: number;
  };
  entries: Array<{
    id: string;
    foodName: string;
    calories: number;
    mealType: string;
    eatenAt: string;
  }>;
  goal: {
    dailyCalories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    targetWeight: number | null;
  } | null;
  localTime: string;
};

export async function executeTool(
  db: DbExecutor,
  user: User,
  name: string,
  rawArguments: string,
): Promise<ToolResult> {
  const schema = toolSchemas[name as ToolName];
  if (!schema) {
    return { ok: false, error: `unknown tool: ${name}` };
  }

  let args: unknown;
  try {
    args = JSON.parse(rawArguments || "{}");
  } catch {
    return { ok: false, error: "arguments are not valid JSON" };
  }

  const parsed = schema.safeParse(args);
  if (!parsed.success) {
    return {
      ok: false,
      error: `invalid arguments: ${parsed.error.issues[0]?.message ?? "unknown"}`,
    };
  }

  try {
    return await runTool(db, user, name as ToolName, parsed.data);
  } catch (error) {
    console.error(`[ai] tool ${name} failed`, error);
    return { ok: false, error: "tool execution failed" };
  }
}

async function runTool(
  db: DbExecutor,
  user: User,
  name: ToolName,
  args: z.infer<(typeof toolSchemas)[ToolName]>,
): Promise<ToolResult> {
  switch (name) {
    case "search_food_logs": {
      const input = args as z.infer<typeof toolSchemas.search_food_logs>;
      const from = input.from ? parseBangkokDateTime(input.from) : startOfBangkokDay();
      const to = input.to ? parseBangkokDateTime(input.to) : addDays(startOfBangkokDay(), 1);
      if (!from || !to) {
        return { ok: false, error: "invalid date" };
      }
      const rows = await listFoodLogs(db, {
        userId: user.id,
        from,
        to: to > from ? to : addDays(from, 1),
        limit: input.limit ?? 20,
      });
      return {
        ok: true,
        entries: rows.map((row) => ({
          id: row.id,
          foodName: row.foodName,
          portion: row.portionDescription,
          calories: row.calories,
          protein: row.protein,
          carbohydrates: row.carbohydrates,
          fat: row.fat,
          mealType: row.mealType,
          eatenAt: row.eatenAt.toISOString(),
        })),
      };
    }

    case "log_food": {
      const input = args as z.infer<typeof toolSchemas.log_food>;
      const eatenAt = input.eatenAt ? parseBangkokDateTime(input.eatenAt) : new Date();
      if (!eatenAt) {
        return { ok: false, error: "invalid eatenAt" };
      }
      const row = await createFoodLog(db, {
        userId: user.id,
        foodName: input.foodName,
        portionDescription: input.portionDescription,
        calories: input.calories,
        protein: input.protein,
        carbohydrates: input.carbohydrates,
        fat: input.fat,
        mealType: input.mealType,
        confidence: input.confidence,
        eatenAt,
        createdBy: "line",
      });
      return {
        ok: true,
        entry: {
          id: row.id,
          foodName: row.foodName,
          calories: row.calories,
          protein: row.protein,
          carbohydrates: row.carbohydrates,
          fat: row.fat,
          mealType: row.mealType,
          eatenAt: row.eatenAt.toISOString(),
        },
      };
    }

    case "update_food_log": {
      const input = args as z.infer<typeof toolSchemas.update_food_log>;
      const eatenAt = input.eatenAt ? parseBangkokDateTime(input.eatenAt) : undefined;
      if (input.eatenAt && !eatenAt) {
        return { ok: false, error: "invalid eatenAt" };
      }
      const row = await updateFoodLog(db, {
        id: input.id,
        userId: user.id,
        updatedBy: "line",
        fields: {
          ...(input.foodName !== undefined ? { foodName: input.foodName } : {}),
          ...(input.portionDescription !== undefined
            ? { portionDescription: input.portionDescription }
            : {}),
          ...(input.calories !== undefined ? { calories: input.calories } : {}),
          ...(input.protein !== undefined ? { protein: input.protein } : {}),
          ...(input.carbohydrates !== undefined
            ? { carbohydrates: input.carbohydrates }
            : {}),
          ...(input.fat !== undefined ? { fat: input.fat } : {}),
          ...(input.mealType !== undefined ? { mealType: input.mealType } : {}),
          ...(eatenAt ? { eatenAt } : {}),
        },
      });
      if (!row) {
        return { ok: false, error: "food entry not found" };
      }
      return {
        ok: true,
        entry: {
          id: row.id,
          foodName: row.foodName,
          calories: row.calories,
          protein: row.protein,
          carbohydrates: row.carbohydrates,
          fat: row.fat,
          eatenAt: row.eatenAt.toISOString(),
        },
      };
    }

    case "delete_food_log": {
      const input = args as z.infer<typeof toolSchemas.delete_food_log>;
      const deleted = await softDeleteFoodLog(db, {
        id: input.id,
        userId: user.id,
        updatedBy: "line",
      });
      return deleted ? { ok: true } : { ok: false, error: "food entry not found" };
    }

    case "set_goal": {
      const input = args as z.infer<typeof toolSchemas.set_goal>;
      const row = await createGoal(db, {
        userId: user.id,
        dailyCalories: input.dailyCalories,
        protein: input.protein,
        carbohydrates: input.carbohydrates,
        fat: input.fat,
        targetWeight: input.targetWeight ?? null,
        createdBy: "line",
      });
      return {
        ok: true,
        goal: {
          id: row.id,
          dailyCalories: row.dailyCalories,
          protein: row.protein,
          carbohydrates: row.carbohydrates,
          fat: row.fat,
          targetWeight: row.targetWeight,
          effectiveFrom: row.effectiveFrom.toISOString(),
        },
      };
    }

    case "log_weight": {
      const input = args as z.infer<typeof toolSchemas.log_weight>;
      const recordedAt = input.recordedAt ? parseBangkokDateTime(input.recordedAt) : new Date();
      if (!recordedAt) {
        return { ok: false, error: "invalid recordedAt" };
      }
      const row = await addWeight(db, { userId: user.id, weight: input.weight, recordedAt });
      return {
        ok: true,
        weight: { id: row.id, weight: row.weight, recordedAt: row.recordedAt.toISOString() },
      };
    }

    case "get_daily_summary": {
      const input = args as z.infer<typeof toolSchemas.get_daily_summary>;
      const at = input.date ? parseBangkokDateTime(input.date) : new Date();
      if (!at) {
        return { ok: false, error: "invalid date" };
      }
      const from = startOfBangkokDay(at);
      const to = addDays(from, 1);
      const [totals, entries, goal] = await Promise.all([
        dailyTotals(db, { userId: user.id, from, to }),
        listFoodLogs(db, { userId: user.id, from, to, limit: 30 }),
        getCurrentGoal(db, user.id, at),
      ]);
      return {
        ok: true,
        date: from.toISOString(),
        totals,
        entries: entries.map((row) => ({
          id: row.id,
          foodName: row.foodName,
          calories: row.calories,
          mealType: row.mealType,
          eatenAt: row.eatenAt.toISOString(),
        })),
        goal: goal
          ? {
              dailyCalories: goal.dailyCalories,
              protein: goal.protein,
              carbohydrates: goal.carbohydrates,
              fat: goal.fat,
              targetWeight: goal.targetWeight,
            }
          : null,
        localTime: bangkokDateTimeInput(at),
      };
    }

    case "get_weight_history": {
      const input = args as z.infer<typeof toolSchemas.get_weight_history>;
      const days = input.days ?? 30;
      const from = addDays(startOfBangkokDay(), -days + 1);
      const rows = await listWeights(db, {
        userId: user.id,
        from,
        limit: 200,
        order: "asc",
      });
      const points = rows;
      const change =
        points.length >= 2
          ? Math.round((points[points.length - 1].weight - points[0].weight) * 10) / 10
          : null;
      return {
        ok: true,
        change,
        points: points.map((row) => ({
          weight: row.weight,
          recordedAt: row.recordedAt.toISOString(),
        })),
      };
    }

    case "lookup_product_nutrition": {
      const input = args as z.infer<typeof toolSchemas.lookup_product_nutrition>;
      const query =
        input.query?.trim() || `โภชนาการ บาร์โค้ด ${input.barcode ?? ""}`.trim();
      const results = await searchWeb(query);
      return {
        ok: true,
        source: "DeepSeek Search",
        query,
        results: results.map((result) => ({
          title: result.title,
          url: result.url,
          summary: result.summary,
          content: result.content,
          siteName: result.siteName,
          date: result.date,
        })),
        note:
          results.length === 0
            ? "ไม่พบผลค้นหาหรือยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY ให้ประมาณจากความรู้ทั่วไปหรือฉลากในรูป และใส่ confidence ต่ำ พร้อมบอกว่าเป็นค่าประมาณ"
            : "อ่าน summary/content แล้วดึงค่าต่อหนึ่งหน่วยบริโภคหรือต่อ 100 กรัม คำนวณตามปริมาณจริง และอ้างอิงชื่อเว็บหรือ URL สั้น ๆ ในคำตอบ",
      };
    }

    default:
      return { ok: false, error: "unknown tool" };
  }
}
