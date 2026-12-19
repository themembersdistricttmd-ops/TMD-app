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

function safeNext(value: string | null, fallback = "/profile") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\\\")) {
    return fallback;
  }
  if (["/account", "/login", "/join", "/auth/"].some((path) => value === path || value.startsWith(path + "?") || value.startsWith(path + "/"))) {
    return fallback;
  }
  return value;
}

function redirectWithCookies(url: URL, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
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

  // Verify the session with Supabase on every app request.
  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;

  // A guest can see only the welcome/auth pages and the legal documents.
  // Every app destination—including "/"—sends guests to the branded welcome screen.
  if (!user && !isPublicPath(pathname)) {
    const destination = request.nextUrl.clone();
    const requestedPath = pathname + request.nextUrl.search;
    destination.pathname = "/account";
    destination.search = "";
    destination.searchParams.set("next", requestedPath);
    return redirectWithCookies(destination, response);
  }

  // Signed-in members should never be sent back to the entry screens.
  if (user && (pathname === "/account" || pathname === "/login" || pathname === "/join")) {
    const fallback = pathname === "/account" ? "/profile" : "/profile";
    const destinationPath = safeNext(request.nextUrl.searchParams.get("next"), fallback);
    const destination = new URL(destinationPath, request.url);
    return redirectWithCookies(destination, response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)",
  ],
};
