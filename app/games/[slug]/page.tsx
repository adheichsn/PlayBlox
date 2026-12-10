import { notFound } from "next/navigation";
import { games, gameBySlug } from "@/lib/catalog";
import { Art, Breadcrumb, FAQ, SectionHeading } from "@/components/ui";
import { GameProducts } from "@/components/catalog";
export function generateStaticParams() {
  return games.map((g) => ({ slug: g.slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return { title: gameBySlug(slug)?.name || "Game" };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const game = gameBySlug(slug);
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
              <span className="category-tag mt-3">
                {game.tag} · Katalog demo
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap inner-page">
        <GameProducts game={game.slug} />
        <section className="section">
          <SectionHeading title={"Tentang " + game.name} />
          <p className="muted text-sm leading-relaxed">
            {game.description} Produk dan harga adalah data demonstrasi.
            Pengiriman aktual belum aktif.
          </p>
          <h3 className="font-semibold mt-5 mb-2">Cara order</h3>
          <ol className="list-decimal ml-5 text-sm muted space-y-2">
            <li>Pilih produk dari katalog.</li>
            <li>Periksa informasi produk dan akun penerima.</li>
            <li>Tambahkan ke keranjang atau lanjut ke checkout demo.</li>
          </ol>
        </section>
        <section className="section">
          <SectionHeading title="Pertanyaan yang sering diajukan" />
          <FAQ
            items={[
              {
                q: "Apakah harga ini sudah final?",
                a: "Belum. Semua harga pada versi ini merupakan data ilustrasi.",
              },
              {
                q: "Apakah pengiriman membutuhkan password?",
                a: "Tidak. Jangan pernah membagikan password atau kode keamanan Roblox.",
              },
              {
                q: "Bagaimana cara melacak pesanan?",
                a: "Gunakan halaman Cek Pesanan untuk mencoba alur tracking demo.",
              },
            ]}
          />
        </section>
      </div>
    </>
  );
}
