"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  Search,
  ShoppingCart,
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
import { useCart } from "@/lib/cart";
import { games, products, money } from "@/lib/catalog";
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
export function Header() {
  const path = usePathname(),
    router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false),
    [q, setQ] = useState(""),
    [open, setOpen] = useState(false),
    [menu, setMenu] = useState(false);
  const count = useCart((s) => s.lines.reduce((n, x) => n + x.quantity, 0));
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    setOpen(false);
    setMenu(false);
    setQ("");
  }, [path]);
  const term = q.trim().toLowerCase();
  const gs = term
    ? games.filter((g) => g.name.toLowerCase().includes(term)).slice(0, 3)
    : [];
  const ps = term
    ? products.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 4)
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
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <Search size={18} aria-hidden="true" />
          <input
            aria-label="Cari game atau produk"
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
          {open && term && (
            <div className="search-results">
              <p className="muted text-xs font-semibold px-3 py-2">
                Hasil pencarian
              </p>
              {gs.map((g) => (
                <Link key={g.slug} href={"/games/" + g.slug}>
                  {g.name}
                  <small>Game</small>
                </Link>
              ))}
              {ps.map((p) => (
                <Link key={p.id} href={"/products/" + p.id}>
                  {p.name}
                  <small>{money(p.price)}</small>
                </Link>
              ))}
              {!gs.length && !ps.length && (
                <p className="p-3 muted text-sm">Tidak ada hasil.</p>
              )}
              <button className="text-link p-3" type="submit">
                Lihat semua hasil <ArrowUpRight size={14} />
              </button>
            </div>
          )}
        </form>
        <div className="header-actions">
          <Link
            href="/cart"
            className="icon-btn cart-icon"
            aria-label={"Keranjang, " + (mounted ? count : 0) + " item"}
          >
            <ShoppingCart size={20} />
            {mounted && count > 0 && (
              <span className="cart-count">{count}</span>
            )}
          </Link>
          <button
            className="icon-btn"
            aria-label="Ganti tema"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun size={20} />
            ) : (
              <Moon size={20} />
            )}
          </button>
          <Link href="/login" className="btn primary login-link">
            Masuk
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
            {nav.map(({ href, name, Icon }, i) => (
              <Link
                key={name}
                href={href}
                className={path.startsWith(href) && i !== 0 ? "active" : ""}
              >
                <Icon size={16} />
                {name}
                {i === 0 && <ChevronDown size={12} />}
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
          <Link href="/login">Masuk</Link>
          <Link href="/help">Bantuan</Link>
        </nav>
      )}
      <div className="announce">
        PLAYBLOX Preview <span aria-hidden="true">·</span> Katalog dan harga
        contoh, transaksi belum aktif.
      </div>
    </header>
  );
}
export function MobileNav() {
  const path = usePathname();
  const links = [
    { href: "/", name: "Beranda", Icon: House },
    { href: "/games", name: "Gamepass", Icon: Gamepad2 },
    { href: "/robux", name: "Robux", Icon: Coins },
    { href: "/track", name: "Pesanan", Icon: PackageSearch },
    { href: "/login", name: "Akun", Icon: UserRound },
  ];
  return (
    <nav className="bottom-nav" aria-label="Navigasi mobile">
      {links.map(({ href, name, Icon }) => (
        <Link
          key={href}
          href={href}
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
export function Footer() {
  return (
    <footer className="wrap footer">
      <div className="footer-grid">
        <div>
          <Logo />
          <p className="muted text-sm mt-4 max-w-xs">
            Katalog digital untuk kebutuhan gaming Roblox. PLAYBLOX adalah
            prototype independen, bukan layanan resmi Roblox.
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
          <Link href="/help#privasi">Privasi demo</Link>
          <Link href="/help#ketentuan">Ketentuan demo</Link>
          <Link href="/login">Akun PLAYBLOX</Link>
        </div>
      </div>
      <div className="payment-footer">
        <h3>
          Rencana metode pembayaran <small>Belum aktif</small>
        </h3>
        <div className="payment-grid">
          {["QRIS", "DANA", "GoPay", "OVO", "BCA", "Mandiri", "BRI", "BNI"].map(
            (p, i) => (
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
            ),
          )}
        </div>
      </div>
      <div className="copyright">
        © 2026 PLAYBLOX · Independent demo storefront
      </div>
    </footer>
  );
}
