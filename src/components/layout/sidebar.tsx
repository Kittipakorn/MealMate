"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "./brand";
import { LogoutButton } from "./logout-button";
import { isActivePath, navItems } from "./nav-items";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 hidden w-[268px] flex-col border-r border-line bg-paper px-6 py-8 md:flex">
      <Brand />

      <nav className="mt-10 flex flex-col gap-1" aria-label="เมนูหลัก">
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition",
                active
                  ? "bg-accent-soft font-medium text-accent-deep"
                  : "text-ink-soft hover:bg-cream",
              )}
            >
              <Icon className={cn("h-[18px] w-[18px]", active ? "text-accent-deep" : "text-muted")} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <div className="rounded-2xl border border-line bg-cream/70 p-4">
          <p className="text-xs font-medium tracking-[0.08em] text-muted">ช่องทางหลัก</p>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">คุยกับมีลเมตผ่าน LINE</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            ส่งข้อความหรือรูปอาหารได้ทุกวัน ที่เหลือดูย้อนหลังได้ที่นี่
          </p>
        </div>
        <LogoutButton />
      </div>
    </aside>
  );
}
