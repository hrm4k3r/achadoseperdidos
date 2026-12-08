import Link from "next/link";
import type { Metadata } from "next";
import { getTenant } from "@/lib/tenant";
import { getOrigin } from "@/lib/origin";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatDate, photoUrl, TYPE_LABEL, whatsappShareUrl } from "@/lib/format";
import { decideClaim, resolveItem } from "@/app/actions";
import Header from "@/components/Header";
import { Badge } from "@/components/ui/badge";
import ClaimForm from "./ClaimForm";
import ReportForm from "./ReportForm";
import TermsGate from "@/components/TermsGate";
import SuspendedNotice from "@/components/SuspendedNotice";
import { getAccountStatus } from "@/lib/account";

import { Button } from "@/components/ui/button";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Item = {
  id: string; user_id?: string; type: "lost" | "found"; category: string; title: string;
  description: string | null; neighborhood: string | null; event_date: string; status: string;
  verification_question?: string | null;
};
type Claim = {
  id: string; status: "pending" | "approved" | "rejected"; verification_answer: string | null;
  contact_info: string | null; owner_message: string | null; claimant_user_id: string;
};

async function load(id: string) {
  const tenant = await getTenant();
  if (!tenant || !UUID.test(id)) return null;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;

  // Dados públicos vêm sempre da view (funciona para visitantes e para logados de outra cidade).
  // Logado da mesma cidade (ou dono/admin): a tabela items, que inclui a pergunta de verificação e
  // itens próprios já resolvidos. A RLS restringe items ao próprio tenant, então não vaza entre cidades.
  const { data: pub } = await supabase.from("public_items").select("*").eq("id", id).eq("tenant_id", tenant.id).maybeSingle();
  const { data: priv } = user
    ? await supabase.from("items").select("*").eq("id", id).eq("tenant_id", tenant.id).maybeSingle()
    : { data: null };
  const item = priv ?? pub;
  if (!item) return { tenant, item: null as Item | null };

  const { data: images } = await supabase
    .from("item_images").select("storage_path").eq("item_id", id).order("display_order");
  const { data: claims } = user
    ? await supabase.from("claims").select("*").eq("item_id", id).order("created_at")
    : { data: [] };

  const account = await getAccountStatus(supabase);
  return { tenant, user, account, item: item as Item, images: images ?? [], claims: (claims ?? []) as Claim[] };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = (await params).id;
  const data = await load(id);
  if (!data?.item) return { title: "Item não encontrado" };
  const t = `${TYPE_LABEL[data.item.type]}: ${data.item.title}`;
  return {
    title: `${t} — ${data.tenant.name}`,
    description: `${data.item.category} · ${data.item.neighborhood ?? ""}`,
    openGraph: {
      title: t,
      description: `${data.item.category} em ${data.tenant.city}/${data.tenant.state}`,
      images: [{ url: `${await getOrigin()}/item/${id}/poster?formato=og`, width: 1200, height: 630 }],
    },
  };
}

export default async function ItemPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ publicado?: string }> }) {
  const { id } = await params;
  const { publicado } = await searchParams;
  const data = await load(id);
  if (!data) return null;
  const { tenant, item } = data;

  if (!item) {
    return (
      <>
        <Header tenant={tenant} />
        <main className="mx-auto max-w-2xl p-6">
          <h1 className="text-xl font-bold">Item não encontrado</h1>
          <p className="mt-2 text-gray-600">Ele pode ter sido resolvido ou removido.</p>
          <Link href="/" className="mt-4 inline-block font-semibold text-primary underline">Voltar à vitrine</Link>
        </main>
      </>
    );
  }

  const { user, images, claims, account } = data as Required<typeof data> & { item: Item };
  const isOwner = !!user && item.user_id === user.id;
  const myClaim = claims.find((c) => c.claimant_user_id === user?.id);
  const origin = await getOrigin();
  const canClaim = item.status === "active" && !isOwner;

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-3xl space-y-5 p-4">
        <Link href="/" className="text-sm font-semibold text-primary">← Vitrine</Link>

        <div>
          <Badge className={`text-white ${item.type === "lost" ? "bg-red-600" : "bg-emerald-600"}`}>
            {TYPE_LABEL[item.type]}
          </Badge>
          {item.status !== "active" && (
            <Badge variant="secondary" className="ml-2">
              {item.status === "claimed" ? "Em andamento" : "Resolvido"}
            </Badge>
          )}
          <h1 className="mt-2 text-2xl font-bold">{item.title}</h1>
          <p className="text-sm text-gray-600">
            {item.category} · {item.neighborhood ?? "Bairro não informado"} · {formatDate(item.event_date)}
          </p>
        </div>

        {images.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {images.map((im) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={im.storage_path} src={photoUrl(im.storage_path)!} alt="" className="aspect-square w-full rounded object-cover" />
            ))}
          </div>
        ) : (
          item.type === "found" && (
            <p className="rounded bg-gray-100 p-3 text-sm text-gray-600">
              A foto está oculta até a validação do dono.
            </p>
          )
        )}

        {item.description && <p className="whitespace-pre-line">{item.description}</p>}

        {publicado && isOwner && (
          <section role="status" className="flex flex-wrap items-center gap-4 rounded bg-green-50 p-4 text-green-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/item/${item.id}/poster`} alt="Cartaz digital" className="w-32 rounded border" />
            <div>
              <p className="font-semibold">Ocorrência publicada! Seu cartaz digital está pronto.</p>
              <p className="text-sm">Baixe e compartilhe nos Stories ou no Status do WhatsApp.</p>
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-2">
          <a
            href={whatsappShareUrl(item.title, item.type, `${origin}/item/${item.id}`)}
            target="_blank" rel="noopener noreferrer"
            className="rounded border border-emerald-600 px-3 py-2 text-sm font-semibold text-emerald-700"
          >
            Compartilhar no WhatsApp
          </a>
          {isOwner && item.status === "active" && (
            <Link href={`/item/${item.id}/impulsionar`} className="rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
              Impulsionar (destaque 72h)
            </Link>
          )}
          {item.status !== "resolved" && (
            <a href={`/item/${item.id}/poster?baixar=1`} className="rounded border border-gray-400 px-3 py-2 text-sm font-semibold">
              Baixar cartaz (Stories)
            </a>
          )}
        </div>

        {isOwner ? (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Solicitações ({claims.length})</h2>
            {claims.length === 0 && <p className="text-sm text-gray-600">Ninguém reivindicou ainda.</p>}
            {claims.map((c) => (
              <div key={c.id} className="space-y-2 rounded border border-gray-200 bg-white p-3 text-sm">
                {item.verification_question && (
                  <p><span className="font-semibold">{item.verification_question}</span><br />{c.verification_answer ?? "—"}</p>
                )}
                <p><span className="font-semibold">Contato:</span> {c.contact_info}</p>
                {c.status === "pending" ? (
                  <form action={decideClaim} className="space-y-2">
                    <input type="hidden" name="claimId" value={c.id} />
                    <input type="hidden" name="itemId" value={item.id} />
                    <textarea name="message" rows={2} maxLength={500}
                      placeholder="Orientação ao interessado: seu contato ou um Ponto de Apoio para a entrega"
                      className="w-full rounded border border-gray-300 px-2 py-1" />
                    <div className="flex gap-2">
                      <Button type="submit" name="decision" value="approve">Aprovar</Button>
                      <Button variant="outline" type="submit" name="decision" value="reject">Recusar</Button>
                    </div>
                  </form>
                ) : (
                  <p className="font-semibold">{c.status === "approved" ? "Aprovada" : "Recusada"}</p>
                )}
              </div>
            ))}
            {item.status !== "resolved" && (
              <form action={resolveItem}>
                <input type="hidden" name="itemId" value={item.id} />
                <Button type="submit">Marcar como devolvido / resolvido</Button>
              </form>
            )}
          </section>
        ) : !user ? (
          canClaim && (
            <p className="rounded border border-gray-200 bg-white p-4">
              <Link href={`/login?next=/item/${item.id}`} className="font-semibold text-primary underline">Entre</Link>{" "}
              para {item.type === "found" ? "reivindicar este item" : "informar que o encontrou"}.
            </p>
          )
        ) : myClaim ? (
          <section className="space-y-1 rounded border border-gray-200 bg-white p-4 text-sm">
            <p className="font-semibold">
              Sua solicitação: {myClaim.status === "pending" ? "aguardando resposta" : myClaim.status === "approved" ? "aprovada" : "recusada"}
            </p>
            {myClaim.status === "approved" && myClaim.owner_message && (
              <p className="whitespace-pre-line rounded bg-green-50 p-2">{myClaim.owner_message}</p>
            )}
          </section>
        ) : (
          canClaim && (account?.suspended ? <SuspendedNotice reason={account.suspendedReason} />
            : !account?.termsAccepted ? <TermsGate />
            : <ClaimForm itemId={item.id} type={item.type} question={item.verification_question ?? null} />)
        )}

        {!isOwner && item.status !== "resolved" && (
          <div className="border-t border-gray-200 pt-3">
            {!user ? (
              <Link href={`/login?next=/item/${item.id}`} className="text-sm text-gray-600 underline">Entre para denunciar este anúncio</Link>
            ) : account?.suspended ? null : !account?.termsAccepted ? null : (
              <ReportForm itemId={item.id} />
            )}
          </div>
        )}
      </main>
    </>
  );
}
