import { NextResponse, type NextRequest } from "next/server";

// Next.js 16: "proxy" substitui "middleware".
// Repassa o Host original (e um override opcional de tenant, via ?tenant=slug) em headers internos.
export function proxy(request: NextRequest) {
  const queryTenant = request.nextUrl.searchParams.get("tenant");
  const override = queryTenant ?? request.cookies.get("tenant")?.value ?? "";

  const headers = new Headers(request.headers);
  headers.set("x-tenant-host", request.headers.get("host") ?? "");
  headers.set("x-tenant-override", override);

  const response = NextResponse.next({ request: { headers } });
  if (queryTenant) response.cookies.set("tenant", queryTenant, { path: "/", sameSite: "lax" });
  return response;
}

export const config = {
  // Ignora só arquivos estáticos; /manifest.webmanifest passa pelo proxy para receber o tenant.
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpe?g|gif|webp|ico|txt|xml|js|css|map)$).*)"],
};
