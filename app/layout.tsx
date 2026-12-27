import type { Metadata } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import { Providers } from "@/components/providers";
import { Header, Footer, MobileNav } from "@/components/shell";
import "./globals.css";
import { getCatalog } from "@/lib/server/catalog";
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
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { games, products, skus, categories, announcements, mode, state } =
    await getCatalog();
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={`${dmSans.variable} ${outfit.variable}`}>
        <Providers demo={mode === "demo"}>
          <a className="skip-link" href="#main">
            Lewati ke konten
          </a>
          <Header
            {...{
              games,
              products,
              skus,
              categories,
              announcements,
              mode,
              state,
            }}
          />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer demo={mode === "demo"} />
          <MobileNav />
        </Providers>
      </body>
    </html>
  );
}
