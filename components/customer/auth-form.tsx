"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gamepad2,
  LoaderCircle,
  Mail,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import {
  requestCustomerCode,
  verifyCustomerCode,
} from "@/app/customer-actions";

export function CustomerAuthForm({
  mode,
  destination,
  enabled,
}: {
  mode: "login" | "register";
  destination: "checkout" | "account";
  enabled: boolean;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [pending, startTransition] = useTransition();
  const register = mode === "register";
  const other =
    (register ? "/login" : "/register") +
    (destination === "checkout" ? "?next=checkout" : "");
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(
      () => setCooldown((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function send() {
    if (pending || cooldown || !enabled) return;
    setFeedback(null);
    const form = new FormData();
    form.set("email", email);
    form.set("mode", mode);
    startTransition(async () => {
      try {
        const result = await requestCustomerCode(form);
        setFeedback(result);
        if (result.ok) {
          setStep("code");
          setCode("");
          setCooldown(60);
        } else {
          setCooldown(15);
        }
      } catch {
        setFeedback({
          ok: false,
          message: "Tidak dapat menghubungi layanan akun. Coba kembali.",
        });
      }
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !enabled) return;
    if (step === "email") {
      send();
      return;
    }
    setFeedback(null);
    const form = new FormData();
    form.set("email", email);
    form.set("code", code);
    form.set("destination", destination);
    startTransition(async () => {
      try {
        const result = await verifyCustomerCode(form);
        setFeedback(result);
      } catch {
        setFeedback({
          ok: false,
          message: "Verifikasi belum berhasil. Coba kembali.",
        });
      }
    });
  }
  return (
    <div className="cust-auth-grid">
      <section
        className="cust-auth-benefits"
        aria-label="Manfaat akun PLAYBLOX"
      >
        <span className="cust-benefit-icon">
          <Gamepad2 size={36} />
        </span>
        <div>
          <h2>Belanja lebih praktis dengan akunmu.</h2>
          <p>
            Siapkan kontak untuk checkout berikutnya, tanpa password Roblox.
          </p>
        </div>
        <div className="cust-benefit-list">
          <div>
            <UserRound size={20} />
            <span>Profil customer pribadi</span>
          </div>
          <div>
            <ShieldCheck size={20} />
            <span>Masuk dengan kode email</span>
          </div>
          <div>
            <Wallet size={20} />
            <span>Akun tidak wajib untuk belanja</span>
          </div>
        </div>
      </section>
      <section className="panel cust-auth-card">
        <div className="cust-auth-icon">
          {step === "code" ? <Mail size={25} /> : <UserRound size={25} />}
        </div>
        <h1 className="page-title">
          {step === "code"
            ? "Verifikasi email"
            : register
              ? "Buat akun PLAYBLOX"
              : "Masuk ke PLAYBLOX"}
        </h1>
        <p className="muted cust-intro">
          {step === "code" ? (
            <>
              Masukkan 6 digit kode dari email{" "}
              <strong className="cust-email">{email}</strong>.
            </>
          ) : (
            "Gunakan email aktif. Kami akan mengirim kode untuk masuk tanpa kata sandi."
          )}
        </p>
        {!enabled ? (
          <div className="cust-notice" role="status">
            <ShieldCheck size={20} />
            <div>
              <strong>Akun belum dibuka</strong>
              <p>
                Registrasi akan tersedia setelah layanan email dikonfigurasi.
                Pratinjau guest tetap bisa dicoba.
              </p>
            </div>
          </div>
        ) : (
          <form className="cust-form" onSubmit={submit}>
            {step === "email" ? (
              <label className="cust-label">
                Email akun <span className="cust-required">*</span>
                <input
                  className="field"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFeedback(null);
                  }}
                  maxLength={254}
                  placeholder="nama@email.com"
                  required
                  disabled={pending}
                />
              </label>
            ) : (
              <label className="cust-label">
                Kode verifikasi <span className="cust-required">*</span>
                <input
                  className="field cust-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength={6}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  required
                  disabled={pending}
                  autoFocus
                />
              </label>
            )}
            {feedback && (
              <div
                className={
                  feedback.ok ? "cust-feedback" : "cust-feedback cust-error"
                }
                role={feedback.ok ? "status" : "alert"}
              >
                {feedback.ok && <CheckCircle2 size={17} />}
                <span>{feedback.message}</span>
              </div>
            )}
            <button
              type="submit"
              className="btn primary w-full"
              disabled={
                pending ||
                (step === "code"
                  ? code.length !== 6
                  : !email.trim() || cooldown > 0)
              }
            >
              {pending ? (
                <LoaderCircle className="cart-spin" size={18} />
              ) : step === "email" ? (
                <Mail size={17} />
              ) : (
                <ShieldCheck size={17} />
              )}{" "}
              {step === "email"
                ? cooldown
                  ? "Tunggu " + cooldown + " detik"
                  : "Kirim kode email"
                : "Verifikasi & masuk"}
            </button>
            {step === "code" && (
              <div className="cust-auth-actions">
                <button
                  type="button"
                  className="text-link"
                  disabled={pending}
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setFeedback(null);
                  }}
                >
                  <ArrowLeft size={15} /> Ganti email
                </button>
                <button
                  type="button"
                  className="text-link"
                  onClick={send}
                  disabled={pending || cooldown > 0}
                >
                  {cooldown
                    ? "Kirim ulang (" + cooldown + " detik)"
                    : "Kirim ulang kode"}
                </button>
              </div>
            )}
            <small className="muted">
              Jangan berikan kode verifikasi PLAYBLOX atau Roblox kepada
              siapapun.
            </small>
          </form>
        )}
        <div className="cust-auth-footer">
          <p>
            {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
            <Link href={other} className="text-link">
              {register ? "Masuk" : "Daftar"}
            </Link>
          </p>
          <Link href="/checkout" className="text-link">
            Lanjut sebagai guest <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
