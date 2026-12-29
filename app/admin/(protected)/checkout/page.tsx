import { requireAdmin } from "@/lib/admin/session";
import { ownerCheckoutState } from "@/app/checkout-actions";
import { CheckoutTrialManager } from "@/components/admin/checkout-trial-manager";
export const metadata = { title: "Uji Checkout" };
export default async function Page() {
  await requireAdmin();
  const result = await ownerCheckoutState();
  return <CheckoutTrialManager initial={result} />;
}
