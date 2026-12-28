export function CatalogLoading() {
  return (
    <div
      className="ad-catalog-loading"
      role="status"
      aria-label="Memuat katalog"
    >
      <div className="ad-skeleton ad-skeleton-title" />
      <section className="ad-panel">
        <div className="ad-skeleton ad-skeleton-toolbar" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="ad-skeleton ad-skeleton-row" />
        ))}
      </section>
    </div>
  );
}
