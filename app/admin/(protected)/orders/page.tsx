import { readOrderSnapshot } from "@/lib/admin/orders-data";
import { OrdersManager } from "@/components/admin/orders-manager";
import Link from "next/link";
export const metadata = { title: "Inventory & Pesanan Simulasi" };
export default async function Page() {
  let snapshot;
  try {
    snapshot = await readOrderSnapshot();
  } catch {
    return (
      <section className="ad-panel ad-rb-panel">
        <h1>Inventory &amp; pesanan</h1>
        <p>
          Data belum dapat dimuat. Periksa migration V1.3D.2 dan sesi owner.
        </p>
        <Link href="/admin/robux" className="ad-outline">
          Kembali ke Robux
        </Link>
      </section>
    );
  }
  return <OrdersManager initial={snapshot} />;
}
