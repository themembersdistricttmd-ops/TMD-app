import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";
import { getSquareAccessToken, squareApiBase } from "@/lib/square/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CartItem = { id: string; quantity: number; size?: string | null; color?: string | null };

export async function POST(request: Request) {
  const userDb = await createClient();
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in before checkout." }, { status: 401 });

  let localOrderId: string | null = null;
  let reservedStock = false;
  try {
    const body = await request.json();
    const orderType = body?.orderType;
    if (!["merch","membership","premium_content"].includes(orderType)) return NextResponse.json({ error: "Unsupported checkout type." }, { status: 400 });

    const db = createMonetizationAdminClient();
    if (orderType === "merch") {
      const { error: cleanupError } = await db.rpc("tmd_expire_order_stock_reservations");
      if (cleanupError) return NextResponse.json({ error: "Inventory reservations could not be reconciled. Please try again shortly." }, { status: 503 });
    }
    const { data: settings } = await db.from("tmd_monetization_settings").select("*").eq("id", true).single();
    if (!settings || !["test","live"].includes(settings.monetization_status) || settings.square_connection_status !== "connected" || !settings.square_location_id) {
      return NextResponse.json({ error: "TMD checkout is not configured yet." }, { status: 503 });
    }
    if (orderType === "merch" && !settings.merch_checkout_enabled) return NextResponse.json({ error: "Merch checkout is not enabled yet." }, { status: 403 });
    if (orderType === "membership" && !settings.memberships_enabled) return NextResponse.json({ error: "Membership checkout is not enabled yet." }, { status: 403 });
    if (orderType === "premium_content" && !settings.premium_content_enabled) return NextResponse.json({ error: "Premium content checkout is not enabled yet." }, { status: 403 });

    const origin = new URL(request.url).origin;
    const redirectUrl = origin + (orderType === "merch" ? "/closet?checkout=processing" : "/district?checkout=processing");
    const snapshot: Record<string, unknown>[] = [];
    let subtotal = 0;
    let squareOrder: Record<string, unknown> | null = null;
    let quickPay: Record<string, unknown> | null = null;
    let checkoutOptions: Record<string, unknown> = {};

    if (orderType === "membership") {
      if (!settings.square_membership_plan_variation_id) return NextResponse.json({ error: "The Square District membership plan has not been created yet." }, { status: 409 });
      const { data: currentMembership } = await db.from("tmd_memberships").select("id,status")
        .eq("user_id", user.id).in("status", ["active","pending","past_due"]).limit(1).maybeSingle();
      if (currentMembership) return NextResponse.json({ error: "An active or pending District membership already exists on this account." }, { status: 409 });
      subtotal = Number(settings.membership_monthly_price_cents);
      snapshot.push({ title: "The Members District Membership", quantity: 1, price_cents: subtotal });
      quickPay = { name: "The Members District Membership", price_money: { amount: subtotal, currency: "USD" }, location_id: settings.square_location_id };
      checkoutOptions = { ...checkoutOptions, subscription_plan_id: settings.square_membership_plan_variation_id };
    }

    if (orderType === "merch") {
      const requested = body?.items as CartItem[];
      if (!Array.isArray(requested) || requested.length < 1 || requested.length > 20) return NextResponse.json({ error: "Your cart is empty or too large." }, { status: 400 });
      const ids = [...new Set(requested.map(item => item?.id).filter((id): id is string => typeof id === "string"))];
      if (requested.some(item => !item || typeof item.id !== "string" || !/^[0-9a-f-]{36}$/i.test(item.id))) return NextResponse.json({ error: "One or more cart items are invalid." }, { status: 400 });
      const { data: products, error } = await db.from("merch_items")
        .select("id,title,description,price,stock_quantity,size_options,color_options,status,sku")
        .in("id", ids).eq("status", "published");
      if (error || !products || products.length !== ids.length) return NextResponse.json({ error: "One or more items are no longer available." }, { status: 409 });
      const byId = new Map(products.map(item => [item.id, item]));
      const lineItems = [];
      for (const item of requested) {
        const product = byId.get(item.id);
        const quantity = Math.floor(Number(item.quantity));
        if (!product || !Number.isFinite(quantity) || quantity < 1 || quantity > 10) return NextResponse.json({ error: "Check your item quantities." }, { status: 400 });
        if (product.size_options?.length && (!item.size || !product.size_options.includes(item.size))) return NextResponse.json({ error: "Choose a valid size for " + product.title + "." }, { status: 400 });
        if (product.color_options?.length && (!item.color || !product.color_options.includes(item.color))) return NextResponse.json({ error: "Choose a valid color for " + product.title + "." }, { status: 400 });
        const priceCents = Math.round(Number(product.price) * 100);
        if (!Number.isFinite(priceCents) || priceCents < 1) return NextResponse.json({ error: "A product price is not configured correctly." }, { status: 409 });
        subtotal += priceCents * quantity;
        const variant = [item.color, item.size].filter(Boolean).join(" / ");
        snapshot.push({ merch_item_id: product.id, title: product.title, quantity, size: item.size || null, color: item.color || null, price_cents: priceCents });
        lineItems.push({ name: variant ? product.title + " (" + variant + ")" : product.title, quantity: String(quantity), base_price_money: { amount: priceCents, currency: "USD" } });
      }
      squareOrder = { location_id: settings.square_location_id, line_items: lineItems };
      checkoutOptions = { ...checkoutOptions, ask_for_shipping_address: true };
    }

    if (orderType === "premium_content") {
      const contentId = body?.contentId;
      if (typeof contentId !== "string" || !/^[0-9a-f-]{36}$/i.test(contentId)) return NextResponse.json({ error: "Choose a valid premium release." }, { status: 400 });
      const { data: premium } = await db.from("tmd_premium_content").select("id,content_type,content_id,artist_id,title,price_cents,currency,status")
        .eq("id", contentId).eq("status", "published").maybeSingle();
      if (!premium) return NextResponse.json({ error: "This premium content is not available." }, { status: 404 });
      if (premium.currency !== "USD") return NextResponse.json({ error: "TMD Square checkout currently supports USD content pricing only." }, { status: 409 });
      const { data: rights } = await db.from("tmd_content_rights").select("id,rights_status,artist_id,expires_at")
        .eq("content_type", premium.content_type).eq("content_id", premium.content_id).maybeSingle();
      if (!rights || rights.rights_status !== "approved" || rights.artist_id !== premium.artist_id || (rights.expires_at && new Date(rights.expires_at).getTime() <= Date.now())) {
        return NextResponse.json({ error: "Content rights have not been cleared for paid access." }, { status: 409 });
      }
      const { data: owned } = await db.from("tmd_premium_entitlements").select("id").eq("user_id", user.id).eq("premium_content_id", premium.id).eq("status", "active").maybeSingle();
      if (owned) return NextResponse.json({ error: "You already own this content." }, { status: 409 });
      subtotal = Number(premium.price_cents);
      snapshot.push({ premium_content_id: premium.id, title: premium.title, quantity: 1, price_cents: subtotal, artist_id: premium.artist_id });
      squareOrder = { location_id: settings.square_location_id, line_items: [{ name: premium.title, quantity: "1", base_price_money: { amount: subtotal, currency: premium.currency || "USD" } }] };
    }

    const { data: order, error: orderError } = await db.from("tmd_orders").insert({
      user_id: user.id, order_type: orderType, status: "created", provider: "square",
      subtotal_cents: subtotal, total_cents: subtotal, currency: "USD", item_snapshot: snapshot,
      metadata: { user_email: user.email || null },
    }).select("id").single();
    if (orderError || !order) return NextResponse.json({ error: "Could not create your TMD order." }, { status: 500 });
    localOrderId = order.id;

    if (orderType === "membership") {
      const { error: membershipError } = await db.from("tmd_memberships").insert({
        user_id: user.id, tier: "district", status: "pending", provider: "square", provider_order_id: order.id,
      });
      if (membershipError) throw new Error("Could not prepare your membership record.");
    }

    if (orderType === "merch") {
      const reservationMap = new Map<string, number>();
      for (const item of snapshot) reservationMap.set(String(item.merch_item_id), (reservationMap.get(String(item.merch_item_id)) || 0) + Number(item.quantity));
      const reservations = [...reservationMap].map(([id, quantity]) => ({ id, quantity }));
      const { error: reserveError } = await db.rpc("tmd_reserve_order_stock", { p_order_id: order.id, p_items: reservations });
      if (reserveError) throw new Error("One or more items sold out while you were checking out. Refresh your cart.");
      reservedStock = true;
    }

    const token = await getSquareAccessToken();
    const response = await fetch(squareApiBase() + "/v2/online-checkout/payment-links", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
      body: JSON.stringify({
        idempotency_key: randomUUID(),
        description: "The Members District order " + order.id,
        ...(squareOrder ? { order: { ...squareOrder, reference_id: order.id } } : {}),
        ...(quickPay ? { quick_pay: quickPay } : {}),
        checkout_options: { ...checkoutOptions, redirect_url: redirectUrl + "&order=" + order.id },
        payment_note: "TMD order " + order.id,
      }),
      cache: "no-store",
    });
    const result = await response.json();
    const link = result.payment_link;
    if (!response.ok || !link?.url || !link?.order_id) throw new Error("Square could not create the checkout link.");
    await db.from("tmd_orders").update({
      status: "checkout_pending", provider_order_id: link.order_id, checkout_url: link.url,
      metadata: { user_email: user.email || null, square_payment_link_id: link.id || null },
      updated_at: new Date().toISOString(),
    }).eq("id", order.id);
    return NextResponse.json({ checkoutUrl: link.url, orderId: order.id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (localOrderId) {
      const db = createMonetizationAdminClient();
      if (reservedStock) await db.rpc("tmd_release_order_stock", { p_order_id: localOrderId });
      await db.from("tmd_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", localOrderId);
      await db.from("tmd_memberships").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("provider_order_id", localOrderId);
    }
    const message = error instanceof Error ? error.message : "Checkout could not be started.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
