import type { Metadata, Viewport } from "next";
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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:8899"),
  title: {
    default: "MealMate — ผู้ช่วยโภชนาการ",
    template: "%s · MealMate",
  },
  description: "แดชบอร์ดติดตามโภชนาการและน้ำหนักของ MealMate",
  icons: {
    icon: [
      { url: "/brand/meal-mate-mark.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "MealMate — ผู้ช่วยโภชนาการ",
    description: "แดชบอร์ดติดตามโภชนาการและน้ำหนักของ MealMate",
    images: ["/brand/meal-mate-icon.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#E2622F",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen bg-cream text-ink antialiased">{children}</body>
    </html>
  );
}
