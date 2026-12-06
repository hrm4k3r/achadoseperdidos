import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getTenant } from "@/lib/tenant";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { readableOn } from "@/lib/color";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });


export async function generateViewport(): Promise<Viewport> {
  const tenant = await getTenant();
  return { themeColor: tenant?.primary_color ?? "#0f766e", width: "device-width", initialScale: 1 };
}

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenant();
  return {
    appleWebApp: { capable: true, title: tenant?.name ?? "Achados e Perdidos", statusBarStyle: "default" },
    icons: { apple: "/pwa-icon/180" },
    title: tenant ? `${tenant.name} — Achados e Perdidos` : "Achados e Perdidos",
    description: tenant
      ? `Achados e perdidos de ${tenant.city}/${tenant.state}: objetos, documentos e animais.`
      : "Plataforma de achados e perdidos comunitários.",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenant = await getTenant();
  // Variáveis CSS por tenant: troca toda a identidade visual em tempo de execução.
  const style = tenant
    ? ({
        "--primary": tenant.primary_color,
        "--ring": tenant.primary_color,
        "--primary-foreground": readableOn(tenant.primary_color),
        "--brand-secondary": tenant.secondary_color,
      } as React.CSSProperties)
    : undefined;

  return (
    <html lang="pt-BR" className={cn("font-sans", geist.variable)} style={style}>
      <body>
        {tenant?.plan_status === "suspended" ? (
          <main className="mx-auto max-w-xl p-8">
            <h1 className="text-2xl font-bold">Serviço temporariamente indisponível</h1>
            <p className="mt-2">O {tenant.name} está fora do ar no momento. Tente novamente mais tarde.</p>
          </main>
        ) : tenant ? (
          <>
            {children}
            <footer className="mx-auto mt-10 max-w-5xl px-4 pb-8 text-center text-xs text-gray-500">
              <a href="/termos" className="underline">Termos de Uso e Privacidade</a>
            </footer>
          </>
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
