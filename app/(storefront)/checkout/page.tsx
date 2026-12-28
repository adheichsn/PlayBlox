import { getCatalogMode } from "@/lib/server/catalog";
import { FeatureUnavailable } from "@/components/catalog-status";
import { Checkout } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
export const metadata = { title: "Checkout" };
export default function Page() {
  return (
    <div className="wrap inner-page">
      <Breadcrumb
        items={[{ label: "Keranjang", href: "/cart" }, { label: "Checkout" }]}
      />
      <h1 className="page-title mb-5">Checkout</h1>
      {getCatalogMode() === "demo" ? (
        <Checkout />
      ) : (
        <FeatureUnavailable title="Checkout" />
      )}
    </div>
  );
}
