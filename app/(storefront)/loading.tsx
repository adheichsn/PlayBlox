export default function Loading() {
  return (
    <div className="wrap inner-page" role="status" aria-label="Memuat katalog">
      <div className="catalog-skeleton" aria-hidden="true" />
      <p className="muted mt-4">Memuat katalog…</p>
    </div>
  );
}
