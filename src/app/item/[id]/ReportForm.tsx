"use client";

import { useActionState, useState } from "react";
import { createReport, type FormState } from "@/app/actions";
import { REPORT_REASONS } from "@/lib/rules";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
export default function ReportForm({ itemId }: { itemId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(createReport, {});

  if (state.ok) return <Alert><AlertDescription>Denúncia enviada. Obrigado por ajudar a manter a comunidade segura.</AlertDescription></Alert>;
  if (!open) return <Button type="button" variant="link" size="sm" onClick={() => setOpen(true)} className="text-muted-foreground">Denunciar este anúncio</Button>;

  return (
    <form action={action} className="space-y-2 rounded border border-gray-200 bg-white p-3 text-sm">
      <input type="hidden" name="itemId" value={itemId} />
      <label className="block font-medium" htmlFor="reason">Motivo</label>
      <NativeSelect className="w-full" id="reason" name="reason" required defaultValue="">
        <option value="" disabled>Escolha…</option>
        {Object.entries(REPORT_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </NativeSelect>
      <Textarea name="details" rows={2} maxLength={500} placeholder="Detalhes (opcional)"
        />
      {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
      <div className="flex gap-2">
        <Button variant="destructive" type="submit" disabled={pending}>
          {pending ? "Enviando…" : "Enviar denúncia"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </form>
  );
}
