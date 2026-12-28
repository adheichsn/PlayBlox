export type RobloxProfile = {
  id: number;
  username: string;
  displayName: string;
  avatar: string | null;
};
export const validUsername = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_]{3,20}$/.test(v);
function avatarUrl(v: unknown) {
  if (typeof v !== "string" || v.length > 512) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" &&
      u.hostname.endsWith(".rbxcdn.com") &&
      !u.username &&
      !u.password &&
      !u.port
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export async function lookupRobloxProfile(
  username: string,
  fetcher: typeof fetch = fetch,
): Promise<RobloxProfile | null> {
  if (!validUsername(username)) throw new Error("INVALID_USERNAME");
  const options = {
    cache: "no-store" as const,
    redirect: "error" as const,
    signal: AbortSignal.timeout(4500),
  };
  const res = await fetcher("https://users.roblox.com/v1/usernames/users", {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
  });
  if (!res.ok) throw new Error("LOOKUP_UNAVAILABLE");
  const value = await res.json();
  if (!Array.isArray(value?.data)) throw new Error("LOOKUP_RESPONSE");
  const row = value.data.find(
    (r: Record<string, unknown>) =>
      typeof r?.name === "string" &&
      r.name.toLowerCase() === username.toLowerCase(),
  );
  if (!row) return null;
  if (
    !Number.isSafeInteger(row.id) ||
    row.id <= 0 ||
    !validUsername(row.name) ||
    typeof row.displayName !== "string" ||
    row.displayName.length > 100
  )
    throw new Error("LOOKUP_RESPONSE");
  let avatar: string | null = null;
  try {
    const u = new URL("https://thumbnails.roblox.com/v1/users/avatar-headshot");
    u.searchParams.set("userIds", String(row.id));
    u.searchParams.set("size", "150x150");
    u.searchParams.set("format", "Png");
    u.searchParams.set("isCircular", "false");
    const thumb = await fetcher(u, {
      ...options,
      signal: AbortSignal.timeout(2000),
    });
    if (thumb.ok) {
      const data = await thumb.json();
      const t = Array.isArray(data?.data)
        ? data.data.find(
            (x: Record<string, unknown>) =>
              x?.targetId === row.id && x.state === "Completed",
          )
        : null;
      avatar = avatarUrl(t?.imageUrl);
    }
  } catch {
    /* avatar optional */
  }
  return {
    id: row.id,
    username: row.name,
    displayName: row.displayName,
    avatar,
  };
}
