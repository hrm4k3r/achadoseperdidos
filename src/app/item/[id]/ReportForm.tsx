"use client";

import { useActionState, useState } from "react";
import { createReport, type FormState } from "@/app/actions";
import { REPORT_REASONS } from "@/lib/rules";

export default function ReportForm({ itemId }: { itemId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(createReport, {});

  if (state.ok) return <p role="status" className="text-sm text-green-800">Denúncia enviada. Obrigado por ajudar a manter a comunidade segura.</p>;
  if (!open) return <button onClick={() => setOpen(true)} className="text-sm text-gray-600 underline">Denunciar este anúncio</button>;

  return (
    <form action={action} className="space-y-2 rounded border border-gray-200 bg-white p-3 text-sm">
      <input type="hidden" name="itemId" value={itemId} />
      <label className="block font-medium" htmlFor="reason">Motivo</label>
      <select id="reason" name="reason" required defaultValue="" className="w-full rounded border border-gray-300 px-2 py-1">
        <option value="" disabled>Escolha…</option>
        {Object.entries(REPORT_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <textarea name="details" rows={2} maxLength={500} placeholder="Detalhes (opcional)"
        className="w-full rounded border border-gray-300 px-2 py-1" />
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="rounded bg-red-700 px-3 py-1 font-semibold text-white disabled:opacity-60">
          {pending ? "Enviando…" : "Enviar denúncia"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-1 underline">Cancelar</button>
      </div>
    </form>
  );
}
