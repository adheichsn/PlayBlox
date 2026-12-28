export type CatalogKind = "game_item" | "robux";
export type StorefrontGroup = "gamepass" | "items" | "robux";
export type ArtSource = "local" | "storage";
export type Availability = "preview" | "available" | "unavailable";
export type RecipientType = "username" | "voucher";
export type BannerTarget = "game" | "robux";

type BaseRow = {
  id: string;
  created_at: string;
  updated_at: string;
  is_published: boolean;
  sort_order: number;
};

type Artwork = {
  art_source: ArtSource;
  art_path: string | null;
};

type Schedule = {
  starts_at: string | null;
  ends_at: string | null;
};

export type GameRow = BaseRow &
  Artwork & {
    slug: string;
    name: string;
    genre: string;
    description: string;
    featured_rank: number | null;
  };

export type CategoryRow = BaseRow & {
  slug: string;
  name: string;
  kind: CatalogKind;
  storefront_group: StorefrontGroup;
};

export type RobuxMethodRow = BaseRow & {
  code: string;
  name: string;
  description: string;
  recipient_type: RecipientType;
  sla_min_days: number | null;
  sla_max_days: number | null;
} & (
    | {
        custom_amount_enabled: false;
        custom_min_amount: null;
        custom_max_amount: null;
        custom_step: null;
        custom_unit_price_idr: null;
      }
    | {
        custom_amount_enabled: true;
        custom_min_amount: number;
        custom_max_amount: number;
        custom_step: number;
        custom_unit_price_idr: number;
      }
  );

type ProductBase = BaseRow &
  Artwork & {
    slug: string;
    category_id: string;
    name: string;
    description: string;
    price_idr: number;
    compare_at_price_idr?: number | null;
    stock_quantity?: number | null;
    is_featured?: boolean;
    availability: Availability;
  };

export type ProductRow = ProductBase &
  (
    | {
        kind: "game_item";
        game_id: string;
        robux_method_id: null;
        robux_amount: null;
      }
    | {
        kind: "robux";
        game_id: null;
        robux_method_id: string;
        robux_amount: number;
      }
  );

export type BannerRow = BaseRow &
  Artwork &
  Schedule & {
    slug: string;
    label: string;
    title: string;
    description: string;
    cta: string;
    background_color: string;
  } & (
    | { target_type: "game"; game_id: string }
    | { target_type: "robux"; game_id: null }
  );

export type AnnouncementRow = BaseRow &
  Schedule & {
    slug: string;
    message: string;
  };

export const catalogTables = [
  "playblox_games",
  "playblox_catalog_categories",
  "playblox_robux_methods",
  "playblox_products",
  "playblox_homepage_banners",
  "playblox_announcements",
] as const;

export type CatalogTable = (typeof catalogTables)[number];

export type CatalogRows = {
  playblox_games: GameRow;
  playblox_catalog_categories: CategoryRow;
  playblox_robux_methods: RobuxMethodRow;
  playblox_products: ProductRow;
  playblox_homepage_banners: BannerRow;
  playblox_announcements: AnnouncementRow;
};
