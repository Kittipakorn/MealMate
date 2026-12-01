import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Dot, StatusPill } from "@/components/ui/status-pill";
import { formatThaiDate, initialOf, todayLabel } from "@/lib/format";
import { listUsers, type LinkedUser } from "@/server/users";

export const metadata: Metadata = {
  title: "ภาพรวม",
};

const nutrients = [
  { label: "แคลอรี่", unit: "kcal" },
  { label: "โปรตีน", unit: "g" },
  { label: "คาร์โบไฮเดรต", unit: "g" },
  { label: "ไขมัน", unit: "g" },
];

export default async function OverviewPage() {
  let users: LinkedUser[] | null = null;
  try {
    users = await listUsers();
  } catch (error) {
    console.error("[overview] could not load linked users", error);
  }
  const linked = users ?? [];
  const backendDown = users === null;

  return (
    <>
      <PageHeader
        eyebrow={`วันนี้ · ${todayLabel()}`}
        title="ภาพรวมวันนี้"
        description="ติดตามโภชนาการ น้ำหนัก และเป้าหมายของคุณได้จากที่เดียว"
      />

      {backendDown && (
        <div className="mt-6 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm leading-6 text-accent-deep">
          เชื่อมต่อระบบหลังบ้านไม่ได้ — ตรวจสอบว่า container backend ทำงานอยู่แล้วลองโหลดหน้านี้ใหม่
        </div>
      )}

      <Card className="relative mt-8 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent-soft/80 blur-3xl"
        />
        <div className="relative p-7 md:p-9">
          <StatusPill tone={linked.length > 0 ? "sage" : "neutral"}>
            <Dot tone={linked.length > 0 ? "sage" : "neutral"} />
            {linked.length > 0 ? "เชื่อมต่อ LINE แล้ว" : "ยังไม่มีบัญชี LINE"}
          </StatusPill>

          <h2 className="mt-4 max-w-lg font-display text-2xl font-semibold leading-snug md:text-[1.75rem]">
            เริ่มจากบทสนทนาใน LINE แล้วกลับมาดูภาพรวมที่นี่
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
            มีลเมตรับข้อความและรูปอาหารของคุณแล้ว การวิเคราะห์โภชนาการอัตโนมัติเป็นขั้นถัดไปของระบบ
            ระหว่างนี้แดชบอร์ดจะแสดงบัญชีที่เชื่อมต่อและเป้าหมายที่คุณตั้งไว้
          </p>
        </div>
      </Card>

      <section className="mt-10" aria-labelledby="nutrition-heading">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="nutrition-heading" className="font-display text-xl font-semibold">
            โภชนาการวันนี้
          </h2>
          <span className="text-xs text-muted">ยังไม่มีข้อมูล</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {nutrients.map((nutrient) => (
            <div
              key={nutrient.label}
              className="rounded-2xl border border-line bg-paper px-5 py-4 shadow-card"
            >
              <p className="text-xs text-muted">{nutrient.label}</p>
              <p className="mt-3 font-display text-3xl leading-none tabular-nums text-muted/60">—</p>
              <p className="mt-2 text-xs text-muted">{nutrient.unit} · รอการบันทึก</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">บัญชี LINE</h2>
            <span className="text-xs text-muted">{linked.length} บัญชี</span>
          </div>

          {linked.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
              <p className="text-sm leading-6 text-ink-soft">ยังไม่มีบัญชีที่เชื่อมต่อ</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                เพิ่มเพื่อนมีลเมตใน LINE แล้วส่งข้อความแรก บัญชีจะปรากฏที่นี่ทันที
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {linked.map((user) => (
                <li
                  key={user.id}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-cream/50 px-4 py-3"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-sm text-accent-deep">
                    {initialOf(user.displayName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {user.displayName ?? "ผู้ใช้ LINE"}
                    </p>
                    <p className="text-xs text-muted">
                      เชื่อมต่อเมื่อ {formatThaiDate(user.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">เป้าหมายโภชนาการ</h2>
            <Link href="/goals" className="text-xs font-medium text-accent-deep hover:underline">
              ดูเป้าหมาย
            </Link>
          </div>

          <p className="mt-5 text-sm leading-6 text-ink-soft">ยังไม่ได้ตั้งเป้าหมาย</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            เมื่อตั้งเป้าหมายแคลอรี่และสารอาหารแล้ว ความคืบหน้าจะแสดงในหน้านี้
          </p>
        </Card>
      </div>

      <p className="mt-10 text-xs leading-5 text-muted">
        MealMate v0.2 · พื้นฐานระบบและ LINE พร้อมใช้งาน ขั้นถัดไปคือ AI วิเคราะห์อาหาร
      </p>
    </>
  );
}
