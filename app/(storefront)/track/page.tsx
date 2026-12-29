import { getCatalogMode } from "@/lib/server/catalog";
import { TrialTracking } from "@/components/customer/checkout-trial";
import { getCustomerSession } from "@/lib/customer/session";
import { Tracking } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
export const metadata = {
  title: "Cek Pesanan",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  const session = await getCustomerSession();
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Cek Pesanan" }]} />
      <h1 className="page-title">Cek pesanan</h1>
      <p className="muted mb-5">
        Lacak draf checkout uji coba. Pembayaran dan pengiriman belum aktif.
      </p>
      {getCatalogMode() === "demo" ? (
        <Tracking initialId={typeof id === "string" ? id : ""} />
      ) : (
        <TrialTracking account={session.status === "customer"} />
      )}
    </div>
  );
}
