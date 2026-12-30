import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  LogOut,
  Mail,
  PackageSearch,
  Phone,
  UserRound,
  ShieldCheck,
  Info,
} from "lucide-react";
import { getCustomerSession } from "@/lib/customer/session";
import { logoutCustomer } from "@/app/customer-actions";
import { SavedContactForm } from "@/components/customer/contact-form";
import { checkoutHistory } from "@/app/checkout-actions";
import { paymentLabels } from "@/lib/payment-sandbox";
import { rupiah } from "@/lib/robux-preview";
import { Breadcrumb } from "@/components/ui";

export const metadata = {
  title: "Akun saya",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const session = await getCustomerSession();
  if (session.status === "guest") redirect("/login");
  if (session.status !== "customer")
    return (
      <div className="wrap inner-page">
        <section className="panel cust-panel cust-account-unavailable">
          <span className="cust-auth-icon">
            <Info size={25} />
          </span>
          <h1 className="page-title">
            {session.status === "disabled"
              ? "Akun belum dibuka"
              : "Akun belum dapat diakses"}
          </h1>
          <p className="muted">
            Gunakan akun customer yang sudah terverifikasi. Jika layanan sedang
            bermasalah, coba kembali nanti.
          </p>
          <Link href="/login" className="btn primary">
            Kembali ke halaman masuk
          </Link>
          <form action={logoutCustomer}>
            <button className="btn secondary" type="submit">
              Hapus sesi lokal
            </button>
          </form>
        </section>
      </div>
    );
  const history = await checkoutHistory();
  return (
    <div className="wrap inner-page cust-account">
      <Breadcrumb items={[{ label: "Akun saya" }]} />
      <div className="cust-account-heading">
        <div>
          <h1 className="page-title">Akun saya</h1>
          <p className="muted">Kelola profil dan kontak di PLAYBLOX.</p>
        </div>
        <form action={logoutCustomer}>
          <button type="submit" className="btn secondary">
            <LogOut size={17} /> Keluar
          </button>
        </form>
      </div>
      <div className="cust-account-grid">
        <div className="cust-checkout-main">
          <section className="panel cust-panel">
            <div className="cust-panel-heading">
              <span className="cust-auth-icon">
                <UserRound size={23} />
              </span>
              <div>
                <h2>Profil customer</h2>
                <p className="muted">Akun PLAYBLOX</p>
              </div>
            </div>
            <div className="cust-account-detail">
              <Mail size={19} />
              <div>
                <small>Email akun</small>
                <strong>{session.user.email}</strong>
              </div>
              <span className="cust-verified">
                <CheckCircle2 size={15} /> Terverifikasi
              </span>
            </div>
            <div className="cust-notice">
              <ShieldCheck size={19} />
              <div>
                Akun ini berbeda dari akun Roblox. Jangan masukkan kredensial
                Roblox.
              </div>
            </div>
          </section>
          <section className="panel cust-panel">
            <div className="cust-panel-heading">
              <span className="cust-auth-icon">
                <Phone size={23} />
              </span>
              <div>
                <h2>Kontak tersimpan</h2>
                <p className="muted">
                  Siapkan nomor untuk checkout berikutnya.
                </p>
              </div>
            </div>
            <SavedContactForm initial={session.profile.whatsapp} />
          </section>
        </div>
        <aside className="panel cust-panel cust-checkout-aside">
          <span className="cust-auth-icon">
            <PackageSearch size={24} />
          </span>
          <h2>Riwayat draf checkout</h2>
          <p className="muted">
            Maksimal 30 draf terbaru milik akun ini. Belum ada transaksi
            berbayar.
          </p>
          {!history.ok ? (
            <p className="cust-error-text">{history.message}</p>
          ) : history.value.length === 0 ? (
            <p className="muted">Belum ada draf checkout.</p>
          ) : (
            <div className="trial-history">
              {history.value.map((t) => (
                <article key={t.invoice}>
                  <strong>{t.invoice}</strong>
                  <small className="muted">
                    {t.status === "expired" ? "Kedaluwarsa" : "Draf uji"} · @
                    {t.recipient}
                  </small>
                  <strong>{rupiah(t.total_idr)}</strong>
                  {t.payment && <small className="muted">Pembayaran uji: {paymentLabels[t.payment.status]}</small>}
                  <small className="muted">
                    {new Date(t.created_at).toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}{" "}
                    WIB
                  </small>
                </article>
              ))}
            </div>
          )}
          <Link href="/track" className="btn secondary w-full">
            Cek detail draf
          </Link>
          <Link href="/checkout" className="btn primary w-full">
            Coba checkout <ArrowRight size={16} />
          </Link>
          <Link href="/games" className="btn secondary w-full">
            Jelajahi katalog
          </Link>
        </aside>
      </div>
    </div>
  );
}
