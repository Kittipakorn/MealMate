export const mealTypeLabels = {
  breakfast: "มื้อเช้า",
  lunch: "มื้อกลางวัน",
  dinner: "มื้อเย็น",
  snack: "ของว่าง",
} as const;

export const confidenceLabels = {
  low: "ประมาณคร่าว ๆ",
  medium: "ปานกลาง",
  high: "ค่อนข้างแน่ใจ",
} as const;

export function mealLabel(value: keyof typeof mealTypeLabels): string {
  return mealTypeLabels[value];
}
