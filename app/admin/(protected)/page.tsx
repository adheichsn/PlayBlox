import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CircleAlert,
  Coins,
  Database,
  Gamepad2,
  ImageIcon,
  Layers3,
  ListTree,
  Megaphone,
  Package,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin/session";
import {
  parseOverview,
  type Count,
  type Overview,
  type OverviewKey,
} from "@/lib/admin/overview";

export const metadata: Metadata = { title: "Ringkasan" };
const format = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const display = [
  { key: "games", label: "Total game", Icon: Gamepad2 },
  { key: "gameItems", label: "Gamepass & item", Icon: Package },
  { key: "robuxPackages", label: "Paket Robux", Icon: Coins },
] as const;
const rows = [
  { key: "categories", label: "Kategori katalog", Icon: ListTree },
  { key: "methods", label: "Metode Robux", Icon: Coins },
  { key: "banners", label: "Banner beranda", Icon: ImageIcon },
  { key: "announcements", label: "Pengumuman", Icon: Megaphone },
] as const;

function Metric({
  label,
  count,
  Icon,
  description,
}: {
  label: string;
  count: Count;
  Icon: typeof Gamepad2;
  description?: string;
}) {
  return (
    <article className="ad-metric">
      <div className="ad-metric-top">
        <span>{label}</span>
        <span className="ad-metric-icon">
          <Icon size={22} strokeWidth={1.9} />
        </span>
      </div>
      <strong className="ad-metric-value">{format(count.total)}</strong>
      <p>
        {description ?? (
          <>
            <span className="ad-pub-dot" /> {format(count.published)} published{" "}
            <span className="ad-muted">
              · {format(count.total - count.published)} draft
            </span>
          </>
        )}
      </p>
    </article>
  );
}

function StatusRow({
  overview,
  item,
}: {
  overview: Overview;
  item: { key: OverviewKey; label: string; Icon: typeof Coins };
}) {
  const { total, published } = overview[item.key];
  return (
    <tr>
      <th scope="row">
        <span className="ad-row-title">
          <item.Icon size={18} />
          {item.label}
        </span>
      </th>
      <td>{format(total)}</td>
      <td>
        <span className="ad-table-count">{format(published)}</span>
      </td>
      <td>{format(total - published)}</td>
    </tr>
  );
}

export default async function AdminDashboard() {
  const { client } = await requireAdmin(); // Independent authorization at exact data boundary.
  let data: Overview | null = null;
  try {
    const result = await client.rpc("playblox_admin_overview");
    if (!result.error) data = parseOverview(result.data);
  } catch {
    /* Show unavailable, not fictional numbers. */
  }

  const totalProducts = data
    ? data.gameItems.total + data.robuxPackages.total
    : 0;
  const publishedProducts = data
    ? data.gameItems.published + data.robuxPackages.published
    : 0;
  const percent =
    totalProducts === 0
      ? 0
      : Math.round((publishedProducts / totalProducts) * 100);
  const synced = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());
  return (
    <>
      <div className="ad-page-heading">
        <div>
          <h1>Ringkasan toko</h1>
          <p>Pantau katalog dan kesiapan storefront PLAYBLOX.</p>
        </div>
        <Link className="ad-outline" href="/" prefetch={false}>
          Lihat toko <ArrowUpRight size={17} />
        </Link>
      </div>
      <section className="ad-welcome">
        <div className="ad-welcome-copy">
          <span className="ad-welcome-tag">
            <ShieldCheck size={15} /> Akses owner terverifikasi
          </span>
          <h2>Selamat datang kembali.</h2>
          <p>Katalog, konten, dan operasional toko akan dikelola dari sini.</p>
        </div>
        <div className="ad-welcome-art" aria-hidden="true">
          <div className="ad-welcome-ring" />
          <div className="ad-welcome-icon">
            <Store size={57} strokeWidth={1.45} />
          </div>
          <div className="ad-welcome-small">
            <Layers3 size={23} />
          </div>
        </div>
      </section>
      {data ? (
        <>
          <div className="ad-section-heading">
            <h2>Ikhtisar katalog</h2>
            <span className="ad-sync">
              <Database size={14} /> {synced} WIB
            </span>
          </div>
          <section className="ad-metrics" aria-label="Statistik katalog">
            {display.map((item) => (
              <Metric
                key={item.key}
                label={item.label}
                count={data[item.key]}
                Icon={item.Icon}
              />
            ))}
            <Metric
              label="Produk published"
              count={{ total: publishedProducts, published: publishedProducts }}
              Icon={Layers3}
              description={`${format(totalProducts)} total produk · ${format(totalProducts - publishedProducts)} draft`}
            />
          </section>
          <div className="ad-detail-grid">
            <section className="ad-panel">
              <div className="ad-panel-heading">
                <div>
                  <h2>Konten & struktur katalog</h2>
                  <p>Jumlah data yang tersimpan di Supabase.</p>
                </div>
                <Database size={20} className="ad-muted" />
              </div>
              <div className="ad-table-scroll">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Konten</th>
                      <th>Total</th>
                      <th>Published</th>
                      <th>Draft</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <StatusRow key={item.key} overview={data!} item={item} />
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="ad-panel ad-status-panel">
              <div className="ad-panel-heading">
                <div>
                  <h2>Status publikasi</h2>
                  <p>Gamepass, item & paket Robux.</p>
                </div>
              </div>
              <div className="ad-progress-summary">
                <strong>{percent}%</strong>
                <span>
                  {format(publishedProducts)} / {format(totalProducts)} produk
                </span>
              </div>
              <div
                className="ad-progress-track"
                role="progressbar"
                aria-label="Persentase produk published"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${percent}%` }} />
              </div>
              <p className="ad-status-copy">
                {totalProducts === 0
                  ? "Katalog masih kosong. Tidak ada data demo yang dimasukkan."
                  : "Published menunjukkan flag publikasi, bukan jaminan produk tampil jika game, kategori atau metode belum aktif."}
              </p>
              <div className="ad-status-foot">
                <span className="ad-db-connected">
                  <span /> Database terhubung
                </span>
              </div>
            </section>
          </div>
        </>
      ) : (
        <section className="ad-panel ad-error-panel" role="alert">
          <CircleAlert size={26} />
          <div>
            <h2>Ringkasan belum dapat dimuat</h2>
            <p>
              Periksa koneksi dan migration admin. Data tidak diganti dengan
              angka perkiraan.
            </p>
          </div>
          <a className="ad-outline" href="/admin">
            <RefreshCw size={16} /> Coba lagi
          </a>
        </section>
      )}
      <p className="ad-endnote">
        <LockNotice /> Pesanan sungguhan, pembayaran, dan pengiriman belum
        aktif. Kelola pesanan simulasi dari menu Pesanan.
      </p>
    </>
  );
}

function LockNotice() {
  return <ShieldCheck size={17} aria-hidden="true" />;
}
