"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  History,
  Info,
  LoaderCircle,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Wallet,
  X,
} from "lucide-react";
import { loadTestOrders, mutateTestOrder } from "@/app/admin/order-actions";
import {
  DEFAULT_ORDER_FILTER,
  ORDER_STATUSES,
  STATUS_LABEL,
  customEstimate,
  type OrderFilter,
  type OrderMutation,
  type OrderSnapshot,
  type TestOrder,
  type OrderStatus,
} from "@/lib/robux-orders";
import { formatRobux, rupiah } from "@/lib/robux-preview";

const fmt = (v: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(v)) + " WIB";
const active = (s: OrderStatus) =>
  s === "awaiting_simulated_payment" || s === "simulated_processing";
function Status({ status }: { status: OrderStatus }) {
  return (
    <span className={"ad-ord-status ad-ord-" + status}>
      <i /> {STATUS_LABEL[status]}
    </span>
  );
}
function CreateOrder({
  snapshot,
  submit,
  busy,
  error,
  close,
}: {
  snapshot: OrderSnapshot;
  submit: (m: OrderMutation) => Promise<boolean>;
  busy: boolean;
  error: string;
  close: () => void;
}) {
  const [scenario, setScenario] = useState<"guest" | "account">("guest");
  const [selection, setSelection] = useState<"fixed" | "custom">(
    snapshot.packages.length ? "fixed" : "custom",
  );
  const [packageId, setPackageId] = useState("");
  const [amount, setAmount] = useState("");
  const request = useRef<string | null>(null);
  const choice = snapshot.packages.find((p) => p.id === packageId);
  const quantity =
    selection === "fixed" ? (choice?.amount ?? 0) : Number(amount);
  const price =
    selection === "fixed"
      ? (choice?.price_idr ?? null)
      : customEstimate(Number(amount), snapshot.custom);
  const oversized = quantity > snapshot.available;
  const valid =
    price !== null &&
    quantity > 0 &&
    !oversized &&
    !snapshot.maintenance &&
    snapshot.packages.length <= 200;
  return (
    <form
      className="ad-editor-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || busy) return;
        if (!request.current) request.current = crypto.randomUUID();
        const ok = await submit({
          action: "create",
          requestId: request.current,
          scenario,
          packageId: selection === "fixed" ? packageId : null,
          customAmount: selection === "custom" ? quantity : null,
        });
        if (ok) close();
      }}
    >
      <div className="ad-editor-body ad-ord-form">
        <div className="ad-ord-note">
          <Info size={17} />
          <div>
            Identitas penerima dibuat otomatis sebagai <strong>TEST_…</strong>.
            Tidak ada akun Roblox, akun customer, pembayaran, atau pengiriman
            nyata.
          </div>
        </div>
        <label className="ad-form-control">
          <span>Skenario customer</span>
          <select
            disabled={busy}
            value={scenario}
            onChange={(e) => setScenario(e.target.value as "guest" | "account")}
          >
            <option value="guest">Guest checkout (simulasi)</option>
            <option value="account">Customer berakun (simulasi)</option>
          </select>
        </label>
        <label className="ad-form-control">
          <span>Pilihan nominal</span>
          <select
            disabled={busy}
            value={selection}
            onChange={(e) => setSelection(e.target.value as "fixed" | "custom")}
          >
            <option value="fixed" disabled={!snapshot.packages.length}>
              Paket tetap
            </option>
            <option value="custom" disabled={!snapshot.custom}>
              Nominal custom
            </option>
          </select>
        </label>
        {selection === "fixed" ? (
          <label className="ad-form-control">
            <span>Paket Robux</span>
            <select
              required
              disabled={busy}
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
            >
              <option value="">Pilih paket</option>
              {snapshot.packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatRobux(p.amount)} Robux ·{" "}
                  {rupiah(p.price_idr)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="ad-form-control">
            <span>Nominal Robux</span>
            <input
              disabled={busy || !snapshot.custom}
              type="number"
              required
              min={snapshot.custom?.min}
              max={snapshot.custom?.max}
              step={snapshot.custom?.step}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={
                snapshot.custom
                  ? String(snapshot.custom.min)
                  : "Custom belum aktif"
              }
            />
            {snapshot.custom && (
              <small>
                Min. {formatRobux(snapshot.custom.min)}, maks.{" "}
                {formatRobux(snapshot.custom.max)}, kelipatan{" "}
                {formatRobux(snapshot.custom.step)} dari minimum.
              </small>
            )}
          </label>
        )}
        <div className="ad-ord-estimate">
          <div>
            <span>Tersedia untuk simulasi</span>
            <strong>{formatRobux(snapshot.available)} Robux</strong>
          </div>
          <div>
            <span>Nominal</span>
            <strong>
              {quantity > 0 && Number.isFinite(quantity)
                ? formatRobux(quantity) + " Robux"
                : "—"}
            </strong>
          </div>
          <div>
            <span>Estimasi harga katalog</span>
            <strong>{price !== null ? rupiah(price) : "—"}</strong>
          </div>
        </div>
        <p className="ad-muted">
          Reservasi menunggu simulasi pembayaran selama 15 menit. Harga akhir
          snapshot dihitung ulang di server.
        </p>
        {oversized && (
          <p className="ad-ord-error" role="alert">
            Nominal melebihi stok yang tersedia.
          </p>
        )}
        {snapshot.maintenance && (
          <p className="ad-ord-error" role="alert">
            Maintenance aktif.
          </p>
        )}
        {error && (
          <p className="ad-ord-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="ad-editor-foot">
        <button
          type="button"
          className="ad-outline"
          onClick={close}
          disabled={busy}
        >
          Batal
        </button>
        <button type="submit" className="ad-primary" disabled={!valid || busy}>
          {busy ? (
            <LoaderCircle size={16} className="ad-spin" />
          ) : (
            <Plus size={16} />
          )}{" "}
          Buat pesanan uji coba
        </button>
      </div>
    </form>
  );
}
function Detail({
  order,
  busy,
  submit,
  error,
  close,
}: {
  order: TestOrder;
  busy: boolean;
  submit: (m: OrderMutation) => Promise<boolean>;
  error: string;
  close: () => void;
}) {
  const [confirm, setConfirm] = useState<
    "simulate_payment" | "simulate_complete" | "cancel" | null
  >(null);
  const choices =
    order.status === "awaiting_simulated_payment"
      ? (["simulate_payment", "cancel"] as const)
      : order.status === "simulated_processing"
        ? (["simulate_complete", "cancel"] as const)
        : [];
  const labels = {
    simulate_payment: "Simulasikan pembayaran",
    simulate_complete: "Selesaikan simulasi",
    cancel: "Batalkan simulasi",
  };
  const descriptions = {
    simulate_payment:
      "Ini hanya memindahkan status ke simulasi diproses. Tidak ada pembayaran yang diterima.",
    simulate_complete:
      "Reservasi akan dilepas. Stok tercatat dan statistik pengiriman nyata tidak berubah.",
    cancel:
      "Reservasi akan dilepas dan pesanan simulasi tidak dapat diaktifkan kembali.",
  };
  return (
    <>
      <div className="ad-editor-body ad-ord-form">
        <div className="ad-ord-detail-title">
          <div>
            <small className="ad-muted">Invoice simulasi</small>
            <h3>{order.invoice}</h3>
          </div>
          <Status status={order.status} />
        </div>
        <div className="ad-ord-detail-grid">
          {[
            [
              "Skenario",
              order.customer_scenario === "guest"
                ? "Guest checkout"
                : "Customer berakun",
            ],
            ["Penerima sintetis", order.recipient_username],
            ["Paket", order.product_name],
            ["Nominal", formatRobux(order.amount) + " Robux"],
            ["Snapshot harga", rupiah(order.price_idr)],
            ["Dibuat", fmt(order.created_at)],
            ["Batas tunggu awal", fmt(order.expires_at)],
            [
              "Reservasi aktif",
              active(order.status)
                ? formatRobux(order.amount) + " Robux"
                : "Tidak ada",
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="ad-ord-history">
          <h3>
            <History size={18} /> Riwayat simulasi
          </h3>
          {order.events.map((e) => (
            <div className="ad-ord-event" key={e.version}>
              <span className="ad-ord-dot" />
              <div>
                <strong>{STATUS_LABEL[e.to_status]}</strong>
                <small>{fmt(e.created_at)}</small>
                {e.reservation_delta !== 0 && (
                  <small>
                    {e.reservation_delta > 0 ? "+" : ""}
                    {formatRobux(e.reservation_delta)} Robux reservasi
                  </small>
                )}
              </div>
            </div>
          ))}
          {order.expiry_pending && (
            <div className="ad-ord-event">
              <span className="ad-ord-dot" />
              <div>
                <strong>Kedaluwarsa (efektif)</strong>
                <small>
                  Reservasi tidak lagi dihitung. Sinkronkan kedaluwarsa untuk
                  mencatat audit.
                </small>
              </div>
            </div>
          )}
        </div>
        {confirm && (
          <div className="ad-ord-note">
            <AlertTriangle size={18} />
            <div>
              <strong>{labels[confirm]}</strong>
              <p>{descriptions[confirm]}</p>
              <div className="ad-ord-actions">
                <button
                  type="button"
                  className="ad-outline"
                  disabled={busy}
                  onClick={() => setConfirm(null)}
                >
                  Kembali
                </button>
                <button
                  type="button"
                  className="ad-primary"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await submit({
                        action: "transition",
                        id: order.id,
                        version: order.version,
                        next: confirm,
                      })
                    )
                      setConfirm(null);
                  }}
                >
                  {busy ? <LoaderCircle size={16} className="ad-spin" /> : null}{" "}
                  Konfirmasi simulasi
                </button>
              </div>
            </div>
          </div>
        )}
        {error && (
          <p className="ad-ord-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="ad-editor-foot ad-ord-actions">
        <button
          className="ad-outline"
          type="button"
          onClick={close}
          disabled={busy}
        >
          Tutup
        </button>
        {!confirm &&
          choices.map((action) => (
            <button
              type="button"
              key={action}
              disabled={busy}
              className={
                action === "cancel" ? "ad-outline ad-ord-error" : "ad-primary"
              }
              onClick={() => setConfirm(action)}
            >
              {labels[action]}
            </button>
          ))}
      </div>
    </>
  );
}

export function OrdersManager({ initial }: { initial: OrderSnapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [filter, setFilter] = useState<OrderFilter>(DEFAULT_ORDER_FILTER);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<OrderFilter["status"]>("all");
  const [threshold, setThreshold] = useState(String(initial.threshold));
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [modalError, setModalError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [modal, setModal] = useState<"create" | string | null>(null);
  const selected =
    modal && modal !== "create"
      ? snapshot.orders.find((o) => o.id === modal)
      : undefined;
  const low = snapshot.available <= snapshot.threshold;
  const packageOverflow = snapshot.packages.length > 200;
  const canCreate =
    (snapshot.packages.length > 0 || !!snapshot.custom) &&
    !snapshot.maintenance &&
    snapshot.available > 0 &&
    !packageOverflow;
  const pageCount = Math.max(1, Math.ceil(snapshot.filtered_count / 20));

  function close() {
    if (lock.current) return;
    dialog.current?.close();
    setModal(null);
    setModalError("");
  }
  function open(m: string) {
    setModalError("");
    setModal(m);
    dialog.current?.showModal();
  }
  useEffect(() => {
    if (modal && modal !== "create" && !selected && !busy) {
      dialog.current?.close();
      setModal(null);
    }
  }, [modal, selected, busy]);
  async function request(
    fn: () => ReturnType<typeof loadTestOrders>,
    next: OrderFilter,
    inside = false,
  ) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    setModalError("");
    try {
      const r = await fn();
      if (r.snapshot) {
        setSnapshot(r.snapshot);
        setFilter(next);
        setSearch(next.query);
        setStatusFilter(next.status);
        setThreshold(String(r.snapshot.threshold));
      } else if (r.ok) {
        const fresh = await loadTestOrders(next);
        if (fresh.snapshot) {
          setSnapshot(fresh.snapshot);
          setFilter(next);
          setSearch(next.query);
          setStatusFilter(next.status);
          setThreshold(String(fresh.snapshot.threshold));
        }
      }
      setMessage({ ok: r.ok, text: r.message });
      if (inside && !r.ok) setModalError(r.message);
      return r.ok;
    } catch {
      const text =
        "Perubahan belum dapat dikonfirmasi. Muat ulang dan periksa daftar.";
      setMessage({ ok: false, text });
      if (inside) setModalError(text);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const reload = (next = filter) => request(() => loadTestOrders(next), next);
  const mutate = (m: OrderMutation, inside = false) => {
    const next = m.action === "create" ? DEFAULT_ORDER_FILTER : filter;
    return request(() => mutateTestOrder(m, next), next, inside);
  };
  function applyFilter(e: FormEvent) {
    e.preventDefault();
    void reload({
      status: statusFilter,
      query: search.trim().toUpperCase(),
      page: 1,
    });
  }
  return (
    <div className="ad-rb ad-ord">
      <div className="ad-page-heading">
        <div>
          <h1>Inventory &amp; pesanan</h1>
          <p>Reservasi stok dan pengujian siklus pesanan Robux.</p>
        </div>
        <button
          type="button"
          className="ad-primary"
          disabled={busy || !canCreate}
          onClick={() => open("create")}
        >
          <Plus size={19} /> Buat pesanan uji coba
        </button>
      </div>
      <div className="ad-rb-notice">
        <Info size={20} />
        <div>
          <strong>Lingkungan simulasi</strong>
          <p>
            Tidak ada checkout customer, pembayaran atau pengiriman asli.
            Reservasi hanya memengaruhi ketersediaan uji coba; penyelesaian
            simulasi tidak mengurangi stok tercatat.
          </p>
        </div>
      </div>
      <div className="ad-rb-stats ad-ord-stats">
        {[
          {
            Icon: Wallet,
            label: "Stok tercatat",
            value: formatRobux(snapshot.stock),
            sub: "Catatan manual Robux",
          },
          {
            Icon: Clock3,
            label: "Reservasi aktif",
            value: formatRobux(snapshot.reserved),
            sub: "Robux · simulasi",
          },
          {
            Icon: Package,
            label: "Tersedia untuk simulasi",
            value: formatRobux(snapshot.available),
            sub: "Stok dikurangi reservasi",
          },
          {
            Icon: CheckCircle2,
            label: "Simulasi selesai",
            value: formatRobux(snapshot.simulated_amount),
            sub: formatRobux(snapshot.completed) + " pesanan · bukan terkirim",
          },
        ].map(({ Icon, label, value, sub }) => (
          <div className="ad-panel ad-ord-metric" key={label}>
            <span className="ad-rb-icon">
              <Icon size={21} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
              <small>{sub}</small>
            </div>
          </div>
        ))}
      </div>
      <section className="ad-panel ad-rb-panel ad-ord-inventory">
        <div className="ad-ord-section-head">
          <div>
            <h2>Ketersediaan stok</h2>
            <p className="ad-muted">Terakhir dimuat {fmt(snapshot.now)}</p>
          </div>
          <div className="ad-ord-actions">
            <Link href="/admin/robux" className="ad-outline">
              <ArrowDownUp size={16} /> Kelola stok
            </Link>
            <button
              type="button"
              className="ad-outline"
              onClick={() => void reload()}
              disabled={busy}
            >
              <RefreshCw size={16} className={busy ? "ad-spin" : ""} /> Muat
              ulang
            </button>
          </div>
        </div>
        <div
          className="ad-ord-util"
          aria-label={
            formatRobux(snapshot.reserved) +
            " dari " +
            formatRobux(snapshot.stock) +
            " Robux direservasi"
          }
        >
          <span
            style={{
              width:
                (snapshot.stock
                  ? (snapshot.reserved / snapshot.stock) * 100
                  : 0) + "%",
            }}
          />
        </div>
        <div className="ad-ord-util-label">
          <span>
            <i /> {formatRobux(snapshot.reserved)} direservasi
          </span>
          <span>{formatRobux(snapshot.available)} tersedia</span>
        </div>
        <div className="ad-ord-inv-bottom">
          <div className={low ? "ad-ord-alert" : "ad-ord-note"}>
            {low ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <div>
              <strong>{low ? "Stok menipis" : "Stok di atas ambang"}</strong>
              <p>
                {snapshot.maintenance
                  ? "Maintenance aktif. Pembuatan simulasi baru dijeda."
                  : low
                    ? "Ketersediaan berada pada atau di bawah ambang."
                    : "Ketersediaan mencukupi untuk ambang yang ditetapkan."}
              </p>
            </div>
          </div>
          <form
            className="ad-ord-threshold"
            onSubmit={(e) => {
              e.preventDefault();
              if (/^\d+$/.test(threshold))
                void mutate({
                  action: "threshold",
                  threshold: Number(threshold),
                });
            }}
          >
            <label className="ad-form-control">
              <span>Ambang stok menipis</span>
              <input
                type="number"
                required
                min={0}
                max={2147483647}
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                disabled={busy}
              />
            </label>
            <button className="ad-outline" type="submit" disabled={busy}>
              Simpan
            </button>
          </form>
        </div>
      </section>
      {message && (
        <div
          className={message.ok ? "ad-ord-feedback" : "ad-ord-alert"}
          role="status"
        >
          {message.ok ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertTriangle size={19} />
          )}
          <span>{message.text}</span>
        </div>
      )}
      <section className="ad-panel ad-rb-panel ad-ord-list">
        <div className="ad-ord-section-head">
          <div>
            <h2>Pesanan uji coba</h2>
            <p className="ad-muted">
              {formatRobux(snapshot.total)} total ·{" "}
              {formatRobux(snapshot.waiting)} menunggu ·{" "}
              {formatRobux(snapshot.processing)} diproses
            </p>
          </div>
          <button
            type="button"
            className="ad-outline"
            disabled={busy}
            onClick={() => void mutate({ action: "sweep" })}
          >
            <Clock3 size={17} /> Catat kedaluwarsa{" "}
            {snapshot.pending_expiry > 0 ? `(${snapshot.pending_expiry})` : ""}
          </button>
        </div>
        {snapshot.pending_expiry > 0 && (
          <p className="ad-ord-note">
            <Info size={17} /> {snapshot.pending_expiry} reservasi sudah
            kedaluwarsa dan tidak dihitung. Catat kedaluwarsa untuk menyimpan
            audit.
          </p>
        )}
        {!canCreate && (
          <p className="ad-ord-note">
            <Info size={17} />{" "}
            {packageOverflow
              ? "Katalog melebihi batas 200 paket. Kurangi jumlah paket publik untuk simulasi."
              : snapshot.maintenance
                ? "Maintenance aktif."
                : !snapshot.packages.length && !snapshot.custom
                  ? "Publikasikan paket atau aktifkan nominal custom di menu Robux terlebih dahulu."
                  : "Tambahkan stok tercatat untuk memulai simulasi."}
          </p>
        )}
        <form className="ad-ord-filter" onSubmit={applyFilter}>
          <label className="ad-form-control">
            <span>Invoice simulasi</span>
            <div className="ad-ord-search">
              <Search size={17} />
              <input
                aria-label="Invoice simulasi"
                placeholder="Cari PBX-T-..."
                value={search}
                maxLength={40}
                pattern="[A-Za-z0-9\-]*"
                onChange={(e) => setSearch(e.target.value)}
                disabled={busy}
              />
            </div>
          </label>
          <label className="ad-form-control">
            <span>Status</span>
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as OrderFilter["status"])
              }
              disabled={busy}
            >
              <option value="all">Semua status</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <button className="ad-outline" type="submit" disabled={busy}>
            <Search size={16} /> Filter
          </button>
          {(filter.query || filter.status !== "all") && (
            <button
              className="ad-text-link"
              type="button"
              disabled={busy}
              onClick={() => void reload(DEFAULT_ORDER_FILTER)}
            >
              Reset
            </button>
          )}
        </form>
        {!snapshot.orders.length ? (
          <div className="ad-rb-empty ad-ord-empty">
            <span className="ad-rb-icon">
              <ShoppingBag size={25} />
            </span>
            <strong>
              {snapshot.total === 0
                ? "Belum ada pesanan uji coba"
                : "Tidak ada hasil untuk filter ini"}
            </strong>
            <p>
              {snapshot.total === 0
                ? "Buat pesanan simulasi untuk menguji reservasi dan alur status."
                : "Ubah filter atau kembali ke halaman pertama."}
            </p>
            {snapshot.total === 0 && (
              <button
                type="button"
                className="ad-primary"
                disabled={busy || !canCreate}
                onClick={() => open("create")}
              >
                <Plus size={17} /> Buat pesanan uji coba
              </button>
            )}
          </div>
        ) : (
          <div>
            <p className="ad-ord-scroll-hint ad-muted">
              Geser tabel untuk melihat status dan aksi.
            </p>
            <div
              className="ad-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Tabel pesanan uji coba"
            >
              <table className="ad-table ad-ord-table">
                <thead>
                  <tr>
                    <th>Invoice / skenario</th>
                    <th>Nominal</th>
                    <th>Harga katalog</th>
                    <th>Status</th>
                    <th>Dibuat</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <strong className="ad-ord-invoice">{o.invoice}</strong>
                        <small>
                          {o.customer_scenario === "guest"
                            ? "Guest (simulasi)"
                            : "Akun (simulasi)"}
                        </small>
                      </td>
                      <td>{formatRobux(o.amount)} R$</td>
                      <td>{rupiah(o.price_idr)}</td>
                      <td>
                        <Status status={o.status} />
                      </td>
                      <td>
                        <small>{fmt(o.created_at)}</small>
                      </td>
                      <td>
                        <button
                          className="ad-outline ad-ord-small"
                          type="button"
                          onClick={() => open(o.id)}
                          disabled={busy}
                        >
                          Detail <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="ad-ord-pagination">
          <span className="ad-muted">
            {formatRobux(snapshot.filtered_count)} hasil · Halaman {filter.page}{" "}
            / {pageCount}
          </span>
          <div className="ad-ord-actions">
            <button
              className="ad-icon-button"
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={busy || filter.page <= 1}
              onClick={() => void reload({ ...filter, page: filter.page - 1 })}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="ad-icon-button"
              type="button"
              aria-label="Halaman berikutnya"
              disabled={
                busy || filter.page >= pageCount || filter.page >= 100000
              }
              onClick={() => void reload({ ...filter, page: filter.page + 1 })}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>
      <dialog
        ref={dialog}
        className="ad-editor-dialog ad-ord-dialog"
        aria-labelledby="ord-dialog-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else setModal(null);
        }}
        onClose={() => setModal(null)}
      >
        <div className="ad-editor-card">
          <div className="ad-editor-head">
            <div>
              <h2 id="ord-dialog-title">
                {modal === "create"
                  ? "Buat pesanan simulasi"
                  : "Detail pesanan simulasi"}
              </h2>
              <p className="ad-muted">
                Khusus owner · Tidak ada transaksi nyata
              </p>
            </div>
            <button
              className="ad-icon-button"
              type="button"
              aria-label="Tutup dialog"
              onClick={close}
              disabled={busy}
            >
              <X size={19} />
            </button>
          </div>
          {modal === "create" ? (
            <CreateOrder
              snapshot={snapshot}
              busy={busy}
              submit={(m) => mutate(m, true)}
              error={modalError}
              close={close}
            />
          ) : selected ? (
            <Detail
              key={selected.id}
              order={selected}
              busy={busy}
              submit={(m) => mutate(m, true)}
              error={modalError}
              close={close}
            />
          ) : null}
        </div>
      </dialog>
    </div>
  );
}
