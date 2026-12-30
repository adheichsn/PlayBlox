import Link from "next/link";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { getCatalog } from "@/lib/server/catalog";
import { Art, Breadcrumb } from "@/components/ui";
import { CatalogStatus } from "@/components/catalog-status";
import { money } from "@/lib/catalog";
import {
  cleanQuery,
  findCatalogMatches,
  searchHref,
  searchType,
  searchTypes,
  SEARCH_LIMIT,
  SEARCH_PAGE_SIZE,
} from "@/lib/storefront-search";

export const metadata = {
  title: "Hasil pencarian",
  robots: { index: false, follow: true },
};
const labels = {
  all: "Semua",
  game: "Game",
  product: "Gamepass & item",
  robux: "Robux",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>;
}) {
  const params = await searchParams;
  const query = cleanQuery(params.q);
  const type = searchType(params.type);
  const catalog = await getCatalog();
  const results = findCatalogMatches(catalog, query);
  const filtered =
    type === "all" ? results : results.filter((r) => r.type === type);
  const pages = Math.max(1, Math.ceil(filtered.length / SEARCH_PAGE_SIZE));
  const requestPage = Number(params.page);
  const page = Number.isSafeInteger(requestPage)
    ? Math.max(1, Math.min(pages, requestPage))
    : 1;
  return (
    <div className="wrap inner-page pb-search-page">
      <Breadcrumb items={[{ label: "Pencarian" }]} />
      <header className="pb-search-page-head">
        <h1 className="page-title">Hasil pencarian</h1>
        <p className="muted">
          {query
            ? "Pencarian untuk “" + query + "”"
            : "Cari game, gamepass, item, atau nominal Robux."}
        </p>
        <form
          action="/search"
          className="pb-local-search"
          aria-label="Perbarui pencarian"
        >
          <Search size={20} aria-hidden="true" />
          <input
            key={query}
            name="q"
            defaultValue={query}
            maxLength={SEARCH_LIMIT}
            placeholder="Ketik kata kunci..."
            aria-label="Kata kunci pencarian"
          />
          <button className="btn primary" type="submit">
            Cari
          </button>
        </form>
      </header>
      {catalog.state === "unavailable" ? (
        <CatalogStatus unavailable />
      ) : query ? (
        <>
          <nav className="pb-result-filters" aria-label="Jenis hasil">
            {searchTypes.map((t) => (
              <Link
                key={t}
                href={searchHref(query, t)}
                aria-current={type === t ? "page" : undefined}
              >
                {labels[t]}{" "}
                <span>
                  {t === "all"
                    ? results.length
                    : results.filter((r) => r.type === t).length}
                </span>
              </Link>
            ))}
          </nav>
          <p className="pb-result-count" role="status">
            {filtered.length} hasil{" "}
            {type === "all" ? "" : labels[type].toLowerCase()}
          </p>
          {filtered.length ? (
            <div className="pb-result-grid">
              {filtered
                .slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE)
                .map((r) => (
                  <Link href={r.href} key={r.key} className="pb-result-card">
                    <Art src={r.art} className="search-art" />
                    <div>
                      <small>{labels[r.type]}</small>
                      <h2>{r.title}</h2>
                      <p>{r.detail}</p>
                      {r.price !== undefined && (
                        <strong>{money(r.price)}</strong>
                      )}
                      {r.availability && r.availability !== "available" && (
                        <span className="pb-result-status">
                          {r.availability === "preview"
                            ? "Pratinjau"
                            : "Tidak tersedia"}
                        </span>
                      )}
                    </div>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                ))}
            </div>
          ) : (
            <div className="pb-search-page-empty">
              <Search size={32} />
              <h2>Tidak ada hasil</h2>
              <p>
                Coba kata kunci yang berbeda atau pilih jenis hasil lainnya.
              </p>
              <Link href="/games" className="btn secondary">
                Jelajahi game <ArrowRight size={16} />
              </Link>
            </div>
          )}
          {pages > 1 && (
            <nav className="pb-pagination" aria-label="Halaman hasil pencarian">
              {page > 1 && (
                <Link
                  href={searchHref(query, type, page - 1)}
                  className="btn secondary"
                >
                  <ArrowLeft size={16} /> Sebelumnya
                </Link>
              )}
              <span>
                Halaman {page} dari {pages}
              </span>
              {page < pages && (
                <Link
                  href={searchHref(query, type, page + 1)}
                  className="btn secondary"
                >
                  Berikutnya <ArrowRight size={16} />
                </Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="pb-search-page-empty">
          <Search size={32} />
          <h2>Mulai pencarianmu</h2>
          <p>Masukkan nama game atau produk untuk menemukan katalog terkait.</p>
          <Link href="/games" className="btn secondary">
            Jelajahi game <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </div>
  );
}
