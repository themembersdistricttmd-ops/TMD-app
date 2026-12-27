import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getSquareAccessToken } from "@/lib/square/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CartInput = { productId: string; size?: string; color?: string; quantity: number };
const squareBase = () => process.env.SQUARE_ENVIRONMENT === "production"
  ? "https://connect.squareup.com"
  : "https://connect.squareupsandbox.com";

export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in before checking out." }, { status: 401 });

  let body: { items?: CartInput[] };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
    return NextResponse.json({ error: "Your bag must contain between 1 and 20 products." }, { status: 400 });
  }

  let accessToken: string | null = null;
  try { accessToken = await getSquareAccessToken(); } catch { accessToken = null; }
  if (!accessToken) return NextResponse.json({ error: "Square is not connected to TMD yet. Checkout is not available." }, { status: 503 });

  let admin;
  try { admin = createServiceClient(); } catch {
    return NextResponse.json({ error: "TMD payment records are not configured yet." }, { status: 503 });
  }

  const { data: settings } = await admin.from("tmd_monetization_settings")
    .select("monetization_enabled,merch_checkout_enabled,square_connection_status,square_location_id")
    .eq("id", "default").single();
  if (!settings?.monetization_enabled || !settings.merch_checkout_enabled) {
    return NextResponse.json({ error: "TMD Closet checkout is not open yet." }, { status: 403 });
  }
  if (settings.square_connection_status !== "connected" || !settings.square_location_id) {
    return NextResponse.json({ error: "Square setup is not complete yet." }, { status: 503 });
  }

  const ids = [...new Set(body.items.map(item => item.productId).filter(Boolean))];
  if (ids.length !== body.items.length) return NextResponse.json({ error: "Invalid product selection." }, { status: 400 });
  const { data: products, error: productsError } = await admin.from("merch_items")
    .select("id,title,price,stock_quantity,size_options,color_options,status")
    .in("id", ids).eq("status", "published");
  if (productsError || !products || products.length !== ids.length) {
    return NextResponse.json({ error: "One or more products are no longer available." }, { status: 409 });
  }

  const lineItems = [];
  let subtotal = 0;
  let totalQuantity = 0;
  const normalized = [];
  for (const input of body.items) {
    const product = products.find(row => row.id === input.productId);
    const quantity = Number(input.quantity);
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10 ||
        quantity > Number(product.stock_quantity) || product.price == null || Number(product.price) <= 0) {
      return NextResponse.json({ error: "A product has an invalid price or insufficient stock." }, { status: 409 });
    }
    if (product.size_options?.length && !product.size_options.includes(input.size || "")) {
      return NextResponse.json({ error: "Choose a valid size for " + product.title + "." }, { status: 400 });
    }
    if (product.color_options?.length && !product.color_options.includes(input.color || "")) {
      return NextResponse.json({ error: "Choose a valid color for " + product.title + "." }, { status: 400 });
    }
    const unitCents = Math.round(Number(product.price) * 100);
    subtotal += unitCents * quantity;
    totalQuantity += quantity;
    const variation = [input.size, input.color].filter(Boolean).join(" / ");
    lineItems.push({
      name: variation ? product.title + " (" + variation + ")" : product.title,
      quantity: String(quantity),
      base_price_money: { amount: unitCents, currency: "USD" },
    });
    normalized.push({ product_id: product.id, title: product.title, quantity, size: input.size || null, color: input.color || null, unit_price_cents: unitCents });
  }
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0) return NextResponse.json({ error: "The checkout total is invalid." }, { status: 400 });

  const idempotencyKey = randomUUID();
  const { data: order, error: orderError } = await admin.from("tmd_orders").insert({
    user_id: user.id, order_type: "merch", item_name: normalized.map(x => x.title).join(", "),
    quantity: totalQuantity, currency: "USD", subtotal_cents: subtotal, total_cents: subtotal,
    status: "pending", provider: "square", idempotency_key: idempotencyKey,
    metadata: { items: normalized, checkout_version: 1 },
  }).select("id").single();
  if (orderError || !order) return NextResponse.json({ error: "TMD could not create your order. Please try again." }, { status: 500 });

  const origin = new URL(request.url).origin;
  const squareResponse = await fetch(squareBase() + "/v2/online-checkout/payment-links", {
    method: "POST",
    headers: { "Authorization": "Bearer " + accessToken, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
    body: JSON.stringify({
      idempotency_key: idempotencyKey,
      order: { location_id: settings.square_location_id, line_items: lineItems },
      checkout_options: {
        redirect_url: origin + "/cart?checkout=success",
        ask_for_shipping_address: true,
        merchant_support_email: process.env.TMD_SUPPORT_EMAIL,
      },
      payment_note: "The Members District order " + order.id,
    }),
  });
  const result = await squareResponse.json().catch(() => ({}));
  const paymentLink = result?.payment_link;
  if (!squareResponse.ok || !paymentLink?.url) {
    await admin.from("tmd_orders").update({ status: "failed", metadata: { items: normalized, square_error: result?.errors || "Payment link creation failed." } }).eq("id", order.id);
    return NextResponse.json({ error: "Square could not start checkout. No payment was taken." }, { status: 502 });
  }

  const { error: updateError } = await admin.from("tmd_orders").update({
    provider_order_id: paymentLink.order_id || null,
    metadata: { items: normalized, payment_link_id: paymentLink.id, payment_link_url: paymentLink.url },
  }).eq("id", order.id);
  if (updateError) return NextResponse.json({ error: "Checkout was created but the order record could not be updated. Contact TMD support before retrying." }, { status: 500 });

  return NextResponse.json({ checkoutUrl: paymentLink.url, orderId: order.id });
}
