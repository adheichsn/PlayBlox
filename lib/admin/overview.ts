export const overviewKeys = [
  "games",
  "categories",
  "methods",
  "gameItems",
  "robuxPackages",
  "banners",
  "announcements",
] as const;
export type OverviewKey = (typeof overviewKeys)[number];
export type Count = { total: number; published: number };
export type Overview = Record<OverviewKey, Count>;

// Malformed or incomplete responses are errors, never silently replaced by 0.
export function parseOverview(raw: unknown): Overview | null {
  if (!raw || typeof raw !== "object") return null;
  const result = raw as Record<string, unknown>;
  for (const key of overviewKeys) {
    const pair = result[key] as Partial<Count> | undefined;
    if (
      !pair ||
      !Number.isSafeInteger(pair.total) ||
      !Number.isSafeInteger(pair.published) ||
      pair.total! < 0 ||
      pair.published! < 0 ||
      pair.published! > pair.total!
    )
      return null;
  }
  return Object.fromEntries(
    overviewKeys.map((key) => {
      const { total, published } = result[key] as Count;
      return [key, { total, published }];
    }),
  ) as Overview;
}
