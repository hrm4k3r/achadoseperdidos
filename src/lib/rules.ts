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
