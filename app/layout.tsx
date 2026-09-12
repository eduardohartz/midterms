import type { Metadata, Viewport } from "next";
import { Public_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import "./globals.css";

// The site's one typeface. The CSS variable feeds Tailwind's font-sans (app/globals.css).
const publicSans = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-public-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://midterms.online"),
  title: {
    default: "midterms.online — the 2026 U.S. midterm elections",
    template: "%s — midterms.online",
  },
  description:
    "Every 2026 House, Senate, and governor race: map, odds, results, candidates, and who is paying to support or oppose them.",
};

export const viewport: Viewport = {
  themeColor: "#F6F7F9",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-md focus:bg-paper focus:px-3 focus:py-2 focus:text-sm focus:font-semibold"
        >
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 sm:pt-10">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
