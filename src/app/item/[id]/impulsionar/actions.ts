"use server";

import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getTenant } from "@/lib/tenant";
import { getOrigin } from "@/lib/origin";
import { createPixPayment, paymentsEnabled } from "@/lib/mercadopago";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BoostState = { error?: string };

/** Gera (ou reaproveita) a cobrança Pix do destaque. O preço vem sempre da cidade, nunca do formulário. */
export async function startBoost(_prev: BoostState, formData: FormData): Promise<BoostState> {
  const itemId = String(formData.get("itemId") ?? "");
  if (!UUID.test(itemId)) return { error: "Item inválido." };
  if (!paymentsEnabled()) return { error: "O impulsionamento ainda não está disponível." };

  const tenant = await getTenant();
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!tenant || !auth.user?.email) return { error: "Entre na sua conta para continuar." };

  const { data: item } = await supabase.from("items").select("id,title,status")
    .eq("id", itemId).eq("tenant_id", tenant.id).eq("user_id", auth.user.id).maybeSingle();
  if (!item || item.status !== "active") return { error: "Só é possível impulsionar suas ocorrências ativas." };

  const { data: existing } = await supabase.from("boosts").select("id")
    .eq("item_id", itemId).eq("status", "pending").gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existing) redirect(`/item/${itemId}/impulsionar`);

  const amount = tenant.boost_price_cents ?? 500;
  const boostId = randomUUID();
  const origin = await getOrigin();
  try {
    const pay = await createPixPayment({
      boostId, amountCents: amount, payerEmail: auth.user.email,
      description: `Destaque 72h - ${item.title}`,
      notificationUrl: origin.startsWith("https://") ? `${origin}/api/webhooks/mercadopago` : undefined,
    });
    if (!pay.copyPaste) return { error: "Não foi possível gerar o código Pix. Tente novamente." };
    const { error } = await supabase.from("boosts").insert({
      id: boostId, tenant_id: tenant.id, item_id: itemId, user_id: auth.user.id, amount_cents: amount,
      provider_payment_id: pay.id, pix_copy_paste: pay.copyPaste, pix_qr_base64: pay.qrBase64,
      expires_at: pay.expiresAt ?? new Date(Date.now() + 30 * 60_000).toISOString(),
    });
    if (error) return { error: "Não foi possível registrar o pagamento. Tente novamente." };
  } catch {
    return { error: "O provedor de pagamento não respondeu. Tente novamente em instantes." };
  }
  redirect(`/item/${itemId}/impulsionar`);
}
