import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import { paymentsEnabled } from "@/lib/mercadopago";
import Header from "@/components/Header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import BoostForm from "./BoostForm";
import BoostCheckout from "./BoostCheckout";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function BoostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await getTenant();
  if (!tenant || !UUID.test(id)) return null;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=/item/${id}/impulsionar`);

  const { data: item } = await supabase.from("items").select("id,title,status,is_featured,featured_until")
    .eq("id", id).eq("tenant_id", tenant.id).eq("user_id", auth.user.id).maybeSingle();

  const now = new Date().toISOString();
  const { data: pending } = item
    ? await supabase.from("boosts").select("id,pix_copy_paste,pix_qr_base64,expires_at")
        .eq("item_id", id).eq("status", "pending").gt("expires_at", now)
        .order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const featuredUntil = item?.is_featured && item.featured_until && item.featured_until > now ? item.featured_until : null;
  const price = tenant.boost_price_cents ?? 500;

  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-xl space-y-5 p-4">
        <Link href={`/item/${id}`} className="text-sm font-semibold text-primary">← Voltar ao item</Link>
        <h1 className="text-2xl font-bold">Impulsionar ocorrência</h1>

        {!item ? (
          <Alert variant="destructive"><AlertDescription>Ocorrência não encontrada ou não pertence à sua conta.</AlertDescription></Alert>
        ) : (
          <>
            <p className="text-gray-700">
              <span className="font-semibold">{item.title}</span> ficará no <strong>topo da vitrine de {tenant.city}</strong> por
              72 horas. Você também recebe o pacote de artes para compartilhar.
            </p>

            {featuredUntil && (
              <Alert><AlertDescription>
                Destaque ativo até {when(featuredUntil)}. Um novo pagamento soma mais 72 horas.
              </AlertDescription></Alert>
            )}

            {item.status !== "active" ? (
              <Alert variant="destructive"><AlertDescription>Só ocorrências ativas podem ser impulsionadas.</AlertDescription></Alert>
            ) : !paymentsEnabled() ? (
              <Alert><AlertDescription>O impulsionamento ainda não está disponível nesta cidade. Volte em breve.</AlertDescription></Alert>
            ) : pending?.pix_copy_paste ? (
              <section className="space-y-3 rounded border border-gray-200 bg-white p-4">
                <p className="font-semibold">Pague {brl(price)} via Pix</p>
                <BoostCheckout boostId={pending.id} copyPaste={pending.pix_copy_paste} qrBase64={pending.pix_qr_base64} />
                <p className="text-xs text-gray-500">Este código vale até {pending.expires_at ? when(pending.expires_at) : "30 minutos"}.</p>
              </section>
            ) : (
              <section className="space-y-3 rounded border border-gray-200 bg-white p-4">
                <p>Valor: <strong>{brl(price)}</strong> via Pix · destaque de 72 horas.</p>
                <p className="text-xs text-gray-500">
                  O impulsionamento aumenta a visibilidade, mas não garante que o item será encontrado. Pagamento processado pelo Mercado Pago.
                </p>
                <BoostForm itemId={id} priceLabel={brl(price)} />
              </section>
            )}

            {featuredUntil && (
              <section className="space-y-2 rounded border border-gray-200 bg-white p-4">
                <h2 className="font-semibold">Pacote de artes</h2>
                <div className="flex flex-wrap gap-2 text-sm font-semibold">
                  <a className="rounded border border-gray-400 px-3 py-2" href={`/item/${id}/poster?baixar=1`}>Stories (vertical)</a>
                  <a className="rounded border border-gray-400 px-3 py-2" href={`/item/${id}/poster?formato=og&baixar=1`}>Feed (horizontal)</a>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
