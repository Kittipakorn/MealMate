import type { Metadata } from "next";
import { Anuphan, Trirong } from "next/font/google";

import "./globals.css";

const sans = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

const display = Trirong({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-trirong",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "MealMate — ผู้ช่วยโภชนาการ",
    template: "%s · MealMate",
  },
  description: "แดชบอร์ดติดตามโภชนาการและน้ำหนักของ MealMate",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen bg-cream text-ink antialiased">{children}</body>
    </html>
  );
}
