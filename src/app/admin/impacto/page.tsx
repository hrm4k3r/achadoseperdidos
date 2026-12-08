import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { getAdminContext } from "@/lib/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import Header from "@/components/Header";

import { Alert, AlertDescription } from "@/components/ui/alert";
export const metadata = { title: "Impacto" };

type Stats = {
  items_total: number; items_lost: number; items_found: number; items_active: number; items_claimed: number;
  items_resolved: number; items_archived: number; avg_hours_to_resolve: number | null;
  claims_total: number; claims_approved: number; claims_pending: number; users_total: number; users_new: number;
  reports_open: number; sponsor_views: number; sponsor_clicks: number;
  boosts_paid?: number; boosts_revenue_cents?: number;
  by_category: { name: string; n: number }[]; by_neighborhood: { name: string; n: number }[];
  weekly: { week: string; n: number }[];
};

const PERIODS = [
  { key: "7", label: "7 dias", days: 7 },
  { key: "30", label: "30 dias", days: 30 },
  { key: "90", label: "90 dias", days: 90 },
  { key: "todos", label: "Todo o período", days: null },
] as const;

function duration(hours: number | null): string {
  if (hours == null) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${hours.toFixed(1).replace(".", ",")} h`;
  return `${(hours / 24).toFixed(1).replace(".", ",")} dias`;
}
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(0)}%` : "—");

function Card({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-1 text-3xl font-bold text-primary">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function Bars({ rows }: { rows: { name: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-sm text-gray-600">Sem dados no período.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.name} className="text-sm">
          <div className="flex justify-between"><span>{r.name}</span><span className="font-semibold">{r.n}</span></div>
          <div className="h-2 rounded bg-gray-100"><div className="h-2 rounded bg-primary" style={{ width: `${(r.n / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default async function ImpactoPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const tenant = await getTenant();
  if (!tenant) return null;
  const c = await getAdminContext();
  if (!c) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    if (!data.user) redirect("/login?next=/admin/impacto");
    return (
      <>
        <Header tenant={tenant} />
        <main className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Acesso restrito</h1></main>
      </>
    );
  }

  const { periodo } = await searchParams;
  const period = PERIODS.find((p) => p.key === periodo) ?? PERIODS[1];
  const { data, error } = await c.supabase.rpc("tenant_impact_stats", { p_tenant: tenant.id, p_days: period.days });
  const st = data as Stats | null;

  const open = st ? st.items_total - st.items_archived : 0;
  const weeklyMax = Math.max(1, ...(st?.weekly ?? []).map((w) => w.n));

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-5xl space-y-8 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Impacto · {tenant.city}</h1>
          <Link href="/admin" className="text-sm font-semibold text-primary underline">← Administração</Link>
        </div>

        <nav className="flex flex-wrap gap-2" aria-label="Período">
          {PERIODS.map((p) => (
            <Link key={p.key} href={`/admin/impacto?periodo=${p.key}`}
              className={`rounded border px-3 py-1 text-sm font-semibold ${p.key === period.key ? "border-primary bg-primary text-white" : "border-gray-300"}`}>
              {p.label}
            </Link>
          ))}
        </nav>

        {error || !st ? (
          <Alert variant="destructive"><AlertDescription>Não foi possível carregar as métricas agora.</AlertDescription></Alert>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card label="Itens cadastrados" value={st.items_total} hint={`${st.items_lost} perdidos · ${st.items_found} encontrados`} />
              <Card label="Taxa de devolução" value={pct(st.items_resolved, open)}
                hint={`${st.items_resolved} resolvidos de ${open} (sem os removidos pela moderação)`} />
              <Card label="Tempo médio até a entrega" value={duration(st.avg_hours_to_resolve)} hint="Do cadastro até marcar como resolvido" />
              <Card label="Leads gerados" value={st.claims_total + st.sponsor_clicks}
                hint={`${st.claims_total} reivindicações + ${st.sponsor_clicks} cliques em apoiadores`} />
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card label="Reivindicações aprovadas" value={st.claims_approved} hint={`${st.claims_pending} aguardando resposta`} />
              <Card label="Cidadãos cadastrados" value={st.users_total} hint={`${st.users_new} novos no período`} />
              <Card label="Visualizações de apoiadores" value={st.sponsor_views}
                hint={`CTR ${pct(st.sponsor_clicks, st.sponsor_views)} · acumulado`} />
              <Card label="Denúncias em aberto" value={st.reports_open} />
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card label="Impulsionamentos pagos" value={st.boosts_paid ?? 0} hint="Destaques de 72h no período" />
              <Card label="Receita de impulsionamentos"
                value={((st.boosts_revenue_cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                hint="Valor bruto recebido via Pix" />
            </section>

            <section className="rounded-lg border border-gray-200 bg-white p-4">
              <h2 className="mb-3 text-lg font-semibold">Itens cadastrados por semana (últimas 8)</h2>
              <div className="flex h-40 items-end gap-2" role="img" aria-label="Gráfico de itens por semana">
                {st.weekly.map((w) => (
                  <div key={w.week} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs font-semibold">{w.n}</span>
                    <div className="w-full rounded-t bg-primary" style={{ height: `${Math.max(2, (w.n / weeklyMax) * 100)}%` }} />
                    <span className="text-[10px] text-gray-600">{w.week}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-gray-200 bg-white p-4">
                <h2 className="mb-3 text-lg font-semibold">Por categoria</h2>
                <Bars rows={st.by_category} />
              </div>
              <div className="rounded-lg border border-gray-200 bg-white p-4">
                <h2 className="mb-3 text-lg font-semibold">Bairros com mais ocorrências</h2>
                <Bars rows={st.by_neighborhood} />
              </div>
            </section>

            <p className="text-xs text-gray-500">
              Itens, reivindicações e cidadãos novos respeitam o período escolhido. Visualizações e cliques de apoiadores são
              acumulados. O tempo médio considera só itens resolvidos a partir desta versão do sistema.
            </p>
          </>
        )}
      </main>
    </>
  );
}
