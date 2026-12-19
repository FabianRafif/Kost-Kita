import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const protectedPath =
    pathname.startsWith("/mitra") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/profil");

  if (!protectedPath) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  const isAdmin = session.role === "super_admin" || session.role === "mitra_admin";
  if (pathname.startsWith("/admin") && !isAdmin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  const superAdminOnlyPaths = [
    "/admin/pengguna",
    "/admin/promo",
    "/admin/laporan",
    "/admin/audit-log",
    "/admin/pembayaran",
    "/admin/paket",
    "/admin/pengaturan",
  ];
  if (
    session.role === "mitra_admin" &&
    superAdminOnlyPaths.some((p) => pathname.startsWith(p))
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin";
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icons/.*|uploads/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
