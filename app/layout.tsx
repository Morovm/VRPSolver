import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@neshan-maps-platform/mapbox-gl/dist/NeshanMapboxGl.css";
import "./globals.css";

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "سیستم بهینه‌سازی لجستیک",
  description: "سیستم مدیریت و بهینه‌سازی مسیرهای تحویل",
  generator: "v0.app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
