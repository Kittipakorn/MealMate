"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { detail?: string };
        setError(data.detail ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="passcode" className="text-sm font-medium text-ink-soft">
          รหัสผ่านครัวเรือน
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-line bg-cream px-4 py-3 text-[15px] text-ink placeholder:text-muted/70 focus:border-accent/40 focus:bg-paper"
          placeholder="••••••••"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-deep">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || passcode.length === 0}
        className="w-full rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-paper transition hover:bg-ink-soft disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
