"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCopy,
  ReceiptText,
  ShieldCheck,
  RefreshCw,
  UserRound,
  ShoppingBag,
  Info,
} from "lucide-react";
import {
  quoteCheckout,
  createCheckoutTrial,
  trackCheckoutTrial,
} from "@/app/checkout-actions";
import { lineKey, type CartIntent } from "@/lib/catalog-cart";
import { useCatalogCart } from "@/lib/catalog-cart-store";
import {
  validInvoice,
  validKey,
  validRecipient,
  type Trial,
  type TrialQuote,
} from "@/lib/checkout-trial";
import { parseCheckoutContact } from "@/lib/customer/input";
import { PaymentSandbox } from "./payment-sandbox";
import { rupiah } from "@/lib/robux-preview";

export function TrialCopy({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState("");
  return (
    <div className="trial-copy">
      <code>{value}</code>
      <button
        type="button"
        className="btn secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setMessage("Disalin");
          } catch {
            setMessage("Salin teks secara manual.");
          }
        }}
        aria-label={label}
      >
        <ClipboardCopy size={16} /> Salin
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
function Lines({ quote }: { quote: Pick<TrialQuote, "lines" | "total_idr"> }) {
  return (
    <>
      <ul className="trial-lines">
        {quote.lines.map((l) => (
          <li key={l.key}>
            <div>
              <strong>{l.name}</strong>
              <small className="muted">
                {l.robux !== null
                  ? l.robux.toLocaleString("id-ID") + " Robux"
                  : l.quantity + " × " + rupiah(l.unit_price)}
              </small>
            </div>
            <strong>{rupiah(l.subtotal)}</strong>
          </li>
        ))}
      </ul>
      <div className="trial-total">
        <span>Estimasi total</span>
        <strong>{rupiah(quote.total_idr)}</strong>
      </div>
    </>
  );
}
export function TrialCard({
  trial,
  trackingKey,
  accessKey,
}: {
  trial: Trial;
  trackingKey?: string;
  accessKey?: string;
}) {
  return (
    <section className="panel cust-panel">
      <div className="cust-panel-heading">
        <span className="cust-auth-icon">
          <ReceiptText size={24} />
        </span>
        <div>
          <h2>
            {trial.status === "expired"
              ? "Draf kedaluwarsa"
              : "Draf invoice tersimpan"}
          </h2>
          <p className="muted">
            Uji coba • {trial.mode === "guest" ? "Guest" : "Akun PLAYBLOX"}
          </p>
        </div>
      </div>
      <div className="cust-notice">
        <Info size={19} />
        <div>
          Bukan tagihan. Pembayaran hanya simulasi internal; tidak ada uang
          asli, reservasi stok atau pengiriman. Draf dapat dibersihkan setelah
          24 jam.
        </div>
      </div>
      <div>
        <small className="muted">Nomor invoice uji</small>
        <TrialCopy value={trial.invoice} label="Salin invoice" />
      </div>
      {trackingKey && (
        <div>
          <small className="muted">
            Kunci tracking pribadi (simpan sekarang)
          </small>
          <TrialCopy value={trackingKey} label="Salin kunci tracking" />
          <p className="muted text-xs mt-2">
            Guest memerlukan kedua kode. Jangan bagikan kepada orang lain. Kunci
            tidak dapat ditampilkan kembali setelah halaman ditutup.
          </p>
        </div>
      )}
      <div className="trial-meta">
        <span>
          Penerima <strong>@{trial.recipient}</strong>
        </span>
        <span>
          Berakhir{" "}
          <strong>
            {new Date(trial.expires_at).toLocaleString("id-ID", {
              timeZone: "Asia/Jakarta",
            })}{" "}
            WIB
          </strong>
        </span>
      </div>
      <Lines quote={trial} />
      <PaymentSandbox
        key={trial.invoice}
        trial={trial}
        accessKey={accessKey ?? trackingKey ?? ""}
      />
      <Link href="/track" className="btn secondary">
        Cek draf <ArrowRight size={16} />
      </Link>
      {trial.mode === "account" && (
        <Link href="/account" className="btn primary">
          Buka riwayat akun <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
}
type Account = { email: string; whatsapp: string | null } | null;
export function CheckoutTrial({
  direct,
  account,
  authEnabled,
  sessionIssue,
}: {
  direct: CartIntent[] | null;
  account: Account;
  authEnabled: boolean;
  sessionIssue: boolean;
}) {
  const cart = useCatalogCart((s) => s.lines);
  const ready = useCatalogCart((s) => s.ready);
  const lines = direct ?? cart;
  if (direct === null && !ready)
    return (
      <section className="panel cust-panel" role="status">
        Memuat pilihan belanja…
      </section>
    );
  if (!lines.length)
    return (
      <section className="panel cust-panel">
        <span className="cust-auth-icon">
          <ShoppingBag size={24} />
        </span>
        <h2>{direct ? "Pilihan tidak valid" : "Keranjang kosong"}</h2>
        <p className="muted">
          Pilih paket Robux atau produk game untuk mencoba checkout.
        </p>
        <div className="cust-auth-actions">
          <Link href="/robux" className="btn primary">
            Top up Robux
          </Link>
          <Link href="/games" className="btn secondary">
            Jelajahi game
          </Link>
        </div>
      </section>
    );
  // Capture the initial intent; changes to cart reset review, never silently change price.
  return (
    <TrialForm
      key={JSON.stringify(lines)}
      initial={lines}
      account={account}
      authEnabled={authEnabled}
      sessionIssue={sessionIssue}
    />
  );
}
function TrialForm({
  initial,
  account,
  authEnabled,
  sessionIssue,
}: {
  initial: CartIntent[];
  account: Account;
  authEnabled: boolean;
  sessionIssue: boolean;
}) {
  const [initialLines] = useState(initial);
  const [lines, setLines] = useState(initialLines);
  const [quote, setQuote] = useState<TrialQuote | null>(null);
  const [recipient, setRecipient] = useState("");
  // Test contact is deliberately not pre-filled from real account profile.
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState<Trial | null>(null);
  const key = useRef("");
  const attempt = useRef("");
  const submitting = useRef(false);
  useEffect(() => {
    let alive = true;
    quoteCheckout(initialLines)
      .then((r) => {
        if (!alive) return;
        if (r.ok) setQuote(r.value);
        else setError(r.message);
      })
      .catch(() => {
        if (alive) setError("Katalog belum dapat diperiksa.");
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [initialLines]);
  async function refresh() {
    if (submitting.current) return;
    setBusy(true);
    setError("");
    setQuote(null);
    try {
      const r = await quoteCheckout(lines);
      if (r.ok) setQuote(r.value);
      else setError(r.message);
    } catch {
      setError("Katalog belum dapat diperiksa.");
    } finally {
      setBusy(false);
    }
  }
  function accept() {
    if (!quote) return;
    setLines((old) =>
      old.map((l) => ({
        ...l,
        seenPrice: quote.lines.find((q) => q.key === lineKey(l))!.unit_price,
      })),
    );
    setQuote({ ...quote, price_changed: false });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      submitting.current ||
      busy ||
      !quote ||
      quote.price_changed ||
      sessionIssue ||
      !confirm
    )
      return;
    const contact = parseCheckoutContact(whatsapp, email);
    if (
      !contact.ok ||
      !validRecipient(recipient.trim()) ||
      !validKey(code.trim())
    ) {
      setError("Periksa username, WhatsApp, email opsional dan kode akses.");
      return;
    }
    const data = {
      lines,
      recipient: recipient.trim(),
      whatsapp: contact.whatsapp,
      email: contact.email ?? "",
      code: code.trim(),
      confirm,
    };
    const fingerprint = JSON.stringify({
      ...data,
      code: undefined,
      confirm: undefined,
    });
    try {
      if (!key.current || attempt.current !== fingerprint) {
        key.current = Array.from(
          crypto.getRandomValues(new Uint8Array(32)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
        attempt.current = fingerprint;
      }
      submitting.current = true;
      setBusy(true);
      setError("");
      const r = await createCheckoutTrial(
        { ...data, key: key.current },
        account ? "account" : "guest",
      );
      if (r.ok) {
        setCompleted(r.value);
        setCode("");
      } else setError(r.message);
    } catch {
      setError("Draf belum terkonfirmasi. Coba ulang tanpa mengubah data.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (completed)
    return (
      <TrialCard
        trial={completed}
        trackingKey={completed.mode === "guest" ? key.current : undefined}
      />
    );
  return (
    <div className="cust-checkout-grid trial-checkout-grid">
      <form className="cust-checkout-main" onSubmit={submit}>
        <section className="panel cust-panel">
          <div className="cust-panel-heading">
            <span className="cust-auth-icon">
              <UserRound size={23} />
            </span>
            <div>
              <h2>
                {account ? "Checkout dengan akun" : "Checkout sebagai guest"}
              </h2>
              <p className="muted">
                {account
                  ? "Draf tersimpan di riwayat akun."
                  : "Tidak perlu mendaftar."}
              </p>
            </div>
          </div>
          {sessionIssue ? (
            <p className="cust-error-text" role="alert">
              Sesi tidak valid. Masuk ulang sebelum melanjutkan.
            </p>
          ) : !account && authEnabled ? (
            <Link href="/login" className="text-link">
              Masuk jika ingin menyimpan riwayat <ArrowRight size={15} />
            </Link>
          ) : null}
          <label className="cust-label">
            Username Roblox <span className="cust-required">*</span>
            <input
              className="field"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
              maxLength={20}
              disabled={busy}
              placeholder="TEST_user"
              autoComplete="off"
            />
          </label>
          <small className="muted">
            Gunakan username uji, bukan display name. Tahap ini hanya memeriksa
            format, bukan kelayakan Send Robux.
          </small>
          <label className="cust-label">
            Nomor WhatsApp <span className="cust-required">*</span>
            <input
              className="field"
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              required
              maxLength={32}
              disabled={busy}
              placeholder="0812 0000 0000"
              autoComplete="off"
            />
          </label>
          <label className="cust-label">
            Email (opsional)
            <input
              className="field"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              disabled={busy}
              placeholder="tester@example.test"
              autoComplete="off"
            />
          </label>
          <small className="muted">
            Untuk pengujian gunakan kontak sintetis. Jangan gunakan nomor
            pelanggan asli.
          </small>
        </section>
        <section className="panel cust-panel">
          <div className="cust-panel-heading">
            <span className="cust-auth-icon">
              <ShieldCheck size={23} />
            </span>
            <div>
              <h2>Akses uji checkout</h2>
              <p className="muted">Kode sementara dari owner PLAYBLOX.</p>
            </div>
          </div>
          <label className="cust-label">
            Kode akses <span className="cust-required">*</span>
            <input
              className="field"
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              maxLength={64}
              disabled={busy}
              autoComplete="off"
            />
          </label>
          <label className="trial-confirm">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
              disabled={busy}
              required
            />
            <span>
              Saya mengerti ini draf uji coba, bukan pesanan berbayar, dan
              menggunakan data kontak uji.
            </span>
          </label>
          {error && (
            <div className="cust-feedback cust-error" role="alert">
              {error}
            </div>
          )}
          <button
            type="submit"
            className="btn primary"
            disabled={
              busy || !confirm || !quote || quote.price_changed || sessionIssue
            }
          >
            {busy ? "Memproses…" : "Buat draf invoice"} <ArrowRight size={17} />
          </button>
        </section>
      </form>
      <aside className="panel cust-panel cust-checkout-aside">
        <h2>Ringkasan checkout</h2>
        <p className="muted">Harga diperiksa dari katalog terbaru.</p>
        {quote ? (
          <Lines quote={quote} />
        ) : (
          <p role="status" className="muted">
            {busy ? "Memeriksa pilihan…" : "Pilihan belum siap."}
          </p>
        )}
        {quote?.price_changed && (
          <div className="cust-notice">
            <div>
              <p>Harga telah berubah. Tinjau estimasi baru.</p>
              <button
                className="btn secondary mt-2"
                type="button"
                onClick={accept}
              >
                Setujui harga terbaru
              </button>
            </div>
          </div>
        )}
        <button
          className="btn secondary"
          type="button"
          onClick={refresh}
          disabled={busy}
        >
          <RefreshCw size={16} /> Periksa ulang
        </button>
        <div className="cust-notice">
          <Info size={19} />
          <span>
            Preview saja. QRIS hanya simulasi internal, tanpa pembayaran asli,
            pemotongan stok atau pengiriman.
          </span>
        </div>
      </aside>
    </div>
  );
}
export function TrialTracking({ account }: { account: boolean }) {
  const [invoice, setInvoice] = useState("");
  const [key, setKey] = useState("");
  const [trial, setTrial] = useState<Trial | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    setTrial(null);
    setError("");
    const id = invoice.trim().toUpperCase(),
      secret = key.trim();
    if (
      !validInvoice(id) ||
      (!account && !validKey(secret)) ||
      (secret && !validKey(secret))
    ) {
      setError("Masukkan nomor invoice dan kunci tracking yang valid.");
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const r = await trackCheckoutTrial(id, secret);
      if (r.ok) setTrial(r.value);
      else setError(r.message);
    } catch {
      setError("Tracking belum dapat dimuat.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <div className="cust-checkout-grid">
      <section className="panel cust-panel">
        <h2>Lacak draf invoice</h2>
        <p className="muted">
          {account
            ? "Untuk draf akun sendiri, cukup nomor invoice. Draf guest tetap perlu kunci."
            : "Masukkan kedua kode yang diberikan saat checkout guest."}
        </p>
        <form className="cust-form" onSubmit={submit}>
          <label className="cust-label">
            Nomor invoice
            <input
              className="field"
              required
              maxLength={38}
              value={invoice}
              onChange={(e) => {
                setInvoice(e.target.value);
                setTrial(null);
              }}
              disabled={busy}
              placeholder="PBX-Q-…"
              autoComplete="off"
            />
          </label>
          <label className="cust-label">
            Kunci tracking {account ? "(khusus guest)" : "*"}
            <input
              className="field"
              type="password"
              required={!account}
              maxLength={64}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setTrial(null);
              }}
              disabled={busy}
              autoComplete="off"
            />
          </label>
          {error && (
            <p className="cust-feedback cust-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? "Memeriksa…" : "Cek draf"} <ArrowRight size={16} />
          </button>
        </form>
      </section>
      {trial ? (
        <TrialCard trial={trial} accessKey={key.trim()} />
      ) : (
        <section className="panel cust-panel">
          <span className="cust-auth-icon">
            <ReceiptText size={24} />
          </span>
          <h2>Status draf</h2>
          <p className="muted">
            Belum ada invoice yang dibuka. Pembayaran dan pengiriman belum
            aktif.
          </p>
        </section>
      )}
    </div>
  );
}
