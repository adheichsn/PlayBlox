import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin/session";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await requireAdmin();
  return (
    <AdminShell email={user.email ?? "Owner PLAYBLOX"}>{children}</AdminShell>
  );
}
