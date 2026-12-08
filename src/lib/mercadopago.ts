import { createHmac, timingSafeEqual } from "crypto";

const API = "https://api.mercadopago.com";

/** Pagamentos por Pix só funcionam com as duas chaves de servidor configuradas. */
export function paymentsEnabled(): boolean {
  return !!process.env.MERCADOPAGO_ACCESS_TOKEN && !!process.env.PAYMENTS_SECRET;
}

/** ISO 8601 no fuso de Brasília (-03:00), formato aceito pelo Mercado Pago em date_of_expiration. */
export function brasiliaIso(date: Date): string {
  const shifted = new Date(date.getTime() - 3 * 3600 * 1000);
  return shifted.toISOString().replace("Z", "-03:00");
}

export type PixPayment = {
  id: string;
  status: string;
  amountCents: number;
  externalReference: string | null;
  copyPaste: string | null;
  qrBase64: string | null;
  expiresAt: string | null;
};

type MpPayment = {
  id: number | string;
  status: string;
  transaction_amount: number;
  external_reference?: string | null;
  date_of_expiration?: string | null;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
};

function normalize(p: MpPayment): PixPayment {
  return {
    id: String(p.id),
    status: p.status,
    amountCents: Math.round(p.transaction_amount * 100),
    externalReference: p.external_reference ?? null,
    copyPaste: p.point_of_interaction?.transaction_data?.qr_code ?? null,
    qrBase64: p.point_of_interaction?.transaction_data?.qr_code_base64 ?? null,
    expiresAt: p.date_of_expiration ?? null,
  };
}

async function mp<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error("Mercado Pago não configurado");
  const { idempotencyKey, ...rest } = init;
  const res = await fetch(`${API}${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Mercado Pago respondeu ${res.status}`);
  return (await res.json()) as T;
}

/** Cria a cobrança Pix. O id do impulsionamento vai em external_reference e também como chave de idempotência. */
export async function createPixPayment(args: {
  boostId: string; amountCents: number; description: string; payerEmail: string;
  notificationUrl?: string; expiresInMinutes?: number;
}): Promise<PixPayment> {
  const expires = new Date(Date.now() + (args.expiresInMinutes ?? 30) * 60_000);
  const body = {
    transaction_amount: Number((args.amountCents / 100).toFixed(2)),
    description: args.description.slice(0, 200),
    payment_method_id: "pix",
    payer: { email: args.payerEmail },
    external_reference: args.boostId,
    date_of_expiration: brasiliaIso(expires),
    ...(args.notificationUrl ? { notification_url: args.notificationUrl } : {}),
  };
  const data = await mp<MpPayment>("/v1/payments", {
    method: "POST", body: JSON.stringify(body), idempotencyKey: args.boostId,
  });
  return normalize(data);
}

/** Consulta o pagamento direto na API (nunca confie só no corpo do webhook). */
export async function getPayment(id: string): Promise<PixPayment> {
  if (!/^\d{3,20}$/.test(id)) throw new Error("id de pagamento inválido");
  return normalize(await mp<MpPayment>(`/v1/payments/${id}`));
}

/**
 * Valida a assinatura do webhook (cabeçalho x-signature: "ts=...,v1=...").
 * Manifesto: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` assinado com HMAC-SHA256.
 */
export function verifyWebhookSignature(args: {
  signature: string | null; requestId: string | null; dataId: string; secret: string;
}): boolean {
  if (!args.signature) return false;
  const parts = Object.fromEntries(
    args.signature.split(",").map((kv) => {
      const [k, ...v] = kv.trim().split("=");
      return [k, v.join("=")];
    }),
  );
  if (!parts.ts || !parts.v1) return false;
  const id = /^[a-z0-9]+$/i.test(args.dataId) ? args.dataId.toLowerCase() : args.dataId;
  const manifest = `id:${id};request-id:${args.requestId ?? ""};ts:${parts.ts};`;
  const expected = createHmac("sha256", args.secret).update(manifest).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
