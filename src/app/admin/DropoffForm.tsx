"use client";

import { useActionState } from "react";
import { createDropoff, type AdminState } from "./actions";

export default function DropoffForm({ neighborhoods }: { neighborhoods: string[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(createDropoff, {});
  const f = "w-full rounded border border-gray-300 px-2 py-1 text-sm";
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-2">
      <input name="business_name" required placeholder="Nome do comércio" className={f} />
      <input name="category" placeholder="Categoria (farmácia, padaria…)" className={f} />
      <input name="address" placeholder="Endereço" className={f} />
      <input name="neighborhood" list="hoods" placeholder="Bairro" className={f} />
      <datalist id="hoods">{neighborhoods.map((n) => <option key={n} value={n} />)}</datalist>
      <input name="opening_hours" placeholder="Horário (ex.: Seg–Sex 8h–18h)" className={f} />
      <input name="maps_url" placeholder="Link do Google Maps (https://…)" className={f} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_sponsor" /> Apoiador oficial</label>
      <div className="sm:col-span-2">
        {state.error && <p role="alert" className="mb-2 text-sm text-red-700">{state.error}</p>}
        {state.ok && <p role="status" className="mb-2 text-sm text-green-800">Ponto cadastrado.</p>}
        <button disabled={pending} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Salvando…" : "Adicionar ponto"}
        </button>
      </div>
    </form>
  );
}
