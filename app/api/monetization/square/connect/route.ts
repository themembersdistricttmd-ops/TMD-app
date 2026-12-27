import { NextResponse } from "next/server";
import { randomBytes, createHmac } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function seal(value: string) {
  const key = process.env.TMD_TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error("TMD_TOKEN_ENCRYPTION_KEY is not configured.");
  const { createCipheriv, randomBytes } = require("node:crypto");
  const secret = Buffer.from(key, "base64");
  if (secret.length !== 32) throw new Error("TMD_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}
function squareBase() {
  return process.env.SQUARE_ENVIRONMENT === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
}
export async function GET(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/join?mode=login&next=/admin/finance", request.url));
  const db = await createClient();
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: "CEO access required." }, { status: 403 });
  const clientId = process.env.SQUARE_APPLICATION_ID;
  const redirectUri = process.env.SQUARE_REDIRECT_URI;
  if (!clientId || !redirectUri) return NextResponse.json({ error: "Square OAuth is not configured on the server." }, { status: 503 });
  const state = randomBytes(24).toString("hex");
  const response = NextResponse.redirect(squareBase() + "/oauth2/authorize?client_id=" + encodeURIComponent(clientId) + "&scope=" + encodeURIComponent("MERCHANT_PROFILE_READ ORDERS_READ ORDERS_WRITE PAYMENTS_READ PAYMENTS_WRITE ITEMS_READ SUBSCRIPTIONS_READ") + "&session=false&state=" + state + "&redirect_uri=" + encodeURIComponent(redirectUri));
  response.cookies.set("tmd_square_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: admin } = await session.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: "CEO access required." }, { status: 403 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid OAuth callback." }, { status: 400 }); }
  const cookieState = request.headers.get("cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith("tmd_square_oauth_state="))?.split("=")[1];
  if (!body.code || !body.state || !cookieState || body.state !== cookieState) return NextResponse.json({ error: "Square authorization state did not match." }, { status: 400 });
  const clientId = process.env.SQUARE_APPLICATION_ID;
  const clientSecret = process.env.SQUARE_APPLICATION_SECRET;
  const redirectUri = process.env.SQUARE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return NextResponse.json({ error: "Square OAuth credentials are incomplete." }, { status: 503 });
  const tokenResponse = await fetch(squareBase() + "/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code: body.code, grant_type: "authorization_code", redirect_uri: redirectUri }),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.access_token || !tokens.merchant_id) return NextResponse.json({ error: "Square authorization could not be completed." }, { status: 502 });
  let db;
  try { db = createServiceClient(); } catch { return NextResponse.json({ error: "TMD payment storage is not configured." }, { status: 503 }); }
  const locationsResponse = await fetch(squareBase() + "/v2/locations", { headers: { "Authorization": "Bearer " + tokens.access_token, "Square-Version": "2026-12-16" } });
  const locations = await locationsResponse.json().catch(() => ({}));
  const location = (locations.locations || []).find((x: any) => x.status === "ACTIVE") || (locations.locations || [])[0];
  if (!locationsResponse.ok || !location?.id) return NextResponse.json({ error: "Square connected, but no active payment location was found." }, { status: 502 });
  let encrypted;
  try { encrypted = seal(tokens.access_token); } catch { return NextResponse.json({ error: "TMD token encryption is not configured. Square credentials were not stored." }, { status: 503 }); }
  const { error } = await db.from("tmd_payment_connections").upsert({
    id: "square", provider: "square", encrypted_access_token: encrypted,
    encrypted_refresh_token: tokens.refresh_token ? seal(tokens.refresh_token) : null,
    token_expires_at: tokens.expires_at || null, merchant_id: tokens.merchant_id,
    location_id: location.id, scopes: tokens.scopes || [], status: "connected", updated_at: new Date().toISOString(),
  }, { onConflict: "id" });
  if (error) return NextResponse.json({ error: "Could not securely store the Square connection." }, { status: 500 });
  await db.from("tmd_monetization_settings").update({ square_connection_status: "connected", square_merchant_id: tokens.merchant_id, square_location_id: location.id, updated_at: new Date().toISOString() }).eq("id", "default");
  await db.from("tmd_monetization_audit_log").insert({ actor_id: user.id, action: "square_connected", entity_type: "tmd_payment_connections", entity_id: "square", details: { merchant_id: tokens.merchant_id, location_id: location.id } });
  return NextResponse.json({ success: true, merchantId: tokens.merchant_id, locationId: location.id });
}
