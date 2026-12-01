import type { ComponentType } from "react";

import { BowlIcon, ChartIcon, HomeIcon, ScaleIcon, TargetIcon } from "./icons";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export const navItems: NavItem[] = [
  { href: "/", label: "ภาพรวม", icon: HomeIcon },
  { href: "/food-log", label: "บันทึกอาหาร", icon: BowlIcon },
  { href: "/goals", label: "เป้าหมาย", icon: TargetIcon },
  { href: "/weight", label: "น้ำหนัก", icon: ScaleIcon },
  { href: "/insights", label: "ข้อมูลเชิงลึก", icon: ChartIcon },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
