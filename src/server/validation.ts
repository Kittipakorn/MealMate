import { z } from "zod";

export const mealTypes = ["breakfast", "lunch", "dinner", "snack"] as const;
export const confidenceLevels = ["low", "medium", "high"] as const;

export const foodLogFieldsSchema = z.object({
  foodName: z.string().trim().min(1, "ใส่ชื่ออาหารด้วยครับ").max(255),
  portionDescription: z
    .string()
    .trim()
    .max(255)
    .optional()
    .transform((value) => (value ? value : null)),
  calories: z.coerce.number().int().min(0).max(20000),
  protein: z.coerce.number().min(0).max(2000),
  carbohydrates: z.coerce.number().min(0).max(2000),
  fat: z.coerce.number().min(0).max(2000),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  confidence: z.enum(["low", "medium", "high"]).nullish(),
});

export const foodLogFormSchema = foodLogFieldsSchema.extend({
  userId: z.string().uuid("เลือกผู้ใช้ก่อนครับ"),
  eatenAt: z.string().trim().min(1, "ระบุเวลาที่กินด้วยครับ"),
});

export const goalFormSchema = z.object({
  userId: z.string().uuid("เลือกผู้ใช้ก่อนครับ"),
  dailyCalories: z.coerce.number().int().min(500).max(20000),
  protein: z.coerce.number().min(0).max(2000),
  carbohydrates: z.coerce.number().min(0).max(2000),
  fat: z.coerce.number().min(0).max(2000),
  targetWeight: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : null))
    .refine((value) => value === null || (Number.isFinite(value) && value >= 20 && value <= 400), {
      message: "น้ำหนักเป้าหมายต้องอยู่ระหว่าง 20–400 กก.",
    }),
});

export const weightFormSchema = z.object({
  userId: z.string().uuid("เลือกผู้ใช้ก่อนครับ"),
  weight: z.coerce
    .number()
    .min(20, "น้ำหนักต้องมากกว่า 20 กก.")
    .max(400, "น้ำหนักต้องน้อยกว่า 400 กก."),
  recordedAt: z.string().trim().min(1, "ระบุวันที่ชั่งน้ำหนักด้วยครับ"),
});

export type FoodLogFields = z.infer<typeof foodLogFieldsSchema>;
export type GoalFields = z.infer<typeof goalFormSchema>;

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง";
}
