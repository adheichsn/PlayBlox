export default function Loading() {
  return (
    <div
      className="wrap inner-page pb-loading"
      role="status"
      aria-label="Memuat halaman"
    >
      <span className="sr-only">Memuat halaman…</span>
      <div aria-hidden="true">
        <div className="pb-skeleton pb-loading-crumb" />
        <div className="pb-skeleton pb-loading-title" />
        <div className="pb-skeleton pb-loading-subtitle" />
        <div className="pb-loading-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="pb-loading-card">
              <div className="pb-skeleton pb-loading-art" />
              <div>
                <div className="pb-skeleton pb-loading-line" />
                <div className="pb-skeleton pb-loading-line short" />
                <div className="pb-skeleton pb-loading-line shorter" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
