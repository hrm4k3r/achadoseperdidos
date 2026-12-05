export function photoUrl(path: string | null | undefined): string | null {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/item-images/${path}` : null;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export const TYPE_LABEL = { lost: "Perdido", found: "Encontrado" } as const;

/** Badge de urgência: perdidos de alto impacto (documentos/pets) ou itens muito recentes. */
export function urgencyBadge(type: string, category: string, createdAt: string): string | null {
  if (type === "lost" && (category === "Pets" || category === "Documentos")) return "Urgente";
  if (Date.now() - new Date(createdAt).getTime() < 48 * 3600 * 1000) return "Novo";
  return null;
}

export function whatsappShareUrl(title: string, type: string, link: string): string {
  const tag = type === "lost" ? "PROCURA-SE" : "ENCONTRADO";
  return `https://wa.me/?text=${encodeURIComponent(`${tag}: ${title}\n${link}`)}`;
}

/** Data (YYYY-MM-DD) de `days` dias atrás. */
export function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}
