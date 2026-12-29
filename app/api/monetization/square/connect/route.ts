import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/join?mode=login&next=/admin/finance", request.url));
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.redirect(new URL("/profile?error=unauthorized", request.url));

  const clientId = process.env.SQUARE_APPLICATION_ID;
  const redirectUri = process.env.SQUARE_REDIRECT_URI;
  // First-time setup is a guided state, not a broken OAuth error page.
  if (!clientId || !redirectUri || !process.env.SQUARE_APPLICATION_SECRET || !process.env.TMD_TOKEN_ENCRYPTION_KEY) {
    return NextResponse.redirect(new URL("/admin/finance/square-setup", request.url));
  }

  const state = randomBytes(24).toString("hex");
  // Production deployments must authorize against the live Square seller environment.
  // Preview/development remain on Sandbox unless explicitly overridden.
  const squareEnvironment = process.env.SQUARE_ENVIRONMENT ?? (process.env.VERCEL_ENV === "production" ? "production" : "sandbox");
  const base = squareEnvironment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const response = NextResponse.redirect(base + "/oauth2/authorize?client_id=" + encodeURIComponent(clientId) + "&scope=" + encodeURIComponent("MERCHANT_PROFILE_READ ORDERS_READ ORDERS_WRITE PAYMENTS_READ PAYMENTS_WRITE ITEMS_READ SUBSCRIPTIONS_READ") + "&session=false&state=" + state + "&redirect_uri=" + encodeURIComponent(redirectUri));
  response.cookies.set("tmd_square_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
