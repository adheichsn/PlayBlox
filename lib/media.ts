export const ART_BUCKET = "playblox-art";
export const ART_PREFIX = "/storage/v1/object/public/" + ART_BUCKET + "/";
export const ART_MAX_BYTES = 5 * 1024 * 1024;

export function projectHost(raw: string | undefined): string | null {
  try {
    const u = new URL((raw ?? "").trim());
    return u.protocol === "https:" &&
      /^[a-z0-9]{1,63}\.supabase\.co$/.test(u.hostname) &&
      !u.port &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
      ? u.hostname
      : null;
  } catch {
    return null;
  }
}

const imagePath =
  /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:webp|png|jpe?g|avif|gif)$/i;
function safePath(path: string) {
  return path.length <= 512 && !path.includes("..") && imagePath.test(path);
}

export function resolveArt(
  row: { art_source: string; art_path: string | null },
  origin?: string,
): string {
  const path = row.art_path;
  if (!path) return "";
  if (row.art_source === "local") {
    const local = path.replace(/^\//, "");
    return local.startsWith("art/") && safePath(local) ? "/" + local : "";
  }
  const host = projectHost(origin);
  // Only object paths from our dedicated bucket, not URLs supplied in rows.
  if (row.art_source !== "storage" || !host || !safePath(path)) return "";
  return "https://" + host + ART_PREFIX + path;
}
