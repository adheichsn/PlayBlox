import { getCatalogMode } from "@/lib/server/catalog";
import { FeatureUnavailable } from "@/components/catalog-status";
import { AuthForm } from "@/components/transactions";
export const metadata = { title: "Daftar" };
export default function Page() {
  return (
    <div className="wrap auth-layout">
      {getCatalogMode() === "demo" ? (
        <AuthForm register />
      ) : (
        <FeatureUnavailable title="Pendaftaran" />
      )}
    </div>
  );
}
