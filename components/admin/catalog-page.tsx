import { redirect } from "next/navigation";
import { CatalogManager } from "./catalog-manager";
import { readAdminCatalog } from "@/lib/admin/catalog-data";
import {
  listHref,
  PAGE_SIZE,
  parseListFilter,
  type Resource,
} from "@/lib/admin/catalog-input";

export async function AdminCatalogPage({
  resource,
  searchParams,
}: {
  resource: Resource;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filter = parseListFilter(resource, await searchParams);
  const result = await readAdminCatalog(resource, filter);
  if (result.ok) {
    const last = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
    if (filter.page > last) redirect(listHref(resource, filter, last));
  }
  return (
    <CatalogManager
      resource={resource}
      filter={filter}
      rows={result.ok ? result.rows : []}
      count={result.ok ? result.count : 0}
      unavailable={!result.ok}
    />
  );
}
