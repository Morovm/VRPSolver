import type { Metadata } from "next";
import localFont from "next/font/local";
import "@neshan-maps-platform/mapbox-gl/dist/NeshanMapboxGl.css";
import "./globals.css";

/**
 * Vazirmatn, self-hosted from the `vazirmatn` npm package.
 *
 * Deliberately not next/font/google and not a CDN: Google Fonts is fetched at
 * build time and CDNs at run time, and neither is dependable on an Iranian
 * network. Sourcing from node_modules keeps the exact version pinned in the
 * lockfile with no binaries committed to the repo.
 *
 * One variable file covers weights 100–900, so the whole UI needs a single
 * ~70 KB request. `display: "swap"` plus preload means the font is in the
 * critical path and arrives with the initial CSS — on localhost there is no
 * perceptible flash. "block" was rejected: if the file ever failed to load it
 * would leave text invisible for three seconds, which is a far worse thing to
 * happen in front of an audience than a brief fallback.
 */
const vazirmatn = localFont({
  src: "../node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  variable: "--font-vazirmatn",
  fallback: ["Tahoma", "Arial", "sans-serif"],
});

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
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
