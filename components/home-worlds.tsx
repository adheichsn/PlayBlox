"use client";

import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState } from "react";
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
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [controls, setControls] = useState({ prev: false, next: false });
  const [visible, setVisible] = useState<number[] | null>(null);
  const [selected, setSelected] = useState("all");
  const games = Array.from(
    new Map(products.map((p) => [p.game, p.gameName])).entries(),
  );
  const filter = games.some(([slug]) => slug === selected) ? selected : "all";
  const list = products
    .filter((p) => filter === "all" || p.game === filter)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 16);

  useEffect(() => {
    if (!api) return;
    const sync = () => {
      setControls({ prev: api.canScrollPrev(), next: api.canScrollNext() });
      const indexes = api.slidesInView();
      setVisible(indexes.length ? indexes : null);
    };
    sync();
    api.on("select", sync).on("reInit", sync).on("slidesInView", sync);
    return () => {
      api.off("select", sync).off("reInit", sync).off("slidesInView", sync);
    };
  }, [api]);
  useEffect(() => {
    if (api) api.scrollTo(0, true);
  }, [api, filter]);

  return (
    <div>
      {games.length > 1 && (
        <div className="world-filter" aria-label="Filter produk">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setSelected("all")}
          >
            Semua
          </button>
          {games.map(([slug, name]) => (
            <button
              key={slug}
              type="button"
              aria-pressed={filter === slug}
              onClick={() => setSelected(slug)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {list.length > 0 ? (
        <div className="world-rail-shell">
          <div className="world-rail" ref={ref} aria-label="Produk pilihan">
            <div className="world-rail-track">
              {list.map((p, i) => {
                const hidden = visible !== null && !visible.includes(i);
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
          {(controls.prev || controls.next) && (
            <div className="world-controls world-product-controls">
              <button
                type="button"
                aria-label="Produk sebelumnya"
                disabled={!controls.prev}
                onClick={() => api?.scrollPrev()}
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                aria-label="Produk berikutnya"
                disabled={!controls.next}
                onClick={() => api?.scrollNext()}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="world-empty">
          <Package size={28} />
          <div>
            <h3>Belum ada produk</h3>
            <p>Gamepass dan item akan muncul setelah dipublikasikan.</p>
          </div>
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
  const columns = Array.from({ length: Math.ceil(games.length / 2) }, (_, i) =>
    games.slice(i * 2, i * 2 + 2),
  );
  return (
    <div className="world-game-content" {...handlers} data-rotating={running}>
      <div className="world-heading">
        <div>
          <h2 id="worlds-title">Jelajahi dunia Roblox</h2>
          <p>Temukan game favorit dan koleksi produknya.</p>
        </div>
        {(canPrev || canNext) && (
          <div className="world-controls">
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
      </div>
      {games.length > 0 ? (
        <div
          className="world-game-viewport"
          ref={ref}
          aria-label="Koleksi game"
        >
          <div className="world-game-track">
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
                        <h3>{game.name}</h3>
                        <ChevronRight size={15} />
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="world-empty">
          <Gamepad2 size={28} />
          <div>
            <h3>Belum ada game</h3>
            <p>Koleksi game sedang disiapkan.</p>
          </div>
        </div>
      )}
      <Link className="world-outline" href="/games">
        Lihat semua game <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}
