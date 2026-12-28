import { AdminCatalogPage } from "@/components/admin/catalog-page";
export const metadata = { title: "Kategori" };
export default function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AdminCatalogPage resource="categories" searchParams={searchParams} />;
}
