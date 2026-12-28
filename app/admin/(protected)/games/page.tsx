import { AdminCatalogPage } from "@/components/admin/catalog-page";
export const metadata = { title: "Games" };
export default function GamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AdminCatalogPage resource="games" searchParams={searchParams} />;
}
