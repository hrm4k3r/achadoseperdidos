import { createServerSupabase } from "@/lib/supabase/server";
import { getTenant } from "@/lib/tenant";

/** Contexto de um administrador da cidade atual (tenant_admin da cidade ou super_admin); null se não for. */
export async function getAdminContext() {
  const tenant = await getTenant();
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!tenant || !auth.user) return null;
  const { data: me } = await supabase.from("users").select("role,tenant_id").eq("id", auth.user.id).maybeSingle();
  const ok = me?.role === "super_admin" || (me?.role === "tenant_admin" && me.tenant_id === tenant.id);
  return ok ? { tenant, supabase, userId: auth.user.id } : null;
}

/** Contexto do super-admin da plataforma (role super_admin); null se não for. */
export async function getSuperContext() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: me } = await supabase.from("users").select("role").eq("id", auth.user.id).maybeSingle();
  return me?.role === "super_admin" ? { supabase, userId: auth.user.id } : null;
}
