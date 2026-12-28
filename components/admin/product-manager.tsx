"use client";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ImageOff,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { saveProduct, deleteProduct } from "@/app/admin/product-actions";
import {
  GROUP_LABELS,
  IMAGE_TYPES,
  PAGE_SIZE,
  slugify,
  UPLOAD_MAX_BYTES,
  type MutationResult,
} from "@/lib/admin/catalog-input";
import {
  PRODUCT_PATH,
  productHref,
  productState,
  type AdminProduct,
  type RelatedOption,
  type ProductFilter,
} from "@/lib/admin/product-input";
import { money } from "@/lib/catalog";

type Mode =
  | { type: "create" }
  | { type: "edit" | "delete" | "duplicate"; row: AdminProduct };
function Artwork({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? (
    <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  ) : (
    <ImageOff size={23} strokeWidth={1.6} aria-hidden="true" />
  );
}
function RelationOptions({ options }: { options: RelatedOption[] }) {
  return (
    <>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
          {option.storefront_group
            ? " · " + GROUP_LABELS[option.storefront_group]
            : ""}
          {!option.is_published ? " (Draft)" : ""}
        </option>
      ))}
    </>
  );
}
function EditProduct({
  mode,
  games,
  categories,
  onClose,
  onSaved,
}: {
  mode: Mode;
  games: RelatedOption[];
  categories: RelatedOption[];
  onClose: () => void;
  onSaved: (result: MutationResult) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const row = mode.type !== "create" ? mode.row : undefined;
  const duplicate = mode.type === "duplicate";
  const editing = mode.type === "edit" || mode.type === "delete";
  const [name, setName] = useState(
    duplicate ? row!.name.slice(0, 130) + " (Salinan)" : (row?.name ?? ""),
  );
  const [slug, setSlug] = useState(
    duplicate
      ? row!.slug.slice(0, 108).replace(/-+$/, "") + "-salinan"
      : (row?.slug ?? ""),
  );
  const [customSlug, setCustomSlug] = useState(Boolean(row));
  const [game, setGame] = useState(row?.game_id ?? "");
  const [category, setCategory] = useState(row?.category_id ?? "");
  const [publication, setPublication] = useState(
    !duplicate && row?.is_published ? "published" : "draft",
  );
  const [stockMode, setStockMode] = useState(
    row?.stock_quantity != null ? "limited" : "unlimited",
  );
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [removeArtwork, setRemoveArtwork] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const parentsPublished =
    games.some((g) => g.id === game && g.is_published) &&
    categories.some((c) => c.id === category && c.is_published);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function close() {
    if (!pending) dialog.current?.close();
  }
  function pick(selected?: File) {
    if (!selected) return;
    if (
      !IMAGE_TYPES.includes(selected.type) ||
      !selected.size ||
      selected.size > UPLOAD_MAX_BYTES
    ) {
      setError("Gunakan PNG, JPG, WebP, AVIF atau GIF maksimal 4 MiB.");
      if (fileInput.current) fileInput.current.value = "";
      setFile(null);
      return;
    }
    setFile(selected);
    setRemoveArtwork(false);
    setError("");
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    if (file && mode.type !== "delete") data.set("artwork", file, file.name);
    if (removeArtwork) data.set("remove_artwork", "on");
    setError("");
    startTransition(async () => {
      try {
        const result =
          mode.type === "delete"
            ? await deleteProduct(data)
            : await saveProduct(data);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        onSaved(result);
        dialog.current?.close();
      } catch {
        setError("Permintaan belum dapat diselesaikan. Coba lagi.");
      }
    });
  }
  const art = preview || (!removeArtwork ? row?.artwork : "");
  return (
    <dialog
      ref={dialog}
      className="ad-editor-dialog ad-product-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        if (pending) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div
        className={
          "ad-editor-card" + (mode.type === "delete" ? " ad-delete-card" : "")
        }
      >
        <header className="ad-editor-head">
          <div className="ad-editor-title">
            <span
              className={
                "ad-editor-icon" +
                (mode.type === "delete" ? " ad-danger-icon" : "")
              }
            >
              {mode.type === "delete" ? (
                <Trash2 size={21} />
              ) : (
                <Package size={22} />
              )}
            </span>
            <div>
              <h2 id={titleId}>
                {mode.type === "create"
                  ? "Tambah produk"
                  : mode.type === "edit"
                    ? "Edit produk"
                    : duplicate
                      ? "Duplikasi produk"
                      : "Hapus produk"}
              </h2>
              <p>
                {mode.type === "delete"
                  ? "Tindakan ini tidak dapat dibatalkan."
                  : duplicate
                    ? "Salinan baru akan disimpan sebagai draft."
                    : "Atur detail produk, harga, dan ketersediaan."}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="ad-icon-button"
            aria-label="Tutup dialog"
            disabled={pending}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        <form className="ad-editor-form" onSubmit={submit}>
          <input type="hidden" name="id" value={editing ? row!.id : ""} />
          <input
            type="hidden"
            name="updated_at"
            value={editing ? row!.updated_at : ""}
          />
          {duplicate && (
            <>
              <input type="hidden" name="duplicate_id" value={row!.id} />
              <input
                type="hidden"
                name="duplicate_updated_at"
                value={row!.updated_at}
              />
            </>
          )}
          <div className="ad-editor-body">
            {mode.type === "delete" ? (
              <div className="ad-delete-copy">
                <p>
                  Hapus <strong>{row?.name}</strong> dari katalog?
                </p>
                <p className="ad-secondary">
                  Produk akan hilang dari storefront dan tidak bisa dimasukkan
                  ke keranjang. File artwork tetap tersimpan.
                </p>
              </div>
            ) : (
              <>
                <div className="ad-artwork-zone">
                  <div className="ad-artwork-preview ad-product-art">
                    <Artwork src={art} name="Preview icon produk" />
                  </div>
                  <div className="ad-artwork-info">
                    <h3>Icon produk</h3>
                    <p>
                      PNG, JPG, WebP, AVIF atau GIF · maks. 4 MiB. Dikompresi
                      sebagai WebP.
                    </p>
                    <div className="ad-artwork-actions">
                      <label className="ad-outline ad-upload-button">
                        <UploadCloud size={17} />
                        {file ? "Ganti gambar" : "Pilih gambar"}
                        <input
                          ref={fileInput}
                          type="file"
                          accept={IMAGE_TYPES.join(",")}
                          onChange={(e) => pick(e.target.files?.[0])}
                          aria-label="Pilih gambar produk"
                        />
                      </label>
                      {(file || art) && (
                        <button
                          type="button"
                          className="ad-text-link"
                          onClick={() => {
                            setFile(null);
                            setPreview("");
                            setRemoveArtwork(true);
                            if (fileInput.current) fileInput.current.value = "";
                          }}
                        >
                          Hapus gambar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="ad-form-grid">
                  <label className="ad-form-control">
                    <span>
                      Nama produk <b>*</b>
                    </span>
                    <input
                      name="name"
                      autoFocus
                      required
                      maxLength={140}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!customSlug) setSlug(slugify(e.target.value));
                      }}
                      placeholder="Nama gamepass atau item"
                    />
                  </label>
                  <label className="ad-form-control">
                    <span>
                      Slug <small>(identitas katalog)</small>
                    </span>
                    <input
                      name="slug"
                      value={slug}
                      maxLength={120}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      onChange={(e) => {
                        setCustomSlug(true);
                        setSlug(e.target.value);
                      }}
                      placeholder="slug-otomatis"
                    />
                    <small>Unik untuk semua produk.</small>
                  </label>
                  <label className="ad-form-control">
                    <span>
                      Game <b>*</b>
                    </span>
                    <select
                      name="game_id"
                      required
                      value={game}
                      onChange={(e) => setGame(e.target.value)}
                    >
                      <option value="">Pilih game</option>
                      <RelationOptions options={games} />
                    </select>
                  </label>
                  <label className="ad-form-control">
                    <span>
                      Kategori <b>*</b>
                    </span>
                    <select
                      name="category_id"
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="">Pilih kategori</option>
                      <RelationOptions options={categories} />
                    </select>
                  </label>
                  <label className="ad-form-control ad-full-field">
                    <span>
                      Deskripsi <b>*</b>
                    </span>
                    <textarea
                      name="description"
                      required
                      maxLength={3000}
                      rows={3}
                      defaultValue={row?.description ?? ""}
                      placeholder="Jelaskan isi atau manfaat produk."
                    />
                  </label>
                  <h3 className="ad-form-section ad-full-field">
                    Harga & stok
                  </h3>
                  <label className="ad-form-control">
                    <span>
                      Harga jual (Rp) <b>*</b>
                    </span>
                    <input
                      name="price_idr"
                      type="number"
                      required
                      min={1}
                      max={2147483647}
                      step={1}
                      defaultValue={row?.price_idr ?? ""}
                      placeholder="0"
                    />
                  </label>
                  <label className="ad-form-control">
                    <span>Harga awal (Rp)</span>
                    <input
                      name="compare_at_price_idr"
                      type="number"
                      min={1}
                      max={2147483647}
                      step={1}
                      defaultValue={row?.compare_at_price_idr ?? ""}
                      placeholder="Opsional"
                    />
                    <small>Isi hanya jika lebih tinggi dari harga jual.</small>
                  </label>
                  <label className="ad-form-control">
                    <span>Jenis stok</span>
                    <select
                      name="stock_mode"
                      value={stockMode}
                      onChange={(e) => setStockMode(e.target.value)}
                    >
                      <option value="unlimited">Tidak terbatas</option>
                      <option value="limited">Terbatas</option>
                    </select>
                  </label>
                  {stockMode === "limited" && (
                    <label className="ad-form-control">
                      <span>
                        Jumlah stok <b>*</b>
                      </span>
                      <input
                        name="stock_quantity"
                        type="number"
                        required
                        min={0}
                        max={2147483647}
                        step={1}
                        defaultValue={
                          duplicate ? 0 : (row?.stock_quantity ?? 0)
                        }
                      />
                      <small>
                        0 berarti stok habis. Stok belum direservasi.
                      </small>
                    </label>
                  )}
                  <h3 className="ad-form-section ad-full-field">
                    Visibilitas & urutan
                  </h3>
                  <label className="ad-form-control">
                    <span>Status publikasi</span>
                    <select
                      name="status"
                      value={publication}
                      onChange={(e) => setPublication(e.target.value)}
                    >
                      <option value="draft">Draft — tersembunyi</option>
                      {!duplicate && (
                        <option value="published">Published — tampil</option>
                      )}
                    </select>
                  </label>
                  <label className="ad-form-control">
                    <span>Ketersediaan</span>
                    <select
                      name="availability"
                      defaultValue={
                        duplicate
                          ? "preview"
                          : (row?.availability ?? "available")
                      }
                    >
                      <option value="available">Tersedia</option>
                      <option value="preview">Pratinjau — belum dijual</option>
                      <option value="unavailable">
                        Nonaktif — tidak dijual
                      </option>
                    </select>
                  </label>
                  {publication === "published" && !parentsPublished && (
                    <p className="ad-form-warning ad-full-field" role="status">
                      <AlertCircle size={16} /> Publikasikan game dan kategori
                      terlebih dahulu.
                    </p>
                  )}
                  <label className="ad-form-control">
                    <span>Urutan tampilan</span>
                    <input
                      name="sort_order"
                      type="number"
                      min={0}
                      max={2147483647}
                      step={1}
                      required
                      defaultValue={row?.sort_order ?? 0}
                    />
                    <small>Angka terkecil tampil dahulu.</small>
                  </label>
                  <label className="ad-featured-check">
                    <input
                      type="checkbox"
                      name="is_featured"
                      defaultChecked={!duplicate && row?.is_featured === true}
                    />
                    <span>
                      <strong>
                        <Star size={15} /> Produk pilihan
                      </strong>
                      <small>
                        Prioritaskan di homepage untuk game terkait.
                      </small>
                    </span>
                  </label>
                </div>
              </>
            )}
            {error && (
              <p className="ad-form-error ad-editor-error" role="alert">
                <AlertCircle size={18} />
                {error}
              </p>
            )}
          </div>
          <footer className="ad-editor-foot">
            <button
              type="button"
              className="ad-outline"
              disabled={pending}
              onClick={close}
            >
              Batal
            </button>
            <button
              type="submit"
              className={
                mode.type === "delete" ? "ad-danger-button" : "ad-primary"
              }
              disabled={
                pending ||
                (mode.type !== "delete" &&
                  publication === "published" &&
                  !parentsPublished)
              }
            >
              {pending ? (
                <>
                  <LoaderCircle size={17} className="ad-spin" />
                  {mode.type === "delete" ? "Menghapus..." : "Menyimpan..."}
                </>
              ) : mode.type === "delete" ? (
                <>
                  <Trash2 size={17} /> Hapus produk
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} /> Simpan produk
                </>
              )}
            </button>
          </footer>
        </form>
      </div>
    </dialog>
  );
}

export function ProductManager({
  filter,
  rows,
  count,
  games,
  categories,
  unavailable,
}: {
  filter: ProductFilter;
  rows: AdminProduct[];
  count: number;
  games: RelatedOption[];
  categories: RelatedOption[];
  unavailable: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<MutationResult | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const ready = !!games.length && !!categories.length;
  const filtered = Boolean(
    filter.q ||
    filter.game ||
    filter.category ||
    filter.status !== "all" ||
    filter.sort !== "order",
  );
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const gameMap = new Map(games.map((g) => [g.id, g]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 5200);
    return () => window.clearTimeout(id);
  }, [notice]);
  function saved(result: MutationResult) {
    setNotice(result);
    startRefresh(() => router.refresh());
  }
  return (
    <>
      <div className="ad-page-heading ad-catalog-heading">
        <div>
          <h1>Produk &amp; Gamepass</h1>
          <p>
            Kelola katalog gamepass, item, harga, dan stok untuk setiap game.
          </p>
        </div>
        <button
          className="ad-primary"
          disabled={unavailable || refreshing || !ready}
          onClick={() => setMode({ type: "create" })}
        >
          <Plus size={19} /> Tambah produk
        </button>
      </div>
      {!unavailable && !ready && (
        <div className="ad-product-prereq">
          <Package size={22} />
          <div>
            <strong>Siapkan katalog terlebih dahulu</strong>
            <p>
              Tambahkan minimal satu game dan kategori Gamepass atau In-game
              Items.
            </p>
          </div>
          <div className="ad-prereq-links">
            {!games.length && (
              <Link className="ad-outline" href="/admin/games">
                Kelola games <ArrowUpRight size={14} />
              </Link>
            )}
            {!categories.length && (
              <Link className="ad-outline" href="/admin/categories">
                Kelola kategori <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>
      )}
      <section className="ad-panel ad-catalog-panel ad-product-panel">
        <div className="ad-catalog-panel-head">
          <div className="ad-catalog-panel-title">
            <span className="ad-editor-icon">
              <Package size={22} />
            </span>
            <div>
              <h2>Daftar produk</h2>
              <p>
                {unavailable
                  ? "Data belum tersedia"
                  : count.toLocaleString("id-ID") +
                    " produk " +
                    (filtered ? "ditemukan" : "dalam katalog")}
              </p>
            </div>
          </div>
          <Link
            className="ad-text-link ad-catalog-store"
            href="/games"
            prefetch={false}
          >
            Lihat storefront <ArrowUpRight size={16} />
          </Link>
        </div>
        <form
          className="ad-filter-bar ad-product-filters"
          action={PRODUCT_PATH}
          method="get"
          key={productHref(filter, filter.page)}
        >
          <label className="ad-search-input">
            <Search size={18} />
            <input
              name="q"
              defaultValue={filter.q}
              maxLength={80}
              placeholder="Cari nama produk..."
              aria-label="Cari nama produk"
            />
          </label>
          <label className="ad-filter-select">
            <select
              name="game"
              aria-label="Filter game"
              defaultValue={filter.game}
            >
              <option value="">Semua game</option>
              <RelationOptions options={games} />
            </select>
          </label>
          <label className="ad-filter-select">
            <select
              name="category"
              aria-label="Filter kategori"
              defaultValue={filter.category}
            >
              <option value="">Semua kategori</option>
              <RelationOptions options={categories} />
            </select>
          </label>
          <label className="ad-filter-select">
            <select
              name="status"
              aria-label="Filter status"
              defaultValue={filter.status}
            >
              <option value="all">Semua status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </label>
          <label className="ad-filter-select">
            <select
              name="sort"
              aria-label="Urutkan produk"
              defaultValue={filter.sort}
            >
              <option value="order">Urutan tampilan</option>
              <option value="recent">Terakhir diubah</option>
              <option value="name">Nama A-Z</option>
              <option value="price-asc">Harga terendah</option>
              <option value="price-desc">Harga tertinggi</option>
            </select>
          </label>
          <button type="submit" className="ad-outline">
            <Search size={17} /> Filter
          </button>
          {filtered && (
            <Link className="ad-text-link" href={PRODUCT_PATH}>
              Reset
            </Link>
          )}
        </form>
        {unavailable ? (
          <div className="ad-catalog-empty">
            <span className="ad-empty-icon ad-danger-icon">
              <AlertCircle size={30} />
            </span>
            <h3>Daftar belum dapat dimuat</h3>
            <p>Periksa koneksi database dan migration V1.3C.</p>
            <a className="ad-outline" href={productHref(filter, filter.page)}>
              Muat ulang
            </a>
          </div>
        ) : !rows.length ? (
          <div className="ad-catalog-empty">
            <span className="ad-empty-icon">
              <Package size={33} strokeWidth={1.6} />
            </span>
            <h3>{filtered ? "Tidak ada hasil" : "Belum ada produk"}</h3>
            <p>
              {filtered
                ? "Coba kata kunci atau filter yang berbeda."
                : "Tambahkan gamepass atau item pertama ke katalog PLAYBLOX."}
            </p>
            {filtered ? (
              <Link className="ad-outline" href={PRODUCT_PATH}>
                Reset filter
              </Link>
            ) : (
              ready && (
                <button
                  className="ad-primary"
                  disabled={refreshing}
                  onClick={() => setMode({ type: "create" })}
                >
                  <Plus size={18} /> Tambah produk
                </button>
              )
            )}
          </div>
        ) : (
          <div className="ad-catalog-table-wrap" aria-busy={refreshing}>
            <table className="ad-catalog-table ad-product-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th className="ad-col-detail">Game / Kategori</th>
                  <th>Harga</th>
                  <th className="ad-product-stock-col">Stok</th>
                  <th>Status</th>
                  <th className="ad-row-actions-title">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const visible =
                    row.is_published &&
                    gameMap.get(row.game_id)?.is_published &&
                    categoryMap.get(row.category_id)?.is_published;
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ad-catalog-name">
                          <span className="ad-table-art">
                            <Artwork src={row.artwork} name={row.name} />
                          </span>
                          <div>
                            <strong>{row.name}</strong>
                            <small>{row.slug}</small>
                            <small className="ad-mobile-detail">
                              {gameMap.get(row.game_id)?.name ?? "—"}
                            </small>
                            {row.is_featured && (
                              <span className="ad-product-featured">
                                <Star size={12} /> Pilihan
                              </span>
                            )}
                            <small className="ad-product-mobile-stock">
                              {row.stock_quantity == null
                                ? "Stok bebas"
                                : "Stok " + row.stock_quantity}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className="ad-col-detail">
                        <div className="ad-product-cell">
                          <strong>
                            {gameMap.get(row.game_id)?.name ?? "—"}
                          </strong>
                          <small>
                            {categoryMap.get(row.category_id)?.name ?? "—"}
                          </small>
                        </div>
                      </td>
                      <td>
                        <div className="ad-product-cell ad-product-price">
                          {row.compare_at_price_idr != null && (
                            <s>{money(row.compare_at_price_idr)}</s>
                          )}
                          <strong>{money(row.price_idr)}</strong>
                        </div>
                      </td>
                      <td className="ad-product-stock-col">
                        {row.stock_quantity == null
                          ? "Unlimited"
                          : row.stock_quantity.toLocaleString("id-ID")}
                      </td>
                      <td>
                        <div className="ad-product-cell">
                          <span
                            className={
                              "ad-status-badge " +
                              (visible ? "published" : "draft")
                            }
                          >
                            <i />
                            {!row.is_published
                              ? "Draft"
                              : visible
                                ? "Published"
                                : "Tersembunyi"}
                          </span>
                          <small>{productState(row)}</small>
                        </div>
                      </td>
                      <td>
                        <div className="ad-row-actions ad-product-actions">
                          {visible && (
                            <Link
                              aria-label={"Lihat " + row.name}
                              title="Lihat produk"
                              className="ad-icon-button ad-view-product"
                              href={"/products/" + row.id}
                              prefetch={false}
                            >
                              <ArrowUpRight size={16} />
                            </Link>
                          )}
                          <button
                            className="ad-icon-button"
                            type="button"
                            title="Edit"
                            aria-label={"Edit " + row.name}
                            disabled={refreshing}
                            onClick={() => setMode({ type: "edit", row })}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="ad-icon-button"
                            type="button"
                            title="Duplikasi"
                            aria-label={"Duplikasi " + row.name}
                            disabled={refreshing}
                            onClick={() => setMode({ type: "duplicate", row })}
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            className="ad-icon-button ad-row-delete"
                            type="button"
                            title="Hapus"
                            aria-label={"Hapus " + row.name}
                            disabled={refreshing}
                            onClick={() => setMode({ type: "delete", row })}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!unavailable && count > 0 && (
          <div className="ad-pagination">
            <span>
              Menampilkan {(filter.page - 1) * PAGE_SIZE + 1}–
              {Math.min(filter.page * PAGE_SIZE, count)} dari {count}
            </span>
            <div>
              <Link
                aria-label="Halaman sebelumnya"
                aria-disabled={filter.page <= 1}
                className={
                  "ad-icon-button " +
                  (filter.page <= 1 ? "ad-page-disabled" : "")
                }
                href={productHref(filter, Math.max(1, filter.page - 1))}
                tabIndex={filter.page <= 1 ? -1 : undefined}
              >
                <ChevronLeft size={19} />
              </Link>
              <span>
                Halaman {filter.page} / {totalPages}
              </span>
              <Link
                aria-label="Halaman berikutnya"
                aria-disabled={filter.page >= totalPages}
                className={
                  "ad-icon-button " +
                  (filter.page >= totalPages ? "ad-page-disabled" : "")
                }
                href={productHref(
                  filter,
                  Math.min(totalPages, filter.page + 1),
                )}
                tabIndex={filter.page >= totalPages ? -1 : undefined}
              >
                <ChevronRight size={19} />
              </Link>
            </div>
          </div>
        )}
      </section>
      {notice && (
        <div className="ad-catalog-toast" role="status">
          <CheckCircle2 size={21} />
          <span>{notice.message}</span>
          <button
            className="ad-icon-button"
            aria-label="Tutup notifikasi"
            onClick={() => setNotice(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {mode && (
        <EditProduct
          mode={mode}
          games={games}
          categories={categories}
          onClose={() => setMode(null)}
          onSaved={saved}
        />
      )}
    </>
  );
}
