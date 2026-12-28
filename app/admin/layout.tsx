import type { Metadata } from "next";
import { AdminTheme } from "@/components/admin/theme";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | PLAYBLOX Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminTheme>{children}</AdminTheme>;
}
