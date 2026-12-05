import Link from "next/link";
import { formatDate, photoUrl, TYPE_LABEL, urgencyBadge, whatsappShareUrl } from "@/lib/format";

export type FeedItem = {
  id: string; type: "lost" | "found"; category: string; title: string; neighborhood: string | null;
  event_date: string; created_at: string; is_featured: boolean; cover_path: string | null;
};

export default function ItemCard({ item, origin }: { item: FeedItem; origin: string }) {
  const img = photoUrl(item.cover_path);
  const badge = urgencyBadge(item.type, item.category, item.created_at);
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <Link href={`/item/${item.id}`} className="block">
        <div className="relative aspect-[4/3] bg-gray-100">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-gray-500">Sem foto</div>
          )}
          <span className={`absolute left-2 top-2 rounded px-2 py-1 text-xs font-bold text-white ${item.type === "lost" ? "bg-red-600" : "bg-emerald-600"}`}>
            {TYPE_LABEL[item.type]}
          </span>
          {item.is_featured && (
            <span className="absolute right-2 top-2 rounded bg-yellow-400 px-2 py-1 text-xs font-bold text-black">Destaque</span>
          )}
          {badge && (
            <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-xs font-semibold text-white">{badge}</span>
          )}
        </div>
        <div className="p-3">
          <h3 className="font-semibold leading-snug">{item.title}</h3>
          <p className="mt-1 text-sm text-gray-600">
            {item.category} · {item.neighborhood ?? "Bairro não informado"} · {formatDate(item.event_date)}
          </p>
        </div>
      </Link>
      <a
        href={whatsappShareUrl(item.title, item.type, `${origin}/item/${item.id}`)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto border-t border-gray-100 px-3 py-2 text-center text-sm font-semibold text-emerald-700"
      >
        Compartilhar no WhatsApp
      </a>
    </article>
  );
}
