"use client";

import { useActionState } from "react";
import { updateNeighborhoods, type AdminState } from "./actions";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
export default function NeighborhoodsForm({ current }: { current: string[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(updateNeighborhoods, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="neighborhoods" className="block text-sm font-medium">Um bairro por linha</label>
      <Textarea id="neighborhoods" name="neighborhoods" rows={Math.min(12, Math.max(4, current.length + 1))}
        defaultValue={current.join("\n")} />
      <p className="text-xs text-gray-600">
        Aparecem no formulário de publicação e no filtro da vitrine. Remover um bairro não apaga os anúncios que já o usam,
        mas eles deixam de aparecer ao filtrar por ele.
      </p>
      {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
      {state.ok && <Alert><AlertDescription>Bairros atualizados.</AlertDescription></Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar bairros"}
      </Button>
    </form>
  );
}
