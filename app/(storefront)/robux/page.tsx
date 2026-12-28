import { Breadcrumb } from "@/components/ui";
import { RobuxPurchase } from "@/components/purchase";
import { getCatalog } from "@/lib/server/catalog";
import { CatalogRobux } from "@/components/catalog-robux";
import { CatalogStatus } from "@/components/catalog-status";
export const metadata = { title: "Top Up Robux" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ method?: string; category?: string }>;
}) {
  const { method, category } = await searchParams;
  const { mode, state, methods, skus, categories } = await getCatalog();
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Top Up Robux" }]} />
      <h1 className="page-title">Top Up Robux</h1>
      <p className="muted mb-5">
        {mode === "demo"
          ? "Pilih metode, nominal, dan informasi penerima."
          : "Jelajahi metode dan nominal Robux dari katalog."}
      </p>
      {state === "unavailable" ? (
        <CatalogStatus unavailable />
      ) : mode === "demo" ? (
        <RobuxPurchase
          key={method}
          initialMethod={typeof method === "string" ? method : "username"}
        />
      ) : (
        <CatalogRobux
          key={String(method) + ":" + String(category)}
          {...{ methods, skus, categories }}
          initialMethod={typeof method === "string" ? method : undefined}
          initialCategory={
            typeof category === "string" &&
            categories.some((c) => c.slug === category && c.group === "robux")
              ? category
              : undefined
          }
        />
      )}
    </div>
  );
}
