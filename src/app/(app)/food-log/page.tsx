import type { Metadata } from "next";
import Link from "next/link";

import { UserTabs } from "@/components/layout/user-tabs";
import { BowlIcon } from "@/components/layout/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  selectClass,
} from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { bangkokDateTimeInput, bangkokDayRange, bangkokTimeLabel } from "@/lib/date";
import { formatThaiMonthDay } from "@/lib/format";
import { confidenceLabels, mealTypeLabels } from "@/lib/labels";
import { getDb } from "@/server/db/client";
import { dailyTotals, listFoodLogs } from "@/server/food-logs";
import { getCurrentGoal } from "@/server/goals";
import { listUsers } from "@/server/users";

import { createFoodLogAction, deleteFoodLogAction, updateFoodLogAction } from "./actions";

export const metadata: Metadata = {
  title: "บันทึกอาหาร",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function FoodLogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const userParam = typeof params.user === "string" ? params.user : undefined;
  const rangeParam = typeof params.range === "string" ? params.range : "7";
  const range = ["1", "7", "30"].includes(rangeParam) ? Number(rangeParam) : 7;
  const error = typeof params.error === "string" ? params.error : undefined;
  const saved = params.saved === "1";

  const users = await listUsers();
  const selected = users.find((user) => user.id === userParam)?.id;
  const db = await getDb();
  const { from, to } = bangkokDayRange(range);

  const [logs, totals, goal] = await Promise.all([
    listFoodLogs(db, { userId: selected, from, to, limit: 200 }),
    dailyTotals(db, { userId: selected, from, to }),
    selected ? getCurrentGoal(db, selected) : Promise.resolve(null),
  ]);

  const defaultUserId = selected ?? users[0]?.id ?? "";

  return (
    <>
      <PageHeader
        eyebrow="บันทึกอาหาร"
        title="ประวัติการกิน"
        description="รายการที่บันทึกผ่าน LINE หรือเพิ่มเองจะรวมอยู่ที่นี่ พร้อมยอดโภชนาการของช่วงที่เลือก"
      />

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <UserTabs
          users={users}
          selected={selected}
          basePath="/food-log"
          extra={{ range: String(range) }}
        />
        <div className="flex gap-2">
          {[
            { value: "1", label: "วันนี้" },
            { value: "7", label: "7 วัน" },
            { value: "30", label: "30 วัน" },
          ].map((option) => (
            <Link
              key={option.value}
              href={`/food-log?${new URLSearchParams({
                ...(selected ? { user: selected } : {}),
                range: option.value,
              }).toString()}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                String(range) === option.value
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-paper text-ink-soft hover:border-line-strong"
              }`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent-deep">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="mt-5 rounded-2xl border border-sage/30 bg-sage-soft px-4 py-3 text-sm text-sage">
          บันทึกเรียบร้อยแล้ว
        </p>
      )}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="แคลอรี่"
          value={Math.round(totals.calories)}
          unit="kcal"
          hint={goal ? `เป้าหมาย ${goal.dailyCalories} kcal` : `${totals.entries} รายการ`}
          tone="accent"
        />
        <Stat label="โปรตีน" value={totals.protein} unit="g" />
        <Stat label="คาร์โบไฮเดรต" value={totals.carbohydrates} unit="g" />
        <Stat label="ไขมัน" value={totals.fat} unit="g" />
      </div>

      {users.length === 0 ? (
        <Card className="mt-8">
          <EmptyState
            icon={<BowlIcon className="h-6 w-6" />}
            title="ยังไม่มีบัญชี LINE"
            description="เพิ่มเพื่อนมีลเมตใน LINE แล้วส่งข้อความแรก บัญชีจะปรากฏที่นี่ก่อนเริ่มบันทึกอาหาร"
          />
        </Card>
      ) : (
        <>
          <Card className="mt-8 p-6">
            <h2 className="font-display text-lg font-semibold">เพิ่มรายการอาหาร</h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              ใช้เมื่อไม่มีเวลาแชตกับบอท ค่าที่กรอกจะถูกบันทึกเป็นค่าประมาณของคุณเอง
            </p>

            <form action={createFoodLogAction} className="mt-5 grid gap-4 md:grid-cols-4">
              <input type="hidden" name="range" value={range} />

              <label className={labelClass}>
                สมาชิก
                <select name="userId" defaultValue={defaultUserId} className={selectClass}>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.displayName?.trim() || "ผู้ใช้ LINE"}
                    </option>
                  ))}
                </select>
              </label>

              <label className={`${labelClass} md:col-span-2`}>
                ชื่ออาหาร
                <input
                  name="foodName"
                  required
                  maxLength={255}
                  placeholder="ข้าวผัดหมู"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                ปริมาณ
                <input
                  name="portionDescription"
                  maxLength={255}
                  placeholder="1 จาน"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                แคลอรี่ (kcal)
                <input
                  name="calories"
                  type="number"
                  min={0}
                  max={20000}
                  step={1}
                  required
                  placeholder="450"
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
                  placeholder="18"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                คาร์บ (g)
                <input
                  name="carbohydrates"
                  type="number"
                  min={0}
                  max={2000}
                  step="0.1"
                  required
                  placeholder="55"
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
                  placeholder="16"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                มื้อ
                <select name="mealType" defaultValue="lunch" className={selectClass}>
                  {Object.entries(mealTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className={labelClass}>
                เวลาที่กิน
                <input
                  name="eatenAt"
                  type="datetime-local"
                  defaultValue={bangkokDateTimeInput()}
                  required
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                ความมั่นใจ
                <select name="confidence" defaultValue="" className={selectClass}>
                  <option value="">ไม่ระบุ</option>
                  {Object.entries(confidenceLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end md:col-span-4">
                <button type="submit" className={primaryButtonClass}>
                  บันทึกรายการ
                </button>
              </div>
            </form>
          </Card>

          <section className="mt-10" aria-labelledby="food-log-list">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="food-log-list" className="font-display text-xl font-semibold">
                รายการในช่วง {range === 1 ? "วันนี้" : `${range} วัน`}
              </h2>
              <span className="text-xs text-muted">{logs.length} รายการ</span>
            </div>

            {logs.length === 0 ? (
              <Card className="mt-4">
                <EmptyState
                  icon={<BowlIcon className="h-6 w-6" />}
                  title="ยังไม่มีบันทึกอาหาร"
                  description="พิมพ์บอกบอทใน LINE เช่น 'ข้าวผัดหมู 1 จาน' แล้วรายการจะมาอยู่ที่นี่"
                />
              </Card>
            ) : (
              <div className="mt-4 space-y-3">
                {logs.map((log) => (
                  <Card key={log.id} className="overflow-hidden">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition hover:bg-cream/50">
                        <span className="w-14 shrink-0 text-xs tabular-nums text-muted">
                          {bangkokTimeLabel(log.eatenAt)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">
                            {log.foodName}
                            {log.portionDescription ? (
                              <span className="ml-1 font-normal text-muted">
                                · {log.portionDescription}
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {formatThaiMonthDay(log.eatenAt)} · {mealTypeLabels[log.mealType]} ·{" "}
                            {log.displayName?.trim() || "ผู้ใช้ LINE"}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block font-display text-lg tabular-nums">
                            {Math.round(log.calories)}
                          </span>
                          <span className="block text-[10px] text-muted">kcal</span>
                        </span>
                        <span className="text-xs text-muted group-open:hidden">แก้ไข</span>
                      </summary>

                      <div className="border-t border-line bg-cream/40 px-5 py-5">
                        <p className="text-xs text-muted">
                          โปรตีน {log.protein} g · คาร์บ {log.carbohydrates} g · ไขมัน {log.fat} g
                          {log.confidence ? ` · ${confidenceLabels[log.confidence]}` : ""}
                          {log.createdBy === "line" ? " · บันทึกผ่าน LINE" : ""}
                        </p>

                        <form action={updateFoodLogAction} className="mt-4 grid gap-3 md:grid-cols-4">
                          <input type="hidden" name="id" value={log.id} />
                          <input type="hidden" name="userId" value={log.userId} />
                          <input type="hidden" name="range" value={range} />

                          <label className={labelClass}>
                            ชื่ออาหาร
                            <input
                              name="foodName"
                              defaultValue={log.foodName}
                              required
                              maxLength={255}
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            ปริมาณ
                            <input
                              name="portionDescription"
                              defaultValue={log.portionDescription ?? ""}
                              maxLength={255}
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            แคลอรี่
                            <input
                              name="calories"
                              type="number"
                              min={0}
                              max={20000}
                              defaultValue={log.calories}
                              required
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            เวลา
                            <input
                              name="eatenAt"
                              type="datetime-local"
                              defaultValue={bangkokDateTimeInput(log.eatenAt)}
                              required
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            โปรตีน
                            <input
                              name="protein"
                              type="number"
                              min={0}
                              max={2000}
                              step="0.1"
                              defaultValue={log.protein}
                              required
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            คาร์บ
                            <input
                              name="carbohydrates"
                              type="number"
                              min={0}
                              max={2000}
                              step="0.1"
                              defaultValue={log.carbohydrates}
                              required
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            ไขมัน
                            <input
                              name="fat"
                              type="number"
                              min={0}
                              max={2000}
                              step="0.1"
                              defaultValue={log.fat}
                              required
                              className={inputClass}
                            />
                          </label>
                          <label className={labelClass}>
                            มื้อ
                            <select name="mealType" defaultValue={log.mealType} className={selectClass}>
                              {Object.entries(mealTypeLabels).map(([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="md:col-span-4">
                            <button type="submit" className={primaryButtonClass}>
                              บันทึกการแก้ไข
                            </button>
                          </div>
                        </form>

                        <form action={deleteFoodLogAction} className="mt-4">
                          <input type="hidden" name="id" value={log.id} />
                          <input type="hidden" name="userId" value={log.userId} />
                          <input type="hidden" name="range" value={range} />
                          <button type="submit" className={dangerButtonClass}>
                            ลบรายการนี้
                          </button>
                        </form>
                      </div>
                    </details>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
