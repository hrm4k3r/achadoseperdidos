import { Fragment } from "react";
import Link from "next/link";
import { daysAgo } from "@/lib/format";
import { getTenant } from "@/lib/tenant";
import { getOrigin } from "@/lib/origin";
import { CATEGORIES } from "@/lib/rules";
import { createServerSupabase } from "@/lib/supabase/server";
import { getActiveSponsors } from "@/lib/sponsors";
import SponsorBanner from "@/components/SponsorBanner";
import Header from "@/components/Header";
import ItemCard, { type FeedItem } from "@/components/ItemCard";

const PAGE_SIZE = 24;
const PERIODS: Record<string, number> = { "7": 7, "30": 30, "90": 90 };

type SP = { q?: string; tipo?: string; categoria?: string; bairro?: string; periodo?: string; pagina?: string; publicado?: string };

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tenant = await getTenant();
  if (!tenant) return null;

  const q = (sp.q ?? "").trim().slice(0, 80);
  const tipo = sp.tipo === "lost" || sp.tipo === "found" ? sp.tipo : null;
  const categoria = CATEGORIES.includes(sp.categoria as never) ? sp.categoria! : null;
  const bairro = tenant.neighborhoods?.includes(sp.bairro ?? "") ? sp.bairro! : null;
  const days = PERIODS[sp.periodo ?? ""];
  const since = days ? daysAgo(days) : null;
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("search_public_items", {
    p_tenant: tenant.id,
    p_q: q || null,
    p_type: tipo,
    p_category: categoria,
    p_neighborhood: bairro,
    p_since: since,
    p_limit: PAGE_SIZE + 1,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  const rows = (data ?? []) as FeedItem[];
  const hasNext = rows.length > PAGE_SIZE;
  const items = rows.slice(0, PAGE_SIZE);
  const origin = await getOrigin();
  const [topSponsors, feedSponsors, footerSponsors] = await Promise.all(
    (["header", "feed", "footer"] as const).map((slot) => getActiveSponsors(tenant.id, slot)),
  );

  const keep = { q, tipo, categoria, bairro, periodo: sp.periodo };
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    Object.entries(keep).forEach(([k, v]) => v && params.set(k, v));
    params.set("pagina", String(p));
    return `/?${params}`;
  };

  const field = "rounded border border-gray-300 bg-white px-3 py-2 text-sm";
  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-5xl p-4">
        {sp.publicado && (
          <p role="status" className="mb-4 rounded bg-green-50 p-3 text-green-900">
            Ocorrência publicada com sucesso!
          </p>
        )}

        <div className="mb-4"><SponsorBanner sponsors={topSponsors} /></div>

        <form method="get" className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <input name="q" defaultValue={q} placeholder="Buscar (ex.: carteira, chaves…)" aria-label="Buscar"
            className={`${field} sm:col-span-2 lg:col-span-2`} />
          <select name="tipo" defaultValue={tipo ?? ""} aria-label="Status" className={field}>
            <option value="">Perdidos e encontrados</option>
            <option value="lost">Perdidos</option>
            <option value="found">Encontrados</option>
          </select>
          <select name="categoria" defaultValue={categoria ?? ""} aria-label="Categoria" className={field}>
            <option value="">Todas as categorias</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select name="bairro" defaultValue={bairro ?? ""} aria-label="Bairro" className={field}>
            <option value="">Todos os bairros</option>
            {(tenant.neighborhoods ?? []).map((n) => <option key={n}>{n}</option>)}
          </select>
          <select name="periodo" defaultValue={sp.periodo ?? ""} aria-label="Período" className={field}>
            <option value="">Qualquer data</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
          </select>
          <button className="rounded bg-primary px-4 py-2 font-semibold text-white sm:col-span-2 lg:col-span-6">
            Filtrar
          </button>
        </form>

        {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-800">Não foi possível carregar a vitrine agora.</p>}

        {!error && items.length === 0 ? (
          <div className="rounded border border-dashed border-gray-300 p-8 text-center text-gray-600">
            Nenhuma ocorrência encontrada.{" "}
            <Link href="/publicar" className="font-semibold text-primary underline">Publique a primeira</Link>.
          </div>
        ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it, i) => (
              <Fragment key={it.id}>
                <ItemCard item={it} origin={origin} />
                {i === 5 && feedSponsors.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-3"><SponsorBanner sponsors={feedSponsors} /></div>
                )}
              </Fragment>
            ))}
          </div>
          {items.length <= 5 && feedSponsors.length > 0 && <div className="mt-4"><SponsorBanner sponsors={feedSponsors} /></div>}
          </>
        )}

        {(page > 1 || hasNext) && (
          <nav className="mt-6 flex justify-between text-sm font-semibold">
            {page > 1 ? <Link href={pageHref(page - 1)}>← Mais recentes</Link> : <span />}
            {hasNext && <Link href={pageHref(page + 1)}>Mais antigos →</Link>}
          </nav>
        )}
        <div className="mt-8"><SponsorBanner sponsors={footerSponsors} /></div>
      </main>
    </>
  );
}
