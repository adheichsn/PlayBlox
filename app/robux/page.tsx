import { Breadcrumb } from "@/components/ui";
import { RobuxPurchase } from "@/components/purchase";
export const metadata = { title: "Top Up Robux" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ method?: string }>;
}) {
  const { method } = await searchParams;
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Top Up Robux" }]} />
      <h1 className="page-title">Top Up Robux</h1>
      <p className="muted mb-5">
        Pilih metode, nominal, dan informasi penerima.
      </p>
      <RobuxPurchase
        key={method}
        initialMethod={typeof method === "string" ? method : "username"}
      />
    </div>
  );
}
