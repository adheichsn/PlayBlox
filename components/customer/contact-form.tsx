"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  CheckCircle2,
  LoaderCircle,
  Phone,
  ShieldCheck,
  UserRound,
  UserRoundPlus,
  LockKeyhole,
  Info,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import {
  saveCustomerContact,
  checkContactPreview,
} from "@/app/customer-actions";
import { normalizeWhatsApp } from "@/lib/customer/input";

function Feedback({
  value,
}: {
  value: { ok: boolean; message: string } | null;
}) {
  if (!value) return null;
  return (
    <div
      className={value.ok ? "cust-feedback" : "cust-feedback cust-error"}
      role={value.ok ? "status" : "alert"}
    >
      {value.ok && <CheckCircle2 size={18} />}
      <span>{value.message}</span>
    </div>
  );
}

export function SavedContactForm({ initial }: { initial: string | null }) {
  const [phone, setPhone] = useState(initial ?? "");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const valid = phone.trim() === "" || !!normalizeWhatsApp(phone);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || pending) return;
    const data = new FormData();
    data.set("whatsapp", phone);
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await saveCustomerContact(data);
        setFeedback(result);
        if (result.ok) setPhone(normalizeWhatsApp(phone) ?? "");
      } catch {
        setFeedback({
          ok: false,
          message: "Tidak dapat menyimpan. Coba kembali.",
        });
      }
    });
  }
  return (
    <form className="cust-form" onSubmit={submit}>
      <label className="cust-label">
        Nomor WhatsApp (opsional di profil)
        <div className="cust-phone">
          <span>
            <Phone size={17} />
            <span>+62 / 08</span>
          </span>
          <input
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            className="field"
            placeholder="0812 3456 7890"
            maxLength={32}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setFeedback(null);
            }}
            disabled={pending}
            aria-invalid={!valid}
          />
        </div>
      </label>
      <small className="muted">
        Disimpan hanya untuk akun ini dan dapat diubah saat checkout. Kosongkan
        lalu simpan untuk menghapus nomor. Format nomor bukan verifikasi
        kepemilikan WhatsApp.
      </small>
      {!valid && (
        <p className="cust-error-text" role="alert">
          Gunakan nomor Indonesia berawalan 08 atau +62.
        </p>
      )}
      <Feedback value={feedback} />
      <button
        type="submit"
        className="btn primary"
        disabled={!valid || pending}
      >
        {pending ? (
          <LoaderCircle size={17} className="cart-spin" />
        ) : (
          <CheckCircle2 size={17} />
        )}{" "}
        Simpan kontak
      </button>
    </form>
  );
}

export function CheckoutContactPreview({
  account,
  authEnabled,
  sessionIssue = false,
}: {
  account: { email: string; whatsapp: string | null } | null;
  authEnabled: boolean;
  sessionIssue?: boolean;
}) {
  const [phone, setPhone] = useState(account?.whatsapp ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFeedback(null);
    const data = new FormData();
    data.set("whatsapp", phone);
    data.set("email", email);
    startTransition(async () => {
      try {
        setFeedback(await checkContactPreview(data));
      } catch {
        setFeedback({
          ok: false,
          message: "Format belum dapat diperiksa. Coba kembali.",
        });
      }
    });
  }
  return (
    <div className="cust-checkout-grid">
      <div className="cust-checkout-main">
        <section className="panel cust-panel">
          <div className="cust-panel-heading">
            <span className="cust-auth-icon">
              {account ? <UserRound size={23} /> : <UserRoundPlus size={23} />}
            </span>
            <div>
              <h2>{account ? "Customer berakun" : "Checkout sebagai guest"}</h2>
              <p className="muted">
                {account
                  ? "Kontak akun terisi otomatis, dapat diubah."
                  : "Tidak perlu mendaftar untuk membeli nanti."}
              </p>
            </div>
          </div>
          {sessionIssue && (
            <div className="cust-notice" role="status">
              <Info size={18} />
              <div>
                Sesi akun belum dapat diperiksa. Pratinjau tetap tersedia
                sebagai guest.
              </div>
            </div>
          )}
          {account ? (
            <Link href="/account" className="text-link">
              Kelola akun <ArrowRight size={15} />
            </Link>
          ) : authEnabled ? (
            <p className="muted">
              Punya akun?{" "}
              <Link href="/login?next=checkout" className="text-link">
                Masuk
              </Link>{" "}
              atau{" "}
              <Link href="/register?next=checkout" className="text-link">
                Daftar
              </Link>
              .
            </p>
          ) : (
            <p className="muted">Pendaftaran akun belum dibuka.</p>
          )}
        </section>
        <section className="panel cust-panel">
          <div className="cust-panel-heading">
            <span className="cust-auth-icon">
              <Phone size={23} />
            </span>
            <div>
              <h2>Informasi kontak</h2>
              <p className="muted">
                Untuk pemberitahuan dan bantuan pesanan nantinya.
              </p>
            </div>
          </div>
          <div className="cust-notice">
            <Info size={19} />
            <div>
              Ini pratinjau formulir. Gunakan data contoh jika tidak ingin
              memasukkan kontak asli. Kontak tidak disimpan atau dikirim ke
              WhatsApp.
            </div>
          </div>
          <form className="cust-form" onSubmit={submit}>
            <label className="cust-label">
              Nomor WhatsApp <span className="cust-required">*</span>
              <div className="cust-phone">
                <span>
                  <Phone size={17} />
                  <span>+62 / 08</span>
                </span>
                <input
                  className="field"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setFeedback(null);
                  }}
                  placeholder="0812 3456 7890"
                  required
                  maxLength={32}
                  disabled={pending}
                />
              </div>
            </label>
            <small className="muted">
              Wajib, gunakan nomor WhatsApp Indonesia aktif saat layanan dibuka.
            </small>
            <label className="cust-label">
              Email (opsional)
              <input
                className="field"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFeedback(null);
                }}
                placeholder="nama@email.com"
                maxLength={254}
                disabled={pending}
              />
            </label>
            <small className="muted">
              Email checkout opsional; berbeda dengan email yang diperlukan
              untuk membuat akun.
            </small>
            <Feedback value={feedback} />
            <button
              type="submit"
              className="btn primary"
              disabled={pending || !phone.trim()}
            >
              {pending ? (
                <LoaderCircle className="cart-spin" size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}{" "}
              Periksa format kontak
            </button>
          </form>
        </section>
      </div>
      <aside className="panel cust-panel cust-checkout-aside">
        <span className="cust-auth-icon">
          <ShieldCheck size={25} />
        </span>
        <h2>Transaksi belum aktif</h2>
        <p className="muted">
          Pembelian, pembayaran, reservasi stok aktual, dan pengiriman masih
          dinonaktifkan. Pratinjau ini hanya menguji informasi kontak.
        </p>
        <button className="btn secondary w-full" type="button" disabled>
          <LockKeyhole size={17} /> Pembayaran belum tersedia
        </button>
        <Link href="/cart" className="btn secondary w-full">
          Kembali ke keranjang
        </Link>
      </aside>
    </div>
  );
}
