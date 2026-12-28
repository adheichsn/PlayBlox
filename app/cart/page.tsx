import { getCatalogMode } from "@/lib/server/catalog";
import { CatalogCartContent } from "@/components/catalog-cart";
import { Cart } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
export const metadata = { title: "Keranjang" };
export default function Page() {
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Keranjang" }]} />
      <h1 className="page-title mb-5">Keranjang belanja</h1>
      {getCatalogMode() === "demo" ? <Cart /> : <CatalogCartContent />}
    </div>
  );
}
