"use client";
import { useState } from "react";
import { Coins } from "lucide-react";
import Link from "next/link";
import { money } from "@/lib/catalog";
import {
  quoteCustom,
  type ViewMethod,
  type ViewSku,
  type ViewCategory,
} from "@/lib/catalog-view";
import { Art, DemoNote, Empty } from "./ui";
import { MotionTabs } from "./motion/system";
import { AddCatalogCart } from "./catalog-cart";

export function CatalogRobux({
  methods,
  skus,
  categories,
  initialMethod,
  initialCategory,
}: {
  methods: ViewMethod[];
  skus: ViewSku[];
  categories: ViewCategory[];
  initialMethod?: string;
  initialCategory?: string;
}) {
  const [methodCode, setMethod] = useState(initialMethod);
  const [category, setCategory] = useState(initialCategory ?? "");
  const [raw, setRaw] = useState("");
  const method = methods.find((m) => m.code === methodCode) ?? methods[0];
  if (!method)
    return (
      <Empty
        title="Paket Robux sedang disiapkan"
        description="Belum ada metode Robux yang dipublikasikan."
      />
    );
  const offers = skus.filter(
    (s) =>
      s.method === method.code && (!category || s.categorySlug === category),
  );
  const price = raw ? quoteCustom(method, Number(raw)) : null;
  return (
    <div className="purchase-grid">
      <section className="panel">
        <h2 className="mb-3">Metode Robux</h2>
        <MotionTabs label="Metode Robux">
          {methods.map((m) => (
            <button
              className={"chip " + (m.code === method.code ? "selected" : "")}
              key={m.code}
              aria-pressed={m.code === method.code}
              onClick={() => {
                setMethod(m.code);
                setRaw("");
              }}
            >
              {m.name}
            </button>
          ))}
        </MotionTabs>
        <p className="muted text-sm mt-3">{method.description}</p>
        {method.slaMin !== null && method.slaMax !== null && (
          <p className="muted text-sm mt-2">
            Estimasi pengiriman setelah layanan aktif: {method.slaMin}–
            {method.slaMax} hari.
          </p>
        )}
        <hr className="rule" />
        <h2 className="mb-3">Pilih nominal</h2>
        {categories.some((c) => c.group === "robux") && (
          <MotionTabs label="Kategori Robux">
            <button
              className={"chip " + (!category ? "selected" : "")}
              aria-pressed={!category}
              onClick={() => setCategory("")}
            >
              Semua
            </button>
            {categories
              .filter((c) => c.group === "robux")
              .map((c) => (
                <button
                  key={c.slug}
                  className={"chip " + (category === c.slug ? "selected" : "")}
                  aria-pressed={category === c.slug}
                  onClick={() => setCategory(c.slug)}
                >
                  {c.name}
                </button>
              ))}
          </MotionTabs>
        )}
        <div className="catalog-sku-grid mt-3">
          {offers.map((s) => (
            <article key={s.id} className="catalog-sku">
              <Art src={s.art} className="search-art" />
              <div className="min-w-0">
                <strong>{s.amount.toLocaleString("id-ID")} Robux</strong>
                <p className="muted text-xs">{s.name}</p>
                <p className="font-semibold">{money(s.price)}</p>
                <span className="category-tag">
                  {s.availability === "available"
                    ? "Tersedia di katalog"
                    : s.availability === "preview"
                      ? "Pratinjau"
                      : "Tidak tersedia"}
                </span>
                {s.availability === "available" && (
                  <div className="mt-2">
                    <AddCatalogCart
                      compact
                      name={s.name}
                      intent={{
                        kind: "product",
                        productId: s.id,
                        quantity: 1,
                        seenPrice: s.price,
                      }}
                    />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
        {!offers.length && (
          <Empty
            title="Belum ada paket"
            description="Belum ada nominal yang dipublikasikan untuk pilihan ini."
          />
        )}
        {method.custom && !category && (
          <div className="mt-5">
            <h3>Nominal bebas</h3>
            <p className="muted text-sm">
              Minimal {method.custom.min}, maksimal {method.custom.max},
              kelipatan {method.custom.step} dari minimum.
            </p>
            <label className="input-shell mt-2">
              <Coins size={18} />
              <input
                type="number"
                min={method.custom.min}
                max={method.custom.max}
                step={method.custom.step}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                aria-label="Nominal Robux bebas"
                placeholder="Masukkan nominal"
              />
            </label>
            <p className="mt-2 text-sm" role="status">
              {price !== null
                ? "Estimasi: " + money(price)
                : raw
                  ? "Nominal belum sesuai batas atau kelipatan."
                  : "Masukkan nominal untuk melihat estimasi."}
            </p>
            {price !== null && (
              <div className="mt-3">
                <AddCatalogCart
                  key={method.id + ":" + raw}
                  name={raw + " Robux"}
                  intent={{
                    kind: "custom",
                    methodId: method.id,
                    amount: Number(raw),
                    quantity: 1,
                    seenPrice: price,
                  }}
                />
              </div>
            )}
          </div>
        )}
      </section>
      <aside className="panel">
        <h2>Informasi layanan</h2>
        <p className="muted text-sm my-3">
          Simpan paket yang tersedia di keranjang. Harga diperiksa ulang dari
          katalog. Checkout, pembayaran, dan pengiriman belum dibuka.
        </p>
        <DemoNote>Jangan bagikan password, cookie, atau OTP Roblox.</DemoNote>
        <Link href="/help" className="text-link mt-4">
          Pusat bantuan
        </Link>
      </aside>
    </div>
  );
}
