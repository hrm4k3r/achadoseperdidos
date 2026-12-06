"use client";

import { useActionState } from "react";
import { createDropoff, type AdminState } from "./actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
export default function DropoffForm({ neighborhoods }: { neighborhoods: string[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(createDropoff, {});
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-2">
      <Input name="business_name" required placeholder="Nome do comércio" />
      <Input name="category" placeholder="Categoria (farmácia, padaria…)" />
      <Input name="address" placeholder="Endereço" />
      <Input name="neighborhood" list="hoods" placeholder="Bairro" />
      <datalist id="hoods">{neighborhoods.map((n) => <option key={n} value={n} />)}</datalist>
      <Input name="opening_hours" placeholder="Horário (ex.: Seg–Sex 8h–18h)" />
      <Input name="maps_url" placeholder="Link do Google Maps (https://…)" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_sponsor" /> Apoiador oficial</label>
      <div className="sm:col-span-2">
        {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
        {state.ok && <Alert><AlertDescription>Ponto cadastrado.</AlertDescription></Alert>}
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Adicionar ponto"}
        </Button>
      </div>
    </form>
  );
}
