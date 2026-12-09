import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Proxy en Next.js 16 para redirecciones optimistas de UX.
 * IMPORTANTE (Regla A1): Este proxy solo redirige por UX;
 * la verdadera barrera de seguridad reside en server/policies.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const sessionCookie =
    request.cookies.get("better-auth.session_token") ||
    request.cookies.get("__Secure-better-auth.session_token");

  if (
    pathname.startsWith("/aula") ||
    pathname.startsWith("/panel") ||
    pathname.startsWith("/cuenta") ||
    pathname.startsWith("/elegir-espacio")
  ) {
    if (!sessionCookie) {
      const loginUrl = new URL("/ingresar", request.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/aula/:path*", "/panel/:path*", "/cuenta/:path*", "/elegir-espacio/:path*"],
};
