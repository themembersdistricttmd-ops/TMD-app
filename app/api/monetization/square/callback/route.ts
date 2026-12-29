import { NextResponse } from "next/server";
import { createCipheriv, randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function seal(value: string) {
  const key = process.env.TMD_TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error("Encryption key missing");
  const secret = Buffer.from(key, "base64");
  if (secret.length !== 32) throw new Error("Invalid encryption key");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/join?mode=login&next=/admin/finance", url.origin));
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.redirect(new URL("/profile?error=unauthorized", url.origin));
  const stateCookie = request.headers.get("cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith("tmd_square_oauth_state="))?.slice("tmd_square_oauth_state=".length);
  const failure = (code: string) => {
    const response = NextResponse.redirect(new URL("/admin/finance?square=" + code, url.origin));
    response.cookies.delete("tmd_square_oauth_state");
    return response;
  };
  if (!code || !state || !stateCookie || state !== stateCookie) return failure("invalid_state");
  // Keep the authorization and token exchange environments identical.
  const squareEnvironment = process.env.SQUARE_ENVIRONMENT ?? (process.env.VERCEL_ENV === "production" ? "production" : "sandbox");
  const base = squareEnvironment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const tokenResponse = await fetch(base + "/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.SQUARE_APPLICATION_ID, client_secret: process.env.SQUARE_APPLICATION_SECRET, code, grant_type: "authorization_code", redirect_uri: process.env.SQUARE_REDIRECT_URI }),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.access_token || !tokens.merchant_id) return failure("exchange_failed");
  const locationsResponse = await fetch(base + "/v2/locations", { headers: { "Authorization": "Bearer " + tokens.access_token, "Square-Version": "2026-12-16" } });
  const locations = await locationsResponse.json().catch(() => ({}));
  const location = (locations.locations || []).find((x: any) => x.status === "ACTIVE") || (locations.locations || [])[0];
  if (!locationsResponse.ok || !location?.id) return failure("no_location");
  let encrypted;
  try { encrypted = seal(tokens.access_token); } catch { return failure("encryption_missing"); }
  let adminDb;
  try { adminDb = createServiceClient(); } catch { return failure("storage_unavailable"); }
  const { error } = await adminDb.from("tmd_payment_connections").upsert({
    id: "square", provider: "square", encrypted_access_token: encrypted,
    encrypted_refresh_token: tokens.refresh_token ? seal(tokens.refresh_token) : null,
    token_expires_at: tokens.expires_at || null, merchant_id: tokens.merchant_id,
    location_id: location.id, scopes: tokens.scopes || [], status: "connected", updated_at: new Date().toISOString(),
  }, { onConflict: "id" });
  if (error) return failure("storage_failed");
  await adminDb.from("tmd_monetization_settings").update({ square_connection_status: "connected", square_merchant_id: tokens.merchant_id, square_location_id: location.id, updated_at: new Date().toISOString() }).eq("id", "default");
  await adminDb.from("tmd_monetization_audit_log").insert({ actor_id: user.id, action: "square_connected", entity_type: "tmd_payment_connections", entity_id: "square", details: { merchant_id: tokens.merchant_id, location_id: location.id } });
  const response = NextResponse.redirect(new URL("/admin/finance?square=connected", url.origin));
  response.cookies.delete("tmd_square_oauth_state");
  return response;
}
