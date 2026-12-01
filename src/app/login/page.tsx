import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/layout/brand";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="flex justify-center">
          <Brand />
        </div>

        <div className="mt-8 rounded-3xl border border-line bg-paper p-7 shadow-card">
          <h1 className="font-display text-2xl font-semibold">เข้าใช้งาน MealMate</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            ใส่รหัสผ่านครัวเรือนเพื่อดูข้อมูลโภชนาการของคุณ
          </p>

          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-muted">
          ข้อมูลของคุณเก็บอยู่ในเครื่องนี้เท่านั้น
        </p>
      </div>
    </main>
  );
}
