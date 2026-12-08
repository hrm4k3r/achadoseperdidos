"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type Props = { boostId: string; copyPaste: string; qrBase64: string | null };

/** Mostra o QR Code / Pix copia-e-cola e consulta a situação até o pagamento ser confirmado. */
export default function BoostCheckout({ boostId, copyPaste, qrBase64 }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/boost/${boostId}`, { cache: "no-store" });
        if (!res.ok || !alive) return;
        const { status } = (await res.json()) as { status: string };
        if (status !== "pending") router.refresh();
      } catch { /* tenta de novo no próximo ciclo */ }
    }, 4000);
    return () => { alive = false; clearInterval(timer); };
  }, [boostId, router]);

  async function copy() {
    try { await navigator.clipboard.writeText(copyPaste); setCopied(true); } catch { /* sem permissão */ }
  }

  return (
    <div className="space-y-4">
      {qrBase64 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`data:image/png;base64,${qrBase64}`} alt="QR Code do Pix" className="mx-auto w-56 rounded border bg-white p-2" />
      )}
      <div>
        <p className="mb-1 text-sm font-medium">Pix copia e cola</p>
        <textarea readOnly value={copyPaste} rows={4} onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded border border-gray-300 p-2 font-mono text-xs" />
        <Button type="button" variant="outline" className="mt-2" onClick={copy}>
          {copied ? "Copiado!" : "Copiar código"}
        </Button>
      </div>
      <p className="text-sm text-gray-600">Aguardando o pagamento… esta página atualiza sozinha quando o Pix for confirmado.</p>
    </div>
  );
}
