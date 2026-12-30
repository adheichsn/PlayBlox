import { requireAdmin } from "@/lib/admin/session";
import { ownerPaymentSnapshot } from "@/app/admin/payment-actions";
import { PaymentSandboxManager } from "@/components/admin/payment-sandbox-manager";
export const metadata = { title: "Pembayaran Uji" };
export default async function Page() {
  await requireAdmin();
  return <PaymentSandboxManager initial={await ownerPaymentSnapshot()} />;
}
