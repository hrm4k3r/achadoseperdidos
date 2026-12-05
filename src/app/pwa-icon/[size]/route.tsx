import { ImageResponse } from "next/og";
import { getTenant } from "@/lib/tenant";

const SIZES = new Set([180, 192, 512]);

// Ícone do PWA na cor da cidade. ?maskable=1 usa fundo total e glifo menor (zona segura).
export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Tamanho inválido", { status: 404 });
  const maskable = new URL(request.url).searchParams.get("maskable") === "1";
  const t = await getTenant();
  const bg = t?.primary_color ?? "#0f766e";
  const glyph = Math.round(size * (maskable ? 0.5 : 0.66));

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: size, height: size, background: bg,
        alignItems: "center", justifyContent: "center", borderRadius: maskable ? 0 : size * 0.22 }}>
        <svg width={glyph} height={glyph} viewBox="0 0 64 64">
          <circle cx="28" cy="28" r="14" fill="none" stroke="#fff" strokeWidth="5" />
          <path d="M21.5 28.5l5 5 9.5-10" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38.5 38.5L50 50" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } },
  );
}
