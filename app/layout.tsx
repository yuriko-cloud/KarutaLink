import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Karuta Link",
  description: "Play karuta to remember faces and names.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {/* 🔵 共通ヘッダー */}
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            background: "var(--primary)",
color: "white",
            backdropFilter: "blur(8px)",
            borderBottom: "1px solid #e5e7eb",
          }}
        >
          <div
            className="container"
            style={{
              paddingTop: 14,
              paddingBottom: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Link href="/" className="appTitle" style={{ color: "white" }}>
  Karuta Link
</Link>
            <div className="muted" style={{ color: "rgba(255,255,255,0.8)" }}>
            Private link sharing</div>
          </div>
        </div>

        {/* 🔵 各ページの中身 */}
        {children}
      </body>
    </html>
  );
}