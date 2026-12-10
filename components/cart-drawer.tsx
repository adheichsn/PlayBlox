"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  ShoppingCart,
  X,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { useCart } from "@/lib/cart";
import { money, cartArt } from "@/lib/catalog";
import { Art } from "./ui";

export function CartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const lines = useCart((s) => s.lines);
  const remove = useCart((s) => s.remove);
  const setQuantity = useCart((s) => s.setQuantity);
  const count = mounted ? lines.reduce((n, l) => n + l.quantity, 0) : 0;
  const total = lines.reduce((n, l) => n + l.quantity * l.price, 0);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  function show() {
    if (!ref.current?.open) {
      ref.current?.showModal();
      setOpen(true);
    }
  }
  function close() {
    ref.current?.close();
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
        onClick={show}
      >
        <ShoppingCart size={20} />
        {count > 0 && <span className="cart-count">{count}</span>}
      </button>
      <dialog
        ref={ref}
        className="cart-drawer"
        aria-labelledby="cart-drawer-title"
        onClose={() => {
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
          <div>
            <span className="eyebrow muted">PLAYBLOX / CART</span>
            <h2 id="cart-drawer-title">
              Keranjang belanja <span className="drawer-count">{count}</span>
            </h2>
          </div>
          <button
            className="icon-btn"
            aria-label="Tutup keranjang"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        <div className="drawer-content">
          {!count ? (
            <div className="drawer-empty">
              <ShoppingBag size={36} />
              <h3>Keranjang masih kosong</h3>
              <p>Tambahkan produk favoritmu untuk mulai belanja.</p>
              <Link href="/games" className="btn primary" onClick={close}>
                Jelajahi game <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            lines.map((l) => (
              <article className="drawer-line" key={l.id}>
                <Art src={cartArt(l)} className="drawer-art" />
                <div className="drawer-line-info">
                  <h3>{l.name}</h3>
                  <p>
                    {l.detail}
                    {l.recipient ? ` · @${l.recipient}` : ""}
                  </p>
                  <strong>{money(l.price * l.quantity)}</strong>
                  <div className="drawer-quantity">
                    <button
                      aria-label={`Kurangi jumlah ${l.name}`}
                      disabled={l.quantity <= 1}
                      onClick={() => setQuantity(l.id, l.quantity - 1)}
                    >
                      <Minus size={14} />
                    </button>
                    <span>{l.quantity}</span>
                    <button
                      aria-label={`Tambah jumlah ${l.name}`}
                      disabled={l.quantity >= 99}
                      onClick={() => setQuantity(l.id, l.quantity + 1)}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
                <button
                  className="icon-btn drawer-remove"
                  aria-label={`Hapus ${l.name}`}
                  onClick={() => remove(l.id)}
                >
                  <Trash2 size={17} />
                </button>
              </article>
            ))
          )}
        </div>
        {count > 0 && (
          <div className="drawer-footer">
            <div className="summary-total">
              <span>Subtotal</span>
              <strong>{money(total)}</strong>
            </div>
            <p className="muted text-xs">
              Harga simulasi. Tidak ada pembayaran sungguhan.
            </p>
            <Link href="/cart" className="btn primary w-full" onClick={close}>
              Lihat keranjang <ArrowRight size={17} />
            </Link>
            <Link
              href="/checkout"
              className="btn secondary w-full"
              onClick={close}
            >
              Lanjut checkout demo
            </Link>
          </div>
        )}
      </dialog>
    </>
  );
}
