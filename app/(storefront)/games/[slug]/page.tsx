import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/server/catalog";
import { CatalogStatus } from "@/components/catalog-status";
import { Art, Breadcrumb, FAQ, SectionHeading } from "@/components/ui";
import { GameProducts } from "@/components/catalog";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return {
    title:
      (await getCatalog()).games.find((g) => g.slug === slug)?.name || "Game",
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { games, products, mode, state } = await getCatalog();
  if (state === "unavailable")
    return (
      <div className="wrap inner-page">
        <CatalogStatus unavailable />
      </div>
    );
  const game = games.find((g) => g.slug === slug);
  if (!game) notFound();
  return (
    <>
      <div className="catalog-header">
        <div className="wrap inner-page pb-5">
          <Breadcrumb
            items={[{ label: "Katalog", href: "/games" }, { label: game.name }]}
          />
          <div className="catalog-hero">
            <Art src={game.art} className="catalog-cover" priority />
            <div>
              <h1 className="page-title">{game.name}: Gamepass & Items</h1>
              <p className="muted">{game.description}</p>
              <span className="category-tag mt-3">{game.tag}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap inner-page">
        <GameProducts game={game.slug} products={products} mode={mode} />
        <section className="section">
          <SectionHeading title={"Tentang " + game.name} />
          <p className="muted text-sm leading-relaxed">
            {game.description}{" "}
            {mode === "demo" ? "Harga masih bersifat ilustratif. " : ""}
            Pembayaran dan pengiriman belum aktif.
          </p>
          <h3 className="font-semibold mt-5 mb-2">Cara belanja</h3>
          <ol className="list-decimal ml-5 text-sm muted space-y-2">
            <li>Pilih produk dari katalog.</li>
            <li>Periksa informasi produk dan akun penerima.</li>
            <li>
              {mode === "demo"
                ? "Tambahkan ke keranjang atau lanjut ke checkout uji coba."
                : "Tunggu hingga layanan transaksi dibuka."}
            </li>
          </ol>
        </section>
        <section className="section">
          <SectionHeading title="Pertanyaan yang sering diajukan" />
          <FAQ
            items={[
              {
                q: "Apakah harga ini sudah final?",
                a:
                  mode === "demo"
                    ? "Belum. Semua harga pada versi ini merupakan data ilustrasi."
                    : "Harga ditampilkan dari katalog. Pembelian belum aktif.",
              },
              {
                q: "Apakah pengiriman membutuhkan password?",
                a: "Tidak. Jangan pernah membagikan password atau kode keamanan Roblox.",
              },
              {
                q: "Bagaimana cara melacak pesanan?",
                a:
                  mode === "demo"
                    ? "Gunakan halaman Cek Pesanan untuk mencoba alur tracking demo."
                    : "Pelacakan pesanan akan tersedia setelah layanan dibuka.",
              },
            ]}
          />
        </section>
      </div>
    </>
  );
}
