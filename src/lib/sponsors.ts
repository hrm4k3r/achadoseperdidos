import { createServerSupabase } from "@/lib/supabase/server";
import { metricsContext } from "@/lib/metrics";

export type Sponsor = {
  id: string; company_name: string; logo_url: string | null; banner_url: string | null;
  target_url: string | null; slot: "header" | "feed" | "footer";
};

export function sponsorAssetUrl(path: string | null): string | null {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sponsor-assets/${path}`;
}

/** Apoiadores ativos e dentro da vigência; registra uma visualização para cada um retornado. */
export async function getActiveSponsors(tenantId: string, slot: Sponsor["slot"]): Promise<Sponsor[]> {
  const supabase = await createServerSupabase();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("sponsors")
    .select("id,company_name,logo_url,banner_url,target_url,slot")
    .eq("tenant_id", tenantId).eq("slot", slot).eq("active", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`);
  const list = (data ?? []) as Sponsor[];
  if (list.length) {
    const { secret, fp } = await metricsContext();
    if (secret) await supabase.rpc("sponsor_view", { p_ids: list.map((s) => s.id), p_secret: secret, p_fp: fp });
  }
  return list;
}
