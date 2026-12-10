import Link from "next/link";
export default function NotFound() {
  return (
    <div className="wrap inner-page">
      <div className="panel empty">
        <h1 className="page-title">Halaman tidak ditemukan</h1>
        <p>Halaman atau produk ini tidak tersedia.</p>
        <Link href="/" className="btn primary">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
