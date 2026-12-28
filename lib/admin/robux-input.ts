import { field, order, parseIdentity, InputError } from "./catalog-input";
const status = (f: FormData) => {
  const v = field(f, "status", 10, "Status");
  if (v !== "draft" && v !== "published")
    throw new InputError("Status tidak valid.");
  return v === "published";
};
function positive(f: FormData, k: string, label: string, max = 2147483647) {
  const n = order(f, k, label)!;
  if (n < 1 || n > max)
    throw new InputError(label + " harus antara 1 dan " + max + ".");
  return n;
}
export function methodInput(f: FormData) {
  const enabled = f.get("custom") === "on";
  const min = enabled ? positive(f, "min", "Minimum", 1000000) : null;
  const max = enabled ? positive(f, "max", "Maksimum", 1000000) : null;
  const step = enabled ? positive(f, "step", "Kelipatan", 1000000) : null;
  const rate = enabled ? positive(f, "rate", "Harga per Robux") : null;
  if (enabled && (max! < min! || step! > max! || max! * rate! > 2147483647))
    throw new InputError("Aturan nominal custom tidak valid.");
  return {
    identity: parseIdentity(f),
    values: {
      name: field(f, "name", 100, "Nama metode"),
      description: field(f, "description", 1000, "Deskripsi"),
      is_published: status(f),
      custom_amount_enabled: enabled,
      custom_min_amount: min,
      custom_max_amount: max,
      custom_step: step,
      custom_unit_price_idr: rate,
    },
  };
}
export function packageInput(f: FormData) {
  const amount = positive(f, "amount", "Jumlah Robux", 1000000);
  const category = field(f, "category_id", 36, "Kategori");
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      category,
    )
  )
    throw new InputError("Kategori tidak valid.");
  const price = positive(f, "price", "Harga");
  const availability = field(f, "availability", 15, "Ketersediaan");
  if (availability !== "preview" && availability !== "unavailable")
    throw new InputError(
      "Paket hanya boleh dalam mode pratinjau atau nonaktif.",
    );
  return {
    identity: parseIdentity(f),
    values: {
      slug: "robux-username-" + amount,
      name: field(f, "name", 140, "Nama paket"),
      description: field(f, "description", 3000, "Deskripsi"),
      category_id: category,
      robux_amount: amount,
      price_idr: price,
      compare_at_price_idr: null,
      stock_quantity: null,
      availability,
      is_published: status(f),
      sort_order: order(f, "sort_order", "Urutan")!,
    },
  };
}
export function stockInput(f: FormData) {
  const n = field(f, "delta", 11, "Perubahan stok");
  if (
    !/^-?\d+$/.test(n) ||
    !Number.isSafeInteger(Number(n)) ||
    Number(n) === 0 ||
    Math.abs(Number(n)) > 2147483647
  )
    throw new InputError("Masukkan perubahan stok bulat selain nol.");
  return { p_delta: Number(n), p_reason: field(f, "reason", 200, "Alasan") };
}
