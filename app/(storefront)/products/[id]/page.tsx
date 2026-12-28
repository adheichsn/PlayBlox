import { notFound } from "next/navigation";
import Link from "next/link";
import { money } from "@/lib/catalog";
import { getCatalog } from "@/lib/server/catalog";
import { CatalogStatus } from "@/components/catalog-status";
import { Art, Breadcrumb, DemoNote, SectionHeading } from "@/components/ui";
import { ProductPurchase } from "@/components/purchase";
import { MotionGrid } from "@/components/motion/system";
import { ProductCard } from "@/components/catalog";
import { AddCatalogCart } from "@/components/catalog-cart";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return {
    title:
      (await getCatalog()).products.find((p) => p.id === id)?.name || "Produk",
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { games, products, mode, state } = await getCatalog();
  if (state === "unavailable")
    return (
      <div className="wrap inner-page">
        <CatalogStatus unavailable />
      </div>
    );
  const p = products.find((x) => x.id === id);
  if (!p) notFound();
  const game = games.find((g) => g.slug === p.game);
  const related = products
    .filter((x) => x.game === p.game && x.id !== p.id)
    .slice(0, 6);
  return (
    <div className="wrap inner-page">
      <Breadcrumb
        items={[
          { label: "Katalog", href: "/games" },
          { label: game?.name || "Game", href: "/games/" + p.game },
          { label: p.name },
        ]}
      />
      <div className="purchase-grid">
        <div className="panel">
          <div className="product-detail">
            <Art src={p.art} className="detail-art" priority />
            <div>
              <Link href={"/games/" + p.game} className="text-link">
                {game?.name}
              </Link>
              <h1 className="page-title mt-2">{p.name}</h1>
              <span className="category-tag">{p.category}</span>
              {mode === "supabase" && p.compareAtPrice != null && (
                <s className="product-original-price">
                  {money(p.compareAtPrice)}
                </s>
              )}
              <div className="detail-price">{money(p.price)}</div>
              <p className="muted text-sm">
                {mode === "demo"
                  ? "Harga ilustrasi · Produk digital"
                  : "Produk digital · " +
                    (p.availability === "available"
                      ? "Tersedia di katalog"
                      : p.availability === "preview"
                        ? "Pratinjau produk"
                        : p.stockQuantity === 0
                          ? "Stok habis"
                          : "Tidak tersedia")}
              </p>
            </div>
          </div>
          <hr className="rule" />
          <h2 className="mb-2">Deskripsi produk</h2>
          <p className="muted text-sm leading-relaxed">{p.description}</p>
          <div className="mt-4">
            <DemoNote />
          </div>
        </div>
        {mode === "demo" ? (
          <ProductPurchase product={p} />
        ) : (
          <div className="panel">
            <h2>Informasi pembelian</h2>
            <p className="muted my-3">
              Checkout, pembayaran, dan pengiriman belum diaktifkan. Harga di
              atas berasal dari katalog.
            </p>
            {p.availability === "available" && (
              <AddCatalogCart
                name={p.name}
                intent={{
                  kind: "product",
                  productId: p.id,
                  quantity: 1,
                  seenPrice: p.price,
                }}
              />
            )}
            <Link
              href={"/games/" + p.game}
              className="btn secondary w-full mt-3"
            >
              Kembali ke katalog
            </Link>
          </div>
        )}
      </div>
      {!!related.length && (
        <section className="section">
          <SectionHeading title="Produk terkait" href={"/games/" + p.game} />
          <MotionGrid className="product-grid">
            {related.map((x) => (
              <ProductCard key={x.id} product={x} mode={mode} />
            ))}
          </MotionGrid>
        </section>
      )}
    </div>
  );
}
