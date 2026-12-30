"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import { Art } from "./art";
import { money } from "@/lib/catalog";
import {
  cleanQuery,
  findCatalogMatches,
  searchHref,
  SEARCH_LIMIT,
  type SearchCatalog,
  type SearchResult,
} from "@/lib/storefront-search";

export const resultLabels = {
  game: "Game",
  product: "Gamepass & item",
  robux: "Robux",
};

function Suggestion({
  result,
  onClick,
}: {
  result: SearchResult;
  onClick: () => void;
}) {
  return (
    <Link
      href={result.href}
      onClick={onClick}
      className="pb-search-result"
      data-search-result
    >
      <Art src={result.art} className="search-art" />
      <span className="pb-search-result-copy">
        <strong>{result.title}</strong>
        <small>
          {result.detail}
          {result.availability === "preview"
            ? " · Pratinjau"
            : result.availability === "unavailable"
              ? " · Tidak tersedia"
              : ""}
        </small>
      </span>
      {result.price !== undefined && (
        <span className="pb-search-price">{money(result.price)}</span>
      )}
      <ArrowUpRight size={14} aria-hidden="true" />
    </Link>
  );
}
export function StorefrontSearch({ catalog }: { catalog: SearchCatalog }) {
  const router = useRouter(),
    path = usePathname();
  const [q, setQ] = useState(""),
    [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const term = cleanQuery(q);
  const results = useMemo(
    () => findCatalogMatches(catalog, term),
    [catalog, term],
  );
  const shown = useMemo(() => {
    // Reserve space for each result type, rather than letting one crowded group hide all others.
    return (["game", "product", "robux"] as const).flatMap((type) =>
      results
        .filter((r) => r.type === type)
        .slice(0, type === "product" ? 4 : 2),
    );
  }, [results]);
  const close = () => setOpen(false);
  useEffect(() => {
    setOpen(false);
    setQ("");
  }, [path]);
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    const outside = (event: PointerEvent) => {
      if (!form.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", keys);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);

  function keyboard(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      input.current?.focus();
      close();
      return;
    }
    if (!open || !term || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    const links = Array.from(
      form.current?.querySelectorAll<HTMLElement>("[data-search-result]") ?? [],
    );
    if (!links.length) return;
    event.preventDefault();
    const current = links.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "ArrowDown"
        ? current + 1
        : current < 0
          ? links.length - 1
          : current - 1;
    if (next < 0 || next >= links.length) input.current?.focus();
    else links[next].focus();
  }

  return (
    <form
      ref={form}
      className="global-search pb-search"
      role="search"
      aria-label="Pencarian toko"
      action="/search"
      onSubmit={(event) => {
        event.preventDefault();
        if (!term) {
          input.current?.focus();
          return;
        }
        close();
        router.push(searchHref(term));
        input.current?.blur();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={keyboard}
    >
      <Search size={19} aria-hidden="true" />
      <input
        ref={input}
        name="q"
        type="text"
        aria-label="Cari game atau produk"
        placeholder="Cari Robux, game, atau gamepass..."
        autoComplete="off"
        maxLength={SEARCH_LIMIT}
        aria-controls={open && term ? "global-search-results" : undefined}
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQ(event.target.value);
          setOpen(true);
        }}
      />
      {q ? (
        <button
          type="button"
          aria-label="Hapus pencarian"
          className="pb-search-clear"
          onClick={() => {
            setQ("");
            input.current?.focus();
          }}
        >
          <X size={16} />
        </button>
      ) : (
        <kbd className="search-shortcut" aria-hidden="true">
          Ctrl K
        </kbd>
      )}
      <button className="search-enter" type="submit" disabled={!term}>
        Cari
      </button>
      {open && term && (
        <div
          className="search-results pb-search-results"
          id="global-search-results"
        >
          <div className="pb-search-heading">
            <strong>Hasil pencarian</strong>
            <span role="status">
              {catalog.state === "unavailable"
                ? "Belum dapat dimuat"
                : results.length + " hasil"}
            </span>
          </div>
          {shown.length ? (
            (["game", "product", "robux"] as const).map((type) => {
              const group = shown.filter((r) => r.type === type);
              return group.length ? (
                <div key={type} className="pb-search-group">
                  <h3>{resultLabels[type]}</h3>
                  {group.map((result) => (
                    <Suggestion
                      key={result.key}
                      result={result}
                      onClick={close}
                    />
                  ))}
                </div>
              ) : null;
            })
          ) : (
            <div className="pb-search-empty">
              <Search size={24} />
              <p>
                {catalog.state === "unavailable"
                  ? "Katalog belum dapat dimuat."
                  : "Tidak ada hasil untuk pencarian ini."}
              </p>
              <small>
                {catalog.state === "unavailable"
                  ? "Coba kembali beberapa saat lagi."
                  : "Coba nama game, produk, atau nominal Robux lain."}
              </small>
            </div>
          )}
          <Link
            href={searchHref(term)}
            onClick={close}
            className="pb-search-all"
            data-search-result
          >
            Lihat semua hasil <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </form>
  );
}
