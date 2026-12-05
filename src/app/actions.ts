"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { getTenant } from "@/lib/tenant";
import { REPORT_REASONS, type ReportReason } from "@/lib/rules";

export type FormState = { error?: string; ok?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function signOut() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}

export async function createClaim(_prev: FormState, formData: FormData): Promise<FormState> {
  const itemId = String(formData.get("itemId") ?? "");
  const answer = String(formData.get("answer") ?? "").trim();
  const contact = String(formData.get("contact") ?? "").trim();
  if (!UUID.test(itemId)) return { error: "Item inválido." };
  if (contact.length < 5 || contact.length > 200) return { error: "Informe um contato válido (telefone ou e-mail)." };
  if (answer.length > 500) return { error: "Resposta muito longa." };

  const tenant = await getTenant();
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!tenant || !auth.user) return { error: "Entre na sua conta para continuar." };

  const { error } = await supabase.from("claims").insert({
    item_id: itemId,
    tenant_id: tenant.id,
    claimant_user_id: auth.user.id,
    verification_answer: answer || null,
    contact_info: contact,
  });
  if (error) {
    if (error.code === "23505") return { error: "Você já enviou uma solicitação para este item." };
    if (error.code === "42501") return { error: "Não foi possível solicitar: o item não está disponível, é seu, ou sua conta é de outra cidade." };
    return { error: "Não foi possível enviar. Tente novamente." };
  }
  revalidatePath(`/item/${itemId}`);
  return { ok: true };
}

export async function decideClaim(formData: FormData) {
  const claimId = String(formData.get("claimId") ?? "");
  const itemId = String(formData.get("itemId") ?? "");
  const decision = formData.get("decision") === "approve" ? "approved" : "rejected";
  const message = String(formData.get("message") ?? "").trim().slice(0, 500) || null;
  if (!UUID.test(claimId) || !UUID.test(itemId)) return;

  const supabase = await createServerSupabase();
  const { data: updated } = await supabase
    .from("claims")
    .update({ status: decision, owner_message: message })
    .eq("id", claimId)
    .eq("item_id", itemId)
    .select("id");
  if (updated?.length && decision === "approved") {
    await supabase.from("items").update({ status: "claimed" }).eq("id", itemId);
  }
  revalidatePath(`/item/${itemId}`);
}

export async function resolveItem(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  if (!UUID.test(itemId)) return;
  const supabase = await createServerSupabase();
  await supabase.from("items").update({ status: "resolved" }).eq("id", itemId);
  revalidatePath("/");
  redirect("/minhas");
}

export async function acceptTerms(formData: FormData) {
  if (formData.get("accept") !== "on") return;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("users").update({ terms_accepted_at: new Date().toISOString() }).eq("id", auth.user.id);
  revalidatePath("/", "layout");
}

export async function createReport(_prev: FormState, formData: FormData): Promise<FormState> {
  const itemId = String(formData.get("itemId") ?? "");
  const reason = String(formData.get("reason") ?? "") as ReportReason;
  const details = String(formData.get("details") ?? "").trim().slice(0, 500);
  if (!UUID.test(itemId) || !(reason in REPORT_REASONS)) return { error: "Escolha um motivo." };

  const tenant = await getTenant();
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!tenant || !auth.user) return { error: "Entre na sua conta para denunciar." };

  const { error } = await supabase.from("reports").insert({
    tenant_id: tenant.id, item_id: itemId, reporter_user_id: auth.user.id, reason, details: details || null,
  });
  if (error) {
    if (error.code === "23505") return { error: "Você já denunciou este item." };
    if (error.code === "42501") return { error: "Não foi possível denunciar. Aceite os termos de uso e verifique se sua conta está ativa." };
    return { error: "Não foi possível enviar a denúncia. Tente novamente." };
  }
  return { ok: true };
}
