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
import { getCatalog } from "@/lib/server/catalog";
import { CatalogStatus } from "@/components/catalog-status";
export default async function Home() {
  const catalog = await getCatalog();
  const { games, products, categories, methods, banners, mode, state } =
    catalog;
  const featured = games
    .filter((g) => g.featuredRank !== null)
    .sort((a, b) => a.featuredRank! - b.featuredRank!);
  const availableHero = featured.length ? featured : games.slice(0, 7);
  const hasCatalog =
    games.length > 0 || methods.length > 0 || categories.length > 0;
  return (
    <div className="wrap home">
      {state === "unavailable" ? (
        <CatalogStatus hero unavailable />
      ) : availableHero.length ? (
        <FeaturedGames games={availableHero} />
      ) : (
        <CatalogStatus
          hero
          title={hasCatalog ? "Selamat datang di PLAYBLOX" : undefined}
          description={
            hasCatalog ? "Jelajahi koleksi yang sudah tersedia." : undefined
          }
        />
      )}
      {!!categories.length && (
        <section className="section">
          <SectionHeading
            title="Kategori Pilihan"
            subtitle="Mau belanja apa hari ini?"
          />
          <div className="category-grid">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={
                  c.group === "robux"
                    ? "/robux?category=" + c.slug
                    : "/games?category=" + c.slug
                }
                className="category-card"
              >
                <div>
                  <h3>{c.name}</h3>
                  <p>
                    {c.group === "robux"
                      ? "Pilih nominal Robux"
                      : c.group === "gamepass"
                        ? "Jelajahi gamepass"
                        : "Jelajahi item"}
                  </p>
                  <span className="text-link">
                    Jelajahi <ChevronRight size={14} />
                  </span>
                </div>
                <Art
                  src={
                    c.group === "robux"
                      ? "/art/robux/robux.webp"
                      : "/art/categories/" + c.group + ".webp"
                  }
                  className="category-art"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!methods.length && (
        <section className="robux-strip">
          <div className="robux-intro">
            <span className="eyebrow light">PILIHAN ROBUX</span>
            <h2>Top up Robux</h2>
            <p>Pilih paket yang sesuai kebutuhanmu.</p>
          </div>
          {methods
            .map((method) => ({
              n: method.name,
              d:
                method.slaMin !== null && method.slaMax !== null
                  ? `${method.slaMin}–${method.slaMax} hari`
                  : method.description,
              m: method.code,
              I: method.recipientType === "voucher" ? Gift : UserRound,
            }))
            .map(({ n, d, m, I }) => (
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
      )}
      {(hasCatalog || banners.length > 0) && (
        <div
          className={
            "promo-grid section" + (!banners.length ? " catalog-single" : "")
          }
        >
          <Promotions slides={banners} />
          <Link href="/help" className="support-banner">
            <Headphones size={30} />
            <h2>Butuh bantuan?</h2>
            <p>Temukan panduan belanja dan informasi pesanan.</p>
            <span className="text-link">
              Pusat bantuan <ArrowRight size={15} />
            </span>
          </Link>
        </div>
      )}
      {products.length > 0 && (
        <HomeProducts
          games={games.filter((g) => g.count > 0)}
          products={products}
          mode={mode}
        />
      )}
      {hasCatalog && (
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
                href: mode === "demo" ? "/robux" : "/help#panduan",
              },
              {
                title: "Jelajahi gamepass Roblox",
                art: "/art/categories/gamepass.webp",
                href: "/games",
              },
              {
                title: "Cara melacak pesanan",
                art: "/art/guides/order.webp",
                href: mode === "demo" ? "/track" : "/help#panduan",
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
      )}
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
              a:
                mode === "demo"
                  ? "Buka Cek Pesanan dan gunakan nomor pesanan contoh untuk melihat status."
                  : "Fitur pelacakan pesanan akan tersedia setelah transaksi diaktifkan.",
            },
          ]}
        />
      </section>
      {hasCatalog && (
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
              d:
                mode === "demo"
                  ? "Progres pembayaran & pengiriman"
                  : "Dalam tahap persiapan",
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
      )}
    </div>
  );
}
