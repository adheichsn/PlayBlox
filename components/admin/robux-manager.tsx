"use client";
import {
  useState,
  useTransition,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Coins,
  Wallet,
  Plus,
  ArrowUpRight,
  Settings2,
  History,
  Info,
  Package,
  CheckCircle2,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import { mutateRobux } from "@/app/admin/robux-actions";
import type {
  RobuxMethodRow,
  ProductRow,
  CategoryRow,
} from "@/lib/catalog-schema";
import type { StockEvent, RobuxAdminSnapshot } from "@/lib/admin/robux-data";
import { type RobuxStatus, formatRobux, rupiah } from "@/lib/robux-preview";
type Action = Parameters<typeof mutateRobux>[0];
const SnapshotContext = createContext<(snapshot: RobuxAdminSnapshot) => void>(
  () => {},
);
function Form({
  action,
  children,
  label,
  reset = false,
}: {
  action: Action;
  children: ReactNode;
  label: string;
  reset?: boolean;
}) {
  const router = useRouter();
  const updateSnapshot = useContext(SnapshotContext);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  return (
    <form
      className="ad-rb-form"
      onSubmit={(e) => {
        e.preventDefault();
        const element = e.currentTarget;
        const data = new FormData(element);
        setResult(null);
        start(async () => {
          try {
            const r = await mutateRobux(action, data);
            setResult(r);
            if (r.ok) {
              if (reset) element.reset();
              if (r.snapshot) updateSnapshot(r.snapshot);
              else router.refresh();
            }
          } catch {
            setResult({ ok: false, message: "Perubahan gagal. Coba lagi." });
          }
        });
      }}
    >
      <fieldset disabled={pending}>
        {children}
        <div className="ad-rb-form-end">
          <button
            type="submit"
            className={
              action === "delete" ? "ad-outline ad-rb-danger" : "ad-primary"
            }
          >
            {pending ? (
              <LoaderCircle className="ad-spin" size={16} />
            ) : action === "delete" ? (
              <Trash2 size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}{" "}
            {label}
          </button>
          {result && (
            <span
              className={result.ok ? "ad-rb-success" : "ad-rb-error"}
              role="status"
            >
              {result.message}
            </span>
          )}
        </div>
      </fieldset>
    </form>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ad-form-control">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Identity({
  row,
}: {
  row?: { id: string; updated_at: string } | null;
}) {
  return row ? (
    <>
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="updated_at" value={row.updated_at} />
    </>
  ) : null;
}
function Publication({ published }: { published?: boolean }) {
  return (
    <Field label="Status publikasi">
      <select name="status" defaultValue={published ? "published" : "draft"}>
        <option value="draft">Draft · tersembunyi</option>
        <option value="published">Publik · pratinjau</option>
      </select>
    </Field>
  );
}
function MethodForm({ method }: { method: RobuxMethodRow | null }) {
  const [custom, setCustom] = useState(method?.custom_amount_enabled ?? false);
  return (
    <Form action="method" label="Simpan metode">
      <Identity row={method} />
      <div className="ad-rb-fields">
        <Field label="Nama metode">
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={method?.name ?? "Via Username"}
          />
        </Field>
        <Publication published={method?.is_published} />
        <Field label="Deskripsi">
          <textarea
            name="description"
            required
            maxLength={1000}
            defaultValue={method?.description ?? ""}
            placeholder="Informasi metode untuk pelanggan"
          />
        </Field>
      </div>
      <label className="ad-rb-checkbox">
        <input
          type="checkbox"
          name="custom"
          checked={custom}
          onChange={(e) => setCustom(e.target.checked)}
        />{" "}
        Aktifkan estimasi nominal custom
      </label>
      {custom && (
        <div className="ad-rb-fields">
          {[
            {
              name: "min",
              label: "Minimum Robux",
              value: method?.custom_min_amount,
            },
            {
              name: "max",
              label: "Maksimum Robux",
              value: method?.custom_max_amount,
            },
            {
              name: "step",
              label: "Kelipatan dari minimum",
              value: method?.custom_step,
            },
            {
              name: "rate",
              label: "Harga per Robux (Rp)",
              value: method?.custom_unit_price_idr,
            },
          ].map((f) => (
            <Field key={f.name} label={f.label}>
              <input
                type="number"
                name={f.name}
                min={1}
                max={f.name === "rate" ? 2147483647 : 1000000}
                defaultValue={f.value ?? ""}
                required
              />
            </Field>
          ))}
        </div>
      )}
    </Form>
  );
}
function PackageForm({
  row,
  categories,
}: {
  row?: ProductRow;
  categories: CategoryRow[];
}) {
  return (
    <Form
      action="package"
      label={row ? "Simpan paket" : "Tambah paket"}
      reset={!row}
    >
      <Identity row={row} />
      <div className="ad-rb-fields">
        <Field label="Nama paket">
          <input
            name="name"
            required
            maxLength={140}
            defaultValue={row?.name ?? ""}
          />
        </Field>
        <Field label="Kategori Robux">
          <select
            name="category_id"
            required
            defaultValue={row?.category_id ?? ""}
          >
            <option value="" disabled>
              Pilih kategori
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_published ? "" : " (Draft)"}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nominal Robux">
          <input
            type="number"
            name="amount"
            min={1}
            max={1000000}
            required
            defaultValue={row?.robux_amount ?? ""}
          />
        </Field>
        <Field label="Harga (Rp)">
          <input
            type="number"
            name="price"
            min={1}
            max={2147483647}
            required
            defaultValue={row?.price_idr ?? ""}
          />
        </Field>
        <Field label="Deskripsi">
          <textarea
            name="description"
            required
            maxLength={3000}
            defaultValue={row?.description ?? ""}
          />
        </Field>
        <Publication published={row?.is_published} />
        <Field label="Ketersediaan">
          <select
            name="availability"
            defaultValue={
              row?.availability === "unavailable" ? "unavailable" : "preview"
            }
          >
            <option value="preview">Pratinjau</option>
            <option value="unavailable">Nonaktif</option>
          </select>
        </Field>
        <Field label="Urutan tampil">
          <input
            type="number"
            name="sort_order"
            min={0}
            max={2147483647}
            required
            defaultValue={row?.sort_order ?? 0}
          />
        </Field>
      </div>
    </Form>
  );
}
function DeleteForm({ row }: { row: ProductRow }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <Form action="delete" label="Konfirmasi hapus">
      <Identity row={row} />
      <p className="ad-rb-error">
        Hapus paket {row.name}? Tindakan ini tidak dapat dibatalkan.
      </p>
      <button
        type="button"
        className="ad-outline"
        onClick={() => setConfirm(false)}
      >
        Batal
      </button>
    </Form>
  ) : (
    <button
      className="ad-outline ad-rb-danger"
      onClick={() => setConfirm(true)}
    >
      <Trash2 size={16} /> Hapus paket
    </button>
  );
}
export function RobuxManager(initial: RobuxAdminSnapshot) {
  const [snapshot, setSnapshot] = useState(initial);
  const { method, categories, packages, status, events } = snapshot;
  const [tab, setTab] = useState("overview");
  return (
    <SnapshotContext.Provider value={setSnapshot}>
      <div className="ad-rb">
        <div className="ad-page-heading">
          <div>
            <h1>Kelola Robux</h1>
            <p>Metode username, katalog paket, dan stok tercatat.</p>
          </div>
          <div className="ad-ord-actions">
            <Link href="/admin/orders" className="ad-outline">
              Inventory &amp; pesanan <ArrowUpRight size={16} />
            </Link>
            <Link href="/robux" className="ad-outline">
              Lihat storefront <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div className="ad-rb-notice">
          <Info size={20} />
          <div>
            <strong>Mode pratinjau</strong>
            <p>
              Belum ada checkout, pembayaran, atau pengiriman. Stok dicatat
              manual, bukan saldo Roblox yang terverifikasi.
            </p>
          </div>
        </div>
        <div className="ad-rb-stats">
          {[
            {
              icon: Wallet,
              label: "Stok tercatat",
              value: formatRobux(status.stock) + " Robux",
            },
            {
              icon: Package,
              label: "Paket publik / total",
              value:
                packages.filter(
                  (p) =>
                    p.is_published &&
                    p.availability !== "unavailable" &&
                    method?.is_published &&
                    categories.some(
                      (c) => c.id === p.category_id && c.is_published,
                    ),
                ).length +
                " / " +
                packages.length,
            },
            {
              icon: Coins,
              label: "Status layanan",
              value: status.maintenance ? "Maintenance" : "Pratinjau",
            },
          ].map(({ icon: Icon, label, value }) => (
            <div className="ad-panel" key={label}>
              <span className="ad-rb-icon">
                <Icon size={22} />
              </span>
              <div>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="ad-rb-tabs" aria-label="Bagian pengelolaan Robux">
          {[
            { key: "overview", label: "Stok & status", icon: History },
            { key: "method", label: "Metode & harga custom", icon: Settings2 },
            { key: "packages", label: "Paket Robux", icon: Package },
          ].map(({ key, label, icon: Icon }) => (
            <button
              type="button"
              key={key}
              aria-pressed={tab === key}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
        {tab === "overview" && (
          <>
            <div className="ad-rb-grid">
              <section className="ad-panel ad-rb-panel">
                <h2>Penyesuaian stok</h2>
                <p className="ad-muted">
                  Catat penambahan atau pengurangan. Saldo tidak boleh kurang
                  dari reservasi simulasi aktif.
                </p>
                <Form action="stock" label="Catat perubahan" reset>
                  <Field label="Perubahan Robux (+ / −)">
                    <input
                      name="delta"
                      type="number"
                      min={-2147483647}
                      max={2147483647}
                      required
                      placeholder="Contoh: 1000 atau -500"
                    />
                  </Field>
                  <Field label="Alasan">
                    <input
                      name="reason"
                      required
                      maxLength={200}
                      placeholder="Contoh: penyesuaian saldo manual"
                    />
                  </Field>
                </Form>
              </section>
              <section className="ad-panel ad-rb-panel">
                <h2>Status layanan</h2>
                <p className="ad-muted">
                  Maintenance menonaktifkan tombol pemeriksaan profil di
                  storefront. Kedua status tetap menonaktifkan transaksi.
                </p>
                <Form action="maintenance" label="Simpan status">
                  <Field label="Status">
                    <select
                      name="enabled"
                      defaultValue={String(status.maintenance)}
                    >
                      <option value="false">Pratinjau</option>
                      <option value="true">Maintenance</option>
                    </select>
                  </Field>
                </Form>
              </section>
            </div>
            <section className="ad-panel ad-rb-panel">
              <h2>Riwayat perubahan stok</h2>
              <p className="ad-muted">20 catatan terakhir.</p>
              {events.length ? (
                <div className="ad-table-scroll">
                  <table className="ad-table">
                    <thead>
                      <tr>
                        <th>Waktu (WIB)</th>
                        <th>Perubahan</th>
                        <th>Saldo</th>
                        <th>Alasan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((e) => (
                        <tr key={e.id}>
                          <td>
                            {new Date(e.created_at).toLocaleString("id-ID", {
                              timeZone: "Asia/Jakarta",
                            })}
                          </td>
                          <td>
                            {e.delta > 0 ? "+" : ""}
                            {formatRobux(e.delta)}
                          </td>
                          <td>{formatRobux(e.balance)}</td>
                          <td>{e.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="ad-rb-empty">
                  <History size={30} />
                  <strong>Belum ada catatan stok</strong>
                </div>
              )}
            </section>
          </>
        )}
        {tab === "method" && (
          <section className="ad-panel ad-rb-panel">
            <h2>Metode username</h2>
            <p className="ad-muted">
              Satu metode dengan kode tetap. Publikasi hanya menampilkan pilihan
              pratinjau.
            </p>
            <MethodForm method={method} />
          </section>
        )}
        {tab === "packages" && (
          <section className="ad-panel ad-rb-panel">
            <h2>Paket Robux</h2>
            <p className="ad-muted">
              Nominal dan harga diatur owner, stok menggunakan satu saldo
              bersama.
            </p>
            {!method || !categories.length ? (
              <div className="ad-rb-empty">
                <Package size={30} />
                <strong>
                  {!method
                    ? "Buat metode username terlebih dahulu"
                    : "Buat kategori kelompok Robux terlebih dahulu"}
                </strong>
                {!method ? (
                  <button
                    className="ad-primary"
                    onClick={() => setTab("method")}
                  >
                    Atur metode
                  </button>
                ) : (
                  <Link className="ad-primary" href="/admin/categories">
                    Kelola kategori
                  </Link>
                )}
              </div>
            ) : (
              <>
                <details className="ad-rb-details">
                  <summary>
                    <Plus size={18} /> Tambah paket
                  </summary>
                  <PackageForm categories={categories} />
                </details>
                {!packages.length && (
                  <div className="ad-rb-empty">
                    <Package size={30} />
                    <strong>Belum ada paket</strong>
                  </div>
                )}
                {packages.map((p) => (
                  <details className="ad-rb-details" key={p.id}>
                    <summary>
                      <span>
                        <strong>{p.name}</strong>
                        <small>
                          {formatRobux(p.robux_amount ?? 0)} Robux ·{" "}
                          {rupiah(p.price_idr)}
                        </small>
                      </span>
                      <span className="ad-rb-pill">
                        {p.is_published ? "Publik" : "Draft"}
                      </span>
                    </summary>
                    <PackageForm row={p} categories={categories} />
                    <DeleteForm row={p} />
                  </details>
                ))}
              </>
            )}
          </section>
        )}
      </div>
    </SnapshotContext.Provider>
  );
}
