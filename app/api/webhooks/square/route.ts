import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { getSquareAccessToken } from "@/lib/square/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSignature(rawBody: string, signature: string, key: string, notificationUrl: string) {
  const expected = createHmac("sha256", key).update(notificationUrl + rawBody).digest("base64");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-square-hmacsha256-signature") || "";
  const signatureKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
  const notificationUrl = process.env.SQUARE_WEBHOOK_NOTIFICATION_URL;
  if (!signatureKey || !notificationUrl || !validSignature(rawBody, signature, signatureKey, notificationUrl)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(rawBody); } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
  if (!event?.event_id || !event?.type) return NextResponse.json({ error: "Missing event identity." }, { status: 400 });

  let db;
  try { db = createServiceClient(); } catch {
    return NextResponse.json({ error: "Webhook database is not configured." }, { status: 503 });
  }

  if (event.type === "invoice.payment_made") {
    const invoice = event?.data?.object?.invoice;
    if (!invoice?.subscription_id || !invoice?.order_id) return NextResponse.json({ received: true, ignored: true });
    const { data: membership } = await db.from("tmd_memberships").select("id,user_id")
      .eq("provider_subscription_id", invoice.subscription_id).maybeSingle();
    if (!membership) return NextResponse.json({ received: true, unmatched: true });
    let token: string | null = null;
    try { token = await getSquareAccessToken(); } catch { token = null; }
    if (!token) return NextResponse.json({ error: "Square payment reconciliation is not configured." }, { status: 503 });
    const base = process.env.SQUARE_ENVIRONMENT === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
    const paymentsResponse = await fetch(base + "/v2/payments/search", {
      method: "POST",
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
      body: JSON.stringify({ query: { filter: { order_ids: [invoice.order_id], status: "COMPLETED" } }, limit: 10 }),
    });
    const paymentsResult = await paymentsResponse.json().catch(() => ({}));
    const payment = (paymentsResult?.payments || []).sort((a: any, b: any) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")))[0];
    if (!paymentsResponse.ok || !payment?.id) return NextResponse.json({ error: "Could not reconcile the recurring membership payment." }, { status: 503 });
    const gross = Number(payment.total_money?.amount ?? payment.amount_money?.amount ?? 0);
    const tax = Number(payment.tax_money?.amount || 0);
    const fees = Array.isArray(payment.processing_fee) ? payment.processing_fee.reduce((sum: number, item: any) => sum + Number(item.amount_money?.amount || 0), 0) : 0;
    const net = Math.max(0, gross - fees);
    const { data: settings } = await db.from("tmd_monetization_settings").select("creator_share_percent").eq("id", "default").single();
    const creatorPool = Math.floor(net * Number(settings?.creator_share_percent || 70) / 100);
    const { error } = await db.from("tmd_revenue_transactions").upsert({
      source: "square_subscription", provider: "square", provider_event_id: event.event_id,
      provider_payment_id: payment.id, gross_amount_cents: gross, tax_amount_cents: tax,
      fee_amount_cents: fees, net_amount_cents: net, creator_pool_cents: creatorPool,
      platform_revenue_cents: net - creatorPool, currency: payment.total_money?.currency || "USD",
      status: "settled", occurred_at: payment.created_at || event.created_at || new Date().toISOString(),
      processed_at: new Date().toISOString(),
      metadata: { subscription_id: invoice.subscription_id, invoice_id: invoice.id, order_id: invoice.order_id },
    }, { onConflict: "provider_payment_id" });
    if (error) return NextResponse.json({ error: "Recurring membership revenue ledger write failed." }, { status: 500 });
    await db.from("tmd_monetization_audit_log").insert({
      action: "square_recurring_membership_payment", entity_type: "tmd_memberships",
      entity_id: membership.id, details: { event_id: event.event_id, payment_id: payment.id, amount_cents: gross },
    });
    return NextResponse.json({ received: true });
  }

  if (event.type === "invoice.scheduled_charge_failed") {
    const invoice = event?.data?.object?.invoice;
    if (invoice?.subscription_id) {
      await db.from("tmd_memberships").update({ status: "past_due", updated_at: new Date().toISOString() })
        .eq("provider_subscription_id", invoice.subscription_id);
    }
    return NextResponse.json({ received: true });
  }

  if (event.type === "subscription.created" || event.type === "subscription.updated") {
    const subscription = event?.data?.object?.subscription;
    if (!subscription?.id || !subscription?.customer_id) return NextResponse.json({ received: true, ignored: true });
    const mappedStatus = subscription.status === "ACTIVE" ? "active"
      : subscription.status === "CANCELED" ? "cancelled"
      : subscription.status === "PAUSED" ? "paused"
      : subscription.status === "DEACTIVATED" ? "expired" : "past_due";
    const { error } = await db.from("tmd_memberships").update({
      provider_subscription_id: subscription.id,
      provider_customer_id: subscription.customer_id,
      status: mappedStatus,
      current_period_start: subscription.start_date || null,
      current_period_end: subscription.charged_through_date || null,
      cancel_at_period_end: subscription.canceled_date != null,
      cancelled_at: subscription.canceled_date || null,
      updated_at: new Date().toISOString(),
    }).eq("provider_customer_id", subscription.customer_id)
      .eq("provider_plan_variation_id", subscription.plan_variation_id || "");
    if (error) return NextResponse.json({ error: "Membership subscription sync failed." }, { status: 500 });
    return NextResponse.json({ received: true });
  }

  if (event.type !== "payment.updated") return NextResponse.json({ received: true, ignored: true });
  const payment = event?.data?.object?.payment;
  if (!payment?.id || !payment?.order_id) return NextResponse.json({ received: true, ignored: true });
  const { data: order } = await db.from("tmd_orders").select("*")
    .eq("provider_order_id", payment.order_id).maybeSingle();
  if (!order) return NextResponse.json({ received: true, unmatched: true });

  if (payment.status === "COMPLETED") {
    const gross = Number(payment.total_money?.amount ?? payment.amount_money?.amount ?? 0);
    const tax = Number(payment.tax_money?.amount || 0);
    const fees = Array.isArray(payment.processing_fee)
      ? payment.processing_fee.reduce((sum: number, item: any) => sum + Number(item.amount_money?.amount || 0), 0)
      : 0;
    const net = Math.max(0, gross - fees);
    const { data: settings } = await db.from("tmd_monetization_settings")
      .select("creator_share_percent").eq("id", "default").single();
    const creatorPool = order.order_type === "membership" || order.order_type === "premium_content"
      ? Math.floor(net * Number(settings?.creator_share_percent || 70) / 100) : 0;
    const { error: revenueError } = await db.from("tmd_revenue_transactions").upsert({
      order_id: order.id, source: "square", provider: "square",
      provider_event_id: event.event_id, provider_payment_id: payment.id,
      gross_amount_cents: gross, tax_amount_cents: tax, fee_amount_cents: fees,
      net_amount_cents: net, creator_pool_cents: creatorPool, platform_revenue_cents: net - creatorPool,
      currency: payment.total_money?.currency || payment.amount_money?.currency || "USD", status: "settled",
      occurred_at: payment.created_at || new Date().toISOString(), processed_at: new Date().toISOString(),
      metadata: { square_payment_status: payment.status, receipt_url: payment.receipt_url || null },
    }, { onConflict: "provider_payment_id" });
    if (revenueError) return NextResponse.json({ error: "Revenue ledger write failed." }, { status: 500 });

    if (order.status !== "paid") {
      const { data: updatedOrder, error: orderError } = await db.from("tmd_orders").update({
        status: "paid", provider_payment_id: payment.id, paid_at: payment.updated_at || new Date().toISOString(),
        tax_cents: tax, total_cents: gross,
        metadata: { ...(order.metadata || {}), square_receipt_url: payment.receipt_url || null },
      }).eq("id", order.id).eq("status", "pending").select("id").maybeSingle();
      if (orderError) return NextResponse.json({ error: "Order reconciliation failed." }, { status: 500 });

      if (updatedOrder && order.order_type === "merch") {
        const items = Array.isArray(order.metadata?.items) ? order.metadata.items : [];
        for (const item of items) {
          const { data: product } = await db.from("merch_items").select("stock_quantity").eq("id", item.product_id).maybeSingle();
          if (product) {
            await db.from("merch_items").update({ stock_quantity: Math.max(0, Number(product.stock_quantity) - Number(item.quantity)) }).eq("id", item.product_id);
          }
        }
      }
      if (updatedOrder && order.order_type === "membership" && order.metadata?.membership_id) {
        await db.from("tmd_memberships").update({
          status: "active", provider_customer_id: payment.customer_id || null,
          updated_at: new Date().toISOString(),
        }).eq("id", order.metadata.membership_id);
      }
      if (updatedOrder) {
        await db.from("tmd_monetization_audit_log").insert({
          action: "square_payment_completed", entity_type: "tmd_orders", entity_id: order.id,
          details: { event_id: event.event_id, payment_id: payment.id, amount_cents: gross },
        });
      }
    }
  } else if (payment.status === "FAILED" || payment.status === "CANCELED") {
    await db.from("tmd_orders").update({ status: "failed", provider_payment_id: payment.id }).eq("id", order.id).eq("status", "pending");
    if (order.order_type === "membership" && order.metadata?.membership_id) {
      await db.from("tmd_memberships").update({ status: "cancelled" }).eq("id", order.metadata.membership_id);
    }
  }

  return NextResponse.json({ received: true });
}
