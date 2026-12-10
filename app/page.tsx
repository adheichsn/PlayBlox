import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  PackageCheck,
  Headphones,
  UserRound,
  Hourglass,
  Gift,
} from "lucide-react";
import { Promotions } from "@/components/promotions";
import { FeaturedGames, HomeProducts } from "@/components/catalog";
import { Art, SectionHeading, FAQ } from "@/components/ui";
const categories = [
  {
    name: "Robux",
    desc: "Pilih nominal Robux",
    href: "/robux",
    art: "/art/robux/robux.webp",
  },
  {
    name: "Gamepass",
    desc: "Jelajahi semua game",
    href: "/games",
    art: "/art/categories/gamepass.webp",
  },
  {
    name: "In-game Items",
    desc: "Crate & item pilihan",
    href: "/games",
    art: "/art/categories/items.webp",
  },
];
export default function Home() {
  return (
    <div className="wrap home">
      <FeaturedGames />
      <section className="section">
        <SectionHeading
          title="Kategori Pilihan"
          subtitle="Mau belanja apa hari ini?"
        />
        <div className="category-grid">
          {categories.map((c) => (
            <Link key={c.name} href={c.href} className="category-card">
              <div>
                <h3>{c.name}</h3>
                <p>{c.desc}</p>
                <span className="text-link">
                  Jelajahi <ChevronRight size={14} />
                </span>
              </div>
              <Art src={c.art} className="category-art" />
            </Link>
          ))}
        </div>
      </section>
      <section className="robux-strip">
        <div className="robux-intro">
          <span className="eyebrow light">PILIHAN ROBUX</span>
          <h2>Top up Robux</h2>
          <p>Pilih paket yang sesuai kebutuhanmu.</p>
        </div>
        {[
          {
            n: "Via Username",
            d: "Pilih nominal",
            m: "username",
            I: UserRound,
          },
          { n: "Paket Hemat", d: "Pilih nominal", m: "hemat", I: Hourglass },
          { n: "Gift Card", d: "Voucher digital", m: "voucher", I: Gift },
        ].map(({ n, d, m, I }) => (
          <Link className="method-mini" key={m} href={"/robux?method=" + m}>
            <span className="method-icon">
              <I size={22} />
            </span>
            <div>
              <h3>{n}</h3>
              <p>{d}</p>
            </div>
            <ChevronRight size={16} className="muted shrink-0" />
          </Link>
        ))}
      </section>
      <div className="promo-grid section">
        <Promotions />
        <Link href="/help" className="support-banner">
          <Headphones size={30} />
          <h2>Butuh bantuan?</h2>
          <p>Temukan panduan belanja dan informasi pesanan.</p>
          <span className="text-link">
            Pusat bantuan <ArrowRight size={15} />
          </span>
        </Link>
      </div>
      <HomeProducts />
      <section className="section">
        <SectionHeading
          title="Panduan belanja"
          subtitle="Kenali cara pembelian sebelum checkout."
          href="/help"
        />
        <div className="guide-grid">
          {[
            {
              title: "Cara memilih paket Robux",
              art: "/art/guides/robux.webp",
              href: "/robux",
            },
            {
              title: "Jelajahi gamepass Fish It!",
              art: "/art/guides/fish-it.webp",
              href: "/games/fish-it",
            },
            {
              title: "Cara melacak pesanan",
              art: "/art/guides/order.webp",
              href: "/track",
            },
          ].map((a) => (
            <Link key={a.title} href={a.href} className="guide-card">
              <Art src={a.art} className="guide-art" />
              <div>
                <span className="muted text-xs">Panduan PLAYBLOX</span>
                <h3>{a.title}</h3>
                <span className="text-link">
                  Baca panduan <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="section">
        <SectionHeading title="Pertanyaan umum" />
        <FAQ
          items={[
            {
              q: "Apakah sudah bisa membeli di PLAYBLOX?",
              a: "PLAYBLOX sedang dalam tahap uji coba. Pembayaran dan pengiriman belum aktif.",
            },
            {
              q: "Apakah perlu password Roblox?",
              a: "Tidak. PLAYBLOX tidak meminta password, cookie, atau OTP Roblox.",
            },
            {
              q: "Bagaimana cara cek pesanan?",
              a: "Buka Cek Pesanan dan gunakan nomor pesanan contoh untuk melihat status.",
            },
          ]}
        />
      </section>
      <div className="trust-strip">
        {[
          {
            I: ShieldCheck,
            t: "Transparansi harga",
            d: "Rincian sebelum checkout",
          },
          {
            I: PackageCheck,
            t: "Status pesanan",
            d: "Progres pembayaran & pengiriman",
          },
          { I: Headphones, t: "Pusat bantuan", d: "Panduan pembelian" },
        ].map(({ I, t, d }) => (
          <div key={t}>
            <I size={24} />
            <div>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
