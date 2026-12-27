import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";
import { encryptSquareSecret, squareEnvironment } from "@/lib/square/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireTmdAdmin();
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const returnedState = url.searchParams.get("state");
  const expectedState = cookieStore.get("tmd_square_oauth_state")?.value;
  const finish = (result: string) => {
    const response = NextResponse.redirect(new URL("/admin/finance?square=" + result, request.url));
    response.cookies.set("tmd_square_oauth_state", "", { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/square/callback", maxAge: 0 });
    return response;
  };
  if (url.searchParams.get("error") || !returnedState || !expectedState || returnedState !== expectedState) return finish("authorization_failed");

  const code = url.searchParams.get("code");
  const clientId = process.env.SQUARE_APPLICATION_ID;
  const clientSecret = process.env.SQUARE_APPLICATION_SECRET;
  const redirectUri = process.env.SQUARE_OAUTH_REDIRECT_URL;
  if (!code || !clientId || !clientSecret || !redirectUri || !process.env.SQUARE_TOKEN_ENCRYPTION_KEY) return finish("configuration_missing");

  const environment = squareEnvironment();
  const base = environment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  try {
    const tokenResponse = await fetch(base + "/oauth2/token", {
      method: "POST", headers: { "Content-Type": "application/json", "Square-Version": "2026-12-16" },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
      cache: "no-store",
    });
    const token = await tokenResponse.json();
    if (!tokenResponse.ok || !token.access_token || !token.refresh_token) return finish("connection_error");

    const locationsResponse = await fetch(base + "/v2/locations", {
      headers: { Authorization: "Bearer " + token.access_token, "Square-Version": "2026-12-16" },
      cache: "no-store",
    });
    const locationsResult = await locationsResponse.json();
    if (!locationsResponse.ok) return finish("connection_error");
    const locations = (locationsResult.locations || []).map((location: any) => ({
      id: location.id, name: location.name, status: location.status, currency: location.currency,
    }));
    const db = createMonetizationAdminClient();
    const { data: current } = await db.from("tmd_monetization_settings").select("square_location_id,square_environment,square_membership_plan_variation_id").eq("id", true).single();
    const selectedLocation = locations.some((location: any) => location.id === current?.square_location_id) ? current?.square_location_id : null;
    const membershipVariation = current?.square_environment === environment ? current?.square_membership_plan_variation_id : null;
    const { error } = await db.from("tmd_monetization_settings").update({
      square_access_token_encrypted: encryptSquareSecret(token.access_token),
      square_refresh_token_encrypted: encryptSquareSecret(token.refresh_token),
      square_token_expires_at: token.expires_at || null,
      square_merchant_id: token.merchant_id || null,
      square_environment: environment,
      square_locations: locations,
      square_location_id: selectedLocation,
      square_membership_plan_variation_id: membershipVariation,
      square_connection_status: locations.length ? "connected" : "needs_attention",
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    }).eq("id", true);
    if (error) return finish("connection_error");
    await db.from("tmd_monetization_audit_log").insert({
      actor_user_id: user.id, action: "square_oauth_connected", target_type: "square_connection",
      after_state: { environment, merchant_id: token.merchant_id, locations_count: locations.length },
    });
    return finish("connected");
  } catch {
    return finish("connection_error");
  }
}
