import { LeafMark } from "./icons";
import { cn } from "@/lib/utils";

export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-paper shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]">
        <LeafMark className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[1.35rem] font-semibold leading-none">
          MealMate
        </span>
        {!compact && (
          <span className="mt-1.5 block text-xs tracking-[0.08em] text-muted">
            ผู้ช่วยโภชนาการ
          </span>
        )}
      </span>
    </div>
  );
}
