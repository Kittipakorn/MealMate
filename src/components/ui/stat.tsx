import { cn } from "@/lib/utils";

export function Stat({
  label,
  value,
  unit,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  tone?: "default" | "accent" | "muted";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border px-5 py-4",
        tone === "accent"
          ? "border-accent/20 bg-accent-soft/60"
          : tone === "muted"
            ? "border-line bg-cream/60"
            : "border-line bg-paper shadow-card",
      )}
    >
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none tabular-nums">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
      </p>
      {hint && <p className="mt-2 text-xs leading-5 text-muted">{hint}</p>}
    </div>
  );
}
