import { getTenant } from "@/lib/tenant";

export default async function Home() {
  const tenant = await getTenant();
  if (!tenant) return null;
  return (
    <>
      <header className="flex items-center gap-4 bg-primary px-6 py-5 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tenant.logo_url ?? "/logo.svg"} alt="" className="h-12 w-12 rounded-xl bg-white/15" />
        <div>
          <h1 className="text-2xl font-bold">{tenant.name}</h1>
          <p className="text-sm opacity-90">
            Achados e Perdidos · {tenant.city}/{tenant.state}
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-6">
        <p className="text-accent font-semibold">Vitrine em construção (Dia 3 do Sprint 1).</p>
      </main>
    </>
  );
}
