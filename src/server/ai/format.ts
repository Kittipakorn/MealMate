/**
 * LINE renders plain text only. Models still occasionally emit markdown tables
 * or bold markers, which look like noise in the chat, so flatten them here.
 */
export function formatForLine(text: string): string {
  if (!text) {
    return "";
  }

  const normalized = text.replace(/\r\n/g, "\n").replace(/```[a-zA-Z]*\n?/g, "");
  const lines = convertTables(normalized.split("\n"));

  const cleaned = lines
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s*/, "")
        .replace(/^\s*>\s?/, "")
        .replace(/^\s*[-*+]\s+/, "• ")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\s+$/, ""),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned;
}

function convertTables(lines: string[]): string[] {
  const output: string[] = [];
  let index = 0;

  while (index < lines.length) {
    if (!isTableLine(lines[index])) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    const block: string[] = [];
    while (index < lines.length && isTableLine(lines[index])) {
      block.push(lines[index]);
      index += 1;
    }

    const rows = block
      .map((line) =>
        line
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim())
          .filter(Boolean),
      )
      .filter((cells) => cells.length > 0)
      .filter((cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell)));

    if (rows.length > 1 && !rows[0].some((cell) => /\d/.test(cell))) {
      rows.shift();
    }

    for (const cells of rows) {
      output.push(`• ${cells.join(" · ")}`);
    }
  }

  return output;
}

function isTableLine(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}
