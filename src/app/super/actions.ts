"use server";

import { revalidatePath } from "next/cache";
import { getSuperContext } from "@/lib/admin";

export type SuperState = { error?: string; ok?: boolean; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^#[0-9a-fA-F]{6}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const RESERVED = new Set(["www", "admin", "api", "app", "super", "mail", "static", "assets"]);

const val = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

function parseNeighborhoods(raw: string): string[] | string {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const name = line.replace(/\s+/g, " ").trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    if (name.length > 60) return `Bairro longo demais: "${name.slice(0, 20)}…"`;
    seen.add(name.toLowerCase());
    list.push(name);
  }
  return list.length > 60 ? "No máximo 60 bairros." : list;
}

/** Cria (sem id) ou atualiza (com id) uma cidade. O slug não muda depois de criado (quebraria links e a URL). */
export async function saveTenant(_p: SuperState, f: FormData): Promise<SuperState> {
  const c = await getSuperContext();
  if (!c) return { error: "Sem permissão." };

  const id = val(f, "id");
  const name = val(f, "name", 80), city = val(f, "city", 80), state = val(f, "state", 2).toUpperCase();
  const slug = val(f, "slug", 40).toLowerCase();
  const domain = val(f, "custom_domain", 120).toLowerCase() || null;
  const logo = val(f, "logo_url", 500) || null;
  const primary = val(f, "primary_color", 7), secondary = val(f, "secondary_color", 7);
  const plan = val(f, "plan_status", 12), moderation = val(f, "moderation_mode", 4);
  const priceRaw = val(f, "boost_price", 10).replace(",", ".");
  const priceCents = /^\d{1,3}(\.\d{1,2})?$/.test(priceRaw) ? Math.round(Number(priceRaw) * 100) : NaN;
  const hoods = parseNeighborhoods(String(f.get("neighborhoods") ?? ""));

  if (!name || !city) return { error: "Informe o nome do site e a cidade." };
  if (!/^[A-Z]{2}$/.test(state)) return { error: "UF deve ter 2 letras (ex.: MG)." };
  if (!HEX.test(primary) || !HEX.test(secondary)) return { error: "Cores devem estar no formato #RRGGBB." };
  if (!["trial", "active", "suspended"].includes(plan)) return { error: "Plano inválido." };
  if (!["pre", "post"].includes(moderation)) return { error: "Modo de moderação inválido." };
  if (domain && !DOMAIN.test(domain)) return { error: "Domínio inválido (ex.: achados.suacidade.com.br)." };
  if (logo && !/^https?:\/\//i.test(logo)) return { error: "O logo deve ser um link http(s)." };
  if (!(priceCents >= 100 && priceCents <= 50000)) return { error: "Preço do impulsionamento deve ficar entre R$ 1,00 e R$ 500,00." };
  if (typeof hoods === "string") return { error: hoods };

  const row = {
    name, city, state, custom_domain: domain, logo_url: logo, primary_color: primary, secondary_color: secondary,
    plan_status: plan, moderation_mode: moderation, neighborhoods: hoods,
    boost_price_cents: priceCents,
  };

  if (id) {
    if (!UUID.test(id)) return { error: "Cidade inválida." };
    const { error } = await c.supabase.from("tenants").update(row).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Esse domínio já está em uso por outra cidade." : "Não foi possível salvar." };
  } else {
    if (!SLUG.test(slug) || RESERVED.has(slug)) return { error: "Slug inválido: use 3 a 40 letras minúsculas, números ou hífen (não use nomes reservados como www ou admin)." };
    const { error } = await c.supabase.from("tenants").insert({ ...row, slug });
    if (error) return { error: error.code === "23505" ? "Esse slug ou domínio já existe." : "Não foi possível criar a cidade." };
  }
  revalidatePath("/super");
  return { ok: true, message: id ? "Cidade atualizada." : "Cidade criada." };
}

/** Promove ou rebaixa (cidadão) um usuário da cidade, pelo e-mail. */
export async function setCityAdmin(_p: SuperState, f: FormData): Promise<SuperState> {
  const c = await getSuperContext();
  if (!c) return { error: "Sem permissão." };
  const email = val(f, "email", 200).toLowerCase();
  const tenantId = val(f, "tenantId");
  const role = f.get("role") === "citizen" ? "citizen" : "tenant_admin";
  if (!/^\S+@\S+\.\S+$/.test(email) || !UUID.test(tenantId)) return { error: "Informe um e-mail válido." };

  const { data, error } = await c.supabase.rpc("super_set_user_role", { p_email: email, p_tenant: tenantId, p_role: role });
  if (error) return { error: "Não foi possível alterar o papel." };
  if (!data) return { error: "Esse e-mail não foi encontrado nesta cidade. Peça para a pessoa entrar uma vez no site da cidade e tente de novo." };
  revalidatePath("/super");
  return { ok: true, message: role === "tenant_admin" ? "Administrador definido." : "Administrador removido." };
}
