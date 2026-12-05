"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Decide as denúncias abertas de um item: remove o item, remove + suspende o autor, ou ignora. */
export async function resolveReport(formData: FormData) {
  const c = await getAdminContext();
  const itemId = String(formData.get("itemId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!c || !UUID.test(itemId)) return;
  const now = new Date().toISOString();

  if (decision === "dismiss") {
    await c.supabase.from("reports").update({ status: "dismissed", resolved_by: c.userId, resolved_at: now })
      .eq("item_id", itemId).eq("tenant_id", c.tenant.id).eq("status", "open");
  } else if (decision === "remove" || decision === "remove_suspend") {
    const { data: item } = await c.supabase.from("items").select("user_id").eq("id", itemId).eq("tenant_id", c.tenant.id).maybeSingle();
    if (!item) return;
    await c.supabase.from("items").update({ status: "archived" }).eq("id", itemId).eq("tenant_id", c.tenant.id);
    if (decision === "remove_suspend") {
      const reason = String(formData.get("reason") ?? "").trim().slice(0, 300) || "Violação dos Termos de Uso";
      await c.supabase.rpc("moderation_suspend_user", { p_user: item.user_id, p_reason: reason });
    }
    await c.supabase.from("reports").update({ status: "actioned", resolved_by: c.userId, resolved_at: now })
      .eq("item_id", itemId).eq("tenant_id", c.tenant.id).eq("status", "open");
  }
  revalidatePath("/admin/denuncias");
  revalidatePath("/");
}

export async function unsuspendUser(formData: FormData) {
  const c = await getAdminContext();
  const userId = String(formData.get("userId") ?? "");
  if (!c || !UUID.test(userId)) return;
  await c.supabase.rpc("moderation_unsuspend_user", { p_user: userId });
  revalidatePath("/admin/denuncias");
}
