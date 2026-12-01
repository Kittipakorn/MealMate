"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "./brand";
import { LogoutButton } from "./logout-button";
import { isActivePath, navItems } from "./nav-items";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur md:hidden">
      <div className="flex items-center justify-between px-5 py-3">
        <Brand compact />
        <LogoutButton compact />
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="เมนูหลัก">
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition",
                active
                  ? "bg-accent-soft font-medium text-accent-deep"
                  : "text-muted hover:bg-cream hover:text-ink",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
