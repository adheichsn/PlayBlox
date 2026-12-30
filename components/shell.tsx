"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Moon,
  Sun,
  Grid2X2,
  Coins,
  PackageSearch,
  Headphones,
  Gamepad2,
  House,
  UserRound,
  ChevronDown,
  ArrowUpRight,
  ArrowRight,
  Menu,
  X,
  BookOpen,
} from "lucide-react";
import { AnnouncementBar } from "./announcement";
import { MotionPreferenceButton } from "./motion/rotation";
import { CartDrawer } from "./cart-drawer";
import { CatalogCartDrawer } from "./catalog-cart";
import { Art } from "./art";
import { StorefrontSearch } from "./storefront-search";
import type { CatalogView } from "@/lib/catalog-view";

export function Logo() {
  return (
    <Link href="/" className="brand" aria-label="PLAYBLOX beranda">
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#2563eb" />
        <path
          d="M9 9h10l8 8-8 10H9V9zm5 5v8l7-4-7-4z"
          fill="white"
          fillRule="evenodd"
        />
      </svg>
      <span>
        PLAY<span>BLOX</span>
      </span>
    </Link>
  );
}
const nav = [
  { href: "/robux", name: "Top Up Robux", Icon: Coins },
  { href: "/games", name: "Gamepass & item", Icon: Gamepad2 },
  { href: "/track", name: "Cek Pesanan", Icon: PackageSearch },
];
function matches(path: string, href: string) {
  if (href === "/") return path === "/";
  if (
    href === "/games" &&
    (path === "/products" || path.startsWith("/products/"))
  )
    return true;
  if (
    (href === "/account" || href === "/login") &&
    ["/login", "/register", "/account"].some(
      (p) => path === p || path.startsWith(p + "/"),
    )
  )
    return true;
  return path === href || path.startsWith(href + "/");
}

type MenuData = Pick<CatalogView, "games" | "categories" | "state">;
function MenuLink({
  href,
  children,
  onClose,
}: {
  href: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <Link className="pb-menu-link" href={href} onClick={onClose}>
      {children}
      <ArrowRight className="pb-menu-arrow" size={15} aria-hidden="true" />
    </Link>
  );
}
function CategoryContent({
  games,
  categories,
  state,
  onClose,
}: MenuData & { onClose: () => void }) {
  const itemCategories = categories.filter((c) => c.group !== "robux");
  const ordered = [...games].sort(
    (a, b) =>
      (a.featuredRank ?? Number.MAX_SAFE_INTEGER) -
      (b.featuredRank ?? Number.MAX_SAFE_INTEGER),
  );
  return (
    <div className="pb-mega-grid">
      <section className="pb-mega-services">
        <h3>Belanja</h3>
        <MenuLink href="/robux" onClose={onClose}>
          <span className="pb-menu-icon">
            <Coins size={21} />
          </span>
          <span>
            <strong>Top Up Robux</strong>
            <small>Via username</small>
          </span>
        </MenuLink>
        <MenuLink href="/games" onClose={onClose}>
          <span className="pb-menu-icon">
            <Gamepad2 size={21} />
          </span>
          <span>
            <strong>Gamepass & item</strong>
            <small>Jelajahi katalog</small>
          </span>
        </MenuLink>
        <h3 className="pb-menu-category-title">Kategori</h3>
        {itemCategories.length ? (
          <div className="pb-menu-categories">
            {itemCategories.map((c) => (
              <MenuLink
                key={c.slug}
                href={"/games?category=" + encodeURIComponent(c.slug)}
                onClose={onClose}
              >
                <Grid2X2 size={16} />
                <span>{c.name}</span>
              </MenuLink>
            ))}
          </div>
        ) : (
          <p className="pb-menu-empty">
            {state === "unavailable"
              ? "Katalog belum dapat dimuat."
              : "Kategori sedang disiapkan."}
          </p>
        )}
      </section>
      <section className="pb-mega-games">
        <div className="pb-mega-heading">
          <h3>Jelajahi game</h3>
          <Link href="/games" onClick={onClose} className="text-link">
            Semua game <ArrowUpRight size={14} />
          </Link>
        </div>
        {ordered.length ? (
          <div className="pb-mega-game-grid">
            {ordered.slice(0, 12).map((g) => (
              <MenuLink
                key={g.slug}
                href={"/games/" + encodeURIComponent(g.slug)}
                onClose={onClose}
              >
                <Art src={g.art} className="search-art" />
                <span>
                  <strong>{g.name}</strong>
                  <small>{g.count} produk</small>
                </span>
              </MenuLink>
            ))}
          </div>
        ) : (
          <div className="pb-mega-empty">
            <Gamepad2 size={27} />
            <p>
              {state === "unavailable"
                ? "Katalog belum dapat dimuat."
                : "Game akan tampil setelah dipublikasikan."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export function Header({
  games,
  products,
  skus,
  methods,
  categories,
  announcements,
  mode,
  state,
  customerHint = false,
}: Pick<
  CatalogView,
  | "games"
  | "products"
  | "skus"
  | "methods"
  | "categories"
  | "announcements"
  | "mode"
  | "state"
> & { customerHint?: boolean }) {
  const path = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const mobileDialog = useRef<HTMLDialogElement>(null);
  const [menu, setMenu] = useState(false);
  const menuData = { games, categories, state };
  const accountHref = customerHint ? "/account" : "/login";
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    setCategoriesOpen(false);
    setMenu(false);
  }, [path]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!categoryRef.current?.contains(event.target as Node))
        setCategoriesOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => {
    const el = header.current;
    if (!el || !("ResizeObserver" in window)) return;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty(
        "--pb-header-height",
        el.getBoundingClientRect().height + "px",
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--pb-header-height");
    };
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const resize = () => {
      if (media.matches) setMenu(false);
      else setCategoriesOpen(false);
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    const dialog = mobileDialog.current;
    if (!dialog) return;
    if (!menu) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      if (dialog.open) dialog.close();
    };
  }, [menu]);
  function closeMobile() {
    setMenu(false);
    if (mobileDialog.current?.open) mobileDialog.current.close();
  }
  const dark = mounted && resolvedTheme === "dark";
  return (
    <header ref={header} className="site-header pb-header">
      <div className="wrap header-main">
        <Logo />
        <StorefrontSearch
          catalog={{ games, products, skus, methods, mode, state }}
        />
        <div className="header-actions">
          {mode === "demo" ? <CartDrawer /> : <CatalogCartDrawer />}
          <button
            className="icon-btn pb-theme"
            type="button"
            aria-label={dark ? "Aktifkan tema terang" : "Aktifkan tema gelap"}
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <span className="theme-icon" key={dark ? "sun" : "moon"}>
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </span>
          </button>
          <Link href={accountHref} className="btn primary login-link">
            <UserRound size={17} />
            {customerHint ? "Akun saya" : "Masuk"}
          </Link>
          <button
            ref={mobileTrigger}
            type="button"
            className="icon-btn mobile-menu"
            aria-label="Buka menu"
            aria-haspopup="dialog"
            aria-controls="pb-mobile-menu"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Menu size={23} />
          </button>
        </div>
      </div>
      <div className="header-sub">
        <div className="wrap sub-inner">
          <nav aria-label="Navigasi utama">
            <div
              className="category-menu"
              ref={categoryRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setCategoriesOpen(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && categoriesOpen) {
                  event.preventDefault();
                  setCategoriesOpen(false);
                  categoryTrigger.current?.focus();
                }
                if (
                  event.key === "ArrowDown" &&
                  event.target === categoryTrigger.current
                ) {
                  event.preventDefault();
                  setCategoriesOpen(true);
                  requestAnimationFrame(() =>
                    categoryRef.current
                      ?.querySelector<HTMLElement>(".category-popover a")
                      ?.focus(),
                  );
                }
              }}
            >
              <button
                ref={categoryTrigger}
                className="category-trigger"
                aria-expanded={categoriesOpen}
                aria-controls={categoriesOpen ? "category-popover" : undefined}
                onClick={() => setCategoriesOpen((v) => !v)}
              >
                <Grid2X2 size={17} /> Kategori <ChevronDown size={14} />
              </button>
              {categoriesOpen && (
                <div id="category-popover" className="category-popover">
                  <CategoryContent
                    {...menuData}
                    onClose={() => setCategoriesOpen(false)}
                  />
                </div>
              )}
            </div>
            {nav.map(({ href, name, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={matches(path, href) ? "page" : undefined}
                className={matches(path, href) ? "active" : ""}
              >
                <Icon size={17} />
                {name}
              </Link>
            ))}
          </nav>
          <nav aria-label="Navigasi bantuan">
            <Link href="/help#panduan">
              <BookOpen size={16} /> Panduan
            </Link>
            <Link
              href="/help"
              aria-current={path === "/help" ? "page" : undefined}
            >
              <Headphones size={17} /> Pusat bantuan
            </Link>
          </nav>
        </div>
      </div>
      <dialog
        ref={mobileDialog}
        id="pb-mobile-menu"
        className="pb-mobile-dialog"
        aria-labelledby="pb-mobile-title"
        onCancel={(event) => {
          event.preventDefault();
          closeMobile();
        }}
        onClose={() => {
          setMenu(false);
          if (mobileTrigger.current?.getClientRects().length)
            mobileTrigger.current.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMobile();
        }}
      >
        <div className="pb-mobile-sheet">
          <div className="pb-mobile-head">
            <h2 id="pb-mobile-title">Jelajahi PLAYBLOX</h2>
            <button
              type="button"
              className="icon-btn"
              aria-label="Tutup menu"
              onClick={closeMobile}
            >
              <X size={21} />
            </button>
          </div>
          {menu && <CategoryContent {...menuData} onClose={closeMobile} />}
          <nav className="pb-mobile-secondary" aria-label="Akun dan bantuan">
            <MenuLink href="/track" onClose={closeMobile}>
              <PackageSearch size={19} /> Cek pesanan
            </MenuLink>
            <MenuLink href={accountHref} onClose={closeMobile}>
              <UserRound size={19} />{" "}
              {customerHint ? "Akun saya" : "Masuk / daftar"}
            </MenuLink>
            <MenuLink href="/help" onClose={closeMobile}>
              <Headphones size={19} /> Pusat bantuan
            </MenuLink>
          </nav>
        </div>
      </dialog>
      <AnnouncementBar announcements={announcements} />
    </header>
  );
}

export function MobileNav({
  customerHint = false,
}: {
  customerHint?: boolean;
}) {
  const path = usePathname();
  const links = [
    { href: "/", name: "Beranda", Icon: House },
    { href: "/games", name: "Game", Icon: Gamepad2 },
    { href: "/robux", name: "Robux", Icon: Coins },
    { href: "/track", name: "Pesanan", Icon: PackageSearch },
    {
      href: customerHint ? "/account" : "/login",
      name: "Akun",
      Icon: UserRound,
    },
  ];
  return (
    <nav className="bottom-nav pb-bottom-nav" aria-label="Navigasi mobile">
      {links.map(({ href, name, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={matches(path, href) ? "page" : undefined}
          className={matches(path, href) ? "active" : ""}
        >
          <span className="pb-bottom-icon">
            <Icon size={21} />
          </span>
          <span>{name}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Footer({ demo }: { demo: boolean }) {
  return (
    <footer className="pb-footer">
      <div className="wrap footer">
        <div className="footer-grid">
          <div className="pb-footer-brand">
            <Logo />
            <p>
              Katalog digital untuk kebutuhan gaming Roblox. PLAYBLOX adalah
              toko independen, bukan layanan resmi Roblox.
            </p>
            <Link href="/help" className="pb-footer-contact">
              <Headphones size={19} />
              <span>
                <strong>Butuh bantuan?</strong>
                <small>Panduan dan informasi</small>
              </span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <div>
            <h3>Belanja</h3>
            <Link href="/robux">Top Up Robux</Link>
            <Link href="/games">Gamepass & item</Link>
            <Link href="/cart">Keranjang</Link>
          </div>
          <div>
            <h3>Bantuan</h3>
            <Link href="/track">Cek pesanan</Link>
            <Link href="/help">Pusat bantuan</Link>
            <Link href="/help#panduan">Cara beli</Link>
          </div>
          <div>
            <h3>Informasi</h3>
            <Link href="/help#privasi">Privasi</Link>
            <Link href="/help#ketentuan">Ketentuan</Link>
            <Link href="/account">Akun PLAYBLOX</Link>
          </div>
        </div>
        {demo && (
          <div className="payment-footer">
            <h3>
              Rencana metode pembayaran <small>Belum aktif</small>
            </h3>
            <div className="payment-grid">
              {[
                "QRIS",
                "DANA",
                "GoPay",
                "OVO",
                "BCA",
                "Mandiri",
                "BRI",
                "BNI",
              ].map((p) => (
                <span key={p}>{p}</span>
              ))}
            </div>
          </div>
        )}
        <div className="copyright footer-bottom">
          <span>© 2026 PLAYBLOX · Digital Gaming Store</span>
          <MotionPreferenceButton />
        </div>
      </div>
    </footer>
  );
}
