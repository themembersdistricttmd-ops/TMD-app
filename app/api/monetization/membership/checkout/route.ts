import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getSquareAccessToken } from "@/lib/square/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in before joining TMD." }, { status: 401 });
  let token: string | null = null;
  try { token = await getSquareAccessToken(); } catch { token = null; }
  if (!token) return NextResponse.json({ error: "Square is not connected to TMD yet." }, { status: 503 });

  let db;
  try { db = createServiceClient(); } catch {
    return NextResponse.json({ error: "Membership records are not configured." }, { status: 503 });
  }
  const { data: settings } = await db.from("tmd_monetization_settings")
    .select("monetization_enabled,memberships_enabled,square_connection_status,square_location_id,square_membership_plan_variation_id")
    .eq("id", "default").single();
  if (!settings?.monetization_enabled || !settings.memberships_enabled) {
    return NextResponse.json({ error: "TMD memberships are not open yet." }, { status: 403 });
  }
  if (settings.square_connection_status !== "connected" || !settings.square_location_id || !settings.square_membership_plan_variation_id) {
    return NextResponse.json({ error: "Square membership plan setup is incomplete." }, { status: 503 });
  }
  const { data: active } = await db.from("tmd_memberships").select("id,status")
    .eq("user_id", user.id).in("status", ["active", "past_due"]).limit(1).maybeSingle();
  if (active?.status === "active") return NextResponse.json({ error: "You already have an active TMD membership." }, { status: 409 });

  const squareBase = process.env.SQUARE_ENVIRONMENT === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
  const planResponse = await fetch(squareBase + "/v2/catalog/object/" + encodeURIComponent(settings.square_membership_plan_variation_id) + "?include_related_objects=false", {
    headers: { "Authorization": "Bearer " + token, "Square-Version": "2026-12-16" },
  });
  const planResult = await planResponse.json().catch(() => ({}));
  const phase = planResult?.object?.subscription_plan_variation_data?.phases?.[0];
  const planPrice = Number(phase?.pricing?.price_money?.amount);
  if (!planResponse.ok || phase?.cadence !== "MONTHLY" || planPrice !== 499) {
    return NextResponse.json({ error: "The Square subscription plan must be configured for exactly $4.99 monthly before checkout can open." }, { status: 409 });
  }

  const idempotencyKey = randomUUID();
  const { data: membership, error: membershipError } = await db.from("tmd_memberships").insert({
    user_id: user.id, plan_name: "TMD Member", plan_price_cents: 499,
    currency: "USD", status: "pending", provider: "square",
    provider_plan_variation_id: settings.square_membership_plan_variation_id,
    metadata: { checkout_state: "pending" },
  }).select("id").single();
  if (membershipError || !membership) return NextResponse.json({ error: "Could not create your membership record." }, { status: 500 });

  const { data: order, error: orderError } = await db.from("tmd_orders").insert({
    user_id: user.id, order_type: "membership", item_id: membership.id,
    item_name: "TMD Membership · Monthly", quantity: 1, currency: "USD",
    subtotal_cents: 499, total_cents: 499, status: "pending", provider: "square",
    idempotency_key: idempotencyKey, metadata: { membership_id: membership.id },
  }).select("id").single();
  if (orderError || !order) {
    await db.from("tmd_memberships").update({ status: "cancelled" }).eq("id", membership.id);
    return NextResponse.json({ error: "Could not create your membership order." }, { status: 500 });
  }

  const response = await fetch(squareBase + "/v2/online-checkout/payment-links", {
    method: "POST",
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
    body: JSON.stringify({
      idempotency_key: idempotencyKey,
      quick_pay: {
        name: "TMD Membership · Monthly",
        price_money: { amount: 499, currency: "USD" },
        location_id: settings.square_location_id,
      },
      checkout_options: {
        subscription_plan_id: settings.square_membership_plan_variation_id,
        redirect_url: new URL("/membership?checkout=success", request.url).toString(),
      },
      description: "The Members District · $4.99 per month",
      payment_note: "TMD Membership " + membership.id,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result?.payment_link?.url) {
    await db.from("tmd_orders").update({ status: "failed" }).eq("id", order.id);
    await db.from("tmd_memberships").update({ status: "cancelled" }).eq("id", membership.id);
    return NextResponse.json({ error: "Square could not start the recurring membership checkout." }, { status: 502 });
  }
  const { error: saveError } = await db.from("tmd_orders").update({
    provider_order_id: result.payment_link.order_id || null,
    metadata: { membership_id: membership.id, payment_link_id: result.payment_link.id },
  }).eq("id", order.id);
  if (saveError) return NextResponse.json({ error: "Membership checkout was created but the order record could not be updated." }, { status: 500 });
  return NextResponse.json({ checkoutUrl: result.payment_link.url, membershipId: membership.id });
}
