"use client";

import { useActionState } from "react";
import { setCityAdmin, type SuperState } from "./actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
export default function AdminForm({ tenantId }: { tenantId: string }) {
  const [state, action, pending] = useActionState<SuperState, FormData>(setCityAdmin, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="tenantId" value={tenantId} />
      <label className="text-xs font-medium text-gray-700">E-mail da pessoa
        <Input name="email" type="email" required />
      </label>
      <Button type="submit" name="role" value="tenant_admin" disabled={pending}>Tornar administrador</Button>
      <Button variant="outline" type="submit" name="role" value="citizen" disabled={pending}>Remover administrador</Button>
      <div className="w-full">
        {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
        {state.ok && <Alert><AlertDescription>{state.message}</AlertDescription></Alert>}
      </div>
    </form>
  );
}
