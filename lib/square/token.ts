import { createDecipheriv } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
export async function getSquareAccessToken() {
  const legacy = process.env.SQUARE_ACCESS_TOKEN;
  if (legacy) return legacy;
  const key = process.env.TMD_TOKEN_ENCRYPTION_KEY;
  if (!key) return null;
  const secret = Buffer.from(key, "base64");
  if (secret.length !== 32) return null;
  const db = createServiceClient();
  const { data } = await db.from("tmd_payment_connections")
    .select("encrypted_access_token,status,token_expires_at")
    .eq("id", "square").eq("status", "connected").maybeSingle();
  if (!data?.encrypted_access_token) return null;
  if (data.token_expires_at && new Date(data.token_expires_at).getTime() <= Date.now()) return null;
  try {
    const [iv, tag, ciphertext] = String(data.encrypted_access_token).split(".");
    const decipher = createDecipheriv("aes-256-gcm", secret, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString("utf8");
  } catch { return null; }
}
