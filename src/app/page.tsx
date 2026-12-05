import Link from "next/link";
import { getTenant } from "@/lib/tenant";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ publicado?: string }>;
}) {
  const { publicado } = await searchParams;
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
        {publicado && (
          <p role="status" className="mb-4 rounded bg-green-50 p-3 text-green-900">
            Ocorrência publicada com sucesso!
          </p>
        )}
        <Link href="/publicar" className="inline-block rounded bg-primary px-4 py-2 font-semibold text-white">
          Publicar achado ou perdido
        </Link>
        <p className="mt-6 font-semibold text-accent">Vitrine em construção (Dia 3 do Sprint 1).</p>
      </main>
    </>
  );
}
