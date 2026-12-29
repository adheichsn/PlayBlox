"use client";
import { useRef, useState } from "react";
import { useRotationGate } from "./motion/rotation";
import Link from "next/link";
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Gamepad2,
  Info,
  LockKeyhole,
  PackageCheck,
  Search,
  ShieldCheck,
  UserRound,
  Wallet,
  LoaderCircle,
} from "lucide-react";
import type { ViewMethod, ViewSku } from "@/lib/catalog-view";
import { quoteCustom } from "@/lib/catalog-view";
import { formatRobux, rupiah, type RobuxStatus } from "@/lib/robux-preview";
import type { RobloxProfile } from "@/lib/server/roblox-profile";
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
  const sku = skus.find((x) => x.id === selection);
  const customAmount = /^\d+$/.test(amount) ? Number(amount) : 0;
  const price =
    custom && method ? quoteCustom(method, customAmount) : (sku?.price ?? null);
  const nominal = custom ? customAmount : (sku?.amount ?? 0);
  const maintenance = status?.maintenance === true;
  const check = async () => {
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
      >
        <div className="rb-hero-copy">
          <span className="rb-eyebrow">
            <Coins size={16} /> PLAYBLOX ROBUX
          </span>
          <h1>
            Top up Robux,
            <br />
            cukup username.
          </h1>
          <p>
            Temukan akun Roblox dan lihat estimasi paket dalam satu tempat.
            Tanpa password atau cookie.
          </p>
          <div className="rb-hero-actions">
            <a className="rb-white-button" href="#robux-form">
              Lihat pilihan <ArrowDown size={16} />
            </a>
            <span>
              <ShieldCheck size={16} /> Mode pratinjau
            </span>
          </div>
        </div>
        <div className="rb-hero-art" aria-hidden="true">
          <div className="rb-orbit rb-orbit-one" />
          <div className="rb-orbit rb-orbit-two" />
          <div className="rb-token">
            <Coins size={70} strokeWidth={1.4} />
          </div>
          <span className="rb-spark rb-spark-one">✦</span>
          <span className="rb-spark rb-spark-two">✧</span>
        </div>
      </section>
      <div className="rb-metrics">
        <div>
          <span className="rb-metric-icon">
            <Wallet size={21} />
          </span>
          <div>
            <small>Stok tercatat · uji coba</small>
            <strong>{status ? formatRobux(status.stock) : "—"}</strong>
          </div>
        </div>
        <div>
          <span className="rb-metric-icon">
            <PackageCheck size={21} />
          </span>
          <div>
            <small>Robux terkirim</small>
            <strong>Belum aktif</strong>
          </div>
        </div>
        <div>
          <span className="rb-metric-icon">
            <CheckCircle2 size={21} />
          </span>
          <div>
            <small>Pesanan selesai</small>
            <strong>Belum aktif</strong>
          </div>
        </div>
        <div>
          <span className="rb-metric-icon">
            <Info size={21} />
          </span>
          <div>
            <small>Status layanan</small>
            <strong>{maintenance ? "Maintenance" : "Pratinjau"}</strong>
          </div>
        </div>
      </div>
      <div className="rb-notice" role="status">
        <Info size={19} />
        <div>
          <strong>
            {maintenance
              ? "Layanan sedang dalam pemeliharaan."
              : "Pembayaran dan pengiriman belum aktif."}
          </strong>
          <p>
            Profil ditemukan bukan berarti akun memenuhi syarat menerima Robux.
            Belum ada transaksi nyata.
          </p>
        </div>
      </div>
      <div id="robux-form" className="rb-layout">
        <div className="rb-main">
          <section className="rb-panel">
            <div className="rb-heading">
              <span className="rb-step">1</span>
              <div>
                <h2>Akun penerima</h2>
                <p>Pastikan username Roblox, bukan display name.</p>
              </div>
            </div>
            <form
              className="rb-lookup"
              onSubmit={(e) => {
                e.preventDefault();
                void check();
              }}
            >
              <label className="rb-field">
                <span>Username Roblox</span>
                <input
                  value={username}
                  maxLength={20}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Masukkan username"
                  onChange={(e) => changeUser(e.target.value)}
                />
              </label>
              <button
                className="rb-primary"
                disabled={loading || maintenance || !username.trim()}
              >
                {loading ? (
                  <LoaderCircle className="rb-spin" size={18} />
                ) : (
                  <Search size={18} />
                )}{" "}
                Cek akun
              </button>
            </form>
            {error && (
              <p className="rb-error" role="alert">
                {error}
              </p>
            )}
            {profile ? (
              <div className="rb-profile">
                <div className="rb-avatar">
                  <UserRound size={29} />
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
                <div>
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
                    "https://www.roblox.com/users/" + profile.id + "/profile"
                  }
                  rel="noopener noreferrer"
                  target="_blank"
                  aria-label="Lihat profil Roblox"
                >
                  <ArrowUpRight size={19} />
                </a>
              </div>
            ) : (
              <div className="rb-placeholder">
                <UserRound size={22} />
                <span>Profil Roblox akan muncul setelah pemeriksaan.</span>
              </div>
            )}
          </section>
          <section className="rb-panel">
            <div className="rb-heading">
              <span className="rb-step">2</span>
              <div>
                <h2>Pilih nominal Robux</h2>
                <p>{method ? method.name : "Katalog belum dipublikasikan"}</p>
              </div>
            </div>
            {unavailable ? (
              <div className="rb-placeholder">
                <Info /> Katalog belum dapat dimuat.
              </div>
            ) : !skus.length && !method?.custom ? (
              <div className="rb-placeholder rb-empty">
                <Coins size={25} />
                <div>
                  <strong>Belum ada paket Robux</strong>
                  <p>Paket akan tampil setelah dipublikasikan oleh admin.</p>
                </div>
              </div>
            ) : (
              <div className="rb-packages">
                {skus.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    aria-pressed={!custom && selection === s.id}
                    className={
                      "rb-package " +
                      (!custom && selection === s.id ? "rb-selected" : "")
                    }
                    onClick={() => {
                      setCustom(false);
                      setSelection(s.id);
                    }}
                  >
                    <Coins size={21} />
                    <strong>{formatRobux(s.amount)} Robux</strong>
                    <span>{rupiah(s.price)}</span>
                  </button>
                ))}
              </div>
            )}
            {method?.custom && (
              <div className="rb-custom">
                <button
                  className={
                    "rb-custom-toggle " + (custom ? "rb-selected" : "")
                  }
                  type="button"
                  aria-pressed={custom}
                  onClick={() => {
                    setCustom(!custom);
                    setSelection("");
                  }}
                >
                  Nominal custom{" "}
                  <span>
                    {formatRobux(method.custom.min)}–
                    {formatRobux(method.custom.max)} Robux
                  </span>
                </button>
                {custom && (
                  <label className="rb-field">
                    <span>
                      Jumlah Robux (kelipatan {method.custom.step} dari minimum)
                    </span>
                    <input
                      type="number"
                      min={method.custom.min}
                      max={method.custom.max}
                      step={method.custom.step}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={String(method.custom.min)}
                    />
                    {amount && price === null && (
                      <small className="rb-error">
                        Nominal di luar ketentuan paket.
                      </small>
                    )}
                  </label>
                )}
              </div>
            )}
          </section>
        </div>
        <aside className="rb-panel rb-summary">
          <div className="rb-heading">
            <span className="rb-step">3</span>
            <div>
              <h2>Ringkasan</h2>
              <p>Estimasi pilihan Anda</p>
            </div>
          </div>
          <dl>
            <div>
              <dt>Penerima</dt>
              <dd>{profile ? "@" + profile.username : "Belum diperiksa"}</dd>
            </div>
            <div>
              <dt>Metode</dt>
              <dd>Username</dd>
            </div>
            <div>
              <dt>Nominal</dt>
              <dd>{price !== null ? formatRobux(nominal) + " Robux" : "—"}</dd>
            </div>
          </dl>
          <div className="rb-total">
            <span>Estimasi harga</span>
            <strong>{price !== null ? rupiah(price) : "—"}</strong>
          </div>
          <button type="button" className="rb-primary rb-disabled" disabled>
            <LockKeyhole size={17} /> Pembelian belum aktif
          </button>
          {profile &&
            price !== null &&
            !maintenance &&
            status &&
            status.stock >= nominal &&
            (custom ? method : sku) && (
              <Link
                href={
                  custom && method
                    ? {
                        pathname: "/checkout",
                        query: {
                          method: method.id,
                          amount: customAmount,
                          price,
                        },
                      }
                    : {
                        pathname: "/checkout",
                        query: { product: sku!.id, price },
                      }
                }
                className="text-link rb-contact-preview"
              >
                Coba checkout <ArrowRight size={15} />
              </Link>
            )}
          <p className="rb-summary-note">
            <ShieldCheck size={16} /> Tidak ada pembayaran yang diproses dalam
            mode ini.
          </p>
        </aside>
      </div>
      <section className="rb-bottom">
        <div className="rb-panel">
          <h2>Aktivitas terbaru</h2>
          <div className="rb-placeholder rb-empty">
            <PackageCheck size={24} />
            <div>
              <strong>Belum ada transaksi</strong>
              <p>
                Aktivitas hanya akan ditampilkan dari transaksi yang benar-benar
                tercatat.
              </p>
            </div>
          </div>
        </div>
        <div className="rb-panel">
          <h2>Butuh bantuan?</h2>
          <p className="muted">
            Pemeriksaan profil hanya menggunakan informasi publik Roblox.
          </p>
          <Link className="rb-help" href="/help">
            Pusat bantuan <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
