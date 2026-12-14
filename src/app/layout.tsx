import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Radio_Canada, Radio_Canada_Big } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { HeaderAndNav } from "@/components/layout/ChannelNav";
import { Footer, GlobalModals, StickyBottomAd } from "@/components/layout/Footer";
import { RouteTransitionLoader } from "@/components/layout/RouteTransitionLoader";

const radioCanada = Radio_Canada({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-radio",
});

const radioCanadaBig = Radio_Canada_Big({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-radio-big",
});

export const metadata: Metadata = {
  title: "Berita Terkini Hari Ini, Kabar Akurat Terbaru Indonesia - Nginfoyuk",
  description:
    "Portal berita nasional, ekonomi, tekno, bola, megapolitan, gaya hidup, video, dan galeri foto terkini dari Nusantara.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${radioCanada.variable} ${radioCanadaBig.variable}`}>
      <body suppressHydrationWarning className="theme-light min-h-screen flex flex-col">
        <ThemeProvider>
          <Suspense fallback={null}>
            <RouteTransitionLoader />
          </Suspense>
          <Suspense fallback={<div className="h-[104px] w-full bg-masthead" />}>
            <HeaderAndNav />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
          <StickyBottomAd />
          <GlobalModals />
        </ThemeProvider>
      </body>
    </html>
  );
}
