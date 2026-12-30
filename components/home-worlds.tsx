"use client";

import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Package,
} from "lucide-react";
import type { ViewGame, ViewProduct, CatalogMode } from "@/lib/catalog-view";
import { Art } from "./art";
import { ProductCard } from "./catalog";
import { useCarouselRotation } from "./motion/rotation";

export function HomeProductRail({
  products,
  mode,
}: {
  products: ViewProduct[];
  mode: CatalogMode;
}) {
  const [ref, api] = useEmblaCarousel({
    align: "start",
    loop: true,
    duration: 32,
    inViewThreshold: 0.25,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const { handlers, visibleSlides, canPrev, canNext, running } =
    useCarouselRotation(api, 5200);
  return (
    <div
      className="world-rail-shell"
      {...handlers}
      data-rotating={running}
      aria-label="Produk pilihan"
      aria-roledescription="carousel"
    >
      <div className="world-rail" ref={ref}>
        <div className="world-rail-track">
          {products.map((p, i) => {
            const hidden = visibleSlides !== null && !visibleSlides.includes(i);
            return (
              <div
                className="world-rail-slide"
                key={p.id}
                inert={hidden}
                aria-hidden={hidden}
              >
                <ProductCard product={p} mode={mode} />
              </div>
            );
          })}
        </div>
      </div>
      {(canPrev || canNext) && (
        <div className="world-controls world-product-controls">
          <button
            type="button"
            aria-label="Produk sebelumnya"
            disabled={!canPrev}
            onClick={() => api?.scrollPrev()}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            aria-label="Produk berikutnya"
            disabled={!canNext}
            onClick={() => api?.scrollNext()}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

export function HomeGameWorlds({ games }: { games: ViewGame[] }) {
  const [ref, api] = useEmblaCarousel({
    align: "start",
    loop: true,
    duration: 34,
    inViewThreshold: 0.25,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const { handlers, visibleSlides, canPrev, canNext, running } =
    useCarouselRotation(api, 4800);
  const rows = games.length <= 4 ? 1 : 2;
  const count = Math.ceil(games.length / rows);
  const columns = Array.from({ length: count }, (_, i) => [
    games[i],
    ...(rows === 2 && games[i + count] ? [games[i + count]] : []),
  ]);
  return (
    <div className="world-game-content" {...handlers} data-rotating={running}>
      <div className="world-heading world-plain-heading">
        <div>
          <h2 id="worlds-title">Jelajahi dunia Roblox</h2>
          <p>Pilih game favorit dan lihat koleksi produknya.</p>
        </div>
        <div className="world-heading-actions">
          {(canPrev || canNext) && (
            <div className="world-controls world-plain-controls">
              <button
                type="button"
                aria-label="Game sebelumnya"
                disabled={!canPrev}
                onClick={() => api?.scrollPrev()}
              >
                <ChevronLeft size={19} />
              </button>
              <button
                type="button"
                aria-label="Game berikutnya"
                disabled={!canNext}
                onClick={() => api?.scrollNext()}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          )}
          <Link className="text-link" href="/games">
            Semua game <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
      {games.length ? (
        <div
          className="world-game-viewport"
          ref={ref}
          aria-label="Koleksi game"
          aria-roledescription="carousel"
        >
          <div className="world-game-track" data-rows={rows} data-count={count}>
            {columns.map((column, i) => {
              const hidden =
                visibleSlides !== null && !visibleSlides.includes(i);
              return (
                <div
                  className="world-game-column"
                  key={column[0].slug}
                  inert={hidden}
                  aria-hidden={hidden}
                >
                  {column.map((game) => (
                    <Link
                      className="world-game-tile"
                      key={game.slug}
                      href={"/games/" + game.slug}
                    >
                      <Art src={game.art} className="world-game-art" />
                      <div className="world-game-name">
                        <div>
                          <h3>{game.name}</h3>
                          <p>{game.count} produk</p>
                        </div>
                        <ChevronRight size={17} />
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="world-empty world-empty-plain">
          <Gamepad2 size={25} />
          <div>
            <h3>Belum ada game</h3>
            <p>Koleksi game sedang disiapkan.</p>
          </div>
        </div>
      )}
    </div>
  );
}

const PAGE_SIZE = 12;

export function HomeProductCatalog({
  products,
  mode,
}: {
  products: ViewProduct[];
  mode: CatalogMode;
}) {
  const [game, setGame] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const games = Array.from(
    new Map(products.map((p) => [p.game, p.gameName])).entries(),
  );
  const gameFilter = games.some(([id]) => id === game) ? game : "";
  const gameProducts = products.filter(
    (p) => !gameFilter || p.game === gameFilter,
  );
  const categories = Array.from(
    new Map(gameProducts.map((p) => [p.categorySlug, p.category])).entries(),
  );
  const categoryFilter = categories.some(([id]) => id === category)
    ? category
    : "";
  const list = gameProducts.filter(
    (p) => !categoryFilter || p.categorySlug === categoryFilter,
  );
  const shown = list.slice(0, limit);
  return (
    <div>
      <div className="world-heading world-plain-heading">
        <div>
          <h2 id="world-catalog-title">Katalog gamepass & item</h2>
          <p>Temukan produk berdasarkan game atau kategori.</p>
        </div>
        <Link className="text-link" href="/games">
          Semua game <ArrowUpRight size={15} />
        </Link>
      </div>
      {products.length > 0 ? (
        <>
          {games.length > 1 && (
            <div
              className="world-catalog-filters"
              aria-label="Filter katalog berdasarkan game"
            >
              <button
                type="button"
                aria-pressed={!gameFilter}
                onClick={() => {
                  setGame("");
                  setCategory("");
                  setLimit(PAGE_SIZE);
                }}
              >
                Semua game
              </button>
              {games.map(([id, name]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={id === gameFilter}
                  onClick={() => {
                    setGame(id);
                    setCategory("");
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <div className="world-catalog-meta">
            <span aria-live="polite">
              Menampilkan {shown.length} dari {list.length} produk
            </span>
            {categories.length > 1 && (
              <label className="world-category-select">
                Kategori
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  <option value="">Semua kategori</option>
                  {categories.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="world-catalog-grid">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} mode={mode} />
            ))}
          </div>
          {shown.length < list.length && (
            <div className="world-catalog-more">
              <button
                type="button"
                className="btn outline"
                onClick={() => setLimit((v) => v + PAGE_SIZE)}
              >
                Tampilkan lebih banyak <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="world-empty world-empty-plain">
          <Package size={25} />
          <div>
            <h3>Belum ada produk</h3>
            <p>Produk akan muncul setelah dipublikasikan.</p>
          </div>
        </div>
      )}
    </div>
  );
}
