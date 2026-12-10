import { notFound } from "next/navigation";
import Link from "next/link";
import { products, gameBySlug, money } from "@/lib/catalog";
import { Art, Breadcrumb, DemoNote, SectionHeading } from "@/components/ui";
import { ProductPurchase } from "@/components/purchase";
import { MotionGrid } from "@/components/motion/system";
import { ProductCard } from "@/components/catalog";
export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return { title: products.find((p) => p.id === id)?.name || "Produk" };
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = products.find((x) => x.id === id);
  if (!p) notFound();
  const game = gameBySlug(p.game);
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
              <div className="detail-price">{money(p.price)}</div>
              <p className="muted text-sm">Harga ilustrasi · Produk digital</p>
            </div>
          </div>
          <hr className="rule" />
          <h2 className="mb-2">Deskripsi produk</h2>
          <p className="muted text-sm leading-relaxed">{p.description}</p>
          <div className="mt-4">
            <DemoNote />
          </div>
        </div>
        <ProductPurchase product={p} />
      </div>
      <section className="section">
        <SectionHeading title="Produk terkait" href={"/games/" + p.game} />
        <MotionGrid className="product-grid">
          {products
            .filter((x) => x.game === p.game && x.id !== p.id)
            .slice(0, 6)
            .map((x) => (
              <ProductCard key={x.id} product={x} />
            ))}
        </MotionGrid>
      </section>
    </div>
  );
}
