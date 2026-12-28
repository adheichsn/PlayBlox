import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Database,
  Layers3,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { AdminBrand } from "@/components/admin/brand";
import { AdminThemeToggle } from "@/components/admin/theme";
import { AdminLoginForm } from "@/components/admin/login-form";
import { getAdminSession } from "@/lib/admin/session";
export const metadata: Metadata = { title: "Masuk" };

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session.status === "admin") redirect("/admin");
  return (
    <main className="ad ad-login">
      <section className="ad-login-aside" aria-label="PLAYBLOX Admin">
        <div className="ad-login-orbits" aria-hidden="true" />
        <AdminBrand href="/" />
        <div className="ad-login-illustration" aria-hidden="true">
          <div className="ad-orbit-card ad-orbit-1">
            <Layers3 size={26} />
            <span>Katalog</span>
          </div>
          <div className="ad-orbit-center">
            <ShieldCheck size={52} strokeWidth={1.55} />
          </div>
          <div className="ad-orbit-card ad-orbit-2">
            <Database size={25} />
            <span>Supabase</span>
          </div>
        </div>
        <div className="ad-aside-copy">
          <h1>
            Kelola tokomu.
            <br />
            Dalam satu tempat.
          </h1>
          <p>
            Ruang kerja untuk pemilik PLAYBLOX, terpisah dari pengalaman belanja
            pelanggan.
          </p>
        </div>
        <small>PLAYBLOX · Admin workspace</small>
      </section>
      <section className="ad-login-main">
        <div className="ad-login-top">
          <Link className="ad-text-link" href="/">
            <ArrowLeft size={16} /> Kembali ke toko
          </Link>
          <AdminThemeToggle />
        </div>
        <div className="ad-login-content">
          <div className="ad-mobile-brand">
            <AdminBrand href="/" />
          </div>
          <span className="ad-login-icon">
            <LockKeyhole size={24} />
          </span>
          <h2>Masuk ke dashboard</h2>
          <p className="ad-secondary">
            Gunakan akun owner yang terdaftar untuk melanjutkan.
          </p>
          {session.status === "denied" && (
            <p className="ad-form-error" role="alert">
              Akun ini tidak memiliki akses admin.
            </p>
          )}
          {session.status === "unavailable" && (
            <p className="ad-form-error" role="alert">
              Verifikasi akses belum tersedia. Coba lagi.
            </p>
          )}
          <AdminLoginForm />
          <div className="ad-login-note">
            <ShieldCheck size={18} />
            <span>
              Area khusus pemilik toko. Bukan halaman login pelanggan.
            </span>
          </div>
        </div>
        <footer className="ad-login-footer">
          PLAYBLOX © {new Date().getFullYear()}
        </footer>
      </section>
    </main>
  );
}
