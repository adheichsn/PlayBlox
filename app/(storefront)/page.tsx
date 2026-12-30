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
} from "lucide-react";
import { Promotions } from "@/components/promotions";
import { HomeGameWorlds, HomeProductRail } from "@/components/home-worlds";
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
            <div className="world-brand-line">
              <span aria-hidden="true" />
              <span>PLAYBLOX</span>
            </div>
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

          {methods.length > 0 && (
            <section className="wrap world-content" aria-label="Metode Robux">
              <SectionHeading title="Pilih metode top up" />
              <div className="world-methods">
                {methods.map((m) => {
                  const Icon = m.recipientType === "voucher" ? Gift : UserRound;
                  return (
                    <Link
                      className="method-mini"
                      key={m.code}
                      href={"/robux?method=" + m.code}
                    >
                      <span className="method-icon">
                        <Icon size={22} />
                      </span>
                      <div>
                        <h3>{m.name}</h3>
                        <p>
                          {m.slaMin !== null && m.slaMax !== null
                            ? `${m.slaMin}–${m.slaMax} hari`
                            : m.description}
                        </p>
                      </div>
                      <ChevronRight size={16} className="muted shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {banners.length > 0 && (
            <div className="wrap world-content">
              <Promotions slides={banners} />
            </div>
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
                  <p>Temukan produk untuk petualangan berikutnya.</p>
                </div>
                <Link href="/games" className="world-outline">
                  Semua produk <ArrowUpRight size={16} />
                </Link>
              </div>
              <HomeProductRail products={products} mode={mode} />
            </div>
          </section>
          <section
            className="world-band world-games"
            aria-labelledby="worlds-title"
          >
            <Scene src="/art/sections/worlds.webp" />
            <div className="wrap world-section-inner">
              <HomeGameWorlds games={ordered.slice(0, 20)} />
            </div>
          </section>
        </>
      )}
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
