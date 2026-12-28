import { readAdminRobux } from "@/lib/admin/robux-data";
import { RobuxManager } from "@/components/admin/robux-manager";
export const metadata = { title: "Kelola Robux" };
export default async function Page() {
  const result = await readAdminRobux();
  return result.ok ? (
    <RobuxManager {...result} />
  ) : (
    <section className="ad-panel ad-rb-panel">
      <h1>Kelola Robux</h1>
      <p>
        Data belum dapat dimuat. Periksa migration V1.3D.1, sesi owner, dan
        koneksi database.
      </p>
    </section>
  );
}
