import Link from "next/link";
import { acceptTerms } from "@/app/actions";

/** Pede o aceite dos Termos de Uso antes de publicar, reivindicar ou denunciar. */
export default function TermsGate() {
  return (
    <form action={acceptTerms} className="space-y-3 rounded border border-amber-300 bg-amber-50 p-4">
      <p className="font-semibold">Antes de continuar, leia e aceite os Termos de Uso.</p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="accept" required className="mt-1" />
        <span>
          Li e concordo com os{" "}
          <Link href="/termos" target="_blank" className="font-semibold text-primary underline">
            Termos de Uso e a Política de Privacidade
          </Link>.
        </span>
      </label>
      <button className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white">Aceitar e continuar</button>
    </form>
  );
}
