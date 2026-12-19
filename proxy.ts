import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

const publicPaths = new Set([
  "/account",
  "/login",
  "/join",
  "/terms",
  "/privacy",
  "/community-guidelines",
]);

function isPublicPath(pathname: string) {
  return publicPaths.has(pathname) || pathname.startsWith("/auth/");
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // getUser validates the session with Supabase; never trust a client-only flag.
  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;

  if (!user && !isPublicPath(pathname)) {
    const destination = request.nextUrl.clone();
    const requestedPath = pathname + request.nextUrl.search;
    destination.pathname = "/account";
    destination.search = "";
    destination.searchParams.set("next", requestedPath);
    return NextResponse.redirect(destination);
  }

  if (user && (pathname === "/login" || pathname === "/join")) {
    const requested = request.nextUrl.searchParams.get("next");
    const destination = requested && requested.startsWith("/") && !requested.startsWith("//")
      ? requested
      : "/profile";
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)",
  ],
};
