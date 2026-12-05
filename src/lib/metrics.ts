import { createHash } from "crypto";
import { headers } from "next/headers";

// Pré-visualizadores de link, robôs e ferramentas de linha de comando não contam como visualização/clique.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|monitor/i;

/**
 * Credenciais para as funções de métricas do banco: segredo do servidor (METRICS_SECRET) e uma
 * impressão digital anônima do visitante (hash de IP + navegador; o IP em si nunca é gravado).
 * Sem segredo, ou para bots, `secret` vai vazio: o banco ignora a contagem (o redirecionamento continua).
 */
export async function metricsContext(): Promise<{ secret: string; fp: string }> {
  const h = await headers();
  const configured = process.env.METRICS_SECRET ?? "";
  const ua = h.get("user-agent") ?? "";
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  const fp = createHash("sha256").update(`${configured}|${ip}|${ua}`).digest("hex").slice(0, 32);
  return { secret: BOT.test(ua) ? "" : configured, fp };
}
