import { NextRequest, NextResponse } from "next/server";
import { createDemoAccessToken, DEMO_COOKIE_NAME } from "@/lib/demoAuth";

const PUBLIC_PATHS = [
  "/login",
  "/api/auth/login",
  "/favicon.ico",
];

function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/assets/")
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const demoPassword = process.env.DEMO_PASSWORD;

  if (!demoPassword) {
    return NextResponse.json(
      { error: "Demo password is not configured." },
      { status: 500 }
    );
  }

  const expectedToken = await createDemoAccessToken(demoPassword);
  const currentToken = req.cookies.get(DEMO_COOKIE_NAME)?.value;

  if (currentToken === expectedToken) {
    if (pathname === "/login") {
      return NextResponse.redirect(new URL("/chat", req.url));
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Demo password required." }, { status: 401 });
  }

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("next", pathname);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
