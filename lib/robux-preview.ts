export type RobuxStatus = {
  stock: number;
  maintenance: boolean;
  mode: "preview";
};
export function parseRobuxStatus(value: unknown): RobuxStatus {
  const r = value as RobuxStatus;
  if (
    !r ||
    r.mode !== "preview" ||
    typeof r.maintenance !== "boolean" ||
    !Number.isSafeInteger(r.stock) ||
    r.stock < 0 ||
    r.stock > 2147483647
  )
    throw new Error("ROBux_STATUS");
  return { stock: r.stock, maintenance: r.maintenance, mode: "preview" };
}
export const directMethod = (m: { code: string; recipientType: string }) =>
  m.code === "username" && m.recipientType === "username";
export const formatRobux = (n: number) => n.toLocaleString("id-ID");
export const rupiah = (n: number) => "Rp" + formatRobux(n);
