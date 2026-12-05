import type { MetadataRoute } from "next";
import { getTenant } from "@/lib/tenant";

// Manifest do PWA por tenant: nome, cores e ícones da cidade.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTenant();
  return {
    name: t ? `${t.name} — Achados e Perdidos` : "Achados e Perdidos",
    short_name: t?.name ?? "Achados e Perdidos",
    description: t ? `Achados e perdidos de ${t.city}/${t.state}` : "Achados e perdidos comunitários",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "pt-BR",
    background_color: "#ffffff",
    theme_color: t?.primary_color ?? "#0f766e",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
