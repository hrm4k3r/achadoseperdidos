"use client";

import { useActionState } from "react";
import { startBoost, type BoostState } from "./actions";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function BoostForm({ itemId, priceLabel }: { itemId: string; priceLabel: string }) {
  const [state, action, pending] = useActionState<BoostState, FormData>(startBoost, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="itemId" value={itemId} />
      {state.error && <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert>}
      <Button type="submit" disabled={pending}>{pending ? "Gerando Pix…" : `Gerar Pix de ${priceLabel}`}</Button>
    </form>
  );
}
