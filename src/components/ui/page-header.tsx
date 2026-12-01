import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-[0.12em] text-accent-deep">{eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight md:text-[2.6rem]">
          {title}
        </h1>
        {description && <p className="mt-3 text-sm leading-7 text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}
