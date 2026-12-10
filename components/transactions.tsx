"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  CheckCircle2,
  Clock,
  Search,
  Wallet,
  Landmark,
  QrCode,
  Info,
} from "lucide-react";
import { useCart, type CartLine } from "@/lib/cart";
import { money, cartArt } from "@/lib/catalog";
import { AnimatedPrice, MotionGrid } from "./motion/system";
import { Art, Empty, DemoNote } from "./ui";
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(useCart.persist.hasHydrated());
    const off = useCart.persist.onFinishHydration(() => setReady(true));
    return off;
  }, []);
  return ready;
}
function Loading() {
  return (
    <div className="panel" role="status">
      <div className="loading-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      Memuat keranjang…
    </div>
  );
}
export function Cart() {
  const ready = useReady(),
    lines = useCart((s) => s.lines),
    remove = useCart((s) => s.remove),
    setQuantity = useCart((s) => s.setQuantity);
  const total = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  if (!ready) return <Loading />;
  return lines.length ? (
    <div className="purchase-grid">
      <MotionGrid className="space-y-3">
        {lines.map((l) => (
          <article
            key={l.id}
            className="panel cart-line"
            data-motion-key={l.id}
          >
            <Art src={cartArt(l)} className="cart-art" />
            <div className="min-w-0 flex-1">
              <h2>{l.name}</h2>
              <p className="muted text-sm">{l.detail}</p>
              <p className="muted text-xs mt-1">
                {l.recipient
                  ? "@" + l.recipient
                  : "Penerima di checkout bila diperlukan"}
              </p>
              <strong className="block mt-2">{money(l.price)}</strong>
            </div>
            <div className="cart-actions">
              <button
                className="icon-btn"
                aria-label={"Hapus " + l.name}
                onClick={() => remove(l.id)}
              >
                <Trash2 size={17} />
              </button>
              <div className="quantity">
                <button
                  aria-label={"Kurangi " + l.name}
                  disabled={l.quantity <= 1}
                  onClick={() => setQuantity(l.id, l.quantity - 1)}
                >
                  <Minus size={15} />
                </button>
                <span key={l.quantity} className="motion-price">
                  {l.quantity}
                </span>
                <button
                  aria-label={"Tambah " + l.name}
                  disabled={l.quantity >= 99}
                  onClick={() => setQuantity(l.id, l.quantity + 1)}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </MotionGrid>
      <aside className="panel purchase-panel sticky-summary">
        <h2>Ringkasan belanja</h2>
        <div className="summary-line">
          <span>
            Subtotal ({lines.reduce((n, l) => n + l.quantity, 0)} item)
          </span>
          <strong>
            <AnimatedPrice value={total} />
          </strong>
        </div>
        <div className="summary-total">
          <span>Total</span>
          <strong>
            <AnimatedPrice value={total} />
          </strong>
        </div>
        <Link href="/checkout" className="btn primary w-full">
          Lanjut checkout <ArrowRight size={16} />
        </Link>
        <Link href="/games" className="btn secondary w-full">
          Lanjut belanja
        </Link>
        <DemoNote />
      </aside>
    </div>
  ) : (
    <div className="panel empty">
      <ShoppingBag size={42} />
      <h2>Keranjang masih kosong</h2>
      <p>Temukan produk favoritmu dan tambahkan ke keranjang.</p>
      <Link href="/games" className="btn primary">
        Jelajahi katalog
      </Link>
    </div>
  );
}
type DemoOrder = {
  id: string;
  total: number;
  items: { name: string; quantity: number }[];
  method: string;
  createdAt: string;
};
const sample: DemoOrder = {
  id: "PBX-DEMO-001",
  total: 54000,
  items: [{ name: "Advanced Luck", quantity: 1 }],
  method: "QRIS",
  createdAt: "2026-12-09T00:00:00+07:00",
};
const payOptions = [
  { name: "QRIS", Icon: QrCode },
  { name: "E-Wallet", Icon: Wallet },
  { name: "Virtual Account", Icon: Landmark },
];
export function Checkout() {
  const ready = useReady(),
    lines = useCart((s) => s.lines),
    clear = useCart((s) => s.clear),
    router = useRouter();
  const [method, setMethod] = useState("QRIS"),
    [recipients, setRecipients] = useState<Record<string, string>>({}),
    [agree, setAgree] = useState(false),
    [error, setError] = useState("");
  const total = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const needs = (l: CartLine) => !l.recipient && l.detail !== "Gift Card";
  const valid = lines.every(
    (l) =>
      !needs(l) || /^[A-Za-z0-9_]{3,20}$/.test((recipients[l.id] || "").trim()),
  );
  if (!ready) return <Loading />;
  if (!lines.length)
    return (
      <div className="panel empty">
        <h2>Belum ada produk untuk checkout</h2>
        <Link href="/games" className="btn primary">
          Jelajahi katalog
        </Link>
      </div>
    );
  function submit() {
    if (!valid || !agree || !lines.length) return;
    const id = "PBX-DEMO-" + Date.now().toString(36).toUpperCase();
    const order: DemoOrder = {
      id,
      total,
      items: lines.map((l) => ({ name: l.name, quantity: l.quantity })),
      method,
      createdAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem("playblox-order-" + id, JSON.stringify(order));
      clear();
      router.push("/track?id=" + encodeURIComponent(id));
    } catch {
      setError("Penyimpanan browser tidak tersedia. Keranjang tidak dihapus.");
    }
  }
  return (
    <div className="purchase-grid">
      <div className="space-y-4">
        <div className="panel">
          <h2>1. Informasi penerima</h2>
          <p className="muted text-sm mt-1 mb-4">
            Gunakan username contoh, bukan akun pribadi.
          </p>
          {lines.map((l) => (
            <div className="checkout-item" key={l.id}>
              <strong>
                {l.name} × {l.quantity}
              </strong>
              {needs(l) ? (
                <>
                  <label className="field-label" htmlFor={"user-" + l.id}>
                    Username Roblox
                  </label>
                  <input
                    className="field"
                    id={"user-" + l.id}
                    value={recipients[l.id] || ""}
                    onChange={(e) =>
                      setRecipients((s) => ({ ...s, [l.id]: e.target.value }))
                    }
                    placeholder="player_demo"
                  />
                </>
              ) : (
                <p className="muted text-sm">
                  {l.recipient ? "@" + l.recipient : "Voucher digital"}
                </p>
              )}
            </div>
          ))}
        </div>
        <div className="panel">
          <h2>2. Metode pembayaran</h2>
          <div className="space-y-2 mt-4">
            {payOptions.map(({ name, Icon }) => (
              <label
                className={"pay-option " + (method === name ? "selected" : "")}
                key={name}
              >
                <input
                  type="radio"
                  name="pay"
                  checked={method === name}
                  onChange={() => setMethod(name)}
                />
                <Icon size={22} />
                <span>{name}</span>
                <span className="muted text-xs ml-auto">Simulasi</span>
              </label>
            ))}
          </div>
        </div>
      </div>
      <aside className="panel purchase-panel sticky-summary">
        <h2>3. Ringkasan pesanan</h2>
        {lines.map((l) => (
          <div className="summary-line" key={l.id}>
            <span>
              {l.name} × {l.quantity}
            </span>
            <strong>{money(l.price * l.quantity)}</strong>
          </div>
        ))}
        <div className="summary-line">
          <span>Biaya transaksi (uji coba)</span>
          <strong>Rp0</strong>
        </div>
        <div className="summary-total">
          <span>Total</span>
          <strong>
            <AnimatedPrice value={total} />
          </strong>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-1"
          />
          Saya memahami bahwa ini simulasi tanpa pembayaran asli.
        </label>
        <button
          className="btn primary w-full"
          disabled={!valid || !agree}
          onClick={submit}
        >
          Buat pesanan demo <ArrowRight size={16} />
        </button>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <DemoNote />
      </aside>
    </div>
  );
}
export function Tracking({ initialId = "" }: { initialId?: string }) {
  const [id, setId] = useState(initialId),
    [order, setOrder] = useState<DemoOrder | null>(null),
    [searched, setSearched] = useState(false);
  function lookup(raw: string) {
    const value = raw.trim().toUpperCase();
    setSearched(true);
    if (value === sample.id) {
      setOrder(sample);
      return;
    }
    try {
      const str = localStorage.getItem("playblox-order-" + value);
      const parsed = str ? JSON.parse(str) : null;
      setOrder(
        parsed &&
          typeof parsed.total === "number" &&
          Array.isArray(parsed.items)
          ? parsed
          : null,
      );
    } catch {
      setOrder(null);
    }
  }
  useEffect(() => {
    if (initialId) {
      setId(initialId);
      lookup(initialId);
    }
  }, [initialId]);
  return (
    <div className="track-layout">
      <div className="panel">
        <h2>Masukkan nomor pesanan</h2>
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(id);
          }}
        >
          <label className="field-label" htmlFor="order-id">
            Order ID
          </label>
          <div className="input-shell">
            <Search size={19} />
            <input
              id="order-id"
              placeholder="PBX-DEMO-001"
              value={id}
              onChange={(e) => setId(e.target.value)}
              required
            />
          </div>
          <button className="btn primary w-full mt-3">Lacak pesanan</button>
        </form>
        <button
          className="text-link mt-4"
          onClick={() => {
            setId(sample.id);
            lookup(sample.id);
          }}
        >
          Coba pesanan demo PBX-DEMO-001 <ArrowRight size={15} />
        </button>
        <div className="notice mt-4">
          <Info size={18} />
          <span>
            Pesanan demo hanya tersedia di browser ini. Belum ada pelacakan
            server.
          </span>
        </div>
      </div>
      <div className="panel">
        {order ? (
          <>
            <div className="section-heading">
              <div>
                <p className="muted text-xs">Nomor pesanan</p>
                <h2>{order.id}</h2>
              </div>
              <span className="status-pill">Simulasi</span>
            </div>
            <div className="order-summary">
              {order.items.map((l, i) => (
                <div className="summary-line" key={i}>
                  <span>
                    {l.name} × {l.quantity}
                  </span>
                </div>
              ))}
              <div className="summary-total">
                <span>Total demo</span>
                <strong>{money(order.total)}</strong>
              </div>
              <p className="muted text-sm">
                Metode: {order.method} · tidak ada pembayaran
              </p>
            </div>
            <h3 className="font-semibold mb-4">Perjalanan pesanan</h3>
            <ol className="timeline">
              {[
                {
                  t: "Pesanan dibuat",
                  d: "Pesanan demo disimpan.",
                  done: true,
                },
                {
                  t: "Pembayaran",
                  d: "Pembayaran belum aktif.",
                  done: false,
                },
                {
                  t: "Pengiriman",
                  d: "Pengiriman belum aktif.",
                  done: false,
                },
                {
                  t: "Pesanan selesai",
                  d: "Tidak ada pengiriman sungguhan.",
                  done: false,
                },
              ].map((s) => (
                <li key={s.t} className={s.done ? "done" : ""}>
                  <span>
                    {s.done ? <CheckCircle2 size={22} /> : <Clock size={22} />}
                  </span>
                  <div>
                    <strong>{s.t}</strong>
                    <p>{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <Empty
            title={searched ? "Pesanan tidak ditemukan" : "Status pesanan"}
            description={
              searched
                ? "Periksa nomor pesanan atau coba ID demo."
                : "Masukkan nomor pesanan untuk melihat progres."
            }
          />
        )}
      </div>
    </div>
  );
}
export function AuthForm({ register = false }: { register?: boolean }) {
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="panel auth-form">
      <h1 className="page-title">
        {register ? "Buat akun PLAYBLOX" : "Masuk ke PLAYBLOX"}
      </h1>
      <p className="muted text-sm mb-5">
        Layanan akun belum aktif. Gunakan informasi contoh untuk mencoba
        formulir.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(true);
        }}
      >
        {register && (
          <>
            <label htmlFor="name" className="field-label">
              Nama (contoh)
            </label>
            <input
              id="name"
              className="field"
              placeholder="Player Demo"
              required
            />
          </>
        )}
        <label htmlFor="email" className="field-label">
          Email contoh
        </label>
        <input
          id="email"
          type="email"
          className="field"
          placeholder="player@example.com"
          autoComplete="off"
          required
        />
        <label htmlFor="password" className="field-label">
          Password contoh PLAYBLOX
        </label>
        <input
          id="password"
          type="password"
          className="field"
          placeholder="Gunakan password contoh"
          minLength={8}
          autoComplete={register ? "new-password" : "current-password"}
          required
        />
        <p className="muted text-xs mt-2">
          Jangan gunakan password sungguhan. Tidak ada data yang dikirim atau
          disimpan.
        </p>
        <button className="btn primary w-full mt-5">
          {register ? "Coba registrasi" : "Coba masuk"}
        </button>
      </form>
      {submitted && (
        <div className="notice mt-4" role="status">
          <Info size={18} />
          Formulir berhasil diperiksa. Pembuatan akun belum tersedia.
        </div>
      )}
      <p className="text-sm mt-4 text-center muted">
        {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
        <Link
          className="text-link inline"
          href={register ? "/login" : "/register"}
        >
          {register ? "Masuk" : "Daftar"}
        </Link>
      </p>
    </div>
  );
}
