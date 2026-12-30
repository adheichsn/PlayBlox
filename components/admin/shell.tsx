"use client";
import Link from "next/link";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  Coins,
  Gamepad2,
  Images,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  ShoppingBag,
  Tags,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { AdminBrand } from "./brand";
import { AdminThemeToggle } from "./theme";
import { logoutAdmin } from "@/app/admin/actions";

const content = [
  { label: "Banner", Icon: Images },
  { label: "Pengumuman", Icon: Bell },
];
const business = [{ label: "Pelanggan", Icon: UsersRound }];

function FutureNav({ title, items }: { title: string; items: typeof content }) {
  return (
    <div className="ad-nav-group">
      <p className="ad-nav-label">{title}</p>
      {items.map(({ label, Icon }) => (
        <div className="ad-nav-unavailable" key={label} title="Belum tersedia">
          <Icon size={18} />
          <span>{label}</span>
          <LockKeyhole size={13} aria-label="Belum tersedia" />
        </div>
      ))}
    </div>
  );
}

const available = [
  { label: "Games", href: "/admin/games", Icon: Gamepad2 },
  { label: "Kategori", href: "/admin/categories", Icon: Tags },
  { label: "Produk & Gamepass", href: "/admin/products", Icon: Package },
  { label: "Robux", href: "/admin/robux", Icon: Coins },
];

function SidebarContent({
  email,
  close,
}: {
  email: string;
  close?: () => void;
}) {
  const path = usePathname();
  const active = (href: string) => path === href;
  return (
    <>
      <div className="ad-side-brand">
        <AdminBrand />
        {close && (
          <button
            type="button"
            className="ad-icon-button"
            aria-label="Tutup menu"
            onClick={close}
          >
            <X size={20} />
          </button>
        )}
      </div>
      <nav className="ad-nav" aria-label="Navigasi admin">
        <div className="ad-nav-group">
          <p className="ad-nav-label">Workspace</p>
          <Link
            href="/admin"
            className={active("/admin") ? "ad-nav-active" : "ad-nav-link"}
            aria-current={active("/admin") ? "page" : undefined}
            onClick={close}
          >
            <LayoutDashboard size={19} />
            <span>Ringkasan</span>
            {active("/admin") && <ChevronRight size={16} />}
          </Link>
        </div>
        <div className="ad-nav-group">
          <p className="ad-nav-label">Katalog</p>
          {available.map(({ label, href, Icon }) => (
            <Link
              key={href}
              href={href}
              className={active(href) ? "ad-nav-active" : "ad-nav-link"}
              aria-current={active(href) ? "page" : undefined}
              onClick={close}
            >
              <Icon size={18} />
              <span>{label}</span>
              {active(href) && <ChevronRight size={16} />}
            </Link>
          ))}
        </div>
        <FutureNav title="Konten toko" items={content} />
        <div className="ad-nav-group">
          <p className="ad-nav-label">Operasional</p>
          <Link
            href="/admin/orders"
            className={
              active("/admin/orders") ? "ad-nav-active" : "ad-nav-link"
            }
            aria-current={active("/admin/orders") ? "page" : undefined}
            onClick={close}
          >
            <ShoppingBag size={18} />
            <span>Pesanan</span>
            {active("/admin/orders") && <ChevronRight size={16} />}
          </Link>
          <Link
            href="/admin/checkout"
            className={
              active("/admin/checkout") ? "ad-nav-active" : "ad-nav-link"
            }
            aria-current={active("/admin/checkout") ? "page" : undefined}
            onClick={close}
          >
            <ReceiptText size={18} />
            <span>Uji Checkout</span>
            {active("/admin/checkout") && <ChevronRight size={16} />}
          </Link>
          <Link
            href="/admin/payments"
            className={
              active("/admin/payments") ? "ad-nav-active" : "ad-nav-link"
            }
            aria-current={active("/admin/payments") ? "page" : undefined}
            onClick={close}
          >
            <WalletCards size={18} />
            <span>Pembayaran Uji</span>
            {active("/admin/payments") && <ChevronRight size={16} />}
          </Link>
          {business.map(({ label, Icon }) => (
            <div
              className="ad-nav-unavailable"
              key={label}
              title="Belum tersedia"
            >
              <Icon size={18} />
              <span>{label}</span>
              <LockKeyhole size={13} aria-label="Belum tersedia" />
            </div>
          ))}
        </div>
      </nav>
      <div className="ad-sidebar-end">
        <Link className="ad-store-link" href="/">
          <ArrowUpRight size={18} /> Lihat storefront
        </Link>
        <div className="ad-owner">
          <span className="ad-avatar">
            {email.charAt(0).toUpperCase() || "P"}
          </span>
          <div className="ad-owner-info">
            <strong>Owner</strong>
            <small title={email}>{email}</small>
          </div>
          <form action={logoutAdmin}>
            <button
              type="submit"
              className="ad-icon-button ad-logout"
              title="Keluar"
              aria-label="Keluar dari admin"
            >
              <LogOut size={18} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const current =
    path === "/admin/orders"
      ? "Pesanan"
      : path === "/admin/checkout"
        ? "Uji Checkout"
        : path === "/admin/payments"
          ? "Pembayaran Uji"
          : (available.find((item) => item.href === path)?.label ??
            "Ringkasan");
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <div className="ad ad-shell">
      <a href="#admin-main" className="ad-skip">
        Lewati ke konten
      </a>
      <aside className="ad-sidebar">
        <SidebarContent email={email} />
      </aside>
      <dialog
        ref={dialog}
        className="ad-drawer"
        aria-label="Menu admin"
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        <div className="ad-drawer-inner">
          <SidebarContent email={email} close={close} />
        </div>
      </dialog>
      <div className="ad-workspace">
        <header className="ad-topbar">
          <div className="ad-topbar-start">
            <button
              className="ad-icon-button ad-menu-button"
              type="button"
              aria-label="Buka menu admin"
              onClick={() => dialog.current?.showModal()}
            >
              <Menu size={21} />
            </button>
            <span className="ad-breadcrumb">
              Admin <ChevronRight size={15} /> <strong>{current}</strong>
            </span>
          </div>
          <div className="ad-topbar-end">
            <span className="ad-access-pill">
              <span /> Owner
            </span>
            <AdminThemeToggle />
          </div>
        </header>
        <main id="admin-main" tabIndex={-1} className="ad-main">
          {children}
        </main>
      </div>
    </div>
  );
}
