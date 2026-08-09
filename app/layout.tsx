import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voxel Rally — Arcade Terrain Racing",
  description: "iPhone Safari向けthree.jsボクセル地形アーケードレースゲーム。",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Voxel Rally",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  other: { "codex-preview": "development" },
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
