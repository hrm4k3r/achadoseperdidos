import { headers } from "next/headers";
import { resolveTenant } from "@/lib/tenant";

export default async function Home() {
  const tenant = await resolveTenant((await headers()).get("x-tenant-host") ?? "");
  if (!tenant) return null;
  return (
    <>
      <header className="bg-primary px-6 py-5 text-white">
        <h1 className="text-2xl font-bold">{tenant.name}</h1>
        <p className="text-sm opacity-90">
          Achados e Perdidos · {tenant.city}/{tenant.state}
        </p>
      </header>
      <main className="mx-auto max-w-3xl p-6">
        <p className="text-accent font-semibold">Vitrine em construção (Dia 3 do Sprint 1).</p>
      </main>
    </>
  );
}
