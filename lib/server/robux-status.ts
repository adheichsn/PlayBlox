import "server-only";
import { cache } from "react";
import { getCatalogMode } from "./catalog";
import { getConfig } from "./catalog-fetch";
import { parseRobuxStatus } from "../robux-preview";
export const readRobuxStatus = cache(async () => {
  if (getCatalogMode() !== "supabase") return null;
  try {
    const { origin, key } = getConfig(process.env);
    const res = await fetch(
      origin + "/rest/v1/rpc/playblox_robux_public_status",
      {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) return null;
    return parseRobuxStatus(await res.json());
  } catch {
    return null;
  }
});
