import { AuthForm } from "@/components/transactions";
export const metadata = { title: "Daftar" };
export default function Page() {
  return (
    <div className="wrap auth-layout">
      <AuthForm register />
    </div>
  );
}
