"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  ChevronLeft,
  ArrowRight,
  ArrowUpRight,
  ShoppingCart,
  Gamepad2,
  Check,
  Search,
  ChevronRight,
  Package,
  Filter,
} from "lucide-react";
import { money } from "@/lib/catalog";
import type {
  ViewGame as Game,
  ViewProduct as Product,
  CatalogMode,
  ViewCategory,
  ViewSku,
} from "@/lib/catalog-view";
import { useCart } from "@/lib/cart";
import { AddCatalogCart } from "./catalog-cart";
import { useCarouselRotation } from "./motion/rotation";
import { MotionGrid, MotionTabs, notify } from "./motion/system";
import { Art, Empty, SectionHeading } from "./ui";
export function FeaturedGames({ games }: { games: Game[] }) {
  const [ref, api] = useEmblaCarousel({
    align: "start",
    loop: true,
    slidesToScroll: 1,
    duration: 32,
    inViewThreshold: 0.5,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const {
    selected,
    snaps,
    visibleSlides,
    canPrev,
    canNext,
    running,
    revision,
    handlers,
  } = useCarouselRotation(api, 4000);
  return (
    <section
      className="featured featured-motion"
      aria-label="Game pilihan"
      aria-roledescription="carousel"
      data-rotating={running}
      {...handlers}
    >
      <div className="featured-top">
        <div>
          <span className="eyebrow light featured-label">
            <Gamepad2 size={14} /> KOLEKSI PLAYBLOX
          </span>
          <h1>Game Pilihan</h1>
          <p>Jelajahi gamepass dari game Roblox favoritmu.</p>
        </div>
        {snaps.length > 1 && (
          <div className="featured-controls">
            <button
              type="button"
              className="carousel-arrow"
              aria-label="Game sebelumnya"
              disabled={!canPrev}
              onClick={() => api?.scrollPrev()}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="carousel-arrow"
              aria-label="Game berikutnya"
              disabled={!canNext}
              onClick={() => api?.scrollNext()}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </div>
      <div className="embla" ref={ref}>
        <div className="embla-track">
          {games.map((g, i) => {
            const offscreen =
              visibleSlides !== null && !visibleSlides.includes(i);
            return (
              <div
                className="embla-slide"
                key={g.slug}
                inert={offscreen}
                aria-hidden={offscreen}
              >
                <GameCard game={g} priority={i < 4} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="featured-footer">
        <div className="carousel-dots" aria-label="Posisi carousel">
          {snaps.length > 1 &&
            snaps.map((_, i) => (
              <button
                type="button"
                key={i}
                aria-label={`Ke game ${games[i]?.name ?? i + 1}`}
                aria-current={selected === i ? "true" : undefined}
                onClick={() => api?.scrollTo(i)}
              >
                <span className="rotation-dot">
                  {selected === i && running && (
                    <span
                      className="rotation-fill"
                      key={`${selected}-${revision}`}
                    />
                  )}
                </span>
              </button>
            ))}
        </div>
        <Link href="/games" className="text-link">
          Semua game <ArrowUpRight size={15} />
        </Link>
      </div>
    </section>
  );
}
export function GameCard({
  game,
  priority = false,
}: {
  game: Game;
  priority?: boolean;
}) {
  const count = game.count;
  return (
    <Link
      href={"/games/" + game.slug}
      className="game-card"
      data-motion-key={game.slug}
    >
      <div className="game-visual">
        <Art src={game.art} className="game-art" priority={priority} />
        <span className="game-type">{game.tag}</span>
      </div>
      <div className="game-body">
        <div className="flex items-start justify-between gap-2">
          <h3>{game.name}</h3>
          <ChevronRight size={17} className="shrink-0 muted" />
        </div>
        <p>{count} produk dalam katalog</p>
        <span className="game-cta">
          Jelajahi katalog <ArrowRight size={14} />
        </span>
      </div>
    </Link>
  );
}
export function ProductCard({
  product: p,
  mode,
}: {
  product: Product;
  mode: CatalogMode;
}) {
  const add = useCart((s) => s.add);
  const [feedback, setFeedback] = useState(0);
  const added = feedback > 0;
  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(0), 1500);
    return () => clearTimeout(id);
  }, [feedback]);
  return (
    <article className="product-card" data-motion-key={p.id}>
      <div className="product-top">
        <Link href={"/products/" + p.id} tabIndex={-1} aria-label={p.name}>
          <Art src={p.art} className="product-art" />
        </Link>
        <div className="min-w-0">
          <p className="product-game">{p.gameName}</p>
          <Link href={"/products/" + p.id} className="product-name">
            {p.name}
          </Link>
          <span className="category-tag">
            <Package size={12} />
            {p.category}
          </span>
        </div>
      </div>
      <div className="product-bottom">
        <div className="price-stack">
          <span>
            {mode === "supabase" && p.availability === "unavailable"
              ? p.stockQuantity === 0
                ? "Stok habis"
                : "Tidak tersedia"
              : mode === "supabase" && p.availability === "preview"
                ? "Pratinjau"
                : "Harga"}
          </span>
          {mode === "supabase" && p.compareAtPrice != null && (
            <s className="product-original-price">{money(p.compareAtPrice)}</s>
          )}
          <strong>{money(p.price)}</strong>
        </div>
        <div className="flex gap-2 items-center">
          {mode === "demo" && (
            <button
              className={"icon-btn add-cart " + (added ? "is-added" : "")}
              aria-label={"Tambah " + p.name + " ke keranjang"}
              onClick={() => {
                add({
                  id: p.id,
                  name: p.name,
                  detail: p.gameName || p.category,
                  price: p.price,
                  art: p.art,
                });
                setFeedback((v) => v + 1);
                notify("Keranjang diperbarui", `${p.name} ada di keranjangmu.`);
              }}
            >
              {added ? <Check size={17} /> : <ShoppingCart size={17} />}
            </button>
          )}
          {mode === "supabase" && p.availability === "available" && (
            <AddCatalogCart
              compact
              name={p.name}
              intent={{
                kind: "product",
                productId: p.id,
                quantity: 1,
                seenPrice: p.price,
              }}
            />
          )}
          <Link href={"/products/" + p.id} className="btn primary buy-btn">
            {mode === "demo" ? "Beli" : "Detail"} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
      <span className="sr-only" role="status">
        {added ? p.name + " ditambahkan ke keranjang" : ""}
      </span>
    </article>
  );
}
export function HomeProducts({
  games,
  products,
  mode,
}: {
  games: Game[];
  products: Product[];
  mode: CatalogMode;
}) {
  const [selected, setGame] = useState(
    mode === "demo" ? "fish-it" : games[0]?.slug,
  );
  const game = games.some((g) => g.slug === selected)
    ? selected
    : games[0]?.slug;
  if (!game) return null;
  const list = products
    .filter((p) => p.game === game)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 9);
  return (
    <section className="section">
      <SectionHeading
        title="Gamepass & Item Pilihan"
        subtitle="Cari gamepass dan item dari game favoritmu."
        href={"/games/" + game}
      />
      <MotionTabs label="Filter game">
        {games.map((g) => (
          <button
            key={g.slug}
            className={"chip " + (game === g.slug ? "selected" : "")}
            aria-pressed={game === g.slug}
            onClick={() => setGame(g.slug)}
          >
            <Art src={g.art} className="chip-art" />
            {g.name}
          </button>
        ))}
      </MotionTabs>
      {list.length ? (
        <MotionGrid className="product-grid">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} mode={mode} />
          ))}
        </MotionGrid>
      ) : (
        <Empty
          title="Belum ada produk"
          description="Katalog game ini sedang disiapkan."
        />
      )}
    </section>
  );
}
export function GameDirectory({
  initialQuery = "",
  initialCategory = "",
  games,
  products,
  categories,
  skus,
  mode,
}: {
  initialQuery?: string;
  initialCategory?: string;
  games: Game[];
  products: Product[];
  categories: ViewCategory[];
  skus: ViewSku[];
  mode: CatalogMode;
}) {
  const [filter, setFilter] = useState(initialCategory);
  useEffect(() => setFilter(initialCategory), [initialCategory]);
  const filteredProducts = filter
    ? products.filter(
        (p) =>
          p.categorySlug === filter ||
          (mode === "demo" &&
            filter === "items" &&
            p.categorySlug !== "gamepass"),
      )
    : products;
  const sourceGames = filter
    ? games.filter((g) => filteredProducts.some((p) => p.game === g.slug))
    : games;
  const [q, setQ] = useState(initialQuery);
  useEffect(() => setQ(initialQuery), [initialQuery]);
  const term = q.trim().toLowerCase();
  const list = sourceGames.filter(
    (g) =>
      g.name.toLowerCase().includes(term) || g.tag.toLowerCase().includes(term),
  );
  const matches =
    term || filter
      ? filteredProducts.filter((p) => p.name.toLowerCase().includes(term))
      : [];
  const robuxMatches =
    term && !filter
      ? skus.filter(
          (s) =>
            s.name.toLowerCase().includes(term) ||
            `${s.amount} robux`.includes(term),
        )
      : [];
  return (
    <>
      <label className="input-shell search-local">
        <Search size={18} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama game atau produk"
          aria-label="Cari game atau produk"
        />
      </label>
      {categories.some((c) => c.group !== "robux") && (
        <MotionTabs className="chips mt-4" label="Kategori">
          <button
            className={"chip " + (!filter ? "selected" : "")}
            aria-pressed={!filter}
            onClick={() => setFilter("")}
          >
            Semua
          </button>
          {categories
            .filter((c) => c.group !== "robux")
            .map((c) => (
              <button
                key={c.slug}
                className={"chip " + (filter === c.slug ? "selected" : "")}
                aria-pressed={filter === c.slug}
                onClick={() => setFilter(c.slug)}
              >
                {c.name}
              </button>
            ))}
        </MotionTabs>
      )}
      <div className="section-heading mt-5">
        <h2>{term ? "Game ditemukan" : "Semua game"}</h2>
        <span className="muted text-sm">{list.length} game</span>
      </div>
      {list.length ? (
        <MotionGrid className="directory-grid">
          {list.map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </MotionGrid>
      ) : (
        <Empty
          title={games.length ? "Game tidak ditemukan" : "Belum ada game"}
          description={
            games.length
              ? "Coba kata kunci lain."
              : "Katalog game sedang disiapkan."
          }
        />
      )}
      {!!robuxMatches.length && (
        <section className="section">
          <SectionHeading title="Paket Robux ditemukan" />
          <div className="catalog-sku-grid">
            {robuxMatches.map((s) => (
              <Link
                key={s.id}
                href={
                  "/robux?method=" + s.method + "&category=" + s.categorySlug
                }
                className="catalog-sku"
              >
                <Art src={s.art} className="search-art" />
                <div>
                  <strong>{s.name}</strong>
                  <p>
                    {s.amount} Robux · {money(s.price)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {(term || filter) && (
        <section className="section">
          <SectionHeading
            title="Hasil produk"
            subtitle={`${matches.length} produk ditemukan`}
          />
          {matches.length ? (
            <MotionGrid className="product-grid">
              {matches.map((p) => (
                <ProductCard key={p.id} product={p} mode={mode} />
              ))}
            </MotionGrid>
          ) : (
            <Empty
              title="Produk tidak ditemukan"
              description="Coba kata kunci lain."
            />
          )}
        </section>
      )}
    </>
  );
}
export function GameProducts({
  game,
  products,
  mode,
}: {
  game: string;
  products: Product[];
  mode: CatalogMode;
}) {
  const [category, setCategory] = useState("Semua"),
    [q, setQ] = useState(""),
    [sort, setSort] = useState("default");
  const source = products.filter((p) => p.game === game);
  const cats = ["Semua", ...new Set(source.map((p) => p.category))];
  const list = source
    .filter(
      (p) =>
        (category === "Semua" || p.category === category) &&
        p.name.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : sort === "az"
            ? a.name.localeCompare(b.name)
            : 0,
    );
  return (
    <>
      <label className="input-shell search-local">
        <Search size={18} />
        <input
          placeholder="Cari produk di game ini..."
          aria-label="Cari produk"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <MotionTabs className="chips mt-4" label="Kategori produk">
        {cats.map((c) => (
          <button
            key={c}
            className={"chip " + (c === category ? "selected" : "")}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {c}
            <span className="chip-count">
              {c === "Semua"
                ? source.length
                : source.filter((p) => p.category === c).length}
            </span>
          </button>
        ))}
      </MotionTabs>
      <div className="sort-row">
        <span className="muted text-sm" role="status">
          {list.length} produk
        </span>
        <label className="sort-label">
          <Filter size={15} />
          <span>Urutkan</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="default">Rekomendasi</option>
            <option value="low">Harga terendah</option>
            <option value="high">Harga tertinggi</option>
            <option value="az">Nama A–Z</option>
          </select>
        </label>
      </div>
      {list.length ? (
        <MotionGrid className="product-grid">
          {list.map((p) => (
            <ProductCard product={p} key={p.id} mode={mode} />
          ))}
        </MotionGrid>
      ) : (
        <Empty
          title={
            source.length ? "Produk tidak ditemukan" : "Produk sedang disiapkan"
          }
          description={
            source.length
              ? "Ubah kategori atau kata kunci pencarian."
              : "Belum ada produk yang dipublikasikan untuk game ini."
          }
        />
      )}
    </>
  );
}
