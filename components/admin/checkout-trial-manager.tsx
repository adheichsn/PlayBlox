"use client";
import { useRef, useState } from "react";
import {
  ClipboardCopy,
  LockKeyhole,
  RefreshCw,
  ReceiptText,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  ownerCheckoutGate,
  ownerCheckoutState,
  ownerPurgeTrials,
} from "@/app/checkout-actions";
import type { OwnerTrials, TrialResult } from "@/lib/checkout-trial";
import { paymentLabels } from "@/lib/payment-sandbox";
import { rupiah } from "@/lib/robux-preview";
export function CheckoutTrialManager({
  initial,
}: {
  initial: TrialResult<OwnerTrials>;
}) {
  const [state, setState] = useState(initial);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const lock = useRef(false);
  async function work(type: "refresh" | "open" | "close" | "purge") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (type === "open" || type === "close") {
        const r = await ownerCheckoutGate(type === "open");
        if (!r.ok) {
          setError(true);
          setMessage(r.message);
          return;
        }
        setCode(r.value);
        setMessage(
          type === "open"
            ? "Sesi uji dibuka. Simpan kode sekarang."
            : "Sesi uji ditutup.",
        );
      } else if (type === "purge") {
        if (!confirmPurge) return;
        const r = await ownerPurgeTrials();
        if (!r.ok) {
          setError(true);
          setMessage(r.message);
          return;
        }
        setMessage(r.value + " draf kedaluwarsa dihapus.");
        setConfirmPurge(false);
      }
      setState(await ownerCheckoutState());
    } catch {
      setError(true);
      setMessage(
        "Permintaan belum terkonfirmasi. Muat ulang status sebelum mencoba.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const v = state.ok ? state.value : null;
  return (
    <div className="ad-trial">
      <div className="ad-trial-heading">
        <div>
          <h1>Uji checkout</h1>
          <p>Kelola draf invoice guest dan customer tanpa transaksi asli.</p>
        </div>
        <button
          className="ad-outline"
          disabled={busy}
          onClick={() => work("refresh")}
        >
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>
      <section className="ad-panel ad-trial-panel">
        <div className="ad-trial-heading">
          <div>
            <h2>Sesi pengujian</h2>
            <p>Maksimal 30 draf per sesi • 60 menit • hanya untuk tester.</p>
          </div>
          <span className="ad-trial-badge">
            {v ? (v.enabled ? "Terbuka" : "Tertutup") : "Belum diketahui"}
          </span>
        </div>
        <div className="ad-trial-metrics">
          <div>
            <small>Kuota terpakai</small>
            <strong>{v ? v.used + " / 30" : "—"}</strong>
          </div>
          <div>
            <small>Total draf tersimpan</small>
            <strong>{v ? v.count + " / 250" : "—"}</strong>
          </div>
          <div>
            <small>Sesi berakhir</small>
            <strong>
              {v?.expires_at
                ? new Date(v.expires_at).toLocaleString("id-ID", {
                    timeZone: "Asia/Jakarta",
                  }) + " WIB"
                : "—"}
            </strong>
          </div>
        </div>
        <div className="ad-trial-notice">
          <ShieldCheck size={20} />
          <span>
            Gunakan data kontak sintetis. Draf tidak memotong stok, tidak
            mengirim Robux, tidak masuk statistik penjualan.
          </span>
        </div>
        <div className="ad-trial-actions">
          <button
            className="ad-primary"
            disabled={busy || !v}
            onClick={() => work("open")}
          >
            {v?.enabled ? "Rotasi kode uji" : "Buka sesi uji"}
          </button>
          <button
            className="ad-outline"
            disabled={busy || !v}
            onClick={() => work("close")}
          >
            <LockKeyhole size={16} /> Tutup sesi
          </button>
        </div>
        {code && (
          <div className="ad-trial-code">
            <strong>Kode akses (ditampilkan sekali)</strong>
            <code>{code}</code>
            <button
              className="ad-outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  setMessage("Kode disalin.");
                  setError(false);
                } catch {
                  setMessage("Salin kode secara manual.");
                }
              }}
            >
              <ClipboardCopy size={16} /> Salin kode
            </button>
            <small>
              Rotasi kode membatalkan kode lama. Jangan bagikan secara publik.
            </small>
          </div>
        )}
        {message && (
          <p
            role={error ? "alert" : "status"}
            className={error ? "ad-trial-error" : ""}
          >
            {message}
          </p>
        )}
        {!state.ok && (
          <p className="ad-trial-error" role="alert">
            {state.message}
          </p>
        )}
      </section>
      <section className="ad-panel ad-trial-panel">
        <div className="ad-trial-heading">
          <div>
            <h2>Draf terbaru</h2>
            <p>Maksimal 30 draf terbaru, tidak termasuk simulasi inventory.</p>
          </div>
          <ReceiptText size={22} />
        </div>
        {v?.drafts.length ? (
          <div className="ad-trial-list">
            {v.drafts.map((t) => (
              <article key={t.invoice}>
                <div>
                  <strong className="ad-trial-invoice">{t.invoice}</strong>
                  <p>
                    {t.mode === "guest" ? "Guest" : "Akun"} ·{" "}
                    {t.status === "expired" ? "Kedaluwarsa" : "Draf uji"} · @
                    {t.recipient}
                  </p>
                  <small>
                    {new Date(t.created_at).toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}{" "}
                    WIB
                  </small>
                </div>
                <div>
                  <strong>{rupiah(t.total_idr)}</strong>
                  {t.payment && (
                    <p>Pembayaran uji: {paymentLabels[t.payment.status]}</p>
                  )}
                  {t.lines.map((l) => (
                    <p key={l.key}>
                      {l.name} × {l.quantity}
                    </p>
                  ))}
                </div>
                <div>
                  <small>Kontak uji</small>
                  <p>{t.whatsapp}</p>
                  <p>{t.email ?? "Tanpa email"}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="ad-trial-empty">
            <ReceiptText size={26} />
            <h3>{v ? "Belum ada draf checkout" : "Data tidak tersedia"}</h3>
            <p>Invoice uji akan tampil di sini.</p>
          </div>
        )}
        <div className="ad-trial-actions">
          <label className="ad-trial-confirm">
            <input
              type="checkbox"
              checked={confirmPurge}
              onChange={(e) => setConfirmPurge(e.target.checked)}
              disabled={busy}
            />{" "}
            Hapus permanen draf kedaluwarsa (termasuk event uji terkait)
          </label>
          <button
            className="ad-outline"
            disabled={busy || !v || !confirmPurge}
            onClick={() => work("purge")}
          >
            <Trash2 size={15} /> Bersihkan draf
          </button>
        </div>
      </section>
    </div>
  );
}
