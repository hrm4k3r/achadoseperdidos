import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatDate, TYPE_LABEL } from "@/lib/format";
import Header from "@/components/Header";
import SuspendedNotice from "@/components/SuspendedNotice";
import { getAccountStatus } from "@/lib/account";

const STATUS = { active: "Ativo", claimed: "Em andamento", resolved: "Resolvido", archived: "Arquivado" } as const;

export default async function MinhasPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/minhas");

  const { data: items } = await supabase
    .from("items").select("id,type,title,status,event_date,claims(count)")
    .eq("user_id", auth.user.id).eq("tenant_id", tenant.id).order("created_at", { ascending: false });
  const { data: myClaims } = await supabase
    .from("claims").select("id,status,item_id,items(title)")
    .eq("claimant_user_id", auth.user.id).eq("tenant_id", tenant.id).order("created_at", { ascending: false });

  const account = await getAccountStatus(supabase);
  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-3xl space-y-8 p-4">
        {account?.suspended && <SuspendedNotice reason={account.suspendedReason} />}
        <section>
          <h1 className="mb-3 text-xl font-bold">Minhas ocorrências</h1>
          {!items?.length && <p className="text-gray-600">Você ainda não publicou nada.</p>}
          <ul className="space-y-2">
            {items?.map((it) => {
              const n = (it.claims as unknown as { count: number }[])?.[0]?.count ?? 0;
              return (
                <li key={it.id} className="rounded border border-gray-200 bg-white p-3">
                  <Link href={`/item/${it.id}`} className="font-semibold text-primary">{it.title}</Link>
                  <p className="text-sm text-gray-600">
                    {TYPE_LABEL[it.type as "lost" | "found"]} · {STATUS[it.status as keyof typeof STATUS]} ·{" "}
                    {formatDate(it.event_date)} · {n} solicitaç{n === 1 ? "ão" : "ões"}
                  </p>
                  {it.status === "active" && (
                    <Link href={`/item/${it.id}/impulsionar`} className="mt-1 inline-block text-sm font-semibold text-primary underline">
                      Impulsionar
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Minhas solicitações</h2>
          {!myClaims?.length && <p className="text-gray-600">Nenhuma solicitação enviada.</p>}
          <ul className="space-y-2">
            {myClaims?.map((c) => (
              <li key={c.id} className="rounded border border-gray-200 bg-white p-3">
                <Link href={`/item/${c.item_id}`} className="font-semibold text-primary">
                  {(c.items as unknown as { title: string } | null)?.title ?? "Item"}
                </Link>
                <p className="text-sm text-gray-600">
                  {c.status === "pending" ? "Aguardando resposta" : c.status === "approved" ? "Aprovada" : "Recusada"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
