import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import { Header, Footer, MobileNav } from "@/components/shell";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "PLAYBLOX — Roblox Digital Store",
    template: "%s | PLAYBLOX",
  },
  description:
    "Jelajahi katalog Robux dan gamepass Roblox di PLAYBLOX. Prototype marketplace tanpa transaksi asli.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <Providers>
          <a className="skip-link" href="#main">
            Lewati ke konten
          </a>
          <Header />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <MobileNav />
        </Providers>
      </body>
    </html>
  );
}
