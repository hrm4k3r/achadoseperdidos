import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import Header from "@/components/Header";
import DropoffForm from "./DropoffForm";
import SponsorForm from "./SponsorForm";
import NeighborhoodsForm from "./NeighborhoodsForm";
import { deleteRow, toggleRow } from "./actions";

export const metadata = { title: "Administração" };

function RowActions({ table, id, active }: { table: string; id: string; active: boolean }) {
  return (
    <div className="flex gap-2 text-sm">
      <form action={toggleRow}>
        <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
        <input type="hidden" name="active" value={String(active)} />
        <button className="rounded border border-gray-300 px-2 py-1">{active ? "Desativar" : "Ativar"}</button>
      </form>
      <form action={deleteRow}>
        <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
        <button className="rounded border border-red-300 px-2 py-1 text-red-700">Excluir</button>
      </form>
    </div>
  );
}

export default async function AdminPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/admin");
  const { data: me } = await supabase.from("users").select("role,tenant_id").eq("id", auth.user.id).maybeSingle();
  const allowed = me?.role === "super_admin" || (me?.role === "tenant_admin" && me.tenant_id === tenant.id);
  if (!allowed) {
    return (
      <>
        <Header tenant={tenant} />
        <main className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Acesso restrito</h1>
          <p className="mt-2 text-gray-600">Esta área é só para administradores desta cidade.</p></main>
      </>
    );
  }

  const { count: openReports } = await supabase
    .from("reports").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("status", "open");
  const { data: points } = await supabase.from("dropoff_points").select("*").eq("tenant_id", tenant.id).order("business_name");
  const { data: sponsors } = await supabase.from("sponsors").select("*").eq("tenant_id", tenant.id).order("company_name");

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-4xl space-y-10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Administração · {tenant.city}</h1>
          <div className="flex gap-2">
            <Link href="/admin/impacto" className="rounded border border-gray-300 px-3 py-2 text-sm font-semibold">Impacto</Link>
            <Link href="/admin/denuncias" className="rounded border border-gray-300 px-3 py-2 text-sm font-semibold">
              Denúncias {openReports ? `(${openReports})` : ""}
            </Link>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Bairros da cidade</h2>
          <NeighborhoodsForm current={tenant.neighborhoods ?? []} />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Pontos de Apoio</h2>
          <DropoffForm neighborhoods={tenant.neighborhoods ?? []} />
          <ul className="space-y-2">
            {points?.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-200 bg-white p-3">
                <div>
                  <p className="font-semibold">{p.business_name} {p.is_sponsor && "⭐"}</p>
                  <p className="text-sm text-gray-600">{p.address} {p.neighborhood && `· ${p.neighborhood}`} {!p.active && "· (inativo)"}</p>
                </div>
                <RowActions table="dropoff_points" id={p.id} active={p.active} />
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Apoiadores Locais</h2>
          <SponsorForm tenantId={tenant.id} />
          <ul className="space-y-2">
            {sponsors?.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-200 bg-white p-3">
                <div>
                  <p className="font-semibold">{s.company_name} <span className="text-xs text-gray-500">({s.slot})</span></p>
                  <p className="text-sm text-gray-600">
                    {s.views_count ?? 0} visualizações · {s.clicks_count} cliques
                    {s.starts_at || s.ends_at ? ` · ${s.starts_at?.slice(0, 10) ?? "…"} a ${s.ends_at?.slice(0, 10) ?? "…"}` : ""}
                    {!s.active && " · (inativo)"}
                  </p>
                </div>
                <RowActions table="sponsors" id={s.id} active={s.active} />
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
