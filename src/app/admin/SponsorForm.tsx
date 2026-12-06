"use client";

import { useActionState, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { createSponsor, type AdminState } from "./actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
      <Input name="company_name" required placeholder="Nome da empresa" />
      <Input name="target_url" placeholder="Link de destino (https://…)" />
      <NativeSelect className="w-full" name="slot" defaultValue="feed">
        <option value="header">Topo da vitrine</option>
        <option value="feed">Meio da vitrine</option>
        <option value="footer">Rodapé</option>
      </NativeSelect>
      <div>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="text-sm" />
        {uploading && <p className="text-xs text-gray-600">Enviando banner…</p>}
        {bannerPath && <p className="text-xs text-green-800">Banner enviado.</p>}
        {upError && <p className="text-xs text-red-700">{upError}</p>}
      </div>
      <input type="hidden" name="banner_path" value={bannerPath} />
      <label className="text-xs text-gray-600">Início da vigência<Input type="date" name="starts_at" /></label>
      <label className="text-xs text-gray-600">Fim da vigência<Input type="date" name="ends_at" /></label>
      <div className="sm:col-span-2">
        {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
        {state.ok && <Alert><AlertDescription>Apoiador cadastrado.</AlertDescription></Alert>}
        <Button type="submit" disabled={pending || uploading}>
          {pending ? "Salvando…" : "Adicionar apoiador"}
        </Button>
      </div>
    </form>
  );
}
