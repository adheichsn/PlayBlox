import { AuthForm } from "@/components/transactions";
export const metadata = { title: "Masuk" };
export default function Page() {
  return (
    <div className="wrap auth-layout">
      <AuthForm />
    </div>
  );
}
