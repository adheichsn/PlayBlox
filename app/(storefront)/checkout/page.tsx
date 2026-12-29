import { getCatalogMode } from "@/lib/server/catalog";
import { Checkout } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
import { getCustomerSession } from "@/lib/customer/session";
import { isCustomerAuthEnabled } from "@/lib/customer/config";
import { CheckoutContactPreview } from "@/components/customer/contact-form";
export const metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const session = await getCustomerSession();
  return (
    <div className="wrap inner-page">
      <Breadcrumb
        items={[{ label: "Keranjang", href: "/cart" }, { label: "Checkout" }]}
      />
      <h1 className="page-title mb-2">Pratinjau checkout</h1>
      <p className="muted cust-page-intro">
        Siapkan informasi kontak. Pembelian belum aktif.
      </p>
      {getCatalogMode() === "demo" ? (
        <Checkout />
      ) : (
        <CheckoutContactPreview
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
