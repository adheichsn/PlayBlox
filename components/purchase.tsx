"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Coins,
  UserRound,
  Hourglass,
  Gift,
  ArrowRight,
  Check,
  Info,
} from "lucide-react";
import { useCart } from "@/lib/cart";
import {
  money,
  robuxPackages,
  robuxPrice,
  gameBySlug,
  type Product,
} from "@/lib/catalog";
import { AnimatedPrice, notify } from "./motion/system";
import { Art, DemoNote, FAQ, SectionHeading } from "./ui";
export function ProductPurchase({ product: p }: { product: Product }) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1),
    [recipient, setRecipient] = useState(""),
    [done, setDone] = useState(false);
  const valid = /^[A-Za-z0-9_]{3,20}$/.test(recipient.trim());
  function save(checkout: boolean) {
    if (!valid) return;
    const user = recipient.trim();
    add(
      {
        id: p.id + "@" + user.toLowerCase(),
        name: p.name,
        detail: gameBySlug(p.game)?.name || p.category,
        art: p.art,
        price: p.price,
        recipient: user,
      },
      qty,
    );
    if (checkout) router.push("/cart");
    else {
      setDone(true);
      notify("Keranjang diperbarui", `${p.name} ada di keranjangmu.`);
    }
  }
  return (
    <div className="panel purchase-panel">
      <h2>Detail pembelian</h2>
      <label className="field-label" htmlFor="recipient">
        Username Roblox
      </label>
      <input
        className="field"
        id="recipient"
        value={recipient}
        onChange={(e) => {
          setRecipient(e.target.value);
          setDone(false);
        }}
        placeholder="player_demo"
        autoComplete="off"
      />
      <p className="muted text-xs">
        Gunakan username contoh. Validasi format saja, bukan verifikasi akun
        Roblox.
      </p>
      <label className="field-label" htmlFor="qty">
        Jumlah
      </label>
      <input
        id="qty"
        className="field"
        type="number"
        min={1}
        max={99}
        value={qty}
        onChange={(e) =>
          setQty(
            Math.max(1, Math.min(99, Math.floor(Number(e.target.value)) || 1)),
          )
        }
      />
      <div className="summary-total">
        <span>Total</span>
        <strong>
          <AnimatedPrice value={qty * p.price} />
        </strong>
      </div>
      <button
        className="btn primary w-full"
        disabled={!valid}
        onClick={() => save(true)}
      >
        Beli sekarang <ArrowRight size={17} />
      </button>
      <button
        className="btn secondary w-full"
        disabled={!valid}
        onClick={() => save(false)}
      >
        <ShoppingCart size={17} /> Tambah keranjang
      </button>
      {done && (
        <p className="text-sm success-text" role="status">
          <Check size={16} className="inline" /> Ditambahkan.{" "}
          <Link href="/cart" className="text-link inline">
            Lihat keranjang
          </Link>
        </p>
      )}
      <DemoNote />
    </div>
  );
}
const methods = [
  {
    id: "username",
    name: "Via Username",
    desc: "Isi username penerima",
    I: UserRound,
  },
  { id: "hemat", name: "Paket Hemat", desc: "Pilih paket hemat", I: Hourglass },
  { id: "voucher", name: "Gift Card", desc: "Voucher digital", I: Gift },
];
export function RobuxPurchase({ initialMethod }: { initialMethod: string }) {
  const [method, setMethod] = useState(
      methods.some((m) => m.id === initialMethod) ? initialMethod : "username",
    ),
    [amount, setAmount] = useState(800),
    [user, setUser] = useState("");
  const add = useCart((s) => s.add),
    router = useRouter();
  const validAmount =
    Number.isInteger(amount) && amount >= 100 && amount <= 5000;
  const validUser =
    method === "voucher" || /^[A-Za-z0-9_]{3,20}$/.test(user.trim());
  const price = validAmount ? robuxPrice(amount, method) : 0;
  function save() {
    if (!validUser || !validAmount) return;
    add({
      id: `robux-${method}-${amount}-${method === "voucher" ? "voucher" : user.trim().toLowerCase()}`,
      name: `${amount.toLocaleString("id-ID")} Robux`,
      detail: methods.find((m) => m.id === method)?.name || "Robux",
      price,
      art: "/art/robux/robux.webp",
      recipient: method === "voucher" ? undefined : user.trim(),
    });
    router.push("/cart");
  }
  return (
    <>
      <div className="purchase-grid">
        <div className="space-y-4">
          <div className="panel">
            <h2>Metode top up</h2>
            <div className="method-grid">
              {methods.map(({ id, name, desc, I }) => (
                <button
                  key={id}
                  aria-pressed={method === id}
                  className={
                    "method-select " + (id === method ? "selected" : "")
                  }
                  onClick={() => setMethod(id)}
                >
                  <I size={24} />
                  <span>
                    <strong>{name}</strong>
                    <small>{desc}</small>
                  </span>
                  {method === id && <Check size={16} />}
                </button>
              ))}
            </div>
            <p className="muted text-xs mt-3">
              Metode ini belum aktif. Pengiriman akan tersedia setelah
              verifikasi kebijakan.
            </p>
          </div>
          <div className="panel">
            <div className="section-heading">
              <h2>Pilihan Robux</h2>
              <span className="category-tag">Harga ilustrasi</span>
            </div>
            <label className="field-label" htmlFor="amount">
              Nominal custom (100–5.000)
            </label>
            <div className="input-shell">
              <Coins size={18} />
              <input
                id="amount"
                type="number"
                min={100}
                max={5000}
                value={amount || ""}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
              <span className="muted text-sm">RBX</span>
            </div>
            {!validAmount && (
              <p className="error-text text-sm mt-2" role="alert">
                Masukkan bilangan bulat 100–5.000.
              </p>
            )}
            <div className="option-divider">Atau pilih paket</div>
            <div className="nominal-grid">
              {robuxPackages.map((n) => (
                <button
                  className={"nominal " + (amount === n ? "selected" : "")}
                  key={n}
                  aria-pressed={amount === n}
                  onClick={() => setAmount(n)}
                >
                  <div className="flex gap-2 items-center">
                    <Art src="/art/robux/robux.webp" className="coin-art" />
                    <strong>{n.toLocaleString("id-ID")}</strong>
                  </div>
                  <span>{money(robuxPrice(n, method))}</span>
                  {amount === n && (
                    <Check className="nominal-check" size={14} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <aside className="panel purchase-panel sticky-summary">
          <h2>Detail pembelian</h2>
          {method !== "voucher" && (
            <>
              <label className="field-label" htmlFor="rb-user">
                Username Roblox
              </label>
              <input
                id="rb-user"
                className="field"
                placeholder="player_demo"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                autoComplete="off"
              />
              <p className="muted text-xs">
                Tidak memerlukan login, password, atau OTP Roblox.
              </p>
            </>
          )}
          <div className="notice">
            <Info size={18} />
            <span>Pembayaran dan pengiriman belum aktif.</span>
          </div>
          <div className="summary-line">
            <span>Nominal</span>
            <strong>
              {validAmount ? amount.toLocaleString("id-ID") : 0} R$
            </strong>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <strong>
              <AnimatedPrice value={price} />
            </strong>
          </div>
          <button
            className="btn primary w-full"
            disabled={!validUser || !validAmount}
            onClick={save}
          >
            Lanjut checkout <ArrowRight size={17} />
          </button>
        </aside>
      </div>
      <section className="section">
        <SectionHeading title="Tentang top up Robux" />
        <p className="muted text-sm">
          Pilih paket, isi informasi penerima contoh, dan lanjutkan ke simulasi
          checkout. Metode asli hanya akan tersedia setelah mendapat verifikasi
          kebijakan dan persetujuan operasional.
        </p>
      </section>
      <section className="section">
        <SectionHeading title="FAQ Top Up Robux" />
        <FAQ
          items={[
            {
              q: "Apakah perlu password Roblox?",
              a: "Tidak. Kami tidak meminta password, cookie, atau kode OTP Roblox.",
            },
            {
              q: "Apakah pembayaran sudah tersedia?",
              a: "Belum. Semua alur hanya untuk pengujian UI.",
            },
            {
              q: "Berapa lama proses pengiriman?",
              a: "Estimasi belum ditentukan karena tidak ada pengiriman asli pada versi ini.",
            },
          ]}
        />
      </section>
    </>
  );
}
