import { GameDirectory } from "@/components/catalog";
import { Breadcrumb } from "@/components/ui";
import { getCatalog } from "@/lib/server/catalog";
import { CatalogStatus } from "@/components/catalog-status";
export const metadata = { title: "Katalog game" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q, category } = await searchParams;
  const { games, products, categories, skus, mode, state } = await getCatalog();
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Katalog game" }]} />
      <h1 className="page-title">Jelajahi game Roblox</h1>
      <p className="muted mb-5">
        Temukan gamepass, boost, crate, dan item pilihan.
      </p>
      {state === "unavailable" ? (
        <CatalogStatus unavailable />
      ) : !games.length && !skus.length ? (
        <CatalogStatus
          title="Belum ada game"
          description="Katalog game sedang disiapkan. Kunjungi kembali nanti."
        />
      ) : (
        <GameDirectory
          {...{ games, products, categories, skus, mode }}
          initialCategory={
            typeof category === "string" &&
            categories.some((c) => c.slug === category && c.group !== "robux")
              ? category
              : ""
          }
          initialQuery={typeof q === "string" ? q : ""}
        />
      )}
    </div>
  );
}
