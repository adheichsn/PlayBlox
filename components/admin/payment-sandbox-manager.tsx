"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import {
  FlaskConical,
  RefreshCw,
  WalletCards,
  ArrowUpRight,
  History,
} from "lucide-react";
import {
  ownerPaymentEvent,
  ownerPaymentSnapshot,
} from "@/app/admin/payment-actions";
import type { TrialResult } from "@/lib/checkout-trial";
import {
  paymentLabels,
  eventLabels,
  resultLabels,
  type PaymentStatus,
  type SandboxEventInput,
  type SandboxEventType,
  type SandboxSnapshot,
  type SandboxOwnerPayment,
} from "@/lib/payment-sandbox";
import { rupiah } from "@/lib/robux-preview";
const date = (d: string) =>
  new Date(d).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) + " WIB";
export function PaymentSandboxManager({
  initial,
}: {
  initial: TrialResult<SandboxSnapshot>;
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false);
  const [filter, setFilter] = useState<"all" | PaymentStatus>("all");
  const [target, setTarget] = useState<SandboxOwnerPayment | null>(null);
  const [type, setType] = useState<SandboxEventType>("success");
  const [mismatch, setMismatch] = useState(false);
  const [last, setLast] = useState<SandboxEventInput | null>(null);
  const lock = useRef(false);
  async function run(input?: SandboxEventInput) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (input) {
        setLast(input);
        const r = await ownerPaymentEvent(input);
        if (r.ok) {
          setMessage(
            (r.value.replay ? "Replay · " : "") + resultLabels[r.value.result],
          );
          setTarget(null);
        } else {
          setError(true);
          setMessage(r.message);
        }
      }
      setSnapshot(await ownerPaymentSnapshot());
    } catch {
      setError(true);
      setMessage(
        "Permintaan belum terkonfirmasi. Muat ulang atau replay event terakhir.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const v = snapshot.ok ? snapshot.value : null;
  const visible =
    v?.payments.filter((p) => filter === "all" || p.status === filter) ?? [];
  return (
    <div className="ad-trial">
      <div className="ad-trial-heading">
        <div>
          <h1>Pembayaran uji</h1>
          <p>Simulasi lifecycle pembayaran dan audit event.</p>
        </div>
        <button
          type="button"
          className="ad-outline"
          disabled={busy}
          onClick={() => run()}
        >
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>
      <section className="ad-panel ad-trial-panel">
        <div className="ad-trial-heading">
          <div>
            <h2>Sandbox internal</h2>
            <p>Tidak terhubung payment gateway manapun.</p>
          </div>
          <span className="ad-trial-badge">TEST ONLY</span>
        </div>
        <div className="ad-trial-notice">
          <FlaskConical size={20} />
          <span>
            Nominal hanya ilustrasi berdasarkan draf. Tidak menerima uang,
            menampilkan QRIS asli, memotong stok, atau menjalankan pengiriman.
            Tidak ada endpoint webhook eksternal.
          </span>
        </div>
        <div className="ad-trial-metrics ad-payment-metrics">
          {(
            [
              ["total", "Referensi"],
              ["pending", "Menunggu"],
              ["paid_test", "Berhasil uji"],
              ["failed_test", "Gagal"],
              ["cancelled_test", "Dibatalkan"],
              ["expired", "Kedaluwarsa"],
            ] as const
          ).map(([k, l]) => (
            <div key={k}>
              <small>{l}</small>
              <strong>{v ? v.counts[k] : "—"}</strong>
            </div>
          ))}
        </div>
        <Link href="/admin/checkout" className="ad-outline ad-payment-link">
          Kelola sesi checkout <ArrowUpRight size={16} />
        </Link>
        {!snapshot.ok && (
          <p className="ad-trial-error" role="alert">
            {snapshot.message}
          </p>
        )}
        {message && (
          <p
            className={error ? "ad-trial-error" : ""}
            role={error ? "alert" : "status"}
          >
            {message}
          </p>
        )}
      </section>
      <section className="ad-panel ad-trial-panel">
        <div className="ad-trial-heading">
          <div>
            <h2>Referensi pembayaran</h2>
            <p>Maksimal 50 referensi terbaru, semuanya simulasi.</p>
          </div>
          <label className="ad-payment-filter">
            <span>Status</span>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
            >
              <option value="all">Semua status</option>
              {Object.entries(paymentLabels).map(([k, l]) => (
                <option value={k} key={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visible.length === 0 ? (
          <div className="ad-trial-empty">
            <WalletCards size={27} />
            <h3>
              {!v
                ? "Data belum tersedia"
                : filter === "all"
                  ? "Belum ada pembayaran uji"
                  : "Tidak ada referensi dengan status ini"}
            </h3>
            <p>Mulai pembayaran dari draf checkout yang masih aktif.</p>
          </div>
        ) : (
          <div className="ad-payment-list">
            {visible.map((p) => (
              <article key={p.id}>
                <div>
                  <strong>{p.reference}</strong>
                  <small>Invoice · {p.invoice}</small>
                  <small>
                    {p.mode === "guest" ? "Guest" : "Akun"} ·{" "}
                    {date(p.created_at)}
                  </small>
                </div>
                <div>
                  <strong>{rupiah(p.amount_idr)}</strong>
                  <span className={"ad-pay-status " + p.status}>
                    {paymentLabels[p.status]}
                  </span>
                  <small>Berakhir {date(p.expires_at)}</small>
                </div>
                <button
                  className="ad-outline"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setTarget(p);
                    setType("success");
                    setMismatch(false);
                  }}
                >
                  Uji event
                </button>
              </article>
            ))}
          </div>
        )}
        {target && (
          <div
            className="ad-payment-editor"
            aria-label="Simulasi event pembayaran"
          >
            <h3>Uji event pembayaran</h3>
            <p>
              {target.reference} · {rupiah(target.amount_idr)}
            </p>
            <label className="ad-payment-filter">
              <span>Hasil simulasi</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as SandboxEventType)}
                disabled={busy}
              >
                {Object.entries(eventLabels).map(([k, l]) => (
                  <option value={k} key={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="ad-trial-confirm">
              <input
                type="checkbox"
                checked={mismatch}
                onChange={(e) => setMismatch(e.target.checked)}
                disabled={busy}
              />{" "}
              Uji nominal tidak cocok (+Rp1)
            </label>
            <small>
              Event akan ditolak atau diabaikan jika tidak cocok, lewat batas
              waktu, atau sudah final. Tidak ada pembayaran nyata.
            </small>
            <div className="ad-trial-actions">
              <button
                className="ad-outline"
                type="button"
                disabled={busy}
                onClick={() => setTarget(null)}
              >
                Batal
              </button>
              <button
                className="ad-primary"
                type="button"
                disabled={busy}
                onClick={() => {
                  try {
                    void run({
                      payment: target.id,
                      event: crypto.randomUUID(),
                      amount: target.amount_idr + (mismatch ? 1 : 0),
                      type,
                    });
                  } catch {
                    setError(true);
                    setMessage(
                      "Generator event tidak tersedia. Gunakan localhost atau HTTPS.",
                    );
                  }
                }}
              >
                Kirim event simulasi
              </button>
            </div>
          </div>
        )}
        {last && (
          <div className="ad-trial-actions">
            <button
              className="ad-outline"
              type="button"
              disabled={busy}
              onClick={() => run(last)}
            >
              <RefreshCw size={15} /> Replay event terakhir
            </button>
            <small>Gunakan untuk menguji idempotensi atau retry koneksi.</small>
          </div>
        )}
      </section>
      <section className="ad-panel ad-trial-panel">
        <div className="ad-trial-heading">
          <div>
            <h2>Audit event</h2>
            <p>30 event terbaru, termasuk event yang diabaikan.</p>
          </div>
          <History size={23} />
        </div>
        {v?.events.length ? (
          <div className="ad-payment-list">
            {v.events.map((e) => (
              <article key={e.event_id}>
                <div>
                  <strong>{eventLabels[e.event_type]}</strong>
                  <small>{e.reference}</small>
                  <small>ID: {e.event_id}</small>
                </div>
                <div>
                  <strong>{resultLabels[e.result]}</strong>
                  <small>
                    {paymentLabels[e.from_state]} → {paymentLabels[e.to_state]}
                  </small>
                  <small>
                    {rupiah(e.amount_idr)} · {date(e.created_at)}
                  </small>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="ad-trial-empty">
            <History size={26} />
            <h3>Belum ada event</h3>
            <p>Event simulator akan tercatat di sini.</p>
          </div>
        )}
        <p className="ad-trial-notice">
          Audit sandbox ikut terhapus jika owner membersihkan draf kedaluwarsa.
        </p>
      </section>
    </div>
  );
}
