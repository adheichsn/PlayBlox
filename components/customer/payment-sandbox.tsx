"use client";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FlaskConical,
  RefreshCw,
  WalletCards,
} from "lucide-react";
import {
  startPaymentSandbox,
  trackCheckoutTrial,
} from "@/app/checkout-actions";
import { paymentLabels, type SandboxPayment } from "@/lib/payment-sandbox";
import type { Trial } from "@/lib/checkout-trial";
import { rupiah } from "@/lib/robux-preview";
export function PaymentSandbox({
  trial,
  accessKey,
}: {
  trial: Trial;
  accessKey: string;
}) {
  const [payment, setPayment] = useState<SandboxPayment | null | undefined>(
    trial.payment,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    setPayment(trial.payment);
  }, [trial.payment, trial.invoice]);
  async function run(start: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (start) {
        const r = await startPaymentSandbox(trial.invoice, accessKey);
        if (r.ok) {
          setPayment(r.value);
          setMessage("Referensi simulasi siap.");
        } else {
          setError(true);
          setMessage(r.message);
        }
      } else {
        const r = await trackCheckoutTrial(trial.invoice, accessKey);
        if (r.ok) {
          setPayment(r.value.payment);
          setMessage("Status diperbarui.");
        } else {
          setError(true);
          setMessage(r.message);
        }
      }
    } catch {
      setError(true);
      setMessage("Permintaan belum terkonfirmasi. Coba perbarui status.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="pbx-sandbox">
      <div className="cust-panel-heading">
        <span className="cust-auth-icon">
          <WalletCards size={23} />
        </span>
        <div>
          <h2>Pembayaran uji</h2>
          <p className="muted">Sandbox internal PLAYBLOX</p>
        </div>
      </div>
      <div className="cust-notice">
        <FlaskConical size={19} />
        <div>
          <strong>SIMULASI · TANPA UANG ASLI</strong>
          <p>
            Ini bukan QRIS aktif. Jangan transfer atau memindai kode pembayaran
            di aplikasi bank/e-wallet. Owner menguji status dari dashboard.
          </p>
        </div>
      </div>
      {payment ? (
        <>
          <div className="pbx-payment-method">
            <div>
              <small className="muted">Metode uji</small>
              <strong>QRIS simulasi</strong>
            </div>
            <span className={"pbx-pay-status " + payment.status}>
              {payment.status === "paid_test" ? (
                <CheckCircle2 size={16} />
              ) : payment.status === "pending" ? (
                <Clock3 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}{" "}
              {paymentLabels[payment.status]}
            </span>
          </div>
          <div className="trial-meta">
            <span>
              Nominal simulasi <strong>{rupiah(payment.amount_idr)}</strong>
            </span>
            <span>
              Batas waktu{" "}
              <strong>
                {new Date(payment.expires_at).toLocaleString("id-ID", {
                  timeZone: "Asia/Jakarta",
                })}{" "}
                WIB
              </strong>
            </span>
          </div>
          <div className="pbx-reference">
            <small className="muted">Referensi pembayaran uji</small>
            <code>{payment.reference}</code>
          </div>
          {payment.status === "pending" ? (
            <p className="muted text-sm">
              Minta owner menguji hasil pembayaran melalui menu Pembayaran Uji,
              lalu perbarui status.
            </p>
          ) : payment.status === "paid_test" ? (
            <p className="muted text-sm">
              Event berhasil tercatat untuk pengujian. Tidak ada uang diterima
              atau produk dikirim.
            </p>
          ) : (
            <p className="muted text-sm">
              Sesi ini selesai. Buat draf uji baru untuk mencoba lagi.
            </p>
          )}
          <button
            type="button"
            className="btn secondary w-full"
            disabled={busy}
            onClick={() => run(false)}
          >
            <RefreshCw size={16} />{" "}
            {busy ? "Memeriksa…" : "Perbarui status pembayaran"}
          </button>
        </>
      ) : payment === undefined ? (
        <p className="cust-error-text">
          Migration payment sandbox belum tersedia.
        </p>
      ) : trial.status === "expired" ? (
        <p className="muted">Draf kedaluwarsa. Buat draf uji baru.</p>
      ) : (
        <button
          type="button"
          className="btn primary w-full"
          disabled={busy}
          onClick={() => run(true)}
        >
          {busy ? "Menyiapkan…" : "Mulai pembayaran uji"}{" "}
          <WalletCards size={17} />
        </button>
      )}
      {message && (
        <p
          className={error ? "cust-feedback cust-error" : "cust-feedback"}
          role={error ? "alert" : "status"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
