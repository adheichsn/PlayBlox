"use client";
import { CatalogStatus } from "@/components/catalog-status";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap inner-page">
      <CatalogStatus unavailable title="Halaman belum dapat dimuat" />
      <button className="btn primary mt-3" onClick={reset}>
        Muat ulang halaman
      </button>
    </div>
  );
}
