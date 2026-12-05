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
  },
};

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost";

/** Normaliza o header Host (remove porta, minúsculas). */
export function normalizeHost(host: string): string {
  return host.toLowerCase().replace(/:\d+$/, "");
}

/** Resolve o tenant a partir do Host: domínio customizado ou subdomínio do domínio raiz. */
export async function resolveTenant(rawHost: string): Promise<Tenant | null> {
  const host = normalizeHost(rawHost);
  const sub = host.endsWith(`.${ROOT_DOMAIN}`) ? host.slice(0, -(ROOT_DOMAIN.length + 1)) : null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return sub ? (DEV_TENANTS[sub] ?? null) : null;

  const supabase = createClient(url, key);
  const filter = sub
    ? `slug.eq.${sub.replace(/[^a-z0-9-]/g, "")},custom_domain.eq.${host.replace(/[^a-z0-9.-]/g, "")}`
    : `custom_domain.eq.${host.replace(/[^a-z0-9.-]/g, "")}`;
  const { data } = await supabase.from("tenants").select("*").or(filter).limit(1).maybeSingle();
  return (data as Tenant | null) ?? null;
}
