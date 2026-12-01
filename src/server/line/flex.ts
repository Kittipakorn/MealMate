import { bangkokTimeLabel } from "@/lib/date";
import { formatThaiMonthDay } from "@/lib/format";
import { mealTypeLabels } from "@/lib/labels";

import type { VisionItem } from "../ai/vision";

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
