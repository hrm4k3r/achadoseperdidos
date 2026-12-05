import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { metricsContext } from "@/lib/metrics";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Conta o clique do apoiador (com limite por visitante, no banco) e redireciona para o destino (só http/https).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let target: string | null = null;
  if (UUID.test(id)) {
    const supabase = await createServerSupabase();
    const { secret, fp } = await metricsContext();
    const { data, error } = await supabase.rpc("sponsor_click", { p_id: id, p_secret: secret, p_fp: fp });
    if (!error) {
      target = typeof data === "string" ? data : null;
    } else {
      // Função indisponível (ex.: migration ainda não aplicada): não quebra o link do apoiador.
      const { data: row } = await supabase.from("sponsors").select("target_url").eq("id", id).eq("active", true).maybeSingle();
      target = row?.target_url ?? null;
    }
    if (target && !/^https?:\/\//i.test(target)) target = null;
  }
  return NextResponse.redirect(target ?? new URL("/", request.url), 307);
}
