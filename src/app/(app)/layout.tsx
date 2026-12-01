import { redirect } from "next/navigation";

import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { isAuthenticated } from "@/lib/auth";

// Every dashboard page depends on the session cookie and live data.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const authenticated = await isAuthenticated();
  if (!authenticated) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-cream">
      <Sidebar />
      <div className="md:pl-[268px]">
        <MobileNav />
        <main className="mx-auto w-full max-w-5xl px-5 pb-16 pt-8 md:px-10 md:pt-12">
          {children}
        </main>
      </div>
    </div>
  );
}
