import { sponsorAssetUrl, type Sponsor } from "@/lib/sponsors";

export default function SponsorBanner({ sponsors, label = "Apoiador oficial" }: { sponsors: Sponsor[]; label?: string }) {
  if (!sponsors.length) return null;
  return (
    <div className="space-y-2">
      {sponsors.map((s) => {
        const img = sponsorAssetUrl(s.banner_url ?? s.logo_url);
        const inner = img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={s.company_name} className="max-h-32 w-full rounded object-contain" />
        ) : (
          <span className="font-semibold">{s.company_name}</span>
        );
        return (
          <div key={s.id} className="rounded border border-gray-200 bg-white p-2 text-center">
            <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-500">{label}</p>
            {s.target_url ? (
              <a href={`/go/${s.id}`} target="_blank" rel="sponsored noopener noreferrer" className="block">{inner}</a>
            ) : inner}
          </div>
        );
      })}
    </div>
  );
}
