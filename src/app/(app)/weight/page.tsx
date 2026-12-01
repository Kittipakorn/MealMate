import type { Metadata } from "next";

import { ScaleIcon } from "@/components/layout/icons";
import { UserTabs } from "@/components/layout/user-tabs";
import { Card } from "@/components/ui/card";
import { LineChart } from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { bangkokDateTimeInput } from "@/lib/date";
import { formatThaiDate } from "@/lib/format";
import { getDb } from "@/server/db/client";
import { getCurrentGoal } from "@/server/goals";
import { getWeightTrend } from "@/server/reports";
import { listUsers } from "@/server/users";

import { addWeightAction } from "./actions";

export const metadata: Metadata = {
  title: "น้ำหนัก",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WeightPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const userParam = typeof params.user === "string" ? params.user : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;
  const saved = params.saved === "1";

  const users = await listUsers();
  const selected = users.find((user) => user.id === userParam)?.id ?? users[0]?.id;
  const db = await getDb();

  const [trend, goal] = selected
    ? await Promise.all([getWeightTrend(db, selected, 30), getCurrentGoal(db, selected)])
    : [{ points: [], latest: null, change: null }, null];

  const chartPoints = trend.points.map((point) => ({
    label: formatThaiDate(point.recordedAt),
    value: point.weight,
  }));

  const targetGap =
    trend.latest && goal?.targetWeight !== null && goal?.targetWeight !== undefined
      ? Math.round((trend.latest.weight - goal.targetWeight) * 10) / 10
      : null;

  return (
    <>
      <PageHeader
        eyebrow="น้ำหนัก"
        title="น้ำหนักและแนวโน้ม"
        description="บันทึกน้ำหนักผ่าน LINE หรือหน้านี้ แล้วดูการเปลี่ยนแปลงย้อนหลัง 30 วัน"
      />

      <div className="mt-6">
        <UserTabs users={users} selected={selected} basePath="/weight" />
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent-deep">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="mt-5 rounded-2xl border border-sage/30 bg-sage-soft px-4 py-3 text-sm text-sage">
          บันทึกน้ำหนักแล้ว
        </p>
      )}

      {users.length === 0 || !selected ? (
        <Card className="mt-8">
          <EmptyState
            icon={<ScaleIcon className="h-6 w-6" />}
            title="ยังไม่มีบัญชี LINE"
            description="เพิ่มเพื่อนมีลเมตใน LINE แล้วส่งข้อความแรก จากนั้นกลับมาบันทึกน้ำหนักได้ที่นี่"
          />
        </Card>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="น้ำหนักล่าสุด"
              value={trend.latest ? trend.latest.weight : "—"}
              unit={trend.latest ? "กก." : undefined}
              hint={trend.latest ? formatThaiDate(trend.latest.recordedAt) : "ยังไม่มีข้อมูล"}
              tone="accent"
            />
            <Stat
              label="เปลี่ยนแปลง 30 วัน"
              value={trend.change === null ? "—" : `${trend.change > 0 ? "+" : ""}${trend.change}`}
              unit={trend.change === null ? undefined : "กก."}
              hint={trend.change === null ? "ต้องมีอย่างน้อย 2 ครั้ง" : undefined}
            />
            <Stat
              label="เป้าหมาย"
              value={goal?.targetWeight ?? "—"}
              unit={goal?.targetWeight ? "กก." : undefined}
              hint={goal ? `แคลอรี่ ${goal.dailyCalories} kcal/วัน` : "ยังไม่ได้ตั้งเป้าหมาย"}
            />
            <Stat
              label="ห่างเป้าหมาย"
              value={targetGap === null ? "—" : Math.abs(targetGap)}
              unit={targetGap === null ? undefined : "กก."}
              hint={
                targetGap === null
                  ? "ยังไม่มีเป้าหมายน้ำหนัก"
                  : targetGap > 0
                    ? "ยังต้องลดอีก"
                    : targetGap < 0
                      ? "ต่ำกว่าเป้าหมายแล้ว"
                      : "ถึงเป้าหมายแล้ว"
              }
            />
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold">แนวโน้ม 30 วัน</h2>
              <div className="mt-4">
                <LineChart
                  points={chartPoints}
                  unit="กก."
                  ariaLabel="กราฟน้ำหนักย้อนหลัง 30 วัน"
                  goal={goal?.targetWeight ?? null}
                />
              </div>
              <p className="mt-3 text-xs text-muted">
                เส้นประสีส้มคือน้ำหนักเป้าหมาย ข้อมูลแสดงเฉพาะวันที่มีการบันทึก
              </p>
            </Card>

            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold">บันทึกน้ำหนัก</h2>
              <form action={addWeightAction} className="mt-4 space-y-4">
                <input type="hidden" name="userId" value={selected} />
                <label className={labelClass}>
                  น้ำหนัก (กก.)
                  <input
                    name="weight"
                    type="number"
                    min={20}
                    max={400}
                    step="0.1"
                    required
                    placeholder="72.5"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  วันที่ชั่ง
                  <input
                    name="recordedAt"
                    type="datetime-local"
                    defaultValue={bangkokDateTimeInput()}
                    required
                    className={inputClass}
                  />
                </label>
                <button type="submit" className={primaryButtonClass}>
                  บันทึกน้ำหนัก
                </button>
              </form>
            </Card>
          </div>

          <Card className="mt-6 p-6">
            <h2 className="font-display text-lg font-semibold">รายการล่าสุด</h2>
            {trend.points.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
                <p className="text-sm leading-6 text-ink-soft">ยังไม่มีบันทึกน้ำหนัก</p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  พิมพ์ใน LINE เช่น “ชั่งน้ำหนัก 72.5” หรือกรอกฟอร์มด้านบน
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {[...trend.points].reverse().slice(0, 12).map((point) => (
                  <li key={point.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span className="text-ink-soft">{formatThaiDate(point.recordedAt)}</span>
                    <span className="font-display text-lg tabular-nums">{point.weight} กก.</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
