export const CATEGORIES = [
  "Documentos",
  "Pets",
  "Chaves",
  "Eletrônicos",
  "Carteiras/Bolsas",
  "Outros",
] as const;

/** Detecta números longos (CPF, RG, CNH, cartão…) que não devem aparecer em itens encontrados. */
export function looksLikeSensitiveNumber(text: string): boolean {
  if (/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(text)) return true;
  return /\d[\d.\-\s]{5,}\d/.test(text) && text.replace(/\D/g, "").length >= 7;
}

export const MAX_PHOTOS = 3;

/** Só aceita caminhos internos como destino de redirecionamento (evita open redirect). */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export const REPORT_REASONS = {
  spam: "Spam ou propaganda",
  improprio: "Conteúdo impróprio ou ofensivo",
  dados_sensiveis: "Expõe dados pessoais ou de documentos",
  golpe: "Suspeita de golpe ou fraude",
  duplicado: "Anúncio duplicado",
  outro: "Outro motivo",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

export const TERMS_VERSION = "1.0";
