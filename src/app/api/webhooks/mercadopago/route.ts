import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getPayment, paymentsEnabled, verifyWebhookSignature } from "@/lib/mercadopago";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Aviso do Mercado Pago. Não confiamos no corpo: validamos a assinatura (se MERCADOPAGO_WEBHOOK_SECRET existir),
 * consultamos o pagamento na API e só então pedimos ao banco para liberar o destaque.
 */
export async function POST(request: NextRequest) {
  if (!paymentsEnabled()) return NextResponse.json({ ok: false }, { status: 503 });

  let dataId = request.nextUrl.searchParams.get("data.id") ?? "";
  let type = request.nextUrl.searchParams.get("type") ?? request.nextUrl.searchParams.get("topic") ?? "";
  if (!dataId) {
    const body = (await request.json().catch(() => null)) as { data?: { id?: string | number }; type?: string } | null;
    dataId = body?.data?.id != null ? String(body.data.id) : "";
    type = type || body?.type || "";
  }
  if (type && type !== "payment") return NextResponse.json({ ok: true, ignored: true });
  if (!dataId) return NextResponse.json({ ok: false }, { status: 400 });

  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (secret && !verifyWebhookSignature({
    signature: request.headers.get("x-signature"), requestId: request.headers.get("x-request-id"), dataId, secret,
  })) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const payment = await getPayment(dataId);
    if (payment.status !== "approved" || !payment.externalReference || !UUID.test(payment.externalReference)) {
      return NextResponse.json({ ok: true, status: payment.status });
    }
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { data, error } = await supabase.rpc("confirm_boost_payment", {
      p_boost: payment.externalReference, p_payment_id: payment.id,
      p_amount_cents: payment.amountCents, p_secret: process.env.PAYMENTS_SECRET,
    });
    if (error) return NextResponse.json({ ok: false }, { status: 500 }); // o Mercado Pago tenta de novo
    return NextResponse.json({ ok: true, confirmed: data === true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 }); // falha temporária: nova tentativa
  }
}
