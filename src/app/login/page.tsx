import { getTenant } from "@/lib/tenant";
import { safeNext } from "@/lib/rules";
import LoginForm from "./LoginForm";

import { Alert, AlertDescription } from "@/components/ui/alert";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const tenant = await getTenant();
  if (!tenant) return null;
  const { next, erro } = await searchParams;
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Entrar</h1>
      <p className="mt-1 text-sm text-gray-600">
        Enviamos um link de acesso para o seu e-mail. Sem senha.
      </p>
      {erro && (
        <Alert variant="destructive"><AlertDescription>
          O link expirou ou já foi usado. Peça um novo abaixo.
        </AlertDescription></Alert>
      )}
      <LoginForm tenantId={tenant.id} next={safeNext(next)} />
    </main>
  );
}
