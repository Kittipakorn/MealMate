const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Start of the current Bangkok day, expressed as a UTC instant. */
export function startOfBangkokDay(date: Date = new Date()): Date {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
      BANGKOK_OFFSET_MS,
  );
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

/** YYYY-MM-DD in Bangkok, suitable for grouping and inputs. */
export function bangkokDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return [
    shifted.getUTCFullYear(),
    String(shifted.getUTCMonth() + 1).padStart(2, "0"),
    String(shifted.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

/** YYYY-MM-DDTHH:mm for a datetime-local input, in Bangkok time. */
export function bangkokDateTimeInput(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return `${bangkokDateKey(date)}T${String(shifted.getUTCHours()).padStart(2, "0")}:${String(
    shifted.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

/** Parse a Bangkok-local datetime-local value; falls back to Date parsing. */
export function parseBangkokDateTime(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}:00+07:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Bangkok hour (0-23) for defaulting meal type. */
export function bangkokHour(date: Date = new Date()): number {
  return new Date(date.getTime() + BANGKOK_OFFSET_MS).getUTCHours();
}

export function defaultMealType(date: Date = new Date()): "breakfast" | "lunch" | "dinner" | "snack" {
  const hour = bangkokHour(date);
  if (hour >= 5 && hour < 11) {
    return "breakfast";
  }
  if (hour >= 11 && hour < 16) {
    return "lunch";
  }
  if (hour >= 16 && hour < 21) {
    return "dinner";
  }
  return "snack";
}

export function bangkokDayRange(days: number, now: Date = new Date()): { from: Date; to: Date } {
  const to = addDays(startOfBangkokDay(now), 1);
  const from = addDays(to, -days);
  return { from, to };
}

export function bangkokTimeLabel(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(date);
}
