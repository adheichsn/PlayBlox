"use client";

import { useEffect, useRef, useState } from "react";
import { useRotationGate } from "./motion/rotation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  Headphones,
  Info,
  LockKeyhole,
  PackageCheck,
  ReceiptText,
  Search,
  ShieldCheck,
  UserRound,
  Wallet,
  LoaderCircle,
  MessageCircle,
  History,
} from "lucide-react";
import type { ViewMethod, ViewSku } from "@/lib/catalog-view";
import { quoteCustom } from "@/lib/catalog-view";
import { formatRobux, rupiah, type RobuxStatus } from "@/lib/robux-preview";
import type { RobloxProfile } from "@/lib/server/roblox-profile";
import { Breadcrumb } from "./ui";

const faqs = [
  {
    question: "Apakah saya perlu memberikan password Roblox?",
    answer:
      "Tidak. Metode username hanya membutuhkan username akun. Jangan pernah membagikan password, cookie, OTP, atau backup code.",
  },
  {
    question: "Apakah profil yang ditemukan pasti bisa menerima Robux?",
    answer:
      "Tidak. Pencarian hanya memeriksa identitas publik akun. Kelayakan penerima, batas pengiriman, dan status pengiriman harus diperiksa secara terpisah sebelum transaksi asli dibuka.",
  },
  {
    question: "Apakah bisa memilih jumlah Robux sendiri?",
    answer:
      "Bisa jika admin mengaktifkan nominal custom. Masukkan jumlah sesuai minimum, maksimum, dan kelipatan yang tersedia. Estimasi harga akan menyesuaikan pilihan.",
  },
  {
    question: "Apakah wajib membuat akun PLAYBLOX?",
    answer:
      "Tidak. Checkout mendukung guest dan akun customer jika aksesnya diaktifkan. Nomor WhatsApp wajib untuk kontak pesanan, sedangkan email checkout opsional.",
  },
  {
    question: "Kapan Robux dikirim?",
    answer:
      "Pembayaran dan pengiriman asli belum aktif. Checkout uji coba hanya untuk tester dengan akses dari owner dan tidak mengirimkan Robux atau menerima uang.",
  },
];

const steps = [
  {
    icon: UserRound,
    title: "Cek akun",
    description: "Cari username dan cocokkan profil Roblox.",
  },
  {
    icon: Coins,
    title: "Pilih Robux",
    description: "Pilih paket atau nominal custom yang tersedia.",
  },
  {
    icon: ReceiptText,
    title: "Review checkout",
    description: "Periksa pilihan, harga, dan kontak pesanan.",
  },
  {
    icon: PackageCheck,
    title: "Lacak pesanan",
    description: "Gunakan invoice serta akses tracking yang diberikan.",
  },
];

function ProfilePending() {
  return (
    <div className="rb-placeholder rb-profile-pending" role="status">
      <span className="rb-skeleton rb-skeleton-avatar" aria-hidden="true" />
      <div className="rb-skeleton-copy">
        <span>Memeriksa profil Roblox…</span>
        <i className="rb-skeleton" aria-hidden="true" />
        <i className="rb-skeleton" aria-hidden="true" />
      </div>
    </div>
  );
}

export function RobuxPreview({
  method,
  skus,
  status,
  unavailable,
}: {
  method: ViewMethod | null;
  skus: ViewSku[];
  status: RobuxStatus | null;
  unavailable: boolean;
}) {
  const { allowed: animate, handlers: motionHandlers } = useRotationGate();
  const [username, setUsername] = useState("");
  const [profile, setProfile] = useState<RobloxProfile | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selection, setSelection] = useState("");
  const [amount, setAmount] = useState("");
  const [custom, setCustom] = useState(false);
  const seq = useRef(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      seq.current++;
      abort.current?.abort();
    },
    [],
  );

  const sku = skus.find((x) => x.id === selection);
  const customAmount = /^\d+$/.test(amount) ? Number(amount) : 0;
  const price =
    custom && method ? quoteCustom(method, customAmount) : (sku?.price ?? null);
  const nominal = custom ? customAmount : (sku?.amount ?? 0);
  const maintenance = status?.maintenance === true;
  // A draft link is not a payment or fulfillment authorization. Checkout still
  // revalidates catalog, stock, recipient, and access using the existing server flow.
  const canPreview = Boolean(
    profile &&
    price !== null &&
    !maintenance &&
    !unavailable &&
    status &&
    status.stock >= nominal &&
    (custom ? method : sku),
  );
  const checkoutHref =
    custom && method
      ? {
          pathname: "/checkout",
          query: { method: method.id, amount: customAmount, price },
        }
      : { pathname: "/checkout", query: { product: sku?.id, price } };

  const nextHint = maintenance
    ? "Layanan sedang dalam pemeliharaan."
    : unavailable || !status
      ? "Status layanan belum dapat diperiksa."
      : !profile
        ? "Periksa username Roblox terlebih dahulu."
        : price === null
          ? "Pilih nominal Robux yang valid."
          : status.stock < nominal
            ? "Stok uji coba tidak mencukupi nominal pilihan."
            : "Checkout hanya untuk tester yang memiliki akses dari owner.";

  const check = async () => {
    if (loading || maintenance) return;
    const name = username.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) {
      setError("Masukkan username Roblox yang valid.");
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const id = ++seq.current;
    setLoading(true);
    setError("");
    setProfile(null);
    try {
      const res = await fetch("/api/roblox/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: name }),
        signal: controller.signal,
      });
      const result = await res.json();
      if (id !== seq.current) return;
      if (res.ok && result.profile) setProfile(result.profile);
      else
        setError(
          res.status === 404
            ? "Username tidak ditemukan. Pastikan bukan display name."
            : res.status === 429
              ? "Terlalu banyak permintaan. Coba lagi sebentar."
              : "Tidak dapat memeriksa profil saat ini. Coba lagi.",
        );
    } catch {
      if (id === seq.current) setError("Koneksi tidak tersedia. Coba lagi.");
    } finally {
      if (id === seq.current) setLoading(false);
    }
  };

  const changeUser = (v: string) => {
    seq.current++;
    abort.current?.abort();
    setUsername(v);
    setProfile(null);
    setError("");
    setLoading(false);
  };

  return (
    <div className="rb-page">
      <section
        className="rb-hero"
        data-motion={animate ? "on" : "off"}
        {...motionHandlers}
        aria-labelledby="robux-title"
      >
        <div className="rb-hero-scene" aria-hidden="true" />
        <div className="wrap rb-hero-inner">
          <Breadcrumb items={[{ label: "Top Up Robux" }]} />
          <div className="rb-hero-copy">
            <span className="rb-method-label">
              <Coins size={16} /> Via username
            </span>
            <h1 id="robux-title">
              Top up Robux,
              <br /> <em>cukup username.</em>
            </h1>
            <p>
              Pilih nominal dan pastikan akun tujuan sebelum membuat pesanan.
              Tanpa password atau cookie Roblox.
            </p>
            <div className="rb-hero-actions">
              <a className="rb-hero-primary" href="#robux-form">
                Pilih nominal <ArrowDown size={17} />
              </a>
              <Link className="rb-hero-link" href="/track">
                Cek pesanan <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap rb-content">
        <section className="rb-metrics" aria-label="Informasi layanan Robux">
          <div className="rb-metric rb-stock">
            <span className="rb-metric-icon">
              <Wallet size={22} />
            </span>
            <div>
              <small>Stok Robux · uji coba</small>
              <strong>{status ? formatRobux(status.stock) : "—"}</strong>
              <span className="rb-metric-detail">
                {status
                  ? "Stok tercatat saat halaman dimuat"
                  : "Stok belum dapat dimuat"}
              </span>
            </div>
          </div>
          <div className="rb-metric">
            <span className="rb-metric-icon">
              <Coins size={22} />
            </span>
            <div>
              <small>Robux terkirim</small>
              <strong>Belum aktif</strong>
              <span className="rb-metric-detail">Pengiriman asli</span>
            </div>
          </div>
          <div className="rb-metric">
            <span className="rb-metric-icon">
              <PackageCheck size={22} />
            </span>
            <div>
              <small>Pesanan selesai</small>
              <strong>Belum aktif</strong>
              <span className="rb-metric-detail">Transaksi asli</span>
            </div>
          </div>
        </section>

        <div className="rb-notice" role="status">
          <Info size={20} />
          <div>
            <strong>
              {maintenance
                ? "Layanan sedang dalam pemeliharaan."
                : "Pembayaran dan pengiriman belum aktif."}
            </strong>
            <p>
              Halaman ini masih dalam tahap uji coba. Tidak ada transaksi nyata.
            </p>
          </div>
          <span className="rb-status-pill">
            <span />
            {maintenance
              ? "Maintenance"
              : unavailable || !status
                ? "Status belum tersedia"
                : "Uji coba"}
          </span>
        </div>

        <section
          id="robux-form"
          aria-labelledby="rb-form-title"
          className="rb-order-section"
        >
          <div className="rb-section-heading">
            <div>
              <h2 id="rb-form-title">Top up Robux</h2>
              <p>Cek akun tujuan, pilih jumlah, lalu review pesanan.</p>
            </div>
            <span className="rb-safe-label">
              <ShieldCheck size={17} /> Tanpa password
            </span>
          </div>
          <div className="rb-layout">
            <div className="rb-main">
              <section className="rb-panel" aria-labelledby="rb-account-title">
                <div className="rb-heading">
                  <span className="rb-step" aria-hidden="true">
                    1
                  </span>
                  <div>
                    <h2 id="rb-account-title">Akun penerima</h2>
                    <p>Gunakan username Roblox, bukan display name.</p>
                  </div>
                </div>
                <form
                  className="rb-lookup"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void check();
                  }}
                >
                  <label className="rb-field" htmlFor="rb-username">
                    <span>Username Roblox</span>
                    <span className="rb-input-wrap">
                      <UserRound size={19} aria-hidden="true" />
                      <input
                        id="rb-username"
                        value={username}
                        maxLength={20}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Masukkan username"
                        onChange={(e) => changeUser(e.target.value)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "rb-lookup-error" : undefined}
                      />
                    </span>
                  </label>
                  <button
                    type="submit"
                    className="rb-primary"
                    disabled={loading || maintenance || !username.trim()}
                  >
                    {loading ? (
                      <LoaderCircle className="rb-spin" size={18} />
                    ) : (
                      <Search size={18} />
                    )}
                    {loading ? "Memeriksa…" : "Cek akun"}
                  </button>
                </form>
                {error && (
                  <p id="rb-lookup-error" className="rb-error" role="alert">
                    {error}
                  </p>
                )}
                {loading ? (
                  <ProfilePending />
                ) : profile ? (
                  <div className="rb-profile" role="status">
                    <div className="rb-avatar">
                      <UserRound size={30} />
                      {profile.avatar ? (
                        <img
                          src={profile.avatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="rb-profile-identity">
                      <strong>{profile.displayName}</strong>
                      <p>
                        @{profile.username} · ID {profile.id}
                      </p>
                      <small>
                        <CheckCircle2 size={14} /> Profil ditemukan
                      </small>
                    </div>
                    <a
                      href={
                        "https://www.roblox.com/users/" +
                        profile.id +
                        "/profile"
                      }
                      rel="noopener noreferrer"
                      target="_blank"
                      aria-label="Lihat profil Roblox"
                      className="rb-profile-link"
                    >
                      <ArrowUpRight size={19} />
                    </a>
                  </div>
                ) : (
                  <div className="rb-placeholder rb-profile-placeholder">
                    <span className="rb-placeholder-icon">
                      <UserRound size={23} />
                    </span>
                    <div>
                      <strong>Profil akun Roblox</strong>
                      <p>Avatar dan nama akun muncul setelah pemeriksaan.</p>
                    </div>
                  </div>
                )}
                <p className="rb-field-note">
                  <Info size={15} /> Profil ditemukan tidak menjamin akun dapat
                  menerima Robux.
                </p>
              </section>

              <section className="rb-panel" aria-labelledby="rb-nominal-title">
                <div className="rb-heading">
                  <span className="rb-step" aria-hidden="true">
                    2
                  </span>
                  <div>
                    <h2 id="rb-nominal-title">Pilih nominal Robux</h2>
                    <p>
                      {method ? method.name : "Katalog belum dipublikasikan"}
                    </p>
                  </div>
                </div>
                {unavailable ? (
                  <div className="rb-placeholder rb-empty" role="status">
                    <Info size={24} />
                    <div>
                      <strong>Katalog belum dapat dimuat</strong>
                      <p>Coba buka kembali halaman ini beberapa saat lagi.</p>
                    </div>
                  </div>
                ) : !skus.length && !method?.custom ? (
                  <div className="rb-placeholder rb-empty">
                    <Coins size={25} />
                    <div>
                      <strong>Belum ada paket Robux</strong>
                      <p>
                        Paket akan tampil setelah dipublikasikan oleh admin.
                      </p>
                    </div>
                  </div>
                ) : skus.length > 0 ? (
                  <div
                    className="rb-packages"
                    role="group"
                    aria-label="Paket Robux"
                  >
                    {skus.map((s) => {
                      const selected = !custom && selection === s.id;
                      return (
                        <button
                          type="button"
                          key={s.id}
                          aria-pressed={selected}
                          className={
                            "rb-package" + (selected ? " rb-selected" : "")
                          }
                          onClick={() => {
                            setCustom(false);
                            setSelection(s.id);
                          }}
                        >
                          <span className="rb-package-icon">
                            <Coins size={23} strokeWidth={1.8} />
                          </span>
                          <span className="rb-package-check" aria-hidden="true">
                            {selected && <Check size={13} strokeWidth={3} />}
                          </span>
                          <strong>
                            {formatRobux(s.amount)} <small>Robux</small>
                          </strong>
                          <span className="rb-package-price">
                            {rupiah(s.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {!unavailable && method?.custom && (
                  <div className="rb-custom">
                    <button
                      className={
                        "rb-custom-toggle" + (custom ? " rb-selected" : "")
                      }
                      type="button"
                      aria-expanded={custom}
                      aria-controls="rb-custom-fields"
                      aria-pressed={custom}
                      onClick={() => {
                        setCustom(!custom);
                        setSelection("");
                      }}
                    >
                      <span className="rb-custom-icon">
                        <Coins size={20} />
                      </span>
                      <span className="rb-custom-copy">
                        <strong>Nominal custom</strong>
                        <small>
                          {formatRobux(method.custom.min)}–
                          {formatRobux(method.custom.max)} Robux
                        </small>
                      </span>
                      <ChevronDown
                        size={19}
                        className={custom ? "rb-chevron-open" : ""}
                      />
                    </button>
                    <div id="rb-custom-fields" hidden={!custom}>
                      {custom && (
                        <label className="rb-field">
                          <span>
                            Jumlah Robux (kelipatan {method.custom.step} dari
                            minimum)
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={method.custom.min}
                            max={method.custom.max}
                            step={method.custom.step}
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder={String(method.custom.min)}
                            aria-invalid={Boolean(amount && price === null)}
                          />
                          {amount && price === null && (
                            <small className="rb-error" role="alert">
                              Nominal di luar ketentuan paket.
                            </small>
                          )}
                        </label>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>

            <aside className="rb-summary" aria-labelledby="rb-summary-title">
              <section className="rb-panel rb-summary-panel">
                <div className="rb-heading">
                  <span className="rb-step" aria-hidden="true">
                    3
                  </span>
                  <div>
                    <h2 id="rb-summary-title">Ringkasan pesanan</h2>
                    <p>Review sebelum checkout</p>
                  </div>
                </div>
                <div className="rb-summary-recipient">
                  <span className="rb-summary-avatar">
                    <UserRound size={23} />
                    {profile?.avatar && (
                      <img
                        src={profile.avatar}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    )}
                  </span>
                  <div>
                    <small>Akun penerima</small>
                    <strong>
                      {profile ? "@" + profile.username : "Belum diperiksa"}
                    </strong>
                    {profile && (
                      <span className="rb-summary-confirm">
                        <CheckCircle2 size={13} /> Profil ditemukan
                      </span>
                    )}
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>Metode</dt>
                    <dd>Username</dd>
                  </div>
                  <div>
                    <dt>Nominal</dt>
                    <dd>
                      {price !== null ? formatRobux(nominal) + " Robux" : "—"}
                    </dd>
                  </div>
                </dl>
                <div className="rb-total" aria-live="polite">
                  <div>
                    <span>Estimasi harga</span>
                    <small>Final di checkout</small>
                  </div>
                  <strong>{price !== null ? rupiah(price) : "—"}</strong>
                </div>
                {canPreview ? (
                  <Link href={checkoutHref} className="rb-primary rb-checkout">
                    Coba checkout <ArrowRight size={17} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="rb-primary rb-checkout"
                    disabled
                  >
                    <LockKeyhole size={17} /> Checkout belum tersedia
                  </button>
                )}
                <p className="rb-summary-note" role="status">
                  {nextHint}
                </p>
                <div className="rb-summary-trust">
                  <ShieldCheck size={18} />
                  <span>
                    Tidak ada pembayaran yang diproses dalam mode uji coba.
                  </span>
                </div>
              </section>
              <div className="rb-contact-card">
                <span className="rb-placeholder-icon">
                  <MessageCircle size={21} />
                </span>
                <div>
                  <strong>Informasi kontak</strong>
                  <p>
                    WhatsApp wajib, email opsional. Diisi saat checkout, bukan
                    di halaman ini.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="rb-guide" aria-labelledby="rb-guide-title">
          <div className="rb-section-heading">
            <div>
              <h2 id="rb-guide-title">Cara top up di PLAYBLOX</h2>
              <p>Empat langkah untuk memahami alur pesanan.</p>
            </div>
            <Link href="/help#panduan" className="rb-help">
              Panduan lengkap <ArrowUpRight size={16} />
            </Link>
          </div>
          <ol className="rb-guide-grid">
            {steps.map((step, i) => (
              <li key={step.title}>
                <span className="rb-guide-icon">
                  <step.icon size={23} />
                </span>
                <span className="rb-guide-number">0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rb-bottom" aria-label="Aktivitas dan bantuan">
          <div className="rb-panel rb-activity">
            <div className="rb-bottom-heading">
              <div>
                <h2>Aktivitas terbaru</h2>
                <p>Pembelian Robux yang telah tercatat.</p>
              </div>
              <History size={23} />
            </div>
            <div className="rb-activity-empty">
              <span className="rb-placeholder-icon">
                <ReceiptText size={27} />
              </span>
              <strong>Belum ada transaksi asli</strong>
              <p>
                Aktivitas pembelian akan tersedia setelah transaksi asli
                diaktifkan. Data checkout uji coba tidak ditampilkan.
              </p>
            </div>
          </div>
          <div className="rb-support">
            <span className="rb-support-icon">
              <Headphones size={29} />
            </span>
            <h2>Butuh bantuan?</h2>
            <p>
              Punya pertanyaan tentang akun, nominal, atau status pesanan?
              Temukan panduan layanan PLAYBLOX.
            </p>
            <Link className="rb-help" href="/help">
              Pusat bantuan <ArrowUpRight size={17} />
            </Link>
            <Link className="rb-help" href="/track">
              Cek pesanan <ArrowRight size={17} />
            </Link>
          </div>
        </section>

        <section className="rb-faq" aria-labelledby="rb-faq-title">
          <div className="rb-section-heading">
            <div>
              <h2 id="rb-faq-title">Pertanyaan umum</h2>
              <p>Hal yang perlu diketahui sebelum top up.</p>
            </div>
          </div>
          <div className="rb-faq-list">
            {faqs.map((faq) => (
              <details key={faq.question}>
                <summary>
                  {faq.question}
                  <ChevronDown size={19} aria-hidden="true" />
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
