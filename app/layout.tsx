import type { Metadata } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import "./globals.css";
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});
const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PLAYBLOX — Roblox Digital Store",
    template: "%s | PLAYBLOX",
  },
  description:
    "Jelajahi katalog Robux dan gamepass Roblox di PLAYBLOX. Katalog sedang dalam tahap uji coba.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={`${dmSans.variable} ${outfit.variable}`}>
        {children}
      </body>
    </html>
  );
}
