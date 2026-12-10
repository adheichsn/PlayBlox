export type Game = {
  slug: string;
  name: string;
  tag: string;
  description: string;
  art: string;
};
export type Product = {
  id: string;
  game: string;
  name: string;
  category: string;
  price: number;
  art: string;
  description: string;
};
export const games: Game[] = [
  {
    slug: "blox-fruits",
    name: "Blox Fruits",
    tag: "Adventure",
    description: "Jelajahi dunia petualangan dan koleksi gamepass pilihan.",
    art: "/art/games/blox-fruits.webp",
  },
  {
    slug: "cdid",
    name: "Car Driving Indonesia",
    tag: "Driving",
    description: "Pilihan produk untuk pengalaman berkendara di CDID.",
    art: "/art/games/cdid.webp",
  },
  {
    slug: "fish-it",
    name: "Fish It!",
    tag: "Fishing",
    description:
      "Gamepass, crate, dan perlengkapan untuk petualangan memancingmu.",
    art: "/art/games/fish-it.webp",
  },
  {
    slug: "the-forge",
    name: "The Forge",
    tag: "Adventure",
    description:
      "Jelajahi katalog produk untuk petualangan crafting dan mining.",
    art: "/art/games/the-forge.webp",
  },
  {
    slug: "evade",
    name: "Evade",
    tag: "Survival",
    description: "Temukan pilihan produk untuk bermain bersama teman.",
    art: "/art/games/evade.webp",
  },
  {
    slug: "fisch",
    name: "Fisch",
    tag: "Fishing",
    description: "Katalog produk untuk perjalanan memancing di Fisch.",
    art: "/art/games/fisch.webp",
  },
  {
    slug: "brookhaven",
    name: "Brookhaven RP",
    tag: "Roleplay",
    description: "Temukan produk untuk pengalaman roleplay.",
    art: "/art/games/brookhaven.webp",
  },
];
const fish = [
  ["vip", "VIP Pack", "Gamepass", 44000, "crown"],
  ["small-luck", "Small Luck", "Gamepass", 5000, "clover"],
  ["advanced-luck", "Advanced Luck", "Gamepass", 54000, "spark"],
  ["more-mutation", "More Mutation", "Gamepass", 29000, "mutation"],
  ["double-xp", "Double XP", "Gamepass", 19000, "bolt"],
  ["mini-hoverboat", "Mini Hoverboat", "Gamepass", 22000, "boat"],
  ["extra-luck", "Extra Luck", "Gamepass", 24000, "clover"],
  ["sell-anywhere", "Sell Anywhere", "Gamepass", 31000, "coins"],
  ["exalted-crate", "Exalted Crate x1", "Crate", 25000, "crate"],
  ["exalted-crate-5", "Exalted Crate x5", "Crate", 124000, "crate"],
  ["boost-2", "X2 Server Boost", "Boost", 10000, "boost"],
  ["boost-8", "X8 Server Boost", "Boost", 125000, "boost"],
] as const;
const others = [
  ["blox-fruits", "fruit-storage", "Fruit Storage", "Gamepass", 42000, "crate"],
  ["blox-fruits", "double-mastery", "2x Mastery", "Gamepass", 55000, "bolt"],
  ["blox-fruits", "fast-boats", "Fast Boats", "Gamepass", 39000, "boat"],
  ["cdid", "vip", "VIP", "Gamepass", 35000, "crown"],
  ["cdid", "extra-slot", "Extra Slot", "Gamepass", 15000, "crate"],
  ["the-forge", "supporter", "Supporter Pack", "Gamepass", 45000, "spark"],
  ["the-forge", "boost", "Boost Pack", "Boost", 22000, "boost"],
  ["evade", "vip", "VIP", "Gamepass", 30000, "crown"],
  ["fisch", "luck", "Luck Boost", "Boost", 18000, "clover"],
  ["brookhaven", "premium", "Premium", "Gamepass", 42000, "crown"],
] as const;
export const products: Product[] = [
  ...fish.map(([id, name, category, price]) => ({
    id: "fish-it-" + id,
    game: "fish-it",
    name,
    category,
    price,
    art: `/art/gamepass/fish-it/${id}.webp`,
    description: `${name} adalah pilihan produk digital dalam katalog Fish It!. Ketersediaan dan harga akhir akan dikonfirmasi sebelum layanan aktif.`,
  })),
  ...others.map(([game, id, name, category, price]) => ({
    id: game + "-" + id,
    game,
    name,
    category,
    price,
    art: `/art/gamepass/${game}/${id}.webp`,
    description:
      "Produk digital dalam katalog game ini. Ketersediaan dan harga akhir akan dikonfirmasi sebelum layanan aktif.",
  })),
];
export const money = (n: number) => "Rp" + n.toLocaleString("id-ID");
export const gameBySlug = (slug: string) => games.find((g) => g.slug === slug);
export const robuxPackages = [
  100, 200, 300, 400, 500, 600, 800, 1000, 1700, 2000, 3000, 5000,
];
export const robuxPrice = (amount: number, method: string) =>
  amount * (method === "voucher" ? 150 : method === "hemat" ? 125 : 135);

// Resolve old persisted cart artwork without touching quantities or prices.
export function cartArt(line: { id: string; art: string }) {
  const id = line.id.split("@")[0];
  return (
    products.find((p) => p.id === id)?.art ??
    (id.startsWith("robux-") ? "/art/robux/robux.webp" : line.art)
  );
}
