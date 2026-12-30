import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Headphones,
  Gamepad2,
  Coins,
  PackageCheck,
  Gift,
  UserRound,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { Promotions } from "@/components/promotions";
import {
  HomeGameWorlds,
  HomeProductRail,
  HomeProductCatalog,
} from "@/components/home-worlds";
import { SectionHeading, FAQ } from "@/components/ui";
import { getCatalog } from "@/lib/server/catalog";
import { CatalogStatus } from "@/components/catalog-status";

function Scene({ src, priority = false }: { src: string; priority?: boolean }) {
  return (
    <div className="world-scene" aria-hidden="true">
      <Image
        src={src}
        alt=""
        fill
        priority={priority}
        sizes="100vw"
        quality={80}
      />
    </div>
  );
}

export default async function Home() {
  const { games, products, categories, methods, banners, mode, state } =
    await getCatalog();
  const ordered = [...games].sort(
    (a, b) =>
      (a.featuredRank ?? Number.MAX_SAFE_INTEGER) -
      (b.featuredRank ?? Number.MAX_SAFE_INTEGER),
  );
  const featured = products.filter((p) => p.featured);
  const highlights = (
    featured.length ? featured : products.length >= 6 ? products : []
  ).slice(0, 10);
  const empty =
    !games.length && !products.length && !methods.length && !categories.length;
  return (
    <div className="world-home">
      <section
        className="world-band world-hero"
        aria-labelledby="world-hero-title"
      >
        <Scene src="/art/sections/hero.webp" priority />
        <div className="wrap world-hero-inner">
          <div className="world-hero-copy">
            <h1 id="world-hero-title">
              Level up duniamu
              <br />
              di <em>Roblox.</em>
            </h1>
            <p>
              Jelajahi Robux, gamepass, dan item untuk pengalaman bermainmu.
            </p>
            <div className="world-hero-actions">
              <Link href="/robux" className="world-primary">
                Top up Robux <ArrowRight size={19} />
              </Link>
              <Link href="/games" className="world-outline">
                Jelajahi game <ArrowUpRight size={17} />
              </Link>
            </div>
            {state === "ready" && empty && (
              <p className="world-status">
                <span /> Katalog sedang disiapkan
              </p>
            )}
          </div>
        </div>
      </section>
      <div className="wrap world-services">
        <Link href="/robux">
          <span className="world-service-icon">
            <Coins size={24} />
          </span>
          <div>
            <h3>Top up Robux</h3>
            <p>Pilih metode dan nominal</p>
          </div>
          <ChevronRight size={18} />
        </Link>
        <Link href="/games">
          <span className="world-service-icon">
            <Gamepad2 size={25} />
          </span>
          <div>
            <h3>Gamepass & item</h3>
            <p>Jelajahi katalog</p>
          </div>
          <ChevronRight size={18} />
        </Link>
        <Link href="/track">
          <span className="world-service-icon">
            <PackageCheck size={24} />
          </span>
          <div>
            <h3>Cek pesanan</h3>
            <p>Informasi status</p>
          </div>
          <ChevronRight size={18} />
        </Link>
        <Link href="/help">
          <span className="world-service-icon">
            <Headphones size={24} />
          </span>
          <div>
            <h3>Pusat bantuan</h3>
            <p>Panduan belanja</p>
          </div>
          <ChevronRight size={18} />
        </Link>
      </div>

      {state === "unavailable" ? (
        <div className="wrap world-content">
          <CatalogStatus unavailable />
        </div>
      ) : (
        <>
          {categories.length > 0 && (
            <section
              className="wrap world-content"
              aria-label="Kategori pilihan"
            >
              <SectionHeading title="Kategori pilihan" />
              <div className="world-category-list">
                {categories.map((c) => {
                  const Icon = c.group === "robux" ? Coins : Gamepad2;
                  return (
                    <Link
                      key={c.slug}
                      href={
                        (c.group === "robux" ? "/robux" : "/games") +
                        "?category=" +
                        c.slug
                      }
                    >
                      <Icon size={18} />
                      <span>{c.name}</span>
                      <ChevronRight size={14} />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section
            className="wrap world-content world-robux-wrap"
            aria-labelledby="world-robux-title"
          >
            <div className="world-band world-robux-banner">
              <Scene src="/art/sections/worlds.webp" />
              <div className="world-robux-intro">
                <h2 id="world-robux-title">Top up Robux</h2>
                <p>
                  {methods.length
                    ? "Pilih metode dan nominal yang sesuai denganmu."
                    : "Metode dan nominal akan tersedia setelah dipublikasikan."}
                </p>
                <Link href="/robux" className="world-primary">
                  Lihat nominal <ArrowRight size={17} />
                </Link>
              </div>
              {methods.length > 0 && (
                <div className="world-methods">
                  {methods.slice(0, 3).map((m) => {
                    const Icon =
                      m.recipientType === "voucher" ? Gift : UserRound;
                    return (
                      <Link
                        className="world-method-card"
                        key={m.code}
                        href={"/robux?method=" + encodeURIComponent(m.code)}
                      >
                        <span className="world-method-icon">
                          <Icon size={21} />
                        </span>
                        <div>
                          <h3>{m.name}</h3>
                          <p>
                            {m.description ||
                              (m.slaMin !== null && m.slaMax !== null
                                ? `${m.slaMin}–${m.slaMax} hari`
                                : "Lihat pilihan nominal")}
                          </p>
                        </div>
                        <ChevronRight size={16} />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section
            className="wrap world-content world-games"
            aria-labelledby="worlds-title"
          >
            <HomeGameWorlds games={ordered.slice(0, 20)} />
          </section>

          {banners.length > 0 && (
            <section
              className="wrap world-content"
              aria-label="Promo dan informasi"
            >
              <SectionHeading title="Promo & informasi" />
              <Promotions slides={banners} />
            </section>
          )}

          <section
            className="world-band world-products"
            aria-labelledby="world-products-title"
          >
            <Scene src="/art/sections/products.webp" />
            <div className="wrap world-section-inner">
              <div className="world-heading">
                <div>
                  <h2 id="world-products-title">Gamepass & item pilihan</h2>
                  <p>
                    {highlights.length
                      ? "Temukan pilihan untuk petualangan berikutnya."
                      : products.length
                        ? "Jelajahi seluruh produk pada katalog di bawah."
                        : "Koleksi gamepass dan item sedang disiapkan."}
                  </p>
                </div>
                <Link href="#world-catalog" className="world-outline">
                  Semua produk <ArrowUpRight size={16} />
                </Link>
              </div>
              {highlights.length > 0 && (
                <HomeProductRail products={highlights} mode={mode} />
              )}
            </div>
          </section>

          <section
            id="world-catalog"
            className="wrap world-content"
            aria-labelledby="world-catalog-title"
          >
            <HomeProductCatalog products={products} mode={mode} />
          </section>
        </>
      )}
      <section className="wrap world-content" aria-label="Panduan belanja">
        <SectionHeading
          title="Panduan belanja"
          href="/help#panduan"
          label="Lihat panduan"
        />
        <div className="world-guides">
          <Link href="/help#panduan" className="world-guide">
            <span className="world-service-icon">
              <BookOpen size={24} />
            </span>
            <div>
              <h3>Cara berbelanja</h3>
              <p>Pahami langkah pemesanan Robux dan gamepass.</p>
            </div>
            <ArrowUpRight size={18} />
          </Link>
          <Link href="/track" className="world-guide">
            <span className="world-service-icon">
              <PackageCheck size={24} />
            </span>
            <div>
              <h3>Lacak pesanan</h3>
              <p>Cek status melalui nomor pesanan dan kunci pelacakan.</p>
            </div>
            <ArrowUpRight size={18} />
          </Link>
          <Link href="/help#privasi" className="world-guide">
            <span className="world-service-icon">
              <ShieldCheck size={24} />
            </span>
            <div>
              <h3>Jaga keamanan akun</h3>
              <p>Jangan bagikan password, cookie, atau OTP Roblox.</p>
            </div>
            <ArrowUpRight size={18} />
          </Link>
        </div>
      </section>
      <div className="wrap world-content world-faq">
        <section aria-label="Pertanyaan umum">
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
                a: "Buka menu Cek Pesanan dan ikuti petunjuk untuk melihat status pesananmu.",
              },
            ]}
          />
        </section>
        <aside className="world-help">
          <Headphones size={30} />
          <h2>Butuh bantuan?</h2>
          <p>Temukan panduan, informasi layanan, dan bantuan pesanan.</p>
          <Link href="/help" className="text-link">
            Pusat bantuan <ArrowRight size={16} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
