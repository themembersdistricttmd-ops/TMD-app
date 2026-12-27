import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { squareEnvironment } from "@/lib/square/server";

export const runtime = "nodejs";
export async function GET() {
  await requireTmdAdmin();
  const clientId = process.env.SQUARE_APPLICATION_ID;
  const redirectUri = process.env.SQUARE_OAUTH_REDIRECT_URL;
  if (!clientId || !redirectUri) return NextResponse.json({ error: "Square OAuth application ID and redirect URL must be configured in Vercel." }, { status: 503 });
  const state = randomBytes(32).toString("hex");
  const environment = squareEnvironment();
  const base = environment === "production" ? "https://connect.squareup.com/oauth2/authorize" : "https://connect.squareupsandbox.com/oauth2/authorize";
  const url = new URL(base);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("scope", ["MERCHANT_PROFILE_READ","ORDERS_READ","ORDERS_WRITE","PAYMENTS_READ","PAYMENTS_WRITE","CUSTOMERS_READ","CUSTOMERS_WRITE","ITEMS_READ","ITEMS_WRITE","SUBSCRIPTIONS_READ","SUBSCRIPTIONS_WRITE","REFUNDS_READ"].join(" "));
  url.searchParams.set("state", state);
  url.searchParams.set("session", environment === "production" ? "false" : "true");
  const response = NextResponse.redirect(url);
  response.cookies.set("tmd_square_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/square/callback", maxAge: 600 });
  return response;
}
