"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
  CircleAlert,
} from "lucide-react";
import {
  type CartIntent,
  type CartQuote,
  type CartQuoteLine,
  lineKey,
  MAX_CART_QUANTITY,
} from "@/lib/catalog-cart";
import { useCatalogCart } from "@/lib/catalog-cart-store";
import { money } from "@/lib/catalog";
import { Art, DemoNote } from "./ui";
import {
  AnimatedPrice,
  MotionGrid,
  notify,
  reducedMotion,
} from "./motion/system";

async function validateCart(
  lines: CartIntent[],
  signal?: AbortSignal,
): Promise<CartQuote> {
  const res = await fetch("/api/cart/validate", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines }),
    signal,
  });
  if (!res.ok) throw new Error("validation_unavailable");
  return (await res.json()) as CartQuote;
}

export function AddCatalogCart({
  intent,
  name,
  compact = false,
}: {
  intent: CartIntent;
  name: string;
  compact?: boolean;
}) {
  const ready = useCatalogCart((s) => s.ready);
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  async function add() {
    if (!ready || busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const existing = useCatalogCart
        .getState()
        .lines.find((entry) => lineKey(entry) === lineKey(intent));
      const quantity = intent.quantity + (existing?.quantity ?? 0);
      if (quantity > MAX_CART_QUANTITY) {
        notify("Jumlah maksimal", "Maksimal 99 unit per produk.", "warning");
        return;
      }
      const q = await validateCart(
        [{ ...intent, quantity }],
        AbortSignal.timeout(9000),
      );
      const line = q.lines[0];
      if (!line || line.status !== "ready") {
        notify(
          "Belum tersedia",
          line?.status === "unavailable"
            ? line.reason
            : "Produk atau nominal sudah tidak tersedia.",
          "warning",
        );
        return;
      }
      if (!useCatalogCart.getState().add(intent)) {
        notify(
          "Keranjang penuh",
          "Maksimal 30 produk berbeda atau 99 unit per produk.",
          "warning",
        );
        return;
      }
      notify(
        line.priceChanged ? "Harga diperbarui" : "Keranjang diperbarui",
        line.priceChanged
          ? "Periksa perubahan harga di keranjang."
          : name + " ada di keranjangmu.",
        line.priceChanged ? "info" : "success",
      );
      setAdded(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setAdded(false), 1500);
    } catch {
      notify("Belum bisa menambahkan", "Validasi harga gagal. Coba lagi.", "error");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <button
      type="button"
      className={
        compact
          ? "icon-btn add-cart" + (added ? " is-added" : "")
          : "btn primary w-full"
      }
      aria-label={"Tambah " + name + " ke keranjang"}
      aria-busy={pending}
      disabled={!ready || pending}
      onClick={add}
    >
      {pending ? (
        <LoaderCircle className="cart-spin" size={17} />
      ) : added ? (
        <Check size={17} />
      ) : (
        <ShoppingCart size={17} />
      )}
      {!compact &&
        (pending
          ? "Memeriksa harga…"
          : added
            ? "Ditambahkan"
            : "Tambah ke keranjang")}
    </button>
  );
}

function useQuote(lines: CartIntent[], ready: boolean) {
  const key = JSON.stringify(lines);
  // A new identity for every line change, even if quantity later returns to an old value.
  const snapshot = useMemo(() => ({ key }), [key]);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    snapshot: typeof snapshot;
    revision: number;
    quote?: CartQuote;
    error?: true;
  }>();
  const reload = () => setRevision((r) => r + 1);
  useEffect(() => {
    if (!ready || !lines.length) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort("timeout"), 9000);
    const delay = window.setTimeout(() => {
      validateCart(lines, controller.signal)
        .then((quote) => {
          if (!controller.signal.aborted)
            setResult({ snapshot, revision, quote });
        })
        .catch(() => {
          if (
            !controller.signal.aborted ||
            controller.signal.reason === "timeout"
          )
            setResult({ snapshot, revision, error: true });
        });
    }, 180);
    return () => {
      clearTimeout(timeout);
      clearTimeout(delay);
      controller.abort();
    };
  }, [snapshot, revision, ready]); // key covers all intent fields, including quantity and seenPrice.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === "visible") setRevision((r) => r + 1);
    };
    if (!ready || !lines.length) return;
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const refresh = window.setInterval(onFocus, 45_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(refresh);
    };
  }, [ready, lines.length]);
  const latest =
    result?.snapshot === snapshot && result.revision === revision
      ? result
      : undefined;
  return {
    quote: latest?.quote,
    error: latest?.error,
    loading: !!lines.length && !latest,
    reload,
    previous: result?.quote,
  };
}

function CartLine({
  line,
  current,
  previous,
  drawer,
}: {
  line: CartIntent;
  current?: CartQuoteLine;
  previous?: CartQuoteLine;
  drawer: boolean;
}) {
  const key = lineKey(line);
  const remove = useCatalogCart((s) => s.remove);
  const setQuantity = useCatalogCart((s) => s.setQuantity);
  const acceptPrice = useCatalogCart((s) => s.acceptPrice);
  const info = current ?? previous;
  const name =
    info?.name ??
    (line.kind === "custom"
      ? line.amount.toLocaleString("id-ID") + " Robux"
      : "Produk dalam keranjang");
  return (
    <article
      className={
        drawer
          ? "drawer-line catalog-cart-line"
          : "panel cart-line catalog-cart-line"
      }
      data-motion-key={key}
    >
      <Art
        src={info?.art ?? ""}
        className={drawer ? "drawer-art" : "cart-art"}
      />
      <div className={drawer ? "drawer-line-info" : "min-w-0 flex-1"}>
        <h3>{name}</h3>
        {info?.detail && <p className="muted text-sm">{info.detail}</p>}
        {current?.status === "ready" ? (
          <>
            <strong className="block mt-1">
              {money(current.unitPrice)} / unit
            </strong>
            {current.priceChanged && (
              <div className="cart-price-change">
                <p>
                  Harga berubah: <s>{money(line.seenPrice)}</s> →{" "}
                  {money(current.unitPrice)}
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => acceptPrice(key, current.unitPrice)}
                >
                  Gunakan harga terbaru
                </button>
              </div>
            )}
          </>
        ) : current?.status === "unavailable" ? (
          <p className="cart-line-warning">
            <CircleAlert size={14} />
            {current.reason}
          </p>
        ) : (
          <p className="muted text-xs mt-1">Harga belum dikonfirmasi</p>
        )}
        <div className="catalog-line-actions">
          <div className="quantity">
            <button
              type="button"
              aria-label={"Kurangi jumlah " + name}
              disabled={line.quantity <= 1}
              onClick={() => setQuantity(key, line.quantity - 1)}
            >
              <Minus size={15} />
            </button>
            <span>{line.quantity}</span>
            <button
              type="button"
              aria-label={"Tambah jumlah " + name}
              disabled={
                line.quantity >= MAX_CART_QUANTITY ||
                current?.status === "unavailable"
              }
              onClick={() => setQuantity(key, line.quantity + 1)}
            >
              <Plus size={15} />
            </button>
          </div>
          {current?.status === "ready" && (
            <strong>{money(current.subtotal)}</strong>
          )}
        </div>
      </div>
      <button
        type="button"
        className="icon-btn drawer-remove"
        aria-label={"Hapus " + name}
        onClick={() => remove(key)}
      >
        <Trash2 size={17} />
      </button>
    </article>
  );
}

export function CatalogCartContent({
  drawer = false,
  close,
}: {
  drawer?: boolean;
  close?: () => void;
}) {
  const lines = useCatalogCart((s) => s.lines);
  const ready = useCatalogCart((s) => s.ready);
  const { quote, error, loading, reload, previous } = useQuote(lines, ready);
  if (!ready)
    return (
      <div className="panel" role="status">
        Memuat keranjang…
      </div>
    );
  if (!lines.length)
    return (
      <div className={drawer ? "drawer-empty" : "panel empty"}>
        <ShoppingBag size={42} />
        <h2>Keranjang masih kosong</h2>
        <p>Temukan produk favoritmu dan tambahkan ke keranjang.</p>
        <div className="flex flex-wrap gap-2 justify-center">
          <Link href="/games" className="btn primary" onClick={close}>
            Jelajahi game
          </Link>
          <Link href="/robux" className="btn secondary" onClick={close}>
            Top Up Robux
          </Link>
        </div>
      </div>
    );
  const content = (
    <MotionGrid className={drawer ? "drawer-lines" : "space-y-3"}>
      {lines.map((line) => (
        <CartLine
          key={lineKey(line)}
          line={line}
          drawer={drawer}
          current={quote?.lines.find((l) => l.key === lineKey(line))}
          previous={previous?.lines.find((l) => l.key === lineKey(line))}
        />
      ))}
    </MotionGrid>
  );
  const summary = (
    <div
      className={
        drawer ? "catalog-cart-summary" : "panel purchase-panel sticky-summary"
      }
    >
      {!drawer && <h2>Ringkasan belanja</h2>}
      <div className="cart-validation-line" role="status">
        {loading ? (
          <>
            <LoaderCircle size={15} className="cart-spin" /> Memeriksa harga…
          </>
        ) : error ? (
          <>
            <CircleAlert size={15} /> Validasi gagal. Coba lagi.
          </>
        ) : quote?.subtotal === null ? (
          <>
            <CircleAlert size={15} /> Hapus produk yang tidak tersedia.
          </>
        ) : (
          <>Harga diperiksa dari katalog.</>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="Validasi ulang harga"
          disabled={loading}
          onClick={reload}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <div className="summary-total">
        <span>Subtotal</span>
        <strong>
          {quote?.subtotal != null ? (
            <AnimatedPrice value={quote.subtotal} />
          ) : (
            "—"
          )}
        </strong>
      </div>
      {quote?.lines.some((l) => l.status === "ready" && l.priceChanged) && (
        <p className="muted text-xs">
          Periksa harga terbaru sebelum melanjutkan.
        </p>
      )}
      {drawer ? (
        <Link href="/cart" className="btn primary w-full" onClick={close}>
          Lihat keranjang <ArrowRight size={16} />
        </Link>
      ) : (
        <>
          <Link href="/checkout" className="btn secondary w-full">
            Coba checkout <ArrowRight size={16} />
          </Link>
          <Link href="/games" className="btn secondary w-full">
            Lanjut belanja
          </Link>
        </>
      )}
      <DemoNote>
        Checkout hanya untuk uji coba. Pembayaran dan pengiriman belum aktif.
        Keranjang tidak memesan atau mereservasi produk.
      </DemoNote>
    </div>
  );
  return drawer ? (
    <>
      <div className="drawer-content">{content}</div>
      <div className="drawer-footer">{summary}</div>
    </>
  ) : (
    <div className="purchase-grid">
      {content}
      {summary}
    </div>
  );
}

export function CatalogCartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const lines = useCatalogCart((s) => s.lines);
  const ready = useCatalogCart((s) => s.ready);
  const count = ready ? lines.reduce((n, l) => n + l.quantity, 0) : 0;
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function close() {
    const dialog = ref.current;
    if (!dialog?.open || timer.current) return;
    if (reducedMotion()) {
      dialog.close();
      return;
    }
    dialog.classList.add("closing");
    timer.current = setTimeout(() => {
      timer.current = null;
      dialog.close();
      dialog.classList.remove("closing");
    }, 250);
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-btn cart-icon"
        aria-label={`Keranjang, ${count} item`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!ref.current?.open) {
            ref.current?.showModal();
            setOpen(true);
          }
        }}
      >
        <ShoppingCart size={20} />
        {count > 0 && (
          <span className="cart-count" key={count}>
            {count}
          </span>
        )}
      </button>
      <dialog
        ref={ref}
        className="cart-drawer"
        aria-labelledby="catalog-cart-drawer-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClose={() => {
          if (timer.current) clearTimeout(timer.current);
          timer.current = null;
          setOpen(false);
          trigger.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            const r = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < r.left ||
              e.clientX > r.right ||
              e.clientY < r.top ||
              e.clientY > r.bottom
            )
              close();
          }
        }}
      >
        <div className="drawer-head">
          <h2 id="catalog-cart-drawer-title">
            Keranjang belanja <span className="drawer-count">{count}</span>
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Tutup keranjang"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        {open && <CatalogCartContent drawer close={close} />}
      </dialog>
    </>
  );
}
