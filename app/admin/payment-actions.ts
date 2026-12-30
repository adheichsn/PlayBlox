"use server";
import { getAdminSession } from "@/lib/admin/session";
import {
  parseSandboxEvent,
  type SandboxSnapshot,
  type SandboxEventReply,
} from "@/lib/payment-sandbox";
import type { TrialResult } from "@/lib/checkout-trial";
export async function ownerPaymentSnapshot(): Promise<
  TrialResult<SandboxSnapshot>
> {
  try {
    const session = await getAdminSession();
    if (session.status !== "admin")
      return { ok: false, message: "Akses owner diperlukan." };
    const { data, error } = await session.client.rpc(
      "playblox_payment_sandbox_owner",
    );
    if (error || !data)
      return {
        ok: false,
        message: "Periksa migration payment sandbox dan sesi owner.",
      };
    return { ok: true, value: data as SandboxSnapshot };
  } catch {
    return { ok: false, message: "Data sandbox belum tersedia." };
  }
}
export async function ownerPaymentEvent(
  raw: unknown,
): Promise<TrialResult<SandboxEventReply>> {
  const v = parseSandboxEvent(raw);
  if (!v) return { ok: false, message: "Event uji tidak valid." };
  try {
    const session = await getAdminSession();
    if (session.status !== "admin")
      return { ok: false, message: "Akses owner diperlukan." };
    const { data, error } = await session.client.rpc(
      "playblox_payment_sandbox_event",
      {
        p_payment: v.payment,
        p_event: v.event,
        p_amount: v.amount,
        p_currency: "IDR",
        p_type: v.type,
      },
    );
    if (error || !data)
      return {
        ok: false,
        message:
          "Event tidak terkonfirmasi. Muat ulang atau kirim ulang ID event yang sama.",
      };
    return { ok: true, value: data as SandboxEventReply };
  } catch {
    return {
      ok: false,
      message: "Event tidak terkonfirmasi. Coba kirim ulang ID yang sama.",
    };
  }
}
