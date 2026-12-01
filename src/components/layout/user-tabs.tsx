import Link from "next/link";

import { cn } from "@/lib/utils";

export type UserTab = { id: string; displayName: string | null };

export function UserTabs({
  users,
  selected,
  basePath,
  extra = {},
}: {
  users: UserTab[];
  selected?: string | null;
  basePath: string;
  extra?: Record<string, string | undefined>;
}) {
  function href(userId?: string): string {
    const params = new URLSearchParams();
    if (userId) {
      params.set("user", userId);
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value) {
        params.set(key, value);
      }
    }
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  if (users.length === 0) {
    return null;
  }

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
      active
        ? "border-ink bg-ink text-paper"
        : "border-line bg-paper text-ink-soft hover:border-line-strong",
    );

  return (
    <div className="flex flex-wrap gap-2" role="navigation" aria-label="กรองตามสมาชิก">
      <Link href={href()} className={chip(!selected)}>
        ทุกคน
      </Link>
      {users.map((user) => (
        <Link key={user.id} href={href(user.id)} className={chip(selected === user.id)}>
          {user.displayName?.trim() || "ผู้ใช้ LINE"}
        </Link>
      ))}
    </div>
  );
}
