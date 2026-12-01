"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { LogoutIcon } from "./icons";
import { cn } from "@/lib/utils";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending}
        className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:text-ink disabled:opacity-50"
        aria-label="ออกจากระบบ"
      >
        <LogoutIcon className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm text-muted transition",
        "hover:bg-cream hover:text-ink disabled:opacity-50",
      )}
    >
      <LogoutIcon className="h-4 w-4" />
      {pending ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
    </button>
  );
}
