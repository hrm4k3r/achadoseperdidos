import { createClient } from "@supabase/supabase-js";

export type Tenant = {
  id: string;
  name: string;
  city: string;
  state: string;
  slug: string;
  custom_domain: string | null;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  moderation_mode: "pre" | "post";
  plan_status: string;
  neighborhoods: string[];
  boost_price_cents?: number;
};

// Tenants de demonstração para desenvolvimento local sem Supabase (cidadea.localhost / cidadeb.localhost).
const DEV_TENANTS: Record<string, Tenant> = {
  cidadea: {
    id: "00000000-0000-0000-0000-00000000000a",
    name: "Achados Cidade A",
    city: "Cidade A",
    state: "SP",
    slug: "cidadea",
    custom_domain: null,
    logo_url: null,
    primary_color: "#0f766e",
    secondary_color: "#0c4a6e",
    moderation_mode: "post",
    plan_status: "trial",
    neighborhoods: ["Centro", "Jardim das Flores", "Vila Nova", "São José", "Industrial"],
  },
  cidadeb: {
    id: "00000000-0000-0000-0000-00000000000b",
    name: "Achados Cidade B",
    city: "Cidade B",
    state: "MG",
    slug: "cidadeb",
    custom_domain: null,
    logo_url: null,
    primary_color: "#b45309",
    secondary_color: "#7c2d12",
    moderation_mode: "pre",
    plan_status: "trial",
    neighborhoods: ["Centro", "Jardim das Flores", "Vila Nova", "São José", "Industrial"],
  },
};

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost";

/** Normaliza o header Host (remove porta, minúsculas). */
export function normalizeHost(host: string): string {
  return host.toLowerCase().replace(/:\d+$/, "");
}

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key) : null;
}

async function bySlug(slug: string): Promise<Tenant | null> {
  const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
  const supabase = client();
  if (!supabase) return DEV_TENANTS[clean] ?? null;
  const { data } = await supabase.from("tenants").select("*").eq("slug", clean).maybeSingle();
  return (data as Tenant | null) ?? null;
}

/**
 * Resolve o tenant a partir do Host: domínio customizado ou subdomínio do domínio raiz.
 * Fallback (útil em *.vercel.app, sem subdomínios): `override` (cookie/query) se
 * ALLOW_TENANT_OVERRIDE=true, senão DEFAULT_TENANT_SLUG.
 */
export async function resolveTenant(rawHost: string, override?: string | null): Promise<Tenant | null> {
  const host = normalizeHost(rawHost);
  const sub = host.endsWith(`.${ROOT_DOMAIN}`) ? host.slice(0, -(ROOT_DOMAIN.length + 1)) : null;

  const supabase = client();
  let found: Tenant | null = null;
  if (!supabase) {
    found = sub ? (DEV_TENANTS[sub] ?? null) : null;
  } else {
    const safeHost = host.replace(/[^a-z0-9.-]/g, "");
    const safeSub = sub?.replace(/[^a-z0-9-]/g, "");
    const filter = safeSub ? `slug.eq.${safeSub},custom_domain.eq.${safeHost}` : `custom_domain.eq.${safeHost}`;
    const { data } = await supabase.from("tenants").select("*").or(filter).limit(1).maybeSingle();
    found = (data as Tenant | null) ?? null;
  }
  if (found) return found;

  if (override && process.env.ALLOW_TENANT_OVERRIDE === "true") {
    const t = await bySlug(override);
    if (t) return t;
  }
  const def = process.env.DEFAULT_TENANT_SLUG;
  return def ? bySlug(def) : null;
}

/** Tenant da requisição atual (usa headers definidos pelo proxy). */
export async function getTenant(): Promise<Tenant | null> {
  const { headers, cookies } = await import("next/headers");
  const h = await headers();
  // O proxy não roda em caminhos com ponto (ex.: /manifest.webmanifest): cai para Host e cookie.
  const host = h.get("x-tenant-host") ?? h.get("host") ?? "";
  const override = h.get("x-tenant-override") ?? (await cookies()).get("tenant")?.value ?? null;
  return resolveTenant(host, override);
}
