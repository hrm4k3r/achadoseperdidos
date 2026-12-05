import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { resolveTenant } from "@/lib/tenant";

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await resolveTenant((await headers()).get("x-tenant-host") ?? "");
  return {
    title: tenant ? `${tenant.name} — Achados e Perdidos` : "Achados e Perdidos",
    description: tenant
      ? `Achados e perdidos de ${tenant.city}/${tenant.state}: objetos, documentos e animais.`
      : "Plataforma de achados e perdidos comunitários.",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenant = await resolveTenant((await headers()).get("x-tenant-host") ?? "");
  // Variáveis CSS por tenant: troca toda a identidade visual em tempo de execução.
  const style = tenant
    ? ({ "--primary": tenant.primary_color, "--accent": tenant.secondary_color } as React.CSSProperties)
    : undefined;

  return (
    <html lang="pt-BR">
      <body style={style}>
        {tenant ? (
          children
        ) : (
          <main className="mx-auto max-w-xl p-8">
            <h1 className="text-2xl font-bold">Cidade não encontrada</h1>
            <p className="mt-2">Este domínio não está associado a nenhum operador da plataforma.</p>
          </main>
        )}
      </body>
    </html>
  );
}
