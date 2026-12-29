import { redirect } from "next/navigation";
import { isCustomerAuthEnabled } from "@/lib/customer/config";
import { getCustomerSession } from "@/lib/customer/session";
import { CustomerAuthForm } from "@/components/customer/auth-form";

export const metadata = {
  title: "Daftar",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const destination =
    (await searchParams).next === "checkout" ? "checkout" : "account";
  const session = await getCustomerSession();
  if (session.status === "customer")
    redirect(destination === "checkout" ? "/checkout" : "/account");
  return (
    <div className="wrap cust-auth-wrap">
      <CustomerAuthForm
        mode="register"
        destination={destination}
        enabled={isCustomerAuthEnabled()}
      />
    </div>
  );
}
