"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/admin";

export type AdminState = { error?: string; ok?: boolean };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP = /^https?:\/\/\S+$/i;

const ctx = getAdminContext;

const text = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max) || null;

export async function createDropoff(_p: AdminState, f: FormData): Promise<AdminState> {
  const c = await ctx();
  if (!c) return { error: "Sem permissão." };
  const name = text(f, "business_name", 120);
  const maps = text(f, "maps_url", 500);
  if (!name) return { error: "Informe o nome do comércio." };
  if (maps && !HTTP.test(maps)) return { error: "O link do mapa deve começar com http:// ou https://." };
  const { error } = await c.supabase.from("dropoff_points").insert({
    tenant_id: c.tenant.id, business_name: name, category: text(f, "category", 60), address: text(f, "address"),
    neighborhood: text(f, "neighborhood", 80), opening_hours: text(f, "opening_hours", 120), maps_url: maps,
    is_sponsor: f.get("is_sponsor") === "on",
  });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/admin"); revalidatePath("/pontos");
  return { ok: true };
}

export async function createSponsor(_p: AdminState, f: FormData): Promise<AdminState> {
  const c = await ctx();
  if (!c) return { error: "Sem permissão." };
  const name = text(f, "company_name", 120);
  const target = text(f, "target_url", 500);
  const banner = text(f, "banner_path", 300);
  const slot = String(f.get("slot"));
  if (!name) return { error: "Informe o nome da empresa." };
  if (!["header", "feed", "footer"].includes(slot)) return { error: "Posição inválida." };
  if (target && !HTTP.test(target)) return { error: "O link de destino deve começar com http:// ou https://." };
  if (banner && !banner.startsWith(`${c.tenant.id}/`)) return { error: "Banner inválido." };
  const starts = text(f, "starts_at", 10), ends = text(f, "ends_at", 10);
  if (starts && ends && ends < starts) return { error: "O fim da vigência deve ser após o início." };
  const { error } = await c.supabase.from("sponsors").insert({
    tenant_id: c.tenant.id, company_name: name, banner_url: banner, target_url: target, slot,
    starts_at: starts ? `${starts}T00:00:00-03:00` : null, ends_at: ends ? `${ends}T23:59:59-03:00` : null,
  });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/admin");
  return { ok: true };
}

export async function toggleRow(f: FormData) {
  const c = await ctx();
  const id = String(f.get("id") ?? "");
  const table = f.get("table") === "sponsors" ? "sponsors" : "dropoff_points";
  if (!c || !UUID.test(id)) return;
  await c.supabase.from(table).update({ active: f.get("active") !== "true" }).eq("id", id).eq("tenant_id", c.tenant.id);
  revalidatePath("/admin"); revalidatePath("/pontos");
}

export async function deleteRow(f: FormData) {
  const c = await ctx();
  const id = String(f.get("id") ?? "");
  const table = f.get("table") === "sponsors" ? "sponsors" : "dropoff_points";
  if (!c || !UUID.test(id)) return;
  await c.supabase.from(table).delete().eq("id", id).eq("tenant_id", c.tenant.id);
  revalidatePath("/admin"); revalidatePath("/pontos");
}

/** Substitui a lista de bairros da cidade (um por linha). */
export async function updateNeighborhoods(_p: AdminState, f: FormData): Promise<AdminState> {
  const c = await ctx();
  if (!c) return { error: "Sem permissão." };
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of String(f.get("neighborhoods") ?? "").split(/\r?\n/)) {
    const name = raw.replace(/\s+/g, " ").trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    if (name.length > 60) return { error: `"${name.slice(0, 20)}…" passa de 60 caracteres.` };
    seen.add(name.toLowerCase());
    list.push(name);
  }
  if (list.length === 0) return { error: "Informe pelo menos um bairro." };
  if (list.length > 60) return { error: "No máximo 60 bairros." };
  const { error } = await c.supabase.rpc("update_tenant_neighborhoods", { p_tenant: c.tenant.id, p_list: list });
  if (error) return { error: "Não foi possível salvar. Tente novamente." };
  revalidatePath("/", "layout");
  return { ok: true };
}
