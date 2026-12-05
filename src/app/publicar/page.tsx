import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import PublishForm from "./PublishForm";

export default async function PublicarPage() {
  const tenant = await getTenant();
  if (!tenant) return null;

  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/publicar");

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">Publicar ocorrência</h1>
      <p className="mt-1 text-sm text-gray-600">
        Gratuito e rápido. {tenant.city}/{tenant.state}
      </p>
      <PublishForm tenantId={tenant.id} userId={data.user.id} neighborhoods={tenant.neighborhoods ?? []} />
    </main>
  );
}
