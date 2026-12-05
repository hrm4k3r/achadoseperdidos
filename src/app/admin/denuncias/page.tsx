import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { getAdminContext } from "@/lib/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { REPORT_REASONS, type ReportReason } from "@/lib/rules";
import { formatDate, TYPE_LABEL } from "@/lib/format";
import Header from "@/components/Header";
import { resolveReport, unsuspendUser } from "../moderation";

export const metadata = { title: "Denúncias" };

type Rep = { id: string; item_id: string; reason: ReportReason; details: string | null; created_at: string };

export default async function DenunciasPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const c = await getAdminContext();
  if (!c) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    if (!data.user) redirect("/login?next=/admin/denuncias");
    return (
      <>
        <Header tenant={tenant} />
        <main className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Acesso restrito</h1></main>
      </>
    );
  }

  const { data: reports } = await c.supabase
    .from("reports").select("id,item_id,reason,details,created_at")
    .eq("tenant_id", tenant.id).eq("status", "open").order("created_at");
  const reps = (reports ?? []) as Rep[];
  const byItem = new Map<string, Rep[]>();
  reps.forEach((r) => byItem.set(r.item_id, [...(byItem.get(r.item_id) ?? []), r]));

  const itemIds = [...byItem.keys()];
  const { data: items } = itemIds.length
    ? await c.supabase.from("items").select("id,title,type,status,category,neighborhood,event_date,user_id").in("id", itemIds)
    : { data: [] };
  const ownerIds = [...new Set((items ?? []).map((i) => i.user_id))];
  const { data: owners } = ownerIds.length
    ? await c.supabase.from("users").select("id,email,full_name,suspended_at").in("id", ownerIds)
    : { data: [] };
  const ownerById = new Map((owners ?? []).map((o) => [o.id, o]));

  const { data: suspended } = await c.supabase
    .from("users").select("id,email,full_name,suspended_at,suspended_reason")
    .eq("tenant_id", tenant.id).not("suspended_at", "is", null);

  const btn = "rounded px-3 py-1 text-sm font-semibold";
  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-4xl space-y-8 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Denúncias · {tenant.city}</h1>
          <Link href="/admin" className="text-sm font-semibold text-primary underline">← Administração</Link>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Em aberto ({byItem.size})</h2>
          {byItem.size === 0 && <p className="rounded border border-dashed border-gray-300 p-6 text-gray-600">Nenhuma denúncia em aberto.</p>}
          {(items ?? []).map((it) => {
            const rs = byItem.get(it.id) ?? [];
            const owner = ownerById.get(it.user_id);
            return (
              <article key={it.id} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
                <div>
                  <Link href={`/item/${it.id}`} className="text-lg font-semibold text-primary">{it.title}</Link>
                  <p className="text-sm text-gray-600">
                    {TYPE_LABEL[it.type as "lost" | "found"]} · {it.category} · {it.neighborhood} · {formatDate(it.event_date)} ·{" "}
                    {it.status === "archived" ? "já arquivado" : "publicado"}
                  </p>
                  <p className="text-sm">Autor: {owner?.full_name ?? owner?.email ?? "—"} {owner?.suspended_at && "(suspenso)"}</p>
                </div>
                <ul className="space-y-1 rounded bg-gray-50 p-3 text-sm">
                  {rs.map((r) => (
                    <li key={r.id}>
                      <span className="font-semibold">{REPORT_REASONS[r.reason]}</span>
                      {r.details && <> — {r.details}</>} <span className="text-gray-500">({formatDate(r.created_at)})</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-end gap-2">
                  <form action={resolveReport}>
                    <input type="hidden" name="itemId" value={it.id} />
                    <button name="decision" value="dismiss" className={`${btn} border border-gray-300`}>Ignorar denúncias</button>
                  </form>
                  <form action={resolveReport}>
                    <input type="hidden" name="itemId" value={it.id} />
                    <button name="decision" value="remove" className={`${btn} bg-amber-600 text-white`}>Remover anúncio</button>
                  </form>
                  <form action={resolveReport} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="itemId" value={it.id} />
                    <input name="reason" placeholder="Motivo da suspensão" maxLength={300}
                      className="rounded border border-gray-300 px-2 py-1 text-sm" />
                    <button name="decision" value="remove_suspend" className={`${btn} bg-red-700 text-white`}>Remover e suspender autor</button>
                  </form>
                </div>
              </article>
            );
          })}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Contas suspensas ({suspended?.length ?? 0})</h2>
          {!suspended?.length && <p className="text-gray-600">Nenhuma conta suspensa.</p>}
          <ul className="space-y-2">
            {suspended?.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-200 bg-white p-3 text-sm">
                <div>
                  <p className="font-semibold">{u.full_name ?? u.email}</p>
                  <p className="text-gray-600">Desde {formatDate(u.suspended_at)} · {u.suspended_reason}</p>
                </div>
                <form action={unsuspendUser}>
                  <input type="hidden" name="userId" value={u.id} />
                  <button className={`${btn} border border-gray-300`}>Reativar</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
