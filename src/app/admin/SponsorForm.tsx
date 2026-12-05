"use client";

import { useActionState, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { createSponsor, type AdminState } from "./actions";

async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("imagem inválida"))), "image/jpeg", 0.85));
}

export default function SponsorForm({ tenantId }: { tenantId: string }) {
  const [bannerPath, setBannerPath] = useState("");
  const [upError, setUpError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [state, action, pending] = useActionState<AdminState, FormData>(createSponsor, {});
  const f = "w-full rounded border border-gray-300 px-2 py-1 text-sm";

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setUpError("");
    try {
      const path = `${tenantId}/${crypto.randomUUID()}.jpg`;
      const { error } = await createBrowserSupabase().storage.from("sponsor-assets")
        .upload(path, await compress(file), { contentType: "image/jpeg" });
      if (error) throw error;
      setBannerPath(path);
    } catch (err) {
      setUpError(err instanceof Error ? err.message : "Falha no upload");
    } finally { setUploading(false); }
  }

  return (
    <form action={action} className="grid gap-2 sm:grid-cols-2">
      <input name="company_name" required placeholder="Nome da empresa" className={f} />
      <input name="target_url" placeholder="Link de destino (https://…)" className={f} />
      <select name="slot" className={f} defaultValue="feed">
        <option value="header">Topo da vitrine</option>
        <option value="feed">Meio da vitrine</option>
        <option value="footer">Rodapé</option>
      </select>
      <div>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="text-sm" />
        {uploading && <p className="text-xs text-gray-600">Enviando banner…</p>}
        {bannerPath && <p className="text-xs text-green-800">Banner enviado.</p>}
        {upError && <p className="text-xs text-red-700">{upError}</p>}
      </div>
      <input type="hidden" name="banner_path" value={bannerPath} />
      <label className="text-xs text-gray-600">Início da vigência<input type="date" name="starts_at" className={f} /></label>
      <label className="text-xs text-gray-600">Fim da vigência<input type="date" name="ends_at" className={f} /></label>
      <div className="sm:col-span-2">
        {state.error && <p role="alert" className="mb-2 text-sm text-red-700">{state.error}</p>}
        {state.ok && <p role="status" className="mb-2 text-sm text-green-800">Apoiador cadastrado.</p>}
        <button disabled={pending || uploading} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Salvando…" : "Adicionar apoiador"}
        </button>
      </div>
    </form>
  );
}
