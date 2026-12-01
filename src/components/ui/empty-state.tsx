import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  phase,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  phase?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-cream text-muted">
        {icon}
      </span>
      <h2 className="mt-5 font-display text-xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-7 text-muted">{description}</p>
      {phase && (
        <span className="mt-5 rounded-full border border-line bg-cream px-3 py-1 text-xs text-muted">
          {phase}
        </span>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
