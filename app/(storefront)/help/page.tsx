import { getCatalogMode } from "@/lib/server/catalog";
import { Breadcrumb, FAQ, SectionHeading } from "@/components/ui";
import Link from "next/link";
export const metadata = { title: "Pusat Bantuan" };
export default function Page() {
  const demo = getCatalogMode() === "demo";
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Pusat Bantuan" }]} />
      <h1 className="page-title">Pusat bantuan</h1>
      <p className="muted mb-5">
        Panduan belanja dan informasi layanan PLAYBLOX.
      </p>
      <section className="panel" id="panduan">
        <SectionHeading title="Panduan belanja" />
        <ol className="list-decimal ml-5 space-y-2 muted text-sm">
          <li>
            Pilih produk pada{" "}
            <Link href="/games" className="text-link inline">
              katalog game
            </Link>{" "}
            atau{" "}
            <Link href="/robux" className="text-link inline">
              Robux
            </Link>
            .
          </li>
          {demo ? (
            <>
              <li>
                Tambahkan produk ke keranjang dan isi username contoh bila
                diperlukan.
              </li>
              <li>Simulasikan checkout tanpa pembayaran.</li>
              <li>
                Lihat status pesanan di halaman{" "}
                <Link href="/track" className="text-link inline">
                  Cek Pesanan
                </Link>
                .
              </li>
            </>
          ) : (
            <li>
              Tambahkan produk yang tersedia ke keranjang dan periksa harga
              terbaru. Tester dengan kode akses dari owner dapat membuat dan
              melacak draf invoice. Transaksi asli belum dibuka.
            </li>
          )}
        </ol>
      </section>
      <section className="section">
        <FAQ
          items={[
            {
              q: "Apakah transaksi asli sudah aktif?",
              a: "Belum. Pembayaran dan pengiriman asli masih dalam tahap persiapan. Uji pembayaran internal tidak menerima uang.",
            },
            {
              q: "Apakah harus memberikan password Roblox?",
              a: "Tidak. Jangan memberikan password, cookie sesi, OTP, atau backup code.",
            },
            {
              q: "Apakah wajib membuat akun PLAYBLOX?",
              a: "Tidak. Guest dapat berbelanja tanpa mendaftar saat layanan dibuka. Nomor WhatsApp wajib saat checkout; email checkout opsional. Akun customer menggunakan email untuk verifikasi.",
            },
            {
              q: "Bagaimana menghubungi admin?",
              a: "Kontak support resmi belum dikonfigurasi pada versi ini.",
            },
          ]}
        />
      </section>
      <section className="panel section" id="privasi">
        <h2>Privasi</h2>
        <p className="muted text-sm mt-2">
          {demo
            ? "Keranjang, preferensi tema dan pesanan simulasi disimpan di penyimpanan browser lokal. Gunakan data contoh dan jangan memasukkan kredensial nyata. Form akun tidak mengirim data ke server."
            : "Keranjang, tema, dan preferensi animasi disimpan di browser. Jika akun diaktifkan, Supabase Auth mengelola email dan sesi akun; nomor WhatsApp yang sengaja disimpan di profil bersifat privat dan dapat dihapus. Draf checkout uji menyimpan username uji, WhatsApp wajib, email opsional, dan pilihan produk di database privat. Draf hanya untuk tester; gunakan data sintetis. Guest melacak draf dengan nomor invoice dan kunci privat; owner dapat membaca kontak uji dan membersihkan draf kedaluwarsa setelah 24 jam. Pembayaran dan pengiriman belum aktif."}
        </p>
      </section>
      <section className="panel section" id="ketentuan">
        <h2>Ketentuan</h2>
        <p className="muted text-sm mt-2">
          {demo
            ? "Harga dan produk merupakan ilustrasi. "
            : "Produk dan harga ditampilkan dari katalog publik. "}
          Pembayaran hanya simulasi internal. Tidak ada pembayaran, pengiriman,
          refund, atau penjualan nyata. Ketentuan produksi akan disusun sebelum
          peluncuran.
        </p>
      </section>
    </div>
  );
}
