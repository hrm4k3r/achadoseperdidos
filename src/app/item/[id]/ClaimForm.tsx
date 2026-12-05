"use client";

import { useActionState } from "react";
import { createClaim, type FormState } from "@/app/actions";

export default function ClaimForm({
  itemId, type, question,
}: { itemId: string; type: "lost" | "found"; question: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createClaim, {});
  const field = "w-full rounded border border-gray-300 px-3 py-2";

  if (state.ok) {
    return (
      <p role="status" className="rounded bg-green-50 p-4 text-green-900">
        Solicitação enviada! Quem publicou será avisado e decidirá como seguir. Acompanhe em <strong>Minhas</strong>.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded border border-gray-200 bg-white p-4">
      <h2 className="font-semibold">{type === "found" ? "Este item é meu" : "Eu encontrei"}</h2>
      <input type="hidden" name="itemId" value={itemId} />
      {question && (
        <div>
          <label htmlFor="answer" className="mb-1 block text-sm font-medium">{question}</label>
          <input id="answer" name="answer" required maxLength={500} className={field} />
        </div>
      )}
      <div>
        <label htmlFor="contact" className="mb-1 block text-sm font-medium">Seu contato (telefone ou e-mail)</label>
        <input id="contact" name="contact" required minLength={5} maxLength={200} className={field} />
        <p className="mt-1 text-xs text-gray-600">Só quem publicou verá seu contato.</p>
      </div>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="w-full rounded bg-primary px-4 py-2 font-semibold text-white disabled:opacity-60">
        {pending ? "Enviando…" : "Enviar solicitação"}
      </button>
    </form>
  );
}
