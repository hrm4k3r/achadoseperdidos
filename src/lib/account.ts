import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountStatus = {
  userId: string;
  termsAccepted: boolean;
  suspended: boolean;
  suspendedReason: string | null;
};

/** Situação do usuário logado quanto a termos de uso e suspensão (null se não houver sessão). */
export async function getAccountStatus(supabase: SupabaseClient): Promise<AccountStatus | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase
    .from("users").select("terms_accepted_at,suspended_at,suspended_reason").eq("id", auth.user.id).maybeSingle();
  return {
    userId: auth.user.id,
    termsAccepted: !!data?.terms_accepted_at,
    suspended: !!data?.suspended_at,
    suspendedReason: data?.suspended_reason ?? null,
  };
}
