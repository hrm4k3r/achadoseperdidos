import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import PublishForm from "./PublishForm";
import TermsGate from "@/components/TermsGate";
import SuspendedNotice from "@/components/SuspendedNotice";
import { getAccountStatus } from "@/lib/account";

export default async function PublicarPage() {
  const tenant = await getTenant();
  if (!tenant) return null;

  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/publicar");

  const account = await getAccountStatus(supabase);
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">Publicar ocorrência</h1>
      <p className="mt-1 text-sm text-gray-600">
        Gratuito e rápido. {tenant.city}/{tenant.state}
      </p>
      <div className="mt-6">
        {account?.suspended ? <SuspendedNotice reason={account.suspendedReason} />
          : !account?.termsAccepted ? <TermsGate />
          : <PublishForm tenantId={tenant.id} userId={data.user.id} neighborhoods={tenant.neighborhoods ?? []} />}
      </div>
    </main>
  );
}
