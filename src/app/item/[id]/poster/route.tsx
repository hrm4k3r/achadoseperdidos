import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { getTenant } from "@/lib/tenant";
import { getOrigin } from "@/lib/origin";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatDate, photoUrl } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function toDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${res.headers.get("content-type") ?? "image/jpeg"};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

// Cartaz digital: ?formato=story (1080x1920, padrão) | og (1200x630); ?baixar=1 força download.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const story = url.searchParams.get("formato") !== "og";
  const download = url.searchParams.get("baixar") === "1";

  const tenant = await getTenant();
  if (!tenant || !UUID.test(id)) return new Response("Não encontrado", { status: 404 });

  // Só itens públicos (view sem dados privados); foto só se a RLS liberar a capa.
  const supabase = await createServerSupabase();
  const { data: item } = await supabase
    .from("public_items").select("id,type,category,title,neighborhood,event_date")
    .eq("id", id).eq("tenant_id", tenant.id).maybeSingle();
  if (!item) return new Response("Não encontrado", { status: 404 });

  const { data: img } = await supabase
    .from("item_images").select("storage_path").eq("item_id", id).order("display_order").limit(1).maybeSingle();
  const photoLink = photoUrl(img?.storage_path);
  const photo = photoLink ? await toDataUri(photoLink) : null;

  const itemUrl = `${await getOrigin()}/item/${id}`;
  const qr = await QRCode.toDataURL(itemUrl, { margin: 1, width: 480, errorCorrectionLevel: "M" });

  const lost = item.type === "lost";
  const tag = lost ? "PROCURA-SE" : "ENCONTRADO";
  const tagColor = lost ? "#dc2626" : "#059669";
  const meta = `${item.category} · ${item.neighborhood ?? "—"} · ${formatDate(item.event_date)}`;
  const W = story ? 1080 : 1200;
  const H = story ? 1920 : 630;

  const photoBox = (w: number, h: number) =>
    photo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo} width={w} height={h} style={{ objectFit: "cover", borderRadius: 24 }} alt="" />
    ) : (
      <div style={{ display: "flex", width: w, height: h, borderRadius: 24, background: "#e5e7eb",
        alignItems: "center", justifyContent: "center", fontSize: story ? 44 : 28, color: "#6b7280" }}>
        {item.category}
      </div>
    );

  const element = story ? (
    <div style={{ display: "flex", flexDirection: "column", width: W, height: H, background: "#fff", fontFamily: "Geist, sans-serif" }}>
      <div style={{ display: "flex", background: tagColor, color: "#fff", fontSize: 120, fontWeight: 700,
        padding: "70px 60px", justifyContent: "center" }}>{tag}</div>
      <div style={{ display: "flex", padding: 40, justifyContent: "center" }}>{photoBox(1000, 760)}</div>
      <div style={{ display: "flex", flexDirection: "column", padding: "0 60px", flex: 1 }}>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, color: "#111827", lineHeight: 1.1 }}>{item.title}</div>
        <div style={{ display: "flex", fontSize: 40, color: "#4b5563", marginTop: 24 }}>{meta}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 50, gap: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={360} height={360} alt="" />
          <div style={{ display: "flex", flexDirection: "column", fontSize: 44, color: "#111827" }}>
            <div style={{ display: "flex" }}>Escaneie o QR Code</div>
            <div style={{ display: "flex", marginTop: 12, color: "#4b5563", fontSize: 38 }}>
              {lost ? "e ajude a encontrar" : "e veja se é seu"}
            </div>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", background: tenant.primary_color, color: "#fff", fontSize: 42,
        padding: "34px 60px", justifyContent: "center" }}>
        {tenant.name} · {tenant.city}/{tenant.state}
      </div>
    </div>
  ) : (
    <div style={{ display: "flex", width: W, height: H, background: "#fff", fontFamily: "Geist, sans-serif" }}>
      <div style={{ display: "flex", padding: 30 }}>{photoBox(420, 570)}</div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "30px 30px 30px 0" }}>
        <div style={{ display: "flex", color: tagColor, fontSize: 56, fontWeight: 700 }}>{tag}</div>
        <div style={{ display: "flex", fontSize: 46, fontWeight: 700, color: "#111827", marginTop: 12, lineHeight: 1.1 }}>{item.title}</div>
        <div style={{ display: "flex", fontSize: 26, color: "#4b5563", marginTop: 14 }}>{meta}</div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 28, color: tenant.primary_color }}>{tenant.name}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={190} height={190} alt="" />
        </div>
      </div>
    </div>
  );

  const headers: Record<string, string> = { "Cache-Control": "public, max-age=300, s-maxage=300" };
  if (download) headers["Content-Disposition"] = `attachment; filename="cartaz-${id.slice(0, 8)}.png"`;
  return new ImageResponse(element, { width: W, height: H, headers });
}
