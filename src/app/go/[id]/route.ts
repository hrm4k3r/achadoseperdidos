import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Conta o clique do apoiador e redireciona para o destino (só http/https).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let target: string | null = null;
  if (UUID.test(id)) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.rpc("sponsor_click", { p_id: id });
    target = typeof data === "string" && /^https?:\/\//i.test(data) ? data : null;
  }
  return NextResponse.redirect(target ?? new URL("/", request.url), 307);
}
