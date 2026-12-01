import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Tone = "neutral" | "accent" | "sage";

const toneStyles: Record<Tone, string> = {
  neutral: "border-line bg-cream text-muted",
  accent: "border-accent/25 bg-accent-soft text-accent-deep",
  sage: "border-sage/25 bg-sage-soft text-sage",
};

export function StatusPill({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ tone = "sage" }: { tone?: Tone }) {
  const colors: Record<Tone, string> = {
    neutral: "bg-line-strong",
    accent: "bg-accent",
    sage: "bg-sage",
  };
  return <span className={cn("h-1.5 w-1.5 rounded-full", colors[tone])} aria-hidden />;
}
