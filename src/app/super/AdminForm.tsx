"use client";

import { useActionState } from "react";
import { setCityAdmin, type SuperState } from "./actions";

export default function AdminForm({ tenantId }: { tenantId: string }) {
  const [state, action, pending] = useActionState<SuperState, FormData>(setCityAdmin, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="tenantId" value={tenantId} />
      <label className="text-xs font-medium text-gray-700">E-mail da pessoa
        <input name="email" type="email" required className="block rounded border border-gray-300 px-2 py-1 text-sm" />
      </label>
      <button name="role" value="tenant_admin" disabled={pending} className="rounded bg-primary px-3 py-1 text-sm font-semibold text-white disabled:opacity-60">Tornar administrador</button>
      <button name="role" value="citizen" disabled={pending} className="rounded border border-gray-300 px-3 py-1 text-sm font-semibold disabled:opacity-60">Remover administrador</button>
      <div className="w-full">
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm text-green-800">{state.message}</p>}
      </div>
    </form>
  );
}
