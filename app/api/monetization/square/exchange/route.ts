import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createCipheriv, randomBytes } from "node:crypto";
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
export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: admin } = await session.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: "CEO access required." }, { status: 403 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid callback." }, { status: 400 }); }
  const cookie = request.headers.get("cookie") || "";
  const readCookie = (name: string) => cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1);
  const code = readCookie("tmd_square_oauth_code");
  const state = readCookie("tmd_square_oauth_state");
  if (!code || !state || body.state !== state) return NextResponse.json({ error: "Square authorization state expired. Start again." }, { status: 400 });
  const base = process.env.SQUARE_ENVIRONMENT === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const tokenResponse = await fetch(base + "/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.SQUARE_APPLICATION_ID, client_secret: process.env.SQUARE_APPLICATION_SECRET, code, grant_type: "authorization_code", redirect_uri: process.env.SQUARE_REDIRECT_URI }),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.access_token || !tokens.merchant_id) return NextResponse.json({ error: "Square token exchange failed." }, { status: 502 });
  const locationsResponse = await fetch(base + "/v2/locations", { headers: { "Authorization": "Bearer " + tokens.access_token, "Square-Version": "2026-12-16" } });
  const locations = await locationsResponse.json().catch(() => ({}));
  const location = (locations.locations || []).find((x: any) => x.status === "ACTIVE") || (locations.locations || [])[0];
  if (!locationsResponse.ok || !location?.id) return NextResponse.json({ error: "No active Square location found." }, { status: 502 });
  let db;
  try { db = createServiceClient(); } catch { return NextResponse.json({ error: "Secure payment storage is unavailable." }, { status: 503 }); }
  let encrypted;
  try { encrypted = seal(tokens.access_token); } catch { return NextResponse.json({ error: "Token encryption key is missing or invalid." }, { status: 503 }); }
  const { error } = await db.from("tmd_payment_connections").upsert({ id:"square",provider:"square",encrypted_access_token:encrypted,encrypted_refresh_token:tokens.refresh_token?seal(tokens.refresh_token):null,token_expires_at:tokens.expires_at||null,merchant_id:tokens.merchant_id,location_id:location.id,scopes:tokens.scopes||[],status:"connected",updated_at:new Date().toISOString() },{onConflict:"id"});
  if (error) return NextResponse.json({ error: "Could not save the Square connection." }, { status: 500 });
  await db.from("tmd_monetization_settings").update({square_connection_status:"connected",square_merchant_id:tokens.merchant_id,square_location_id:location.id,updated_at:new Date().toISOString()}).eq("id","default");
  await db.from("tmd_monetization_audit_log").insert({actor_id:user.id,action:"square_connected",entity_type:"tmd_payment_connections",entity_id:"square",details:{merchant_id:tokens.merchant_id,location_id:location.id}});
  const response=NextResponse.json({success:true,merchantId:tokens.merchant_id,locationId:location.id});
  response.cookies.delete("tmd_square_oauth_state"); response.cookies.delete("tmd_square_oauth_code");
  return response;
}
