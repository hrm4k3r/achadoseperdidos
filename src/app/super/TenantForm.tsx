"use client";

import { useActionState } from "react";
import { saveTenant, type SuperState } from "./actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
export type TenantRow = {
  id: string; name: string; city: string; state: string; slug: string; custom_domain: string | null;
  logo_url: string | null; primary_color: string; secondary_color: string; plan_status: string;
  moderation_mode: string; neighborhoods: string[]; boost_price_cents?: number;
};

export default function TenantForm({ tenant }: { tenant?: TenantRow }) {
  const [state, action, pending] = useActionState<SuperState, FormData>(saveTenant, {});
  const l = "block text-xs font-medium text-gray-700";
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {tenant && <input type="hidden" name="id" value={tenant.id} />}
      <label className={l}>Nome do site<Input name="name" required defaultValue={tenant?.name} placeholder="Achados São Lourenço" /></label>
      <label className={l}>Cidade<Input name="city" required defaultValue={tenant?.city} /></label>
      <label className={l}>UF<Input name="state" required maxLength={2} defaultValue={tenant?.state} placeholder="MG" /></label>
      <label className={l}>
        Slug (endereço da cidade){tenant && " — não pode mudar"}
        <Input name="slug" required defaultValue={tenant?.slug} readOnly={!!tenant} placeholder="saolourencomg" />
      </label>
      <label className={l}>Domínio próprio (opcional)<Input name="custom_domain" defaultValue={tenant?.custom_domain ?? ""} placeholder="achados.prefeitura.gov.br" /></label>
      <label className={l}>Link do logo (opcional, https://…)<Input name="logo_url" defaultValue={tenant?.logo_url ?? ""} /></label>
      <label className={l}>Cor primária<Input name="primary_color" required defaultValue={tenant?.primary_color ?? "#0f766e"} /></label>
      <label className={l}>Cor secundária<Input name="secondary_color" required defaultValue={tenant?.secondary_color ?? "#0c4a6e"} /></label>
      <label className={l}>Plano
        <NativeSelect className="w-full" name="plan_status" defaultValue={tenant?.plan_status ?? "trial"}>
          <option value="trial">Piloto / teste</option>
          <option value="active">Ativo</option>
          <option value="suspended">Suspenso (site fora do ar)</option>
        </NativeSelect>
      </label>
      <label className={l}>Moderação
        <NativeSelect className="w-full" name="moderation_mode" defaultValue={tenant?.moderation_mode ?? "post"}>
          <option value="post">Publica direto (denúncia depois)</option>
          <option value="pre">Aprovação prévia (ainda sem efeito)</option>
        </NativeSelect>
      </label>
      <label className={l}>Preço do impulsionamento (R$, 72h de destaque)
        <Input name="boost_price" required inputMode="decimal"
          defaultValue={((tenant?.boost_price_cents ?? 500) / 100).toFixed(2).replace(".", ",")} />
      </label>
      <label className={`${l} sm:col-span-2`}>Bairros (um por linha)
        <Textarea name="neighborhoods" rows={4} defaultValue={(tenant?.neighborhoods ?? ["Centro"]).join("\n")} />
      </label>
      <div className="sm:col-span-2">
        {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
        {state.ok && <Alert><AlertDescription>{state.message}</AlertDescription></Alert>}
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : tenant ? "Salvar alterações" : "Criar cidade"}
        </Button>
      </div>
    </form>
  );
}
