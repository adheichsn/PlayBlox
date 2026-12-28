"use client";
export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <section className="ad-panel ad-error-panel" role="alert">
      <div>
        <h2>Dashboard belum dapat dimuat</h2>
        <p>Coba lagi atau masuk ulang.</p>
      </div>
      <button className="ad-outline" onClick={reset}>
        Coba lagi
      </button>
    </section>
  );
}
