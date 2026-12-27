import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";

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
  if (event.type !== "payment.updated") return NextResponse.json({ received: true, ignored: true });

  const payment = event?.data?.object?.payment;
  if (!payment?.id || !payment?.order_id) return NextResponse.json({ received: true, ignored: true });

  let db;
  try { db = createServiceClient(); } catch {
    return NextResponse.json({ error: "Webhook database is not configured." }, { status: 503 });
  }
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
    const { error: revenueError } = await db.from("tmd_revenue_transactions").upsert({
      order_id: order.id, source: "square", provider: "square",
      provider_event_id: event.event_id, provider_payment_id: payment.id,
      gross_amount_cents: gross, tax_amount_cents: tax, fee_amount_cents: fees,
      net_amount_cents: net, creator_pool_cents: 0, platform_revenue_cents: net,
      currency: payment.total_money?.currency || payment.amount_money?.currency || "USD", status: "settled",
      occurred_at: payment.created_at || new Date().toISOString(), processed_at: new Date().toISOString(),
      metadata: { square_payment_status: payment.status, receipt_url: payment.receipt_url || null },
    }, { onConflict: "provider_payment_id" });
    if (revenueError) return NextResponse.json({ error: "Revenue ledger write failed." }, { status: 500 });

    if (order.status !== "paid") {
      const { error: orderError } = await db.from("tmd_orders").update({
        status: "paid", provider_payment_id: payment.id, paid_at: payment.updated_at || new Date().toISOString(),
        tax_cents: tax, total_cents: gross,
        metadata: { ...(order.metadata || {}), square_receipt_url: payment.receipt_url || null },
      }).eq("id", order.id).eq("status", "pending");
      if (orderError) return NextResponse.json({ error: "Order reconciliation failed." }, { status: 500 });

      const items = Array.isArray(order.metadata?.items) ? order.metadata.items : [];
      for (const item of items) {
        const { data: product } = await db.from("merch_items").select("stock_quantity").eq("id", item.product_id).maybeSingle();
        if (product) {
          await db.from("merch_items").update({ stock_quantity: Math.max(0, Number(product.stock_quantity) - Number(item.quantity)) }).eq("id", item.product_id);
        }
      }
      await db.from("tmd_monetization_audit_log").insert({
        action: "square_payment_completed", entity_type: "tmd_orders", entity_id: order.id,
        details: { event_id: event.event_id, payment_id: payment.id, amount_cents: gross },
      });
    }
  } else if (payment.status === "FAILED" || payment.status === "CANCELED") {
    await db.from("tmd_orders").update({ status: "failed", provider_payment_id: payment.id }).eq("id", order.id).eq("status", "pending");
  }

  return NextResponse.json({ received: true });
}
