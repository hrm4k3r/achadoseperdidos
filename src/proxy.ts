import { NextResponse, type NextRequest } from "next/server";

// Next.js 16: "proxy" substitui "middleware".
// Repassa o Host original num header interno; o layout resolve o tenant (com cache) a partir dele.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-tenant-host", request.headers.get("host") ?? "");
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
