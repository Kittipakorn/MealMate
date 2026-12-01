import type { Metadata } from "next";

import { TargetIcon } from "@/components/layout/icons";
import { UserTabs } from "@/components/layout/user-tabs";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { formatThaiDate } from "@/lib/format";
import { getDb } from "@/server/db/client";
import { getCurrentGoal, listGoals } from "@/server/goals";
import { listUsers } from "@/server/users";

import { setGoalAction } from "./actions";

export const metadata: Metadata = {
  title: "เป้าหมาย",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function GoalsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const userParam = typeof params.user === "string" ? params.user : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;
  const saved = params.saved === "1";

  const users = await listUsers();
  const selected = users.find((user) => user.id === userParam)?.id ?? users[0]?.id;
  const db = await getDb();

  const [current, history] = selected
    ? await Promise.all([getCurrentGoal(db, selected), listGoals(db, { userId: selected, limit: 10 })])
    : [null, []];

  return (
    <>
      <PageHeader
        eyebrow="เป้าหมาย"
        title="เป้าหมายโภชนาการ"
        description="ตั้งเป้าหมายรายวันเป็นเวอร์ชันใหม่ได้เรื่อย ๆ ระบบจะใช้ค่าล่าสุดและเก็บประวัติไว้ให้ดูย้อนหลัง"
      />

      <div className="mt-6">
        <UserTabs users={users} selected={selected} basePath="/goals" />
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent-deep">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="mt-5 rounded-2xl border border-sage/30 bg-sage-soft px-4 py-3 text-sm text-sage">
          บันทึกเป้าหมายใหม่แล้ว
        </p>
      )}

      {users.length === 0 || !selected ? (
        <Card className="mt-8">
          <EmptyState
            icon={<TargetIcon className="h-6 w-6" />}
            title="ยังไม่มีบัญชี LINE"
            description="เพิ่มเพื่อนมีลเมตใน LINE แล้วส่งข้อความแรก จากนั้นกลับมาตั้งเป้าหมายได้ที่นี่"
          />
        </Card>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold">
              {current ? "ปรับเป้าหมาย" : "ตั้งเป้าหมายแรก"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              การบันทึกจะสร้างเวอร์ชันใหม่ที่มีผลทันที โดยไม่แก้ประวัติเดิม
            </p>

            <form action={setGoalAction} className="mt-5 grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="userId" value={selected} />

              <label className={labelClass}>
                แคลอรี่ต่อวัน (kcal)
                <input
                  name="dailyCalories"
                  type="number"
                  min={500}
                  max={20000}
                  required
                  defaultValue={current?.dailyCalories ?? 1800}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                น้ำหนักเป้าหมาย (กก.)
                <input
                  name="targetWeight"
                  type="number"
                  min={20}
                  max={400}
                  step="0.1"
                  defaultValue={current?.targetWeight ?? ""}
                  placeholder="ไม่ระบุก็ได้"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                โปรตีน (g)
                <input
                  name="protein"
                  type="number"
                  min={0}
                  max={2000}
                  step="0.1"
                  required
                  defaultValue={current?.protein ?? 100}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                คาร์โบไฮเดรต (g)
                <input
                  name="carbohydrates"
                  type="number"
                  min={0}
                  max={2000}
                  step="0.1"
                  required
                  defaultValue={current?.carbohydrates ?? 200}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                ไขมัน (g)
                <input
                  name="fat"
                  type="number"
                  min={0}
                  max={2000}
                  step="0.1"
                  required
                  defaultValue={current?.fat ?? 60}
                  className={inputClass}
                />
              </label>

              <div className="flex items-end sm:col-span-2">
                <button type="submit" className={primaryButtonClass}>
                  บันทึกเป้าหมาย
                </button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold">เป้าหมายปัจจุบัน</h2>
            {current ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">แคลอรี่</dt>
                  <dd className="font-display text-2xl tabular-nums">{current.dailyCalories} kcal</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">โปรตีน</dt>
                  <dd className="tabular-nums">{current.protein} g</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">คาร์โบไฮเดรต</dt>
                  <dd className="tabular-nums">{current.carbohydrates} g</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">ไขมัน</dt>
                  <dd className="tabular-nums">{current.fat} g</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">น้ำหนักเป้าหมาย</dt>
                  <dd className="tabular-nums">
                    {current.targetWeight === null ? "—" : `${current.targetWeight} กก.`}
                  </dd>
                </div>
                <p className="pt-2 text-xs text-muted">มีผลตั้งแต่ {formatThaiDate(current.effectiveFrom)}</p>
              </dl>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/60 px-4 py-5">
                <p className="text-sm leading-6 text-ink-soft">ยังไม่ได้ตั้งเป้าหมาย</p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  กรอกฟอร์มด้านซ้ายเพื่อเริ่มติดตามแคลอรี่และสารอาหารรายวัน
                </p>
              </div>
            )}
          </Card>

          {history.length > 0 && (
            <Card className="p-6 lg:col-span-2">
              <h2 className="font-display text-lg font-semibold">ประวัติเป้าหมาย</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr>
                      <th className="pb-2 font-medium">เริ่มมีผล</th>
                      <th className="pb-2 text-right font-medium">แคลอรี่</th>
                      <th className="pb-2 text-right font-medium">โปรตีน</th>
                      <th className="pb-2 text-right font-medium">คาร์บ</th>
                      <th className="pb-2 text-right font-medium">ไขมัน</th>
                      <th className="pb-2 text-right font-medium">น้ำหนักเป้าหมาย</th>
                      <th className="pb-2 text-right font-medium">ที่มา</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {history.map((goal) => (
                      <tr key={goal.id}>
                        <td className="py-2.5 text-ink-soft">{formatThaiDate(goal.effectiveFrom)}</td>
                        <td className="py-2.5 text-right tabular-nums">{goal.dailyCalories}</td>
                        <td className="py-2.5 text-right tabular-nums">{goal.protein} g</td>
                        <td className="py-2.5 text-right tabular-nums">{goal.carbohydrates} g</td>
                        <td className="py-2.5 text-right tabular-nums">{goal.fat} g</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {goal.targetWeight === null ? "—" : `${goal.targetWeight} กก.`}
                        </td>
                        <td className="py-2.5 text-right text-xs text-muted">
                          {goal.createdBy === "line" ? "LINE" : "แดชบอร์ด"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
