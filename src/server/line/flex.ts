import { bangkokTimeLabel } from "@/lib/date";
import { formatNumber, formatThaiMonthDay } from "@/lib/format";
import { mealTypeLabels } from "@/lib/labels";

import type { VisionItem } from "../ai/vision";
import type { DailySummaryResult } from "../ai/tools";

export type FlexCard = {
  altText: string;
  contents: Record<string, unknown>;
};

const INK = "#1F1A15";
const MUTED = "#857A6E";
const ACCENT = "#E2622F";
const CREAM = "#FFF7EE";

export function buildFoodAnalysisCard(options: {
  items: VisionItem[];
  eatenAt: Date;
  mealType: keyof typeof mealTypeLabels;
}): FlexCard {
  const total = options.items.reduce((sum, item) => sum + item.calories, 0);
  const body: Array<Record<string, unknown>> = [];

  options.items.forEach((item, index) => {
    if (index > 0) {
      body.push({ type: "separator", margin: "lg", color: "#EBE0D2" });
    }
    const details: string[] = [];
    if (item.portionDescription) {
      details.push(item.portionDescription);
    }
    if (item.confidence === "low") {
      details.push("ค่าประมาณ");
    }

    body.push({
      type: "box",
      layout: "horizontal",
      spacing: "md",
      margin: index === 0 ? "none" : "lg",
      contents: [
        {
          type: "box",
          layout: "vertical",
          flex: 5,
          spacing: "xs",
          contents: [
            {
              type: "text",
              text: item.foodName,
              weight: "bold",
              size: "sm",
              color: INK,
              wrap: true,
            },
            ...(details.length > 0
              ? [
                  {
                    type: "text",
                    text: details.join(" · "),
                    size: "xs",
                    color: MUTED,
                    wrap: true,
                  },
                ]
              : []),
            {
              type: "text",
              text: `โปรตีน ${round(item.protein)} · คาร์บ ${round(item.carbohydrates)} · ไขมัน ${round(item.fat)} g`,
              size: "xs",
              color: MUTED,
              wrap: true,
            },
            ...(item.basis
              ? [
                  {
                    type: "text",
                    text: item.basis.slice(0, 180),
                    size: "xxs",
                    color: MUTED,
                    wrap: true,
                  },
                ]
              : []),
          ],
        },
        {
          type: "box",
          layout: "vertical",
          flex: 2,
          spacing: "none",
          contents: [
            {
              type: "text",
              text: String(Math.round(item.calories)),
              size: "xl",
              weight: "bold",
              color: ACCENT,
              align: "end",
            },
            {
              type: "text",
              text: "kcal",
              size: "xxs",
              color: MUTED,
              align: "end",
            },
          ],
        },
      ],
    });
  });

  body.push({
    type: "box",
    layout: "horizontal",
    margin: "lg",
    contents: [
      {
        type: "text",
        text: "รวมทั้งหมด",
        size: "sm",
        weight: "bold",
        color: INK,
        flex: 1,
      },
      {
        type: "text",
        text: `${Math.round(total)} kcal`,
        size: "lg",
        weight: "bold",
        color: ACCENT,
        align: "end",
      },
    ],
  });

  const contents = {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: ACCENT,
      paddingAll: "18px",
      spacing: "sm",
      contents: [
        {
          type: "text",
          text: "มีลเมต",
          size: "xs",
          weight: "bold",
          color: CREAM,
        },
        {
          type: "text",
          text: "วิเคราะห์รูปอาหาร",
          size: "lg",
          weight: "bold",
          color: CREAM,
        },
        {
          type: "text",
          text: `${formatThaiMonthDay(options.eatenAt)} · ${bangkokTimeLabel(
            options.eatenAt,
          )} · ${mealTypeLabels[options.mealType]}`,
          size: "xs",
          color: "#FFE3D3",
        },
      ],
    },
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "18px",
      contents: body,
    },
    footer: {
      type: "box",
      layout: "vertical",
      paddingAll: "16px",
      spacing: "sm",
      contents: [
        {
          type: "text",
          text: "บันทึกเข้าสู่ระบบแล้ว · แก้หรือลบได้ในแชต",
          size: "xs",
          color: MUTED,
          wrap: true,
        },
        {
          type: "button",
          style: "primary",
          color: INK,
          height: "sm",
          action: {
            type: "message",
            label: "ดูสรุปวันนี้",
            text: "สรุปการกินวันนี้",
          },
        },
      ],
    },
    styles: {
      footer: {
        backgroundColor: "#FAF4EC",
      },
    },
  };

  return {
    altText: `วิเคราะห์รูปอาหาร: ${options.items.length} รายการ ${Math.round(total)} kcal`,
    contents,
  };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildDailySummaryCard(summary: DailySummaryResult): FlexCard {
  const totals = summary.totals;
  const goal = summary.goal;
  const remaining = goal ? goal.dailyCalories - totals.calories : null;
  const percent = goal
    ? Math.min(100, Math.max(0, Math.round((totals.calories / goal.dailyCalories) * 100)))
    : 0;
  const shown = summary.entries.slice(0, 6);
  const extra = summary.entries.length - shown.length;
  const dateLabel = formatThaiMonthDay(new Date(summary.date));

  const body: Array<Record<string, unknown>> = [];

  if (goal) {
    body.push({
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        {
          type: "text",
          text: `แคลอรี่วันนี้ · ${percent}% ของเป้าหมาย`,
          size: "xs",
          color: MUTED,
        },
        {
          type: "text",
          text: `${formatNumber(Math.round(totals.calories))} / ${formatNumber(
            goal.dailyCalories,
          )} kcal`,
          size: "xxl",
          weight: "bold",
          color: INK,
        },
        {
          type: "box",
          layout: "horizontal",
          height: "8px",
          cornerRadius: "4px",
          backgroundColor: "#EBE0D2",
          margin: "sm",
          contents: [
            {
              type: "box",
              layout: "vertical",
              flex: Math.max(percent, 1),
              backgroundColor: ACCENT,
              cornerRadius: "4px",
              contents: [{ type: "filler" }],
            },
            {
              type: "box",
              layout: "vertical",
              flex: Math.max(100 - percent, 1),
              contents: [{ type: "filler" }],
            },
          ],
        },
        {
          type: "text",
          text:
            remaining !== null && remaining >= 0
              ? `เหลืออีก ${formatNumber(Math.round(remaining))} kcal`
              : `เกินเป้าหมาย ${formatNumber(Math.abs(Math.round(remaining ?? 0)))} kcal`,
          size: "xs",
          color: remaining !== null && remaining < 0 ? "#AC431B" : MUTED,
          margin: "sm",
        },
      ],
    });
  } else {
    body.push({
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        { type: "text", text: "แคลอรี่วันนี้", size: "xs", color: MUTED },
        {
          type: "text",
          text: `${formatNumber(Math.round(totals.calories))} kcal`,
          size: "xxl",
          weight: "bold",
          color: INK,
        },
        {
          type: "text",
          text: "ยังไม่ได้ตั้งเป้าหมาย — กดปุ่มด้านล่างเพื่อเริ่มติดตาม",
          size: "xs",
          color: MUTED,
          wrap: true,
        },
      ],
    });
  }

  body.push({
    type: "box",
    layout: "horizontal",
    margin: "lg",
    spacing: "md",
    contents: [
      macroColumn("โปรตีน", totals.protein, goal?.protein ?? null),
      macroColumn("คาร์บ", totals.carbohydrates, goal?.carbohydrates ?? null),
      macroColumn("ไขมัน", totals.fat, goal?.fat ?? null),
    ],
  });

  body.push({ type: "separator", margin: "lg", color: "#EBE0D2" });
  body.push({
    type: "text",
    text: `รายการวันนี้ (${summary.entries.length})`,
    size: "xs",
    color: MUTED,
    margin: "lg",
  });

  if (shown.length === 0) {
    body.push({
      type: "text",
      text: "ยังไม่มีบันทึกอาหารวันนี้",
      size: "sm",
      color: MUTED,
      margin: "sm",
    });
  } else {
    shown.forEach((entry, index) => {
      body.push({
        type: "box",
        layout: "horizontal",
        spacing: "md",
        margin: index === 0 ? "sm" : "md",
        contents: [
          {
            type: "text",
            text: `• ${entry.foodName}`,
            size: "sm",
            color: INK,
            wrap: true,
            flex: 1,
          },
          {
            type: "text",
            text: `${formatNumber(Math.round(entry.calories))} kcal`,
            size: "sm",
            color: MUTED,
            align: "end",
          },
        ],
      });
    });
  }

  if (extra > 0) {
    body.push({
      type: "text",
      text: `และอีก ${extra} รายการ`,
      size: "xs",
      color: MUTED,
      margin: "sm",
    });
  }

  const footer: Array<Record<string, unknown>> = [];
  if (!goal) {
    footer.push({
      type: "button",
      style: "primary",
      color: INK,
      height: "sm",
      action: { type: "message", label: "ตั้งเป้าหมาย", text: "ตั้งเป้าหมาย" },
    });
  }
  footer.push({
    type: "button",
    style: goal ? "primary" : "secondary",
    ...(goal ? { color: INK } : {}),
    height: "sm",
    action: {
      type: "message",
      label: "ดูบันทึกอาหาร",
      text: "ดูรายการอาหารวันนี้",
    },
  });

  const contents = {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: ACCENT,
      paddingAll: "18px",
      spacing: "sm",
      contents: [
        { type: "text", text: "มีลเมต", size: "xs", weight: "bold", color: CREAM },
        { type: "text", text: "สรุปวันนี้", size: "lg", weight: "bold", color: CREAM },
        { type: "text", text: dateLabel, size: "xs", color: "#FFE3D3" },
      ],
    },
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "18px",
      contents: body,
    },
    footer: {
      type: "box",
      layout: "vertical",
      paddingAll: "16px",
      spacing: "sm",
      contents: footer,
    },
    styles: {
      footer: { backgroundColor: "#FAF4EC" },
    },
  };

  return {
    altText: `สรุปวันนี้: ${formatNumber(Math.round(totals.calories))} kcal${
      goal ? ` / เป้าหมาย ${formatNumber(goal.dailyCalories)} kcal` : ""
    }`,
    contents,
  };
}

function macroColumn(
  label: string,
  value: number,
  target: number | null,
): Record<string, unknown> {
  return {
    type: "box",
    layout: "vertical",
    flex: 1,
    spacing: "xs",
    contents: [
      { type: "text", text: label, size: "xxs", color: MUTED },
      {
        type: "text",
        text: `${formatNumber(round(value))} ก.`,
        size: "sm",
        weight: "bold",
        color: INK,
      },
      ...(target === null
        ? []
        : [
            {
              type: "text",
              text: `เป้า ${formatNumber(round(target))} ก.`,
              size: "xxs",
              color: MUTED,
            },
          ]),
    ],
  };
}
