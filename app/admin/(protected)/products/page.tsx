import { redirect } from "next/navigation";
import { ProductManager } from "@/components/admin/product-manager";
import { readAdminProducts } from "@/lib/admin/product-data";
import { parseProductFilter, productHref } from "@/lib/admin/product-input";
import { PAGE_SIZE } from "@/lib/admin/catalog-input";
export const metadata = { title: "Produk & Gamepass" };
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filter = parseProductFilter(await searchParams);
  const result = await readAdminProducts(filter);
  const last = result.ok ? Math.max(1, Math.ceil(result.count / PAGE_SIZE)) : 1;
  if (result.ok && filter.page > last) redirect(productHref(filter, last));
  return (
    <ProductManager
      filter={filter}
      rows={result.ok ? result.rows : []}
      count={result.ok ? result.count : 0}
      games={result.ok ? result.games : []}
      categories={result.ok ? result.categories : []}
      unavailable={!result.ok}
    />
  );
}
