"use client";

import { useActionState } from "react";
import { updateNeighborhoods, type AdminState } from "./actions";

export default function NeighborhoodsForm({ current }: { current: string[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(updateNeighborhoods, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="neighborhoods" className="block text-sm font-medium">Um bairro por linha</label>
      <textarea id="neighborhoods" name="neighborhoods" rows={Math.min(12, Math.max(4, current.length + 1))}
        defaultValue={current.join("\n")} className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
      <p className="text-xs text-gray-600">
        Aparecem no formulário de publicação e no filtro da vitrine. Remover um bairro não apaga os anúncios que já o usam,
        mas eles deixam de aparecer ao filtrar por ele.
      </p>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-green-800">Bairros atualizados.</p>}
      <button disabled={pending} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Salvando…" : "Salvar bairros"}
      </button>
    </form>
  );
}
