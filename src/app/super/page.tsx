import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { getSuperContext } from "@/lib/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import Header from "@/components/Header";
import TenantForm, { type TenantRow } from "./TenantForm";
import AdminForm from "./AdminForm";

export const metadata = { title: "Plataforma — cidades" };

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost";
const PLAN = { trial: "Piloto", active: "Ativo", suspended: "Suspenso" } as const;

/** Endereço público da cidade: domínio próprio, subdomínio do domínio raiz, ou ?tenant= em *.vercel.app/localhost. */
function cityUrl(t: TenantRow): string {
  if (t.custom_domain) return `https://${t.custom_domain}`;
  if (ROOT.endsWith("vercel.app") || ROOT === "localhost") return `/?tenant=${t.slug}`;
  return `https://${t.slug}.${ROOT}`;
}

export default async function SuperPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const c = await getSuperContext();
  if (!c) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    if (!data.user) redirect("/login?next=/super");
    return (
      <>
        <Header tenant={tenant} />
        <main className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Acesso restrito</h1>
          <p className="mt-2 text-gray-600">Esta área é só para a administração da plataforma.</p></main>
      </>
    );
  }

  const { data } = await c.supabase.from("tenants").select("*").order("created_at");
  const tenants = (data ?? []) as TenantRow[];
  const stats = await Promise.all(tenants.map(async (t) => {
    const [items, users, admins] = await Promise.all([
      c.supabase.from("items").select("id", { count: "exact", head: true }).eq("tenant_id", t.id),
      c.supabase.from("users").select("id", { count: "exact", head: true }).eq("tenant_id", t.id),
      c.supabase.from("users").select("email,full_name").eq("tenant_id", t.id).eq("role", "tenant_admin"),
    ]);
    return { id: t.id, items: items.count ?? 0, users: users.count ?? 0, admins: admins.data ?? [] };
  }));

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-4xl space-y-8 p-4">
        <h1 className="text-2xl font-bold">Plataforma · Cidades ({tenants.length})</h1>

        <section className="space-y-3">
          {tenants.map((t, i) => {
            const st = stats[i];
            return (
              <details key={t.id} className="rounded-lg border border-gray-200 bg-white">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4">
                  <span>
                    <span className="font-semibold">{t.name}</span>{" "}
                    <span className="text-sm text-gray-600">· {t.city}/{t.state} · {t.slug}</span>
                  </span>
                  <span className="text-sm text-gray-600">
                    {PLAN[t.plan_status as keyof typeof PLAN]} · {st.items} itens · {st.users} usuários
                  </span>
                </summary>
                <div className="space-y-6 border-t border-gray-200 p-4">
                  <p className="text-sm">
                    Endereço:{" "}
                    <Link href={cityUrl(t)} className="font-semibold text-primary underline">{cityUrl(t)}</Link>
                  </p>
                  <TenantForm tenant={t} />
                  <div className="space-y-2 border-t border-gray-100 pt-4">
                    <h3 className="font-semibold">Administradores da cidade</h3>
                    {st.admins.length === 0 ? <p className="text-sm text-gray-600">Nenhum administrador.</p> : (
                      <ul className="text-sm">{st.admins.map((a) => <li key={a.email}>{a.full_name ? `${a.full_name} · ` : ""}{a.email}</li>)}</ul>
                    )}
                    <AdminForm tenantId={t.id} />
                  </div>
                </div>
              </details>
            );
          })}
        </section>

        <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="text-xl font-semibold">Nova cidade</h2>
          <TenantForm />
        </section>
      </main>
    </>
  );
}
