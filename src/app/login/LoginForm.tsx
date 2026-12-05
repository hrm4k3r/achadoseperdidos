"use client";

import { useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export default function LoginForm({ tenantId, next }: { tenantId: string; next: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createBrowserSupabase();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        data: { tenant_id: tenantId }, // vincula o novo cidadão à cidade atual
      },
    });
    if (error) {
      setState("error");
      setMessage(error.message);
    } else {
      setState("sent");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="mt-6 rounded bg-green-50 p-4 text-green-900">
        Pronto! Abra o e-mail enviado para <strong>{email}</strong> e clique no link para entrar.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-3">
      <label className="block text-sm font-medium" htmlFor="email">
        Seu e-mail
      </label>
      <input
        id="email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded border border-gray-300 px-3 py-2"
      />
      {state === "error" && (
        <p role="alert" className="text-sm text-red-700">
          Não foi possível enviar o link: {message}
        </p>
      )}
      <button
        disabled={state === "sending"}
        className="w-full rounded bg-primary px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {state === "sending" ? "Enviando…" : "Enviar link de acesso"}
      </button>
    </form>
  );
}
