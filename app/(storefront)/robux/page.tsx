import { getCatalog } from "@/lib/server/catalog";
import { readRobuxStatus } from "@/lib/server/robux-status";
import { directMethod } from "@/lib/robux-preview";
import { RobuxPreview } from "@/components/robux-preview";
import "./robux.css";

export const metadata = { title: "Top Up Robux" };

export default async function Page() {
  const [catalog, status] = await Promise.all([
    getCatalog(),
    readRobuxStatus(),
  ]);
  const method =
    catalog.mode === "supabase"
      ? catalog.methods.find(directMethod)
      : undefined;
  const skus = method
    ? catalog.skus.filter(
        (s) => s.method === method.code && s.availability !== "unavailable",
      )
    : [];
  return (
    <RobuxPreview
      method={method ?? null}
      skus={skus}
      status={status}
      unavailable={catalog.state === "unavailable"}
    />
  );
}
