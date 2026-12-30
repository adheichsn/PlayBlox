export type PaymentStatus =
  | "pending"
  | "paid_test"
  | "failed_test"
  | "cancelled_test"
  | "expired";
export type SandboxEventType = "success" | "failure" | "cancel";
export type SandboxEventResult =
  | "applied"
  | "ignored_amount"
  | "ignored_terminal"
  | "ignored_expired";
export type SandboxPayment = {
  id: string;
  reference: string;
  amount_idr: number;
  currency: "IDR";
  provider: "internal_test";
  method: "qris_simulation";
  status: PaymentStatus;
  created_at: string;
  expires_at: string;
  updated_at: string;
};
export type SandboxOwnerPayment = SandboxPayment & {
  invoice: string;
  mode: "guest" | "account";
};
export type SandboxEvent = {
  event_id: string;
  reference: string;
  event_type: SandboxEventType;
  amount_idr: number;
  result: SandboxEventResult;
  from_state: PaymentStatus;
  to_state: PaymentStatus;
  created_at: string;
};
export type SandboxSnapshot = {
  counts: Record<PaymentStatus | "total", number>;
  payments: SandboxOwnerPayment[];
  events: SandboxEvent[];
};
export type SandboxEventInput = {
  payment: string;
  event: string;
  amount: number;
  type: SandboxEventType;
};
export type SandboxEventReply = {
  result: SandboxEventResult;
  replay: boolean;
  payment: SandboxPayment;
};
export const paymentLabels: Record<PaymentStatus, string> = {
  pending: "Menunggu simulasi",
  paid_test: "Berhasil (uji)",
  failed_test: "Gagal (uji)",
  cancelled_test: "Dibatalkan (uji)",
  expired: "Kedaluwarsa",
};
export const eventLabels: Record<SandboxEventType, string> = {
  success: "Pembayaran berhasil",
  failure: "Pembayaran gagal",
  cancel: "Pembayaran dibatalkan",
};
export const resultLabels: Record<SandboxEventResult, string> = {
  applied: "Diterapkan",
  ignored_amount: "Nominal tidak cocok",
  ignored_terminal: "Status sudah final",
  ignored_expired: "Lewat batas waktu",
};
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function parseSandboxEvent(raw: unknown): SandboxEventInput | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (
    typeof v.payment !== "string" ||
    !uuid.test(v.payment) ||
    typeof v.event !== "string" ||
    !uuid.test(v.event) ||
    typeof v.amount !== "number" ||
    !Number.isSafeInteger(v.amount) ||
    v.amount < 1 ||
    v.amount > 10_000_000_000_000 ||
    (v.type !== "success" && v.type !== "failure" && v.type !== "cancel")
  )
    return null;
  return { payment: v.payment, event: v.event, amount: v.amount, type: v.type };
}
