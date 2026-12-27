import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";
import { getSquareAccessToken, squareApiBase } from "@/lib/square/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  await requireTmdAdmin();
  try {
    const db = createMonetizationAdminClient();
    const { data: settings, error } = await db.from("tmd_monetization_settings")
      .select("square_connection_status,square_location_id,square_membership_plan_variation_id,membership_monthly_price_cents")
      .eq("id", true).single();
    if (error || !settings || settings.square_connection_status !== "connected" || !settings.square_location_id) {
      return NextResponse.json({ error: "Connect Square and select an active location first." }, { status: 409 });
    }
    if (settings.square_membership_plan_variation_id) {
      return NextResponse.json({ variationId: settings.square_membership_plan_variation_id, message: "A membership plan is already linked." });
    }
    const token = await getSquareAccessToken();
    const base = squareApiBase();
    const planResponse = await fetch(base + "/v2/catalog/object", {
      method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
      body: JSON.stringify({
        idempotency_key: "tmd-district-plan-" + settings.square_location_id,
        object: { type: "SUBSCRIPTION_PLAN", id: "#tmd-district-plan", present_at_all_locations: true, subscription_plan_data: { name: "The Members District Membership", all_items: true } },
      }), cache: "no-store",
    });
    const planResult = await planResponse.json();
    const planId = planResult.catalog_object?.id;
    if (!planResponse.ok || !planId) return NextResponse.json({ error: "Square could not create the membership plan." }, { status: 502 });

    const variationResponse = await fetch(base + "/v2/catalog/object", {
      method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", "Square-Version": "2026-12-16" },
      body: JSON.stringify({
        idempotency_key: "tmd-district-monthly-" + settings.square_location_id + "-" + settings.membership_monthly_price_cents,
        object: {
          type: "SUBSCRIPTION_PLAN_VARIATION", id: "#tmd-district-monthly", present_at_all_locations: true,
          subscription_plan_variation_data: {
            name: "District Monthly Membership",
            phases: [{ uid: "TMDDISTRICTMONTHLY01", cadence: "MONTHLY", ordinal: 0,
              pricing: { type: "STATIC", price: { amount: settings.membership_monthly_price_cents, currency: "USD" } } }],
            subscription_plan_id: planId,
          },
        },
      }), cache: "no-store",
    });
    const variationResult = await variationResponse.json();
    const variationId = variationResult.catalog_object?.id;
    if (!variationResponse.ok || !variationId) return NextResponse.json({ error: "Square could not create the monthly membership price." }, { status: 502 });
    const { error: saveError } = await db.from("tmd_monetization_settings").update({
      square_membership_plan_variation_id: variationId, updated_at: new Date().toISOString(),
    }).eq("id", true);
    if (saveError) return NextResponse.json({ error: "Square created the plan, but TMD could not save its reference. Contact support before retrying." }, { status: 500 });
    return NextResponse.json({ variationId, message: "The monthly District membership plan is linked to Square." });
  } catch {
    return NextResponse.json({ error: "Square membership plan setup is unavailable." }, { status: 503 });
  }
}
