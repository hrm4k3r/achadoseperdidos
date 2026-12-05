"use client";

import { useActionState } from "react";
import { saveTenant, type SuperState } from "./actions";

export type TenantRow = {
  id: string; name: string; city: string; state: string; slug: string; custom_domain: string | null;
  logo_url: string | null; primary_color: string; secondary_color: string; plan_status: string;
  moderation_mode: string; neighborhoods: string[];
};

export default function TenantForm({ tenant }: { tenant?: TenantRow }) {
  const [state, action, pending] = useActionState<SuperState, FormData>(saveTenant, {});
  const f = "w-full rounded border border-gray-300 px-2 py-1 text-sm";
  const l = "block text-xs font-medium text-gray-700";
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {tenant && <input type="hidden" name="id" value={tenant.id} />}
      <label className={l}>Nome do site<input name="name" required defaultValue={tenant?.name} className={f} placeholder="Achados São Lourenço" /></label>
      <label className={l}>Cidade<input name="city" required defaultValue={tenant?.city} className={f} /></label>
      <label className={l}>UF<input name="state" required maxLength={2} defaultValue={tenant?.state} className={f} placeholder="MG" /></label>
      <label className={l}>
        Slug (endereço da cidade){tenant && " — não pode mudar"}
        <input name="slug" required defaultValue={tenant?.slug} readOnly={!!tenant} className={`${f} ${tenant ? "bg-gray-100" : ""}`} placeholder="saolourencomg" />
      </label>
      <label className={l}>Domínio próprio (opcional)<input name="custom_domain" defaultValue={tenant?.custom_domain ?? ""} className={f} placeholder="achados.prefeitura.gov.br" /></label>
      <label className={l}>Link do logo (opcional, https://…)<input name="logo_url" defaultValue={tenant?.logo_url ?? ""} className={f} /></label>
      <label className={l}>Cor primária<input name="primary_color" required defaultValue={tenant?.primary_color ?? "#0f766e"} className={f} /></label>
      <label className={l}>Cor secundária<input name="secondary_color" required defaultValue={tenant?.secondary_color ?? "#0c4a6e"} className={f} /></label>
      <label className={l}>Plano
        <select name="plan_status" defaultValue={tenant?.plan_status ?? "trial"} className={f}>
          <option value="trial">Piloto / teste</option>
          <option value="active">Ativo</option>
          <option value="suspended">Suspenso (site fora do ar)</option>
        </select>
      </label>
      <label className={l}>Moderação
        <select name="moderation_mode" defaultValue={tenant?.moderation_mode ?? "post"} className={f}>
          <option value="post">Publica direto (denúncia depois)</option>
          <option value="pre">Aprovação prévia (ainda sem efeito)</option>
        </select>
      </label>
      <label className={`${l} sm:col-span-2`}>Bairros (um por linha)
        <textarea name="neighborhoods" rows={4} defaultValue={(tenant?.neighborhoods ?? ["Centro"]).join("\n")} className={f} />
      </label>
      <div className="sm:col-span-2">
        {state.error && <p role="alert" className="mb-2 text-sm text-red-700">{state.error}</p>}
        {state.ok && <p role="status" className="mb-2 text-sm text-green-800">{state.message}</p>}
        <button disabled={pending} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Salvando…" : tenant ? "Salvar alterações" : "Criar cidade"}
        </button>
      </div>
    </form>
  );
}
