export default function Loading() {
  return (
    <div className="ad-loading" role="status">
      <span className="ad-loading-bar" />
      <p>Memuat ringkasan katalog...</p>
      <div className="ad-loading-grid">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}
