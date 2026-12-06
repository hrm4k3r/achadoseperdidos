"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { CATEGORIES, MAX_PHOTOS, looksLikeSensitiveNumber } from "@/lib/rules";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
type Props = { tenantId: string; userId: string; neighborhoods: string[] };

/** Redimensiona (lado maior 1600px) e converte para JPEG antes do upload. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao processar a imagem"))), "image/jpeg", 0.82),
  );
}

export default function PublishForm({ tenantId, userId, neighborhoods }: Props) {
  const router = useRouter();
  const [type, setType] = useState<"lost" | "found">("lost");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [neighborhood, setNeighborhood] = useState(neighborhoods[0] ?? "");
  const [otherNeighborhood, setOtherNeighborhood] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [question, setQuestion] = useState("");
  const [hidePhoto, setHidePhoto] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isFound = type === "found";
  const forceHide = isFound && category === "Documentos"; // regra de privacidade (também aplicada no banco)
  const hood = neighborhood === "__other" || neighborhoods.length === 0 ? otherNeighborhood.trim() : neighborhood;

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > MAX_PHOTOS) setError(`Máximo de ${MAX_PHOTOS} fotos.`);
    else setError("");
    setFiles(picked.slice(0, MAX_PHOTOS));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!hood) return setError("Informe o bairro ou ponto de referência.");
    if (new Date(eventDate) > new Date()) return setError("A data não pode estar no futuro.");
    if (isFound && (looksLikeSensitiveNumber(title) || looksLikeSensitiveNumber(description))) {
      return setError(
        "Não escreva números de documentos na descrição pública. Use a pergunta de verificação para confirmar o dono.",
      );
    }
    if (isFound && !question.trim()) {
      return setError("Informe uma pergunta de verificação para validar o verdadeiro dono.");
    }

    setBusy(true);
    const supabase = createBrowserSupabase();
    try {
      const { data: item, error: insertError } = await supabase
        .from("items")
        .insert({
          tenant_id: tenantId,
          user_id: userId,
          type,
          category,
          title: title.trim(),
          description: description.trim() || null,
          neighborhood: hood,
          event_date: eventDate,
          verification_question: isFound ? question.trim() : null,
          hide_photo_publicly: isFound && (hidePhoto || forceHide),
        })
        .select("id")
        .single();
      if (insertError || !item) {
        throw new Error(
          insertError?.code === "42501"
            ? "Sua conta pertence a outra cidade. Entre com um e-mail cadastrado nesta cidade."
            : (insertError?.message ?? "Erro ao salvar"),
        );
      }

      for (const [i, file] of files.entries()) {
        const blob = await compress(file);
        const path = `${tenantId}/${userId}/${crypto.randomUUID()}.jpg`;
        const up = await supabase.storage.from("item-images").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw new Error(`Item salvo, mas a foto ${i + 1} falhou: ${up.error.message}`);
        const { error: imgError } = await supabase
          .from("item_images")
          .insert({ item_id: item.id, tenant_id: tenantId, storage_path: path, display_order: i });
        if (imgError) throw new Error(`Item salvo, mas a foto ${i + 1} falhou: ${imgError.message}`);
      }
      router.push(`/item/${item.id}?publicado=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
      setBusy(false);
    }
  }

  const label = "block text-sm font-medium mb-1";

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className={label}>O que aconteceu?</legend>
        {(["lost", "found"] as const).map((t) => (
          <label
            key={t}
            className={`cursor-pointer rounded border-2 px-3 py-3 text-center font-semibold ${
              type === t ? "border-primary bg-primary text-white" : "border-gray-300"
            }`}
          >
            <input type="radio" name="type" className="sr-only" checked={type === t} onChange={() => setType(t)} />
            {t === "lost" ? "Perdi algo" : "Encontrei algo"}
          </label>
        ))}
      </fieldset>

      <div>
        <label className={label} htmlFor="category">Categoria</label>
        <NativeSelect className="w-full" id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </NativeSelect>
      </div>

      <div>
        <label className={label} htmlFor="title">Título curto</label>
        <Input id="title" required maxLength={120} value={title}
          onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Carteira preta de couro" />
      </div>

      <div>
        <label className={label} htmlFor="description">Descrição pública</label>
        <Textarea id="description" rows={3} value={description}
          onChange={(e) => setDescription(e.target.value)} />
        {isFound && (
          <p className="mt-1 text-xs text-amber-800">
            Não informe números de documentos nem detalhes que só o dono saberia. Eles ficam para a pergunta de
            verificação.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="neighborhood">Bairro / ponto de referência</label>
          {neighborhoods.length > 0 && (
            <NativeSelect className="w-full" id="neighborhood" value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}>
              {neighborhoods.map((n) => (
                <option key={n}>{n}</option>
              ))}
              <option value="__other">Outro…</option>
            </NativeSelect>
          )}
          {(neighborhoods.length === 0 || neighborhood === "__other") && (
            <Input aria-label="Outro bairro" value={otherNeighborhood}
              onChange={(e) => setOtherNeighborhood(e.target.value)} maxLength={80} />
          )}
        </div>
        <div>
          <label className={label} htmlFor="date">Data</label>
          <Input id="date" type="date" required value={eventDate}
            max={new Date().toISOString().slice(0, 10)} onChange={(e) => setEventDate(e.target.value)} />
        </div>
      </div>

      {isFound && (
        <div className="space-y-3 rounded border border-amber-300 bg-amber-50 p-3">
          <div>
            <label className={label} htmlFor="question">Pergunta de verificação (privada)</label>
            <Input id="question" value={question} onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ex.: Qual a cor da capa do celular?" maxLength={200} />
            <p className="mt-1 text-xs text-gray-700">
              Só quem reivindicar o item verá esta pergunta. Não aparece na vitrine pública.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={hidePhoto || forceHide} disabled={forceHide}
              onChange={(e) => setHidePhoto(e.target.checked)} />
            Ocultar a foto na vitrine pública até validar o dono{forceHide && " (obrigatório para documentos)"}
          </label>
        </div>
      )}

      <div>
        <label className={label} htmlFor="photos">Fotos (até {MAX_PHOTOS})</label>
        <input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onFiles} />
      </div>

      {error && (
        <Alert variant="destructive"><AlertDescription>
          {error}
        </AlertDescription></Alert>
      )}

      <Button className="w-full" type="submit" disabled={busy}>
        {busy ? "Publicando…" : "Publicar"}
      </Button>
    </form>
  );
}
