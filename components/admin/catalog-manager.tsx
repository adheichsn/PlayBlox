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
  Gamepad2,
  ImageOff,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Star,
  Tags,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  saveCatalogEntry,
  deleteCatalogEntry,
} from "@/app/admin/catalog-actions";
import {
  GROUP_LABELS,
  IMAGE_TYPES,
  isGame,
  listHref,
  PAGE_SIZE,
  RESOURCE_PATHS,
  slugify,
  UPLOAD_MAX_BYTES,
  type CatalogEntry,
  type ListFilter,
  type MutationResult,
  type Resource,
} from "@/lib/admin/catalog-input";

type Item = CatalogEntry;
type ModalMode = { type: "create" } | { type: "edit" | "delete"; row: Item };
const labelFor = (resource: Resource) =>
  resource === "games" ? "game" : "kategori";
const countText = (value: number) =>
  new Intl.NumberFormat("id-ID").format(value);

function Artwork({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      loading="lazy"
      decoding="async"
    />
  ) : (
    <ImageOff size={23} strokeWidth={1.6} aria-hidden="true" />
  );
}

function Editor({
  resource,
  mode,
  onClose,
  onSaved,
}: {
  resource: Resource;
  mode: ModalMode;
  onClose: () => void;
  onSaved: (result: MutationResult) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const row = mode.type !== "create" ? mode.row : undefined;
  const game = row && isGame(row) ? row : undefined;
  const category = row && !isGame(row) ? row : undefined;
  const [name, setName] = useState(row?.name ?? "");
  const [slug, setSlug] = useState(row?.slug ?? "");
  const [customSlug, setCustomSlug] = useState(Boolean(row));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [removeArtwork, setRemoveArtwork] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const noun = labelFor(resource);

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

  const close = () => {
    if (!pending) dialog.current?.close();
  };
  function chooseFile(selected: File | undefined) {
    if (!selected) return;
    if (
      !IMAGE_TYPES.includes(selected.type) ||
      selected.size > UPLOAD_MAX_BYTES ||
      selected.size === 0
    ) {
      setError("Gunakan gambar PNG, JPG, WebP, AVIF atau GIF maksimal 4 MiB.");
      if (fileInput.current) fileInput.current.value = "";
      setFile(null);
      return;
    }
    setFile(selected);
    setRemoveArtwork(false);
    setError(null);
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    if (file && mode.type !== "delete") data.set("artwork", file, file.name);
    setError(null);
    startTransition(async () => {
      try {
        const result =
          mode.type === "delete"
            ? await deleteCatalogEntry(resource, data)
            : await saveCatalogEntry(resource, data);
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
  const artwork = preview || (!removeArtwork ? game?.artwork : "");
  return (
    <dialog
      ref={dialog}
      className="ad-editor-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      onClick={(event) => {
        if (event.target === dialog.current && !pending) close();
      }}
    >
      <div
        className={
          "ad-editor-card" + (mode.type === "delete" ? " ad-delete-card" : "")
        }
      >
        <div className="ad-editor-head">
          <div className="ad-editor-title">
            <span
              className={
                "ad-editor-icon" +
                (mode.type === "delete" ? " ad-danger-icon" : "")
              }
            >
              {mode.type === "delete" ? (
                <Trash2 size={21} />
              ) : resource === "games" ? (
                <Gamepad2 size={22} />
              ) : (
                <Tags size={21} />
              )}
            </span>
            <div>
              <h2 id={titleId}>
                {mode.type === "create"
                  ? "Tambah " + noun
                  : mode.type === "edit"
                    ? "Edit " + noun
                    : "Hapus " + noun}
              </h2>
              <p>
                {mode.type === "delete"
                  ? "Tindakan ini tidak dapat dibatalkan."
                  : "Lengkapi informasi katalog di bawah."}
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
        </div>
        <form onSubmit={submit} className="ad-editor-form">
          <input type="hidden" name="id" value={row?.id ?? ""} />
          <input
            type="hidden"
            name="updated_at"
            value={row?.updated_at ?? ""}
          />
          <div className="ad-editor-body">
            {mode.type === "delete" ? (
              <div className="ad-delete-copy">
                <p>
                  Hapus <strong>{row?.name}</strong> dari katalog?
                </p>
                <p className="ad-secondary">
                  Data yang masih dipakai produk atau banner tidak dapat
                  dihapus. Kamu bisa mengubahnya menjadi draft dahulu.
                </p>
                {resource === "games" && (
                  <p className="ad-secondary">
                    File artwork tetap tersimpan di Storage.
                  </p>
                )}
              </div>
            ) : (
              <>
                {resource === "games" && (
                  <div className="ad-artwork-zone">
                    <div className="ad-artwork-preview">
                      <Artwork src={artwork} name="Preview artwork game" />
                    </div>
                    <div className="ad-artwork-info">
                      <h3>Thumbnail game</h3>
                      <p>
                        PNG, JPG, WebP, AVIF atau GIF · maks. 4 MiB. Dikompresi
                        sebagai WebP.
                      </p>
                      <div className="ad-artwork-actions">
                        <label className="ad-outline ad-upload-button">
                          <UploadCloud size={17} />{" "}
                          {file ? "Ganti gambar" : "Pilih gambar"}
                          <input
                            ref={fileInput}
                            type="file"
                            name="artwork"
                            accept={IMAGE_TYPES.join(",")}
                            onChange={(event) =>
                              chooseFile(event.currentTarget.files?.[0])
                            }
                            disabled={pending}
                          />
                        </label>
                        {(file || (game?.art_path && !removeArtwork)) && (
                          <button
                            type="button"
                            className="ad-text-link ad-danger-link"
                            disabled={pending}
                            onClick={() => {
                              setFile(null);
                              setRemoveArtwork(true);
                              if (fileInput.current)
                                fileInput.current.value = "";
                            }}
                          >
                            Hapus gambar
                          </button>
                        )}
                      </div>
                      {file && (
                        <small className="ad-file-name">{file.name}</small>
                      )}
                      {removeArtwork && game?.art_path && (
                        <small className="ad-file-name">
                          Artwork akan dilepas setelah disimpan.
                        </small>
                      )}
                      {removeArtwork && (
                        <input name="remove_artwork" type="hidden" value="on" />
                      )}
                    </div>
                  </div>
                )}
                <div className="ad-form-grid">
                  <label className="ad-form-control ad-identity-field">
                    <span>
                      Nama {noun} <b>*</b>
                    </span>
                    <input
                      name="name"
                      required
                      autoFocus
                      maxLength={resource === "games" ? 120 : 80}
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        if (!customSlug) setSlug(slugify(event.target.value));
                      }}
                      placeholder={
                        resource === "games"
                          ? "Nama game Roblox"
                          : "Nama kategori"
                      }
                    />
                  </label>
                  <label className="ad-form-control ad-identity-field">
                    <span>
                      Slug <small>(URL)</small>
                    </span>
                    <div className="ad-slug-field">
                      <span>
                        {resource === "games" ? "/games/" : "?category="}
                      </span>
                      <input
                        name="slug"
                        value={slug}
                        maxLength={120}
                        onChange={(event) => {
                          setCustomSlug(true);
                          setSlug(event.target.value);
                        }}
                        placeholder={slugify(name) || "slug-otomatis"}
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      />
                    </div>
                    <small>
                      Terisi otomatis dari nama. Mengubah slug akan mengubah
                      tautan katalog.
                    </small>
                  </label>
                  {resource === "games" ? (
                    <>
                      <label className="ad-form-control ad-full-field">
                        <span>
                          Genre <b>*</b>
                        </span>
                        <input
                          name="genre"
                          required
                          maxLength={60}
                          defaultValue={game?.genre ?? ""}
                          placeholder="Contoh: Adventure, Simulator"
                        />
                      </label>
                      <label className="ad-form-control ad-full-field">
                        <span>
                          Deskripsi <b>*</b>
                        </span>
                        <textarea
                          name="description"
                          required
                          maxLength={2000}
                          rows={3}
                          defaultValue={game?.description ?? ""}
                          placeholder="Deskripsikan game secara singkat."
                        />
                      </label>
                    </>
                  ) : (
                    <label className="ad-form-control ad-full-field">
                      <span>
                        Kelompok kategori <b>*</b>
                      </span>
                      <select
                        name="group"
                        defaultValue={category?.storefront_group ?? "gamepass"}
                      >
                        {Object.entries(GROUP_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <small>Kelompok menentukan jenis produk terkait.</small>
                    </label>
                  )}
                  <label className="ad-form-control">
                    <span>Status publikasi</span>
                    <select
                      name="status"
                      defaultValue={row?.is_published ? "published" : "draft"}
                    >
                      <option value="draft">Draft — tersembunyi</option>
                      <option value="published">Published — tampil</option>
                    </select>
                  </label>
                  <label className="ad-form-control">
                    <span>Urutan tampilan</span>
                    <input
                      type="number"
                      name="sort_order"
                      required
                      min={0}
                      max={2147483647}
                      step={1}
                      defaultValue={row?.sort_order ?? 0}
                    />
                    <small>Angka terkecil tampil lebih dahulu.</small>
                  </label>
                  {resource === "games" && (
                    <label className="ad-form-control ad-full-field">
                      <span>
                        <Star size={16} /> Prioritas featured
                      </span>
                      <input
                        type="number"
                        name="featured_rank"
                        min={0}
                        max={2147483647}
                        step={1}
                        defaultValue={game?.featured_rank ?? ""}
                        placeholder="Kosongkan bila bukan featured"
                      />
                      <small>
                        Posisi unik untuk Game Pilihan. Angka 0 adalah prioritas
                        tertinggi; draft tetap tersembunyi.
                      </small>
                    </label>
                  )}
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
          <div className="ad-editor-foot">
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
              disabled={pending}
              className={
                mode.type === "delete" ? "ad-danger-button" : "ad-primary"
              }
            >
              {pending ? (
                <>
                  <LoaderCircle size={17} className="ad-spin" />{" "}
                  {mode.type === "delete" ? "Menghapus..." : "Menyimpan..."}
                </>
              ) : mode.type === "delete" ? (
                <>
                  <Trash2 size={17} /> Hapus {noun}
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} /> Simpan {noun}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

export function CatalogManager({
  resource,
  filter,
  rows,
  count,
  unavailable,
}: {
  resource: Resource;
  filter: ListFilter;
  rows: Item[];
  count: number;
  unavailable: boolean;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode | null>(null);
  const [notice, setNotice] = useState<MutationResult | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const noun = labelFor(resource);
  const Icon = resource === "games" ? Gamepad2 : Tags;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const filtered = Boolean(
    filter.q || filter.status !== "all" || filter.group !== "all",
  );
  const first = count ? (filter.page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(filter.page * PAGE_SIZE, count);
  const resultSaved = (result: MutationResult) => {
    setNotice(result);
    startRefresh(() => router.refresh());
  };
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <>
      <div className="ad-page-heading ad-catalog-heading">
        <div>
          <h1>{resource === "games" ? "Kelola games" : "Kelola kategori"}</h1>
          <p>
            {resource === "games"
              ? "Atur koleksi game Roblox yang tersedia di storefront."
              : "Organisasikan gamepass, item, dan paket Robux dalam katalog."}
          </p>
        </div>
        <button
          className="ad-primary"
          disabled={unavailable || refreshing}
          onClick={() => setModal({ type: "create" })}
        >
          <Plus size={19} /> Tambah {noun}
        </button>
      </div>
      <section className="ad-panel ad-catalog-panel">
        <div className="ad-catalog-panel-head">
          <div className="ad-catalog-panel-title">
            <span className="ad-editor-icon">
              <Icon size={21} />
            </span>
            <div>
              <h2>Daftar {noun}</h2>
              <p>
                {unavailable
                  ? "Data belum tersedia"
                  : `${countText(count)} ${noun} ${filtered ? "ditemukan" : "dalam katalog"}`}
              </p>
            </div>
          </div>
          <Link
            className="ad-text-link ad-catalog-store"
            href={resource === "games" ? "/games" : "/"}
            prefetch={false}
          >
            Lihat storefront <ArrowUpRight size={16} />
          </Link>
        </div>
        <form
          className="ad-filter-bar"
          action={RESOURCE_PATHS[resource]}
          method="get"
          key={listHref(resource, filter, filter.page)}
        >
          <label className="ad-search-input">
            <Search size={18} aria-hidden="true" />
            <input
              name="q"
              defaultValue={filter.q}
              maxLength={80}
              placeholder={"Cari nama " + noun + "..."}
              aria-label={"Cari nama " + noun}
            />
          </label>
          <label className="ad-filter-select">
            <span className="ad-sr-only">Status</span>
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
          {resource === "categories" && (
            <label className="ad-filter-select">
              <span className="ad-sr-only">Kelompok</span>
              <select
                aria-label="Filter kelompok"
                name="group"
                defaultValue={filter.group}
              >
                <option value="all">Semua kelompok</option>
                {Object.entries(GROUP_LABELS).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="ad-outline">
            <Search size={17} /> Filter
          </button>
          {filtered && (
            <Link className="ad-text-link" href={RESOURCE_PATHS[resource]}>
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
            <p>Periksa koneksi database dan migration V1.3B.</p>
            <a
              href={listHref(resource, filter, filter.page)}
              className="ad-outline"
            >
              Muat ulang
            </a>
          </div>
        ) : !rows.length ? (
          <div className="ad-catalog-empty">
            <span className="ad-empty-icon">
              <Icon size={33} strokeWidth={1.6} />
            </span>
            <h3>{filtered ? "Tidak ada hasil" : `Belum ada ${noun}`}</h3>
            <p>
              {filtered
                ? "Coba kata kunci atau filter yang berbeda."
                : `Tambahkan ${noun} pertama untuk memulai katalog PLAYBLOX.`}
            </p>
            {filtered ? (
              <Link className="ad-outline" href={RESOURCE_PATHS[resource]}>
                Reset filter
              </Link>
            ) : (
              <button
                className="ad-primary"
                disabled={refreshing}
                onClick={() => setModal({ type: "create" })}
              >
                <Plus size={18} /> Tambah {noun}
              </button>
            )}
          </div>
        ) : (
          <div className="ad-catalog-table-wrap" aria-busy={refreshing}>
            <table className="ad-catalog-table">
              <thead>
                <tr>
                  <th>{resource === "games" ? "Game" : "Kategori"}</th>
                  <th className="ad-col-detail">
                    {resource === "games" ? "Genre" : "Kelompok"}
                  </th>
                  <th>Status</th>
                  <th className="ad-col-order">Urutan</th>
                  {resource === "games" && (
                    <th className="ad-col-order">Featured</th>
                  )}
                  <th className="ad-row-actions-title">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="ad-catalog-name">
                        <span className="ad-table-art">
                          {isGame(row) ? (
                            <Artwork src={row.artwork} name={row.name} />
                          ) : (
                            <Tags size={21} />
                          )}
                        </span>
                        <div>
                          <strong>{row.name}</strong>
                          <small>{row.slug}</small>
                          <small className="ad-mobile-detail">
                            {isGame(row)
                              ? row.genre
                              : GROUP_LABELS[row.storefront_group]}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td className="ad-col-detail">
                      {isGame(row)
                        ? row.genre
                        : GROUP_LABELS[row.storefront_group]}
                    </td>
                    <td>
                      <span
                        className={
                          "ad-status-badge " +
                          (row.is_published ? "published" : "draft")
                        }
                      >
                        <i />
                        {row.is_published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="ad-col-order ad-number">{row.sort_order}</td>
                    {resource === "games" && (
                      <td className="ad-col-order">
                        {isGame(row) && row.featured_rank !== null ? (
                          <span className="ad-featured">
                            <Star size={15} /> {row.featured_rank}
                          </span>
                        ) : (
                          <span className="ad-muted">—</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div className="ad-row-actions">
                        <button
                          type="button"
                          title="Edit"
                          aria-label={"Edit " + row.name}
                          className="ad-icon-button"
                          disabled={refreshing}
                          onClick={() => setModal({ type: "edit", row })}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          title="Hapus"
                          aria-label={"Hapus " + row.name}
                          className="ad-icon-button ad-row-delete"
                          disabled={refreshing}
                          onClick={() => setModal({ type: "delete", row })}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!unavailable && count > 0 && (
          <div className="ad-pagination">
            <span>
              Menampilkan {countText(first)}–{countText(last)} dari{" "}
              {countText(count)}
            </span>
            <div>
              <Link
                aria-label="Halaman sebelumnya"
                aria-disabled={filter.page <= 1}
                className={
                  "ad-icon-button " +
                  (filter.page <= 1 ? "ad-page-disabled" : "")
                }
                href={listHref(resource, filter, Math.max(1, filter.page - 1))}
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
                href={listHref(
                  resource,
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
        <div
          className={"ad-catalog-toast " + (!notice.ok ? "ad-toast-error" : "")}
          role="status"
        >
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
      {modal && (
        <Editor
          resource={resource}
          mode={modal}
          onClose={() => setModal(null)}
          onSaved={resultSaved}
        />
      )}
    </>
  );
}
