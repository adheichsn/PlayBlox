// PLAYBLOX customer contact boundaries. Phone formatting is not ownership verification.
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 254) return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) &&
    !/[\x00-\x1f\x7f]/.test(email)
    ? email
    : null;
}

export function normalizeWhatsApp(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    value.length > 32 ||
    !/^[+0-9 ()-]+$/.test(value)
  )
    return null;
  const compact = value.replace(/[ ()-]/g, "");
  const phone = compact.startsWith("+62")
    ? compact
    : compact.startsWith("62")
      ? "+" + compact
      : compact.startsWith("08")
        ? "+62" + compact.slice(1)
        : "";
  return /^\+628[1-9][0-9]{7,10}$/.test(phone) ? phone : null;
}

export function normalizeOtp(value: unknown): string | null {
  return typeof value === "string" && /^\d{6}$/.test(value.trim())
    ? value.trim()
    : null;
}

export function parseCheckoutContact(whatsapp: unknown, email: unknown) {
  const phone = normalizeWhatsApp(whatsapp);
  const optionalEmail =
    typeof email === "string" && email.trim() === ""
      ? null
      : normalizeEmail(email);
  if (!phone) return { ok: false as const, field: "whatsapp" as const };
  if (typeof email !== "string" || (email.trim() !== "" && !optionalEmail))
    return { ok: false as const, field: "email" as const };
  return { ok: true as const, whatsapp: phone, email: optionalEmail };
}

export type CustomerContact = { whatsapp: string | null };
export function parseCustomerContact(value: unknown): CustomerContact | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const p = value as Record<string, unknown>;
  return p.whatsapp === null ||
    (typeof p.whatsapp === "string" &&
      normalizeWhatsApp(p.whatsapp) === p.whatsapp)
    ? { whatsapp: p.whatsapp }
    : null;
}
