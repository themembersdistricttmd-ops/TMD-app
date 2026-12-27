import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export function squareEnvironment() {
  return process.env.SQUARE_ENVIRONMENT === "production" ? "production" : "sandbox";
}
export function squareApiBase() {
  return squareEnvironment() === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
}
function encryptionKey() {
  const raw = process.env.SQUARE_TOKEN_ENCRYPTION_KEY || "";
  const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("Square token encryption key must decode to 32 bytes.");
  return key;
}
export function encryptSquareSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}
export function decryptSquareSecret(value: string) {
  const [ivText, tagText, encryptedText] = value.split(".");
  if (!ivText || !tagText || !encryptedText) throw new Error("Stored Square token is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64url")), decipher.final()]).toString("utf8");
}

export async function getSquareAccessToken() {
  const db = createMonetizationAdminClient();
  const { data: settings, error } = await db.from("tmd_monetization_settings")
    .select("square_access_token_encrypted,square_refresh_token_encrypted,square_token_expires_at,square_environment")
    .eq("id", true).single();
  if (error || !settings?.square_access_token_encrypted) throw new Error("Square is not connected.");
  const environment = settings.square_environment === "production" ? "production" : "sandbox";
  const base = environment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const expiresAt = settings.square_token_expires_at ? new Date(settings.square_token_expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 5 * 60 * 1000) return decryptSquareSecret(settings.square_access_token_encrypted);
  if (!settings.square_refresh_token_encrypted) throw new Error("Square authorization needs to be renewed.");
  const clientId = process.env.SQUARE_APPLICATION_ID;
  const clientSecret = process.env.SQUARE_APPLICATION_SECRET;
  if (!clientId || !clientSecret) throw new Error("Square OAuth application credentials are not configured.");
  const response = await fetch(base + "/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/json", "Square-Version": "2026-12-16" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token", refresh_token: decryptSquareSecret(settings.square_refresh_token_encrypted) }),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error("Square token refresh failed.");
  const { error: updateError } = await db.from("tmd_monetization_settings").update({
    square_access_token_encrypted: encryptSquareSecret(result.access_token),
    square_refresh_token_encrypted: encryptSquareSecret(result.refresh_token || decryptSquareSecret(settings.square_refresh_token_encrypted)),
    square_token_expires_at: result.expires_at || null,
  }).eq("id", true);
  if (updateError) throw new Error("Could not securely refresh the Square connection.");
  return result.access_token as string;
}
