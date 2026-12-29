import { getCatalogMode } from "@/lib/server/catalog";
import { Checkout } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
import { getCustomerSession } from "@/lib/customer/session";
import { isCustomerAuthEnabled } from "@/lib/customer/config";
import { CheckoutTrial } from "@/components/customer/checkout-trial";
import { directTrialSelection } from "@/lib/checkout-trial";
export const metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const direct = directTrialSelection(await searchParams);
  const session = await getCustomerSession();
  return (
    <div className="wrap inner-page">
      <Breadcrumb
        items={[{ label: "Keranjang", href: "/cart" }, { label: "Checkout" }]}
      />
      <h1 className="page-title mb-2">Pratinjau checkout</h1>
      <p className="muted cust-page-intro">
        Periksa pilihan dan kontak untuk membuat draf uji coba. Pembelian belum
        aktif.
      </p>
      {getCatalogMode() === "demo" ? (
        <Checkout />
      ) : (
        <CheckoutTrial
          direct={direct}
          authEnabled={isCustomerAuthEnabled()}
          sessionIssue={
            session.status === "unavailable" || session.status === "denied"
          }
          account={
            session.status === "customer"
              ? {
                  email: session.user.email ?? "",
                  whatsapp: session.profile.whatsapp,
                }
              : null
          }
        />
      )}
    </div>
  );
}
