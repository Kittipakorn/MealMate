import type { Metadata } from "next";
import Link from "next/link";

import { BowlIcon, ScaleIcon, TargetIcon } from "@/components/layout/icons";
import { UserTabs } from "@/components/layout/user-tabs";
import { Card } from "@/components/ui/card";
import { BarChart } from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { bangkokTimeLabel } from "@/lib/date";
import { formatThaiDate, initialOf, todayLabel } from "@/lib/format";
import { mealTypeLabels } from "@/lib/labels";
import { getDb } from "@/server/db/client";
import { aiConfigured } from "@/server/env";
import { getDayReport, getToday, getWeightTrend, remainingCalories, type DayReport } from "@/server/reports";
import { listUsers, type LinkedUser } from "@/server/users";

export const metadata: Metadata = {
  title: "ภาพรวม",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OverviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const userParam = typeof params.user === "string" ? params.user : undefined;

  let users: LinkedUser[] = [];
  let selected: string | undefined;
  let today: Awaited<ReturnType<typeof getToday>> | null = null;
  let report: DayReport | null = null;
  let trend: Awaited<ReturnType<typeof getWeightTrend>> | null = null;
  let backendDown = false;

  try {
    users = await listUsers();
    selected = users.find((user) => user.id === userParam)?.id;
    const db = await getDb();
    [today, report] = await Promise.all([
      getToday(db, selected),
      getDayReport(db, { userId: selected, days: 7 }),
    ]);
    if (selected) {
      trend = await getWeightTrend(db, selected, 30);
    }
  } catch (error) {
    console.error("[overview] could not load data", error);
    backendDown = true;
  }

  const current = selected ? users.find((user) => user.id === selected) : undefined;
  const goal = today?.goal ?? null;
  const totals = today?.totals ?? {
    calories: 0,
    protein: 0,
    carbohydrates: 0,
    fat: 0,
    entries: 0,
  };
  const remaining = remainingCalories(goal, totals);
  const progress = goal ? Math.min(100, Math.round((totals.calories / goal.dailyCalories) * 100)) : null;
  const recent = today?.entries.slice(0, 6) ?? [];

  return (
    <>
      <PageHeader
        eyebrow={`วันนี้ · ${todayLabel()}`}
        title={current ? `ภาพรวมของ${current.displayName?.trim() || "สมาชิก"}` : "ภาพรวมวันนี้"}
        description="ติดตามโภชนาการ น้ำหนัก และเป้าหมายของครอบครัวได้จากที่เดียว"
      />

      <div className="mt-6">
        <UserTabs users={users} selected={selected} basePath="/" />
      </div>

      {backendDown && (
        <div className="mt-6 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm leading-6 text-accent-deep">
          เชื่อมต่อฐานข้อมูลไม่ได้ — ตรวจสอบว่า container ทำงานอยู่แล้วลองโหลดหน้านี้ใหม่
        </div>
      )}

      {!aiConfigured() && (
        <div className="mt-4 rounded-2xl border border-line bg-cream/70 px-4 py-3 text-xs leading-6 text-muted">
          ผู้ช่วย AI ใน LINE ยังไม่เปิดใช้งาน — ตั้งค่า <code>DEEPSEEK_API_KEY</code> ใน `.env`
          แล้ว deploy ใหม่เพื่อให้บอทบันทึกอาหารอัตโนมัติ
        </div>
      )}

      {users.length === 0 ? (
        <Card className="mt-8">
          <EmptyState
            icon={<BowlIcon className="h-6 w-6" />}
            title="ยังไม่มีบัญชี LINE"
            description="เพิ่มเพื่อนมีลเมตใน LINE แล้วส่งข้อความแรก บัญชีจะปรากฏที่นี่ทันที"
          />
        </Card>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="แคลอรี่วันนี้"
              value={Math.round(totals.calories)}
              unit="kcal"
              hint={
                goal
                  ? remaining !== null && remaining >= 0
                    ? `เหลืออีก ${Math.max(0, Math.round(remaining))} kcal`
                    : `เกินเป้าหมาย ${Math.abs(Math.round(remaining ?? 0))} kcal`
                  : `${totals.entries} รายการ`
              }
              tone="accent"
            />
            <Stat label="โปรตีน" value={totals.protein} unit="g" />
            <Stat label="คาร์โบไฮเดรต" value={totals.carbohydrates} unit="g" />
            <Stat label="ไขมัน" value={totals.fat} unit="g" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card className="p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">แคลอรี่ 7 วัน</h2>
                <Link
                  href={selected ? `/food-log?user=${selected}&range=7` : "/food-log?range=7"}
                  className="text-xs font-medium text-accent-deep hover:underline"
                >
                  ดูบันทึกอาหาร
                </Link>
              </div>
              <div className="mt-4">
                <BarChart
                  data={(report?.series ?? []).map((point) => ({
                    label: point.label,
                    value: point.calories,
                  }))}
                  goal={goal?.dailyCalories ?? null}
                  unit="kcal"
                  ariaLabel="กราฟแคลอรี่ 7 วัน"
                />
              </div>
              <p className="mt-3 text-xs text-muted">
                ค่าเฉลี่ย {report?.averageCalories ?? 0} kcal/วัน จาก {report?.totals.entries ?? 0} รายการ
              </p>
            </Card>

            <Card className="p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">เป้าหมายวันนี้</h2>
                <Link
                  href={selected ? `/goals?user=${selected}` : "/goals"}
                  className="text-xs font-medium text-accent-deep hover:underline"
                >
                  {goal ? "ปรับเป้าหมาย" : "ตั้งเป้าหมาย"}
                </Link>
              </div>

              {goal ? (
                <div className="mt-4">
                  <p className="font-display text-3xl tabular-nums">
                    {progress}%
                    <span className="ml-2 text-sm font-normal text-muted">ของเป้าหมาย</span>
                  </p>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-accent transition-[width]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs text-muted">
                    <div>
                      <dt>เป้าหมายแคลอรี่</dt>
                      <dd className="mt-0.5 text-sm text-ink tabular-nums">{goal.dailyCalories} kcal</dd>
                    </div>
                    <div>
                      <dt>เป้าหมายโปรตีน</dt>
                      <dd className="mt-0.5 text-sm text-ink tabular-nums">{goal.protein} g</dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
                  <p className="text-sm leading-6 text-ink-soft">
                    {selected ? "ยังไม่ได้ตั้งเป้าหมายสำหรับสมาชิกคนนี้" : "เลือกสมาชิกเพื่อดูเป้าหมายรายคน"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    เป้าหมายช่วยให้เห็นว่าแต่ละวันควรกินอีกเท่าไร
                  </p>
                </div>
              )}
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card className="p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">รายการล่าสุดวันนี้</h2>
                <span className="text-xs text-muted">{totals.entries} รายการ</span>
              </div>

              {recent.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
                  <p className="text-sm leading-6 text-ink-soft">ยังไม่มีบันทึกอาหารวันนี้</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    พิมพ์ใน LINE เช่น “ข้าวผัดหมู 1 จาน” แล้วรายการจะขึ้นที่นี่
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {recent.map((entry) => (
                    <li key={entry.id} className="flex items-center gap-3 py-3">
                      <span className="w-12 shrink-0 text-xs tabular-nums text-muted">
                        {bangkokTimeLabel(entry.eatenAt)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{entry.foodName}</span>
                        <span className="text-xs text-muted">
                          {mealTypeLabels[entry.mealType]}
                          {!selected ? ` · ${entry.displayName?.trim() || "ผู้ใช้ LINE"}` : ""}
                        </span>
                      </span>
                      <span className="text-sm tabular-nums text-ink-soft">
                        {Math.round(entry.calories)} kcal
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="space-y-6">
              <Card className="p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold">น้ำหนัก</h2>
                  <Link
                    href={selected ? `/weight?user=${selected}` : "/weight"}
                    className="text-xs font-medium text-accent-deep hover:underline"
                  >
                    ดูแนวโน้ม
                  </Link>
                </div>

                {selected && trend?.latest ? (
                  <div className="mt-4">
                    <p className="font-display text-3xl tabular-nums">
                      {trend.latest.weight}
                      <span className="ml-1 text-sm font-normal text-muted">กก.</span>
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      ล่าสุด {formatThaiDate(trend.latest.recordedAt)}
                      {trend.change !== null
                        ? ` · 30 วัน ${trend.change > 0 ? "+" : ""}${trend.change} กก.`
                        : ""}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
                    <p className="text-sm leading-6 text-ink-soft">
                      {selected ? "ยังไม่มีบันทึกน้ำหนัก" : "เลือกสมาชิกเพื่อดูน้ำหนัก"}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      พิมพ์ใน LINE เช่น “ชั่งน้ำหนัก 72.5”
                    </p>
                  </div>
                )}
              </Card>

              <Card className="p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold">สมาชิกในบ้าน</h2>
                  <span className="text-xs text-muted">{users.length} บัญชี</span>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {users.map((user) => (
                    <li key={user.id}>
                      <Link
                        href={`/?user=${user.id}`}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition ${
                          selected === user.id
                            ? "border-accent/30 bg-accent-soft/50"
                            : "border-line bg-cream/50 hover:border-line-strong"
                        }`}
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-sm text-accent-deep">
                          {initialOf(user.displayName)}
                        </span>
                        <span className="min-w-0">
                          <span className="truncate block text-sm font-medium text-ink">
                            {user.displayName ?? "ผู้ใช้ LINE"}
                          </span>
                          <span className="text-xs text-muted">
                            เชื่อมต่อเมื่อ {formatThaiDate(user.createdAt)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Link
              href={selected ? `/food-log?user=${selected}&range=7` : "/food-log?range=7"}
              className="flex items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-4 text-sm text-ink-soft transition hover:border-line-strong"
            >
              <BowlIcon className="h-5 w-5 text-accent" />
              บันทึกอาหาร
            </Link>
            <Link
              href={selected ? `/goals?user=${selected}` : "/goals"}
              className="flex items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-4 text-sm text-ink-soft transition hover:border-line-strong"
            >
              <TargetIcon className="h-5 w-5 text-accent" />
              ตั้งเป้าหมาย
            </Link>
            <Link
              href={selected ? `/weight?user=${selected}` : "/weight"}
              className="flex items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-4 text-sm text-ink-soft transition hover:border-line-strong"
            >
              <ScaleIcon className="h-5 w-5 text-accent" />
              บันทึกน้ำหนัก
            </Link>
          </div>
        </>
      )}
    </>
  );
}
