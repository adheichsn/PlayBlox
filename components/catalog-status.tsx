"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Gamepad2,
  CircleAlert,
  ArrowRight,
  RefreshCw,
  LockKeyhole,
} from "lucide-react";

export function CatalogStatus({
  unavailable = false,
  hero = false,
  title,
  description,
}: {
  unavailable?: boolean;
  hero?: boolean;
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const Icon = unavailable ? CircleAlert : Gamepad2;
  const Heading = hero ? "h1" : "h2";
  return (
    <section
      className={hero ? "catalog-empty-hero" : "panel catalog-status"}
      role={unavailable ? "alert" : undefined}
    >
      <span className="catalog-status-icon">
        <Icon size={32} />
      </span>
      <div>
        <Heading className={hero ? "page-title" : "text-xl font-semibold"}>
          {title ??
            (unavailable
              ? "Katalog belum dapat dimuat"
              : "Katalog sedang disiapkan")}
        </Heading>
        <p>
          {description ??
            (unavailable
              ? "Terjadi kendala saat memuat katalog. Silakan coba kembali."
              : "Produk dan game akan tampil di sini setelah dipublikasikan.")}
        </p>
        {unavailable ? (
          <button
            type="button"
            className="btn primary mt-4"
            onClick={() => router.refresh()}
          >
            <RefreshCw size={16} /> Coba lagi
          </button>
        ) : hero ? (
          <Link href="/help" className="btn white-btn mt-4">
            Pusat bantuan <ArrowRight size={16} />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
export function FeatureUnavailable({ title }: { title: string }) {
  return (
    <div className="panel catalog-status">
      <span className="catalog-status-icon">
        <LockKeyhole size={28} />
      </span>
      <div>
        <h2>{title} belum tersedia</h2>
        <p>
          Layanan transaksi dan akun pelanggan masih dalam tahap persiapan. Kamu
          bisa melihat katalog yang sudah dipublikasikan.
        </p>
        <Link href="/games" className="btn primary mt-4">
          Jelajahi katalog <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
