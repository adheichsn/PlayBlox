"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import {
  Search,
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
  Menu,
  X,
} from "lucide-react";
import { AnnouncementBar } from "./announcement";
import { MotionPreferenceButton } from "./motion/rotation";
import { CartDrawer } from "./cart-drawer";
import { CatalogCartDrawer } from "./catalog-cart";
import { Art } from "./ui";
import { money } from "@/lib/catalog";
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
  { href: "/games", name: "Kategori", Icon: Grid2X2 },
  { href: "/robux", name: "Top Up Robux", Icon: Coins },
  { href: "/games", name: "Gamepass", Icon: Gamepad2 },
  { href: "/track", name: "Cek Pesanan", Icon: PackageSearch },
];
export function Header({
  games,
  products,
  skus,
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
  | "categories"
  | "announcements"
  | "mode"
  | "state"
> & { customerHint?: boolean }) {
  const path = usePathname(),
    router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false),
    [q, setQ] = useState(""),
    [open, setOpen] = useState(false),
    [menu, setMenu] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (
        e.key === "Escape" &&
        categoryRef.current?.contains(document.activeElement)
      ) {
        setCategoriesOpen(false);
        categoryTrigger.current?.focus();
      }
    };
    const outside = (e: PointerEvent) => {
      if (!categoryRef.current?.contains(e.target as Node))
        setCategoriesOpen(false);
    };
    document.addEventListener("keydown", keyboard);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    setOpen(false);
    setMenu(false);
    setCategoriesOpen(false);
    setQ("");
  }, [path]);
  const term = q.trim().toLowerCase();
  const gs = term
    ? games.filter((g) => g.name.toLowerCase().includes(term)).slice(0, 3)
    : [];
  const ps = term
    ? products.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 4)
    : [];
  const rs = term
    ? skus
        .filter(
          (s) =>
            s.name.toLowerCase().includes(term) ||
            `${s.amount} robux`.includes(term),
        )
        .slice(0, 3)
    : [];
  return (
    <header className="site-header">
      <div className="wrap header-main">
        <Logo />
        <form
          className="global-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            router.push("/games?q=" + encodeURIComponent(q.trim()));
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              searchRef.current?.focus();
            }
          }}
        >
          <Search size={18} aria-hidden="true" />
          <input
            ref={searchRef}
            aria-label="Cari game atau produk"
            autoComplete="off"
            aria-controls={open && term ? "global-search-results" : undefined}
            placeholder="Cari game atau gamepass..."
            value={q}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
          />
          <button aria-label="Cari" className="search-enter" type="submit">
            Cari
          </button>
          <kbd className="search-shortcut" aria-hidden="true">
            Ctrl K
          </kbd>
          {open && term && (
            <div className="search-results" id="global-search-results">
              <p className="muted text-xs font-semibold px-3 py-2">
                Hasil pencarian
              </p>
              {gs.map((g) => (
                <Link
                  key={g.slug}
                  href={"/games/" + g.slug}
                  onClick={() => setOpen(false)}
                >
                  <Art src={g.art} className="search-art" />
                  <span className="search-name">
                    {g.name}
                    <small>Game</small>
                  </span>
                  <ArrowUpRight size={15} />
                </Link>
              ))}
              {ps.map((p) => (
                <Link
                  key={p.id}
                  href={"/products/" + p.id}
                  onClick={() => setOpen(false)}
                >
                  <Art src={p.art} className="search-art" />
                  <span className="search-name">
                    {p.name}
                    <small>{money(p.price)}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </Link>
              ))}
              {rs.map((s) => (
                <Link
                  key={s.id}
                  href={
                    "/robux?method=" + s.method + "&category=" + s.categorySlug
                  }
                  onClick={() => setOpen(false)}
                >
                  <Art src={s.art} className="search-art" />
                  <span className="search-name">
                    {s.name}
                    <small>{money(s.price)}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </Link>
              ))}
              {!gs.length && !ps.length && !rs.length && (
                <p className="p-3 muted text-sm">
                  {state === "unavailable"
                    ? "Katalog belum dapat dimuat."
                    : "Tidak ada hasil."}
                </p>
              )}
              <button className="text-link p-3" type="submit">
                Lihat semua hasil <ArrowUpRight size={14} />
              </button>
            </div>
          )}
        </form>
        <div className="header-actions">
          {mode === "demo" ? <CartDrawer /> : <CatalogCartDrawer />}
          <button
            className="icon-btn"
            aria-label={
              mounted && resolvedTheme === "dark"
                ? "Aktifkan tema terang"
                : "Aktifkan tema gelap"
            }
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <span
              className="theme-icon"
              key={mounted && resolvedTheme === "dark" ? "sun" : "moon"}
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun size={20} />
              ) : (
                <Moon size={20} />
              )}
            </span>
          </button>
          <Link
            href={customerHint ? "/account" : "/login"}
            className="btn primary login-link"
          >
            {customerHint ? "Akun saya" : "Masuk"}
          </Link>
          <button
            className="icon-btn mobile-menu"
            aria-label={menu ? "Tutup menu" : "Buka menu"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <div className="header-sub">
        <div className="wrap sub-inner">
          <nav aria-label="Navigasi utama">
            <div
              className="category-menu"
              ref={categoryRef}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  setCategoriesOpen(false);
              }}
            >
              <button
                ref={categoryTrigger}
                className="category-trigger"
                aria-expanded={categoriesOpen}
                aria-controls={categoriesOpen ? "category-popover" : undefined}
                onClick={() => setCategoriesOpen((v) => !v)}
              >
                <Grid2X2 size={16} /> Kategori <ChevronDown size={14} />
              </button>
              {categoriesOpen && (
                <div id="category-popover" className="category-popover">
                  <div className="category-popover-top">
                    <div>
                      <strong>Jelajahi PLAYBLOX</strong>
                      <p className="muted text-xs">
                        Pilih koleksi yang kamu cari.
                      </p>
                    </div>
                    <Link
                      href="/games"
                      onClick={() => setCategoriesOpen(false)}
                    >
                      Semua game <ArrowUpRight size={14} />
                    </Link>
                  </div>
                  <div className="category-popover-grid">
                    <Link
                      href="/robux"
                      onClick={() => setCategoriesOpen(false)}
                    >
                      <Art src="/art/robux/robux.webp" className="search-art" />
                      Top Up Robux
                    </Link>
                    {categories
                      .filter((c) => c.group !== "robux")
                      .map((c) => (
                        <Link
                          key={"category-" + c.slug}
                          href={"/games?category=" + c.slug}
                          onClick={() => setCategoriesOpen(false)}
                        >
                          <Grid2X2 size={20} />
                          {c.name}
                        </Link>
                      ))}
                    {games.slice(0, 12).map((g) => (
                      <Link
                        key={g.slug}
                        href={`/games/${g.slug}`}
                        onClick={() => setCategoriesOpen(false)}
                      >
                        <Art src={g.art} className="search-art" />
                        {g.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {nav.slice(1).map(({ href, name, Icon }) => (
              <Link
                key={name}
                href={href}
                aria-current={path.startsWith(href) ? "page" : undefined}
                className={path.startsWith(href) ? "active" : ""}
              >
                <Icon size={16} />
                {name}
              </Link>
            ))}
          </nav>
          <nav aria-label="Navigasi bantuan">
            <Link href="/help#panduan">
              <ArrowUpRight size={15} />
              Panduan
            </Link>
            <Link href="/help">
              <Headphones size={16} />
              Pusat Bantuan
            </Link>
          </nav>
        </div>
      </div>
      {menu && (
        <nav className="mobile-panel wrap" aria-label="Menu mobile">
          {nav.map((x) => (
            <Link key={x.name} href={x.href}>
              {x.name}
            </Link>
          ))}
          <Link href={customerHint ? "/account" : "/login"}>
            {customerHint ? "Akun saya" : "Masuk"}
          </Link>
          <Link href="/help">Bantuan</Link>
        </nav>
      )}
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
    { href: "/games", name: "Gamepass", Icon: Gamepad2 },
    { href: "/robux", name: "Robux", Icon: Coins },
    { href: "/track", name: "Pesanan", Icon: PackageSearch },
    {
      href: customerHint ? "/account" : "/login",
      name: "Akun",
      Icon: UserRound,
    },
  ];
  return (
    <nav className="bottom-nav" aria-label="Navigasi mobile">
      {links.map(({ href, name, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={
            (href === "/" ? path === "/" : path.startsWith(href))
              ? "page"
              : undefined
          }
          className={
            (href === "/" ? path === "/" : path.startsWith(href))
              ? "active"
              : ""
          }
        >
          <Icon size={21} />
          <span>{name}</span>
        </Link>
      ))}
    </nav>
  );
}
export function Footer({ demo }: { demo: boolean }) {
  return (
    <footer className="wrap footer">
      <div className="footer-grid">
        <div>
          <Logo />
          <p className="muted text-sm mt-4 max-w-xs">
            Katalog digital untuk kebutuhan gaming Roblox. PLAYBLOX adalah toko
            independen, bukan layanan resmi Roblox.
          </p>
        </div>
        <div>
          <h3>Belanja</h3>
          <Link href="/robux">Top Up Robux</Link>
          <Link href="/games">Gamepass</Link>
          <Link href="/cart">Keranjang</Link>
        </div>
        <div>
          <h3>Bantuan</h3>
          <Link href="/track">Cek Pesanan</Link>
          <Link href="/help">Pusat Bantuan</Link>
          <Link href="/help#panduan">Cara Beli</Link>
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
            ].map((p, i) => (
              <span
                key={p}
                style={{
                  color: [
                    "#334155",
                    "#1185df",
                    "#00a9d7",
                    "#6436b2",
                    "#145bb0",
                    "#1d4ed8",
                    "#1575bc",
                    "#0f766e",
                  ][i],
                }}
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="copyright footer-bottom">
        <span>© 2026 PLAYBLOX · Digital Gaming Store</span>
        <MotionPreferenceButton />
      </div>
    </footer>
  );
}
