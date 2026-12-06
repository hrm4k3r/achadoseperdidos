"use client";

import { useActionState } from "react";
import { createClaim, type FormState } from "@/app/actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
export default function ClaimForm({
  itemId, type, question,
}: { itemId: string; type: "lost" | "found"; question: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createClaim, {});

  if (state.ok) {
    return (
      <Alert><AlertDescription>
        Solicitação enviada! Quem publicou será avisado e decidirá como seguir. Acompanhe em <strong>Minhas</strong>.
      </AlertDescription></Alert>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded border border-gray-200 bg-white p-4">
      <h2 className="font-semibold">{type === "found" ? "Este item é meu" : "Eu encontrei"}</h2>
      <input type="hidden" name="itemId" value={itemId} />
      {question && (
        <div>
          <label htmlFor="answer" className="mb-1 block text-sm font-medium">{question}</label>
          <Input id="answer" name="answer" required maxLength={500} />
        </div>
      )}
      <div>
        <label htmlFor="contact" className="mb-1 block text-sm font-medium">Seu contato (telefone ou e-mail)</label>
        <Input id="contact" name="contact" required minLength={5} maxLength={200} />
        <p className="mt-1 text-xs text-gray-600">Só quem publicou verá seu contato.</p>
      </div>
      {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
      <Button className="w-full" type="submit" disabled={pending}>
        {pending ? "Enviando…" : "Enviar solicitação"}
      </Button>
    </form>
  );
}
