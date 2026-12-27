import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (error) return NextResponse.redirect(new URL("/admin/finance?square=error", url.origin));
  if (!code || !state) return NextResponse.redirect(new URL("/admin/finance?square=invalid", url.origin));
  const response = NextResponse.redirect(new URL("/admin/finance?square=complete", url.origin));
  response.cookies.set("tmd_square_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  response.cookies.set("tmd_square_oauth_code", code, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 300 });
  return response;
}
