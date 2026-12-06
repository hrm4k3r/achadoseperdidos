import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Tenant } from "@/lib/tenant";
import { createServerSupabase } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

import { Button } from "@/components/ui/button";
export default async function Header({ tenant }: { tenant: Tenant }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  const { data: me } = data.user
    ? await supabase.from("users").select("role,tenant_id").eq("id", data.user.id).maybeSingle()
    : { data: null };
  const isSuper = me?.role === "super_admin";
  const isAdmin = me?.role === "super_admin" || (me?.role === "tenant_admin" && me.tenant_id === tenant.id);
  return (
    <header className="bg-primary text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-4">
        <Link href="/" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={tenant.logo_url ?? "/logo.svg"} alt="" className="h-11 w-11 rounded-xl bg-white/15" />
          <div>
            <p className="text-xl font-bold leading-tight">{tenant.name}</p>
            <p className="text-xs opacity-90">
              Achados e Perdidos · {tenant.city}/{tenant.state}
            </p>
          </div>
        </Link>
        <nav className="ml-auto flex items-center gap-3 text-sm font-semibold">
          <Link href="/pontos" className="underline-offset-2 hover:underline">Pontos de Apoio</Link>
          <Link href="/publicar" className={cn(buttonVariants({ variant: "secondary" }), "bg-white text-primary hover:bg-white/90")}>
            Publicar
          </Link>
          {data.user ? (
            <>
              <Link href="/minhas" className="underline-offset-2 hover:underline">Minhas</Link>
              {isAdmin && <Link href="/admin" className="underline-offset-2 hover:underline">Admin</Link>}
              {isSuper && <Link href="/super" className="underline-offset-2 hover:underline">Plataforma</Link>}
              <form action={signOut}>
                <Button className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" variant="ghost" type="submit">Sair</Button>
              </form>
            </>
          ) : (
            <Link href="/login" className="underline-offset-2 hover:underline">Entrar</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
