import type { Metadata } from "next";
import Link from "next/link";

import { ChartIcon } from "@/components/layout/icons";
import { UserTabs } from "@/components/layout/user-tabs";
import { Card } from "@/components/ui/card";
import { BarChart, LineChart } from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { formatThaiDate } from "@/lib/format";
import { getDb } from "@/server/db/client";
import { getCurrentGoal } from "@/server/goals";
import { getDayReport, getWeightTrend } from "@/server/reports";
import { listUsers } from "@/server/users";

export const metadata: Metadata = {
  title: "ข้อมูลเชิงลึก",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InsightsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const userParam = typeof params.user === "string" ? params.user : undefined;
  const rangeParam = typeof params.range === "string" ? params.range : "7";
  const days = rangeParam === "30" ? 30 : 7;

  const users = await listUsers();
  const selected = users.find((user) => user.id === userParam)?.id;
  const db = await getDb();

  const [report, goal, trend] = await Promise.all([
    getDayReport(db, { userId: selected, days }),
    selected ? getCurrentGoal(db, selected) : Promise.resolve(null),
    selected ? getWeightTrend(db, selected, 30) : Promise.resolve(null),
  ]);

  const macroCalories = {
    protein: report.averageProtein * 4,
    carbohydrates: report.averageCarbohydrates * 4,
    fat: report.averageFat * 9,
  };
  const macroTotal = macroCalories.protein + macroCalories.carbohydrates + macroCalories.fat;
  const macroPercent = {
    protein: macroTotal > 0 ? Math.round((macroCalories.protein / macroTotal) * 100) : 0,
    carbohydrates: macroTotal > 0 ? Math.round((macroCalories.carbohydrates / macroTotal) * 100) : 0,
    fat: macroTotal > 0 ? Math.round((macroCalories.fat / macroTotal) * 100) : 0,
  };

  const daysWithEntries = report.series.filter((point) => point.entries > 0).length;
  const weightPoints =
    trend?.points.map((point) => ({
      label: formatThaiDate(point.recordedAt),
      value: point.weight,
    })) ?? [];

  return (
    <>
      <PageHeader
        eyebrow="ข้อมูลเชิงลึก"
        title="รูปแบบการกินของคุณ"
        description="สรุปค่าเฉลี่ย 7 หรือ 30 วัน อาหารที่กินบ่อย และแนวโน้มน้ำหนัก เพื่อเห็นภาพรวมโดยไม่ต้องไล่ทีละรายการ"
      />

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <UserTabs
          users={users}
          selected={selected}
          basePath="/insights"
          extra={{ range: String(days) }}
        />
        <div className="flex gap-2">
          {[
            { value: "7", label: "7 วัน" },
            { value: "30", label: "30 วัน" },
          ].map((option) => (
            <Link
              key={option.value}
              href={`/insights?${new URLSearchParams({
                ...(selected ? { user: selected } : {}),
                range: option.value,
              }).toString()}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                String(days) === option.value
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-paper text-ink-soft hover:border-line-strong"
              }`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      {users.length === 0 ? (
        <Card className="mt-8">
          <EmptyState
            icon={<ChartIcon className="h-6 w-6" />}
            title="ยังไม่มีข้อมูลให้วิเคราะห์"
            description="เมื่อเชื่อมต่อ LINE และเริ่มบันทึกอาหาร ข้อมูลสรุปจะปรากฏที่นี่"
          />
        </Card>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label={`เฉลี่ย ${days} วัน`}
              value={report.averageCalories}
              unit="kcal/วัน"
              hint={goal ? `เป้าหมาย ${goal.dailyCalories} kcal` : "ยังไม่ได้ตั้งเป้าหมาย"}
              tone="accent"
            />
            <Stat label="โปรตีนเฉลี่ย" value={report.averageProtein} unit="g/วัน" />
            <Stat label="คาร์บเฉลี่ย" value={report.averageCarbohydrates} unit="g/วัน" />
            <Stat label="ไขมันเฉลี่ย" value={report.averageFat} unit="g/วัน" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card className="p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">แคลอรี่รายวัน</h2>
                <span className="text-xs text-muted">
                  บันทึก {daysWithEntries}/{days} วัน · {report.totals.entries} รายการ
                </span>
              </div>
              <div className="mt-4">
                <BarChart
                  data={report.series.map((point) => ({
                    label: point.label,
                    value: point.calories,
                  }))}
                  goal={goal?.dailyCalories ?? null}
                  unit="kcal"
                  ariaLabel={`กราฟแคลอรี่ ${days} วัน`}
                />
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold">สัดส่วนสารอาหาร</h2>
              {macroTotal > 0 ? (
                <div className="mt-5 space-y-4">
                  {[
                    { label: "โปรตีน", value: macroPercent.protein, color: "bg-accent" },
                    { label: "คาร์โบไฮเดรต", value: macroPercent.carbohydrates, color: "bg-sage" },
                    { label: "ไขมัน", value: macroPercent.fat, color: "bg-ink-soft" },
                  ].map((macro) => (
                    <div key={macro.label}>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-ink-soft">{macro.label}</span>
                        <span className="tabular-nums text-muted">{macro.value}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
                        <div className={`h-full rounded-full ${macro.color}`} style={{ width: `${macro.value}%` }} />
                      </div>
                    </div>
                  ))}
                  <p className="text-xs leading-5 text-muted">
                    คำนวณจากค่าเฉลี่ยต่อวัน (โปรตีน/คาร์บ 4 kcal ต่อกรัม, ไขมัน 9 kcal ต่อกรัม)
                  </p>
                </div>
              ) : (
                <p className="mt-5 text-sm text-muted">ยังไม่มีข้อมูลเพียงพอสำหรับสัดส่วนสารอาหาร</p>
              )}
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold">อาหารที่กินบ่อย</h2>
              {report.topFoods.length === 0 ? (
                <p className="mt-4 text-sm text-muted">ยังไม่มีรายการอาหารในช่วงนี้</p>
              ) : (
                <ol className="mt-4 space-y-3">
                  {report.topFoods.map((food, index) => (
                    <li key={food.foodName} className="flex items-center gap-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cream text-xs text-muted">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{food.foodName}</span>
                      <span className="text-xs text-muted">{food.count} ครั้ง</span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card className="p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">แนวโน้มน้ำหนัก 30 วัน</h2>
                {trend && trend.change !== null && (
                  <span className="text-xs text-muted">
                    {trend.change > 0 ? "+" : ""}
                    {trend.change} กก.
                  </span>
                )}
              </div>
              <div className="mt-4">
                {selected ? (
                  <LineChart
                    points={weightPoints}
                    unit="กก."
                    ariaLabel="กราฟน้ำหนัก 30 วัน"
                    goal={goal?.targetWeight ?? null}
                  />
                ) : (
                  <p className="py-8 text-center text-sm text-muted">เลือกสมาชิกเพื่อดูแนวโน้มน้ำหนัก</p>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
