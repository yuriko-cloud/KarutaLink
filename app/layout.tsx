import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ワカルタ！ | 世界にひとつのかるたメーカー",
  description: "写真と読み札で、顔と名前を覚えるかるたを作ろう。",
  icons: {
    icon: "/favicon.png", // public直下のファイル名に合わせる
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {/* 
          ヘッダーは各ページの KarutaGeneral.tsx 内で 
          巨大なものを作成するため、ここでは children だけを返します。
        */}
        {children}
      </body>
    </html>
  );
}

