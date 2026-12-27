import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";
import { getSquareAccessToken, squareApiBase } from "@/lib/square/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSignature(rawBody: string, signature: string | null) {
  const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
  const notificationUrl = process.env.SQUARE_WEBHOOK_NOTIFICATION_URL;
  if (!key || !notificationUrl || !signature) return false;
  const expected = createHmac("sha256", key).update(notificationUrl + rawBody).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, "base64"); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function syncMembership(db: any, customerId: string, subscription: any) {
  const status = String(subscription.status || "").toUpperCase();
  const mapped = status === "ACTIVE" ? "active" : status === "CANCELED" || status === "DEACTIVATED" ? "cancelled" : status === "PAUSED" ? "past_due" : "pending";
  const { data: membership } = await db.from("tmd_memberships").select("id,user_id,provider_order_id")
    .eq("provider_customer_id", customerId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!membership) return false;
  await db.from("tmd_memberships").update({
    provider_subscription_id: subscription.id,
    status: mapped,
    current_period_start: subscription.start_date ? new Date(subscription.start_date).toISOString() : null,
    current_period_end: subscription.charged_through_date ? new Date(subscription.charged_through_date + "T23:59:59Z").toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("id", membership.id);
  const { data: order } = await db.from("tmd_orders").select("metadata").eq("id", membership.provider_order_id).maybeSingle();
  const email = order?.metadata?.user_email;
  if (typeof email === "string" && email.includes("@")) {
    await db.from("vip_members").upsert({ email: email.toLowerCase(), status: mapped === "active" ? "active" : "inactive" }, { onConflict: "email" });
  }
  return true;
}

async function processPayment(db: any, paymentId: string, eventId: string) {
  const token = await getSquareAccessToken();
  const response = await fetch(squareApiBase() + "/v2/payments/" + encodeURIComponent(paymentId), {
    headers: { Authorization: "Bearer " + token, "Square-Version": "2026-12-16" }, cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok || !result.payment) throw new Error("Square payment verification failed.");
  const payment = result.payment;
  const squareOrderId = payment.order_id;
  if (payment.status !== "COMPLETED") {
    if (squareOrderId && ["CANCELED","FAILED"].includes(String(payment.status || "").toUpperCase())) {
      const { data: pendingOrder } = await db.from("tmd_orders").select("id,order_type").eq("provider_order_id", squareOrderId).maybeSingle();
      if (pendingOrder) {
        await db.from("tmd_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", pendingOrder.id);
        if (pendingOrder.order_type === "merch") await db.rpc("tmd_release_order_stock", { p_order_id: pendingOrder.id });
        if (pendingOrder.order_type === "membership") await db.from("tmd_memberships").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("provider_order_id", pendingOrder.id);
      }
    }
    return;
  }

  
  if (!squareOrderId) return;
  const { data: order } = await db.from("tmd_orders").select("*").eq("provider_order_id", squareOrderId).maybeSingle();
  if (!order) return;

  const feeCents = (payment.processing_fee || []).reduce((total: number, fee: any) => total + Number(fee.amount_money?.amount || 0), 0);
  let taxCents = 0;
  try {
    const orderResponse = await fetch(squareApiBase() + "/v2/orders/" + encodeURIComponent(squareOrderId), {
      headers: { Authorization: "Bearer " + token, "Square-Version": "2026-12-16" }, cache: "no-store",
    });
    const orderResult = await orderResponse.json();
    taxCents = Number(orderResult.order?.total_tax_money?.amount || 0);
  } catch { /* Keep tax unclassified if Square order detail is temporarily unavailable. */ }
  const gross = Number(payment.amount_money?.amount || 0);
  const net = Math.max(0, gross - taxCents - feeCents);
  const source = order.order_type === "membership" ? "membership" : order.order_type === "merch" ? "merch" : "premium_content";
  const { data: settings } = await db.from("tmd_monetization_settings").select("creator_share_percent").eq("id", true).single();
  const hasApprovedShare = settings?.creator_share_percent !== null && settings?.creator_share_percent !== undefined;
  const sharePercent = hasApprovedShare ? Number(settings.creator_share_percent) : null;
  const premiumCreator = order.order_type === "premium_content" ? order.item_snapshot?.[0]?.artist_id : null;
  const creatorPool = premiumCreator && sharePercent !== null && Number.isFinite(sharePercent) && sharePercent >= 0 ? Math.round(net * sharePercent / 100) : 0;
  const platformRevenue = order.order_type === "premium_content" ? (sharePercent === null ? 0 : net - creatorPool) : net;

  const { data: existingLedger } = await db.from("tmd_revenue_transactions").select("id").eq("provider", "square").eq("provider_event_id", "payment:" + payment.id).maybeSingle();
  let ledgerId: string | null = existingLedger?.id || null;
  if (!existingLedger) {
    const { data: insertedLedger, error: ledgerError } = await db.from("tmd_revenue_transactions").insert({
      provider: "square", provider_event_id: "payment:" + payment.id, provider_payment_id: payment.id,
      source, order_id: order.id, gross_cents: gross, tax_cents: taxCents, processing_fee_cents: feeCents,
      net_cents: net, creator_pool_cents: creatorPool, platform_revenue_cents: platformRevenue,
      currency: payment.amount_money?.currency || "USD", status: "settled",
      metadata: { square_event_id: eventId, square_order_id: squareOrderId },
    }).select("id").single();
    if (ledgerError) throw new Error("TMD revenue ledger could not record the verified payment.");
    ledgerId = insertedLedger?.id || null;
  }

  await db.from("tmd_orders").update({
    status: order.order_type === "merch" ? "paid" : "paid",
    provider_payment_id: payment.id, total_cents: gross, tax_cents: taxCents,
    paid_at: payment.updated_at || new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq("id", order.id);

  if (order.order_type === "merch") {
    await db.rpc("tmd_commit_order_stock", { p_order_id: order.id });
  } else if (order.order_type === "premium_content") {
    const premiumId = order.item_snapshot?.[0]?.premium_content_id;
    if (premiumId) {
      await db.from("tmd_premium_entitlements").upsert({ user_id: order.user_id, premium_content_id: premiumId, order_id: order.id, status: "active" }, { onConflict: "user_id,premium_content_id" });
      if (creatorPool > 0 && premiumCreator) {
        await db.from("creator_earning_events").insert({
          artist_id: premiumCreator, event_type: "premium_content", event_key: "premium:" + order.id,
          quantity: 1, gross_revenue_cents: net, creator_earning_cents: creatorPool,
          currency: payment.amount_money?.currency || "USD", status: "pending",
          source: "square_verified_premium_purchase",
          revenue_transaction_id: ledgerId,
        });
      }
    }
  } else if (order.order_type === "membership") {
    const { data: membership } = await db.from("tmd_memberships").select("id")
      .eq("provider_order_id", order.id).maybeSingle();
    if (membership) {
      await db.from("tmd_memberships").update({ provider_customer_id: payment.customer_id || null, status: "pending", updated_at: new Date().toISOString() }).eq("id", membership.id);
      if (payment.customer_id) {
        const { data: pendingEvents } = await db.from("tmd_payment_webhook_events").select("id,payload")
          .eq("event_type", "subscription.created").eq("processing_status", "received").limit(100);
        const matching = (pendingEvents || []).find((row: any) => row.payload?.data?.object?.subscription?.customer_id === payment.customer_id);
        if (matching) {
          const subscription = matching.payload.data.object.subscription;
          await syncMembership(db, payment.customer_id, subscription);
          await db.from("tmd_payment_webhook_events").update({ processing_status: "processed", processed_at: new Date().toISOString() }).eq("id", matching.id);
        }
      }
    }
  }
}

async function processAdjustment(db: any, refund: any) {
  if (!refund?.id || !refund.payment_id) return;
  const amount = Number(refund.amount_money?.amount || 0);
  const status = String(refund.status || "").toUpperCase() === "COMPLETED" ? "completed" : String(refund.status || "").toLowerCase() === "failed" ? "failed" : "pending";
  const { data: order } = await db.from("tmd_orders").select("id,order_type").eq("provider_payment_id", refund.payment_id).maybeSingle();
  await db.from("tmd_payment_adjustments").upsert({
    provider_adjustment_id: refund.id, provider_payment_id: refund.payment_id, order_id: order?.id || null,
    adjustment_type: "refund", amount_cents: amount, currency: refund.amount_money?.currency || "USD",
    status, metadata: { refund_status: refund.status },
  }, { onConflict: "provider_adjustment_id" });
  const { data: adjustments } = await db.from("tmd_payment_adjustments").select("amount_cents")
    .eq("provider_payment_id", refund.payment_id).eq("adjustment_type", "refund").eq("status", "completed");
  const refunded = (adjustments || []).reduce((total: number, row: any) => total + Number(row.amount_cents || 0), 0);
  const { data: ledger } = await db.from("tmd_revenue_transactions").select("id,source,gross_cents,tax_cents,processing_fee_cents").eq("provider", "square").eq("provider_event_id", "payment:" + refund.payment_id).maybeSingle();
  if (ledger) {
    const net = Math.max(0, Number(ledger.gross_cents) - Number(ledger.tax_cents) - Number(ledger.processing_fee_cents) - refunded);
    const { data: settings } = await db.from("tmd_monetization_settings").select("creator_share_percent").eq("id", true).single();
    const hasApprovedShare = settings?.creator_share_percent !== null && settings?.creator_share_percent !== undefined;
    const share = hasApprovedShare ? Number(settings.creator_share_percent) : null;
    const creatorPool = ledger.source === "premium_content" && share !== null && Number.isFinite(share) ? Math.round(net * share / 100) : 0;
    await db.from("tmd_revenue_transactions").update({
      refund_cents: refunded, net_cents: net, creator_pool_cents: creatorPool,
      platform_revenue_cents: ledger.source === "premium_content" ? (share === null ? 0 : net - creatorPool) : net,
      status: refunded >= Number(ledger.gross_cents) ? "refunded" : refunded > 0 ? "partially_refunded" : "settled",
    }).eq("id", ledger.id);
    if (ledger.source === "premium_content" && order?.id) {
      await db.from("creator_earning_events").update({
        gross_revenue_cents: net, creator_earning_cents: creatorPool,
        status: net > 0 ? "pending" : "rejected",
      }).eq("event_key", "premium:" + order.id);
    }
  }
  if (order?.id && refunded > 0) {
    const { data: paymentLedger } = await db.from("tmd_revenue_transactions").select("gross_cents").eq("provider", "square").eq("provider_event_id", "payment:" + refund.payment_id).maybeSingle();
    const fullRefund = Boolean(paymentLedger && refunded >= Number(paymentLedger.gross_cents));
    await db.from("tmd_orders").update({ status: fullRefund ? "refunded" : "partially_refunded", updated_at: new Date().toISOString() }).eq("id", order.id);
    if (order.order_type === "premium_content" && fullRefund) await db.from("tmd_premium_entitlements").update({ status: "refunded" }).eq("order_id", order.id);
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!validSignature(rawBody, request.headers.get("x-square-hmacsha256-signature"))) {
    return NextResponse.json({ error: "Invalid Square webhook signature." }, { status: 401 });
  }
  let event: any;
  try { event = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 }); }
  if (!event?.event_id || !event?.type) return NextResponse.json({ error: "Missing Square event identity." }, { status: 400 });

  const db = createMonetizationAdminClient();
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  const { data: saved, error: insertError } = await db.from("tmd_payment_webhook_events").insert({
    provider: "square", provider_event_id: event.event_id, event_type: event.type,
    payload_sha256: payloadHash, payload: event, processing_status: "received",
  }).select("id").single();
  if (insertError) {
    if (insertError.code === "23505") return NextResponse.json({ received: true, duplicate: true });
    return NextResponse.json({ error: "Webhook event could not be recorded." }, { status: 500 });
  }

  try {
    if (event.type === "payment.updated") {
      const paymentId = event.data?.object?.payment?.id;
      if (paymentId) await processPayment(db, paymentId, event.event_id);
    } else if (event.type === "subscription.created" || event.type === "subscription.updated") {
      const subscription = event.data?.object?.subscription;
      if (subscription?.customer_id) {
        const linked = await syncMembership(db, subscription.customer_id, subscription);
        if (!linked) {
          await db.from("tmd_payment_webhook_events").update({ processing_status: "received" }).eq("id", saved.id);
          return NextResponse.json({ received: true, awaiting_payment_link: true });
        }
      }
    } else if (event.type === "refund.updated" || event.type === "refund.created") {
      await processAdjustment(db, event.data?.object?.refund);
    }
    await db.from("tmd_payment_webhook_events").update({
      processing_status: "processed", processed_at: new Date().toISOString(),
    }).eq("id", saved.id);
    return NextResponse.json({ received: true });
  } catch {
    await db.from("tmd_payment_webhook_events").update({
      processing_status: "failed", error_message: "Processing failed; Square may retry this event.",
    }).eq("id", saved.id);
    return NextResponse.json({ error: "Square event processing failed." }, { status: 500 });
  }
}
