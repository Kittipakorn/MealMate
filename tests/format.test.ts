import { describe, expect, it } from "vitest";

import { formatForLine } from "@/server/ai/format";

describe("formatForLine", () => {
  it("turns a markdown table into one bullet per row", () => {
    const input = [
      "สรุปวันนี้",
      "",
      "| อาหาร | แคลอรี่ |",
      "| --- | --- |",
      "| แซนวิชแฮมชีส | 230 |",
      "| ข้าวลาบหมู | 390 |",
      "",
      "รวม 620 kcal",
    ].join("\n");

    expect(formatForLine(input)).toBe(
      [
        "สรุปวันนี้",
        "",
        "• แซนวิชแฮมชีส · 230",
        "• ข้าวลาบหมู · 390",
        "",
        "รวม 620 kcal",
      ].join("\n"),
    );
  });

  it("removes bold, headings, blockquotes and inline code", () => {
    const input = "## สรุป\n**รวม 700 kcal**\n> โปรตีน `22 ก.`";
    expect(formatForLine(input)).toBe("สรุป\nรวม 700 kcal\nโปรตีน 22 ก.");
  });

  it("normalizes dash bullets and collapses extra blank lines", () => {
    const input = "- ข้าวผัด\n* ส้มตำ\n\n\n\nจบ";
    expect(formatForLine(input)).toBe("• ข้าวผัด\n• ส้มตำ\n\nจบ");
  });

  it("keeps Thai prose untouched", () => {
    const input = "เป้าหมาย 2,300 kcal — เหลืออีก 1,600 kcal\nควรเพิ่มมื้อโปรตีนครับ 🍳";
    expect(formatForLine(input)).toBe(input);
  });
});
