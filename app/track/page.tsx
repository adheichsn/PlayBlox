import { Tracking } from "@/components/transactions";
import { Breadcrumb } from "@/components/ui";
export const metadata = { title: "Cek Pesanan" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Cek Pesanan" }]} />
      <h1 className="page-title">Cek pesanan</h1>
      <p className="muted mb-5">
        Pantau informasi pembayaran dan progres pengiriman.
      </p>
      <Tracking initialId={typeof id === "string" ? id : ""} />
    </div>
  );
}
