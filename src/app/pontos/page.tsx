import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import { getActiveSponsors } from "@/lib/sponsors";
import Header from "@/components/Header";
import SponsorBanner from "@/components/SponsorBanner";

export const metadata = { title: "Pontos de Entrega Segura" };

export default async function PontosPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const supabase = await createServerSupabase();
  const { data: points } = await supabase
    .from("dropoff_points").select("*").eq("tenant_id", tenant.id).eq("active", true)
    .order("is_sponsor", { ascending: false }).order("business_name");
  const sponsors = await getActiveSponsors(tenant.id, "feed");

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-3xl space-y-6 p-4">
        <div>
          <h1 className="text-2xl font-bold">Pontos de Entrega Segura</h1>
          <p className="mt-1 text-gray-600">
            Comércios parceiros onde você pode entregar ou retirar itens com segurança, sem expor sua casa.
          </p>
        </div>
        {!points?.length && <p className="rounded border border-dashed border-gray-300 p-6 text-gray-600">Nenhum ponto cadastrado ainda.</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {points?.map((p) => (
            <li key={p.id} className="rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{p.business_name}</h2>
                {p.is_sponsor && <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs font-semibold text-yellow-900">Apoiador</span>}
              </div>
              {p.category && <p className="text-sm text-gray-600">{p.category}</p>}
              {p.address && <p className="mt-2 text-sm">{p.address}{p.neighborhood ? ` · ${p.neighborhood}` : ""}</p>}
              {p.opening_hours && <p className="text-sm text-gray-600">Horário: {p.opening_hours}</p>}
              {p.maps_url && (
                <a href={p.maps_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-primary underline">
                  Ver no Google Maps
                </a>
              )}
            </li>
          ))}
        </ul>
        <SponsorBanner sponsors={sponsors} />
      </main>
    </>
  );
}
