import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const numericFields = [
  "membership_monthly_price_cents","creator_share_percent","music_min_play_seconds",
  "episode_min_watch_seconds","episode_min_watch_percent","minimum_payout_cents",
] as const;
const booleanFields = [
  "music_enabled","series_enabled","memberships_enabled","advertising_enabled",
  "sponsorships_enabled","premium_content_enabled","merch_checkout_enabled",
] as const;

export async function PATCH(request: Request) {
  const user = await requireTmdAdmin();
  try {
    const body = await request.json();
    const db = createMonetizationAdminClient();
    const { data: current, error: readError } = await db.from("tmd_monetization_settings").select("*").eq("id", true).single();
    if (readError || !current) return NextResponse.json({ error: "Monetization settings are unavailable. Apply the platform migration first." }, { status: 503 });

    const patch: Record<string, unknown> = { updated_by: user.id, updated_at: new Date().toISOString() };
    if (["disabled","setup","test","live","suspended"].includes(body.monetization_status)) patch.monetization_status = body.monetization_status;
    for (const key of booleanFields) if (typeof body[key] === "boolean") patch[key] = body[key];
    for (const key of numericFields) {
      if (body[key] === null) patch[key] = null;
      else if (body[key] !== undefined && Number.isFinite(Number(body[key]))) patch[key] = Number(body[key]);
    }
    if (body.payout_schedule === null || ["monthly","quarterly","manual"].includes(body.payout_schedule)) patch.payout_schedule = body.payout_schedule;
    if (typeof body.square_location_id === "string" && (current.square_locations || []).some((location: any) => location.id === body.square_location_id && location.status === "ACTIVE")) patch.square_location_id = body.square_location_id;
    if (body.square_location_id === null) patch.square_location_id = null;

    const next = { ...current, ...patch };
    const invalidPercent = next.creator_share_percent !== null && (next.creator_share_percent < 0 || next.creator_share_percent > 100);
    const invalidPrice = next.membership_monthly_price_cents < 0;
    const invalidThreshold = [next.music_min_play_seconds,next.episode_min_watch_seconds,next.episode_min_watch_percent,next.minimum_payout_cents]
      .some(value => value !== null && (!Number.isFinite(Number(value)) || Number(value) <= 0));
    if (invalidPercent || invalidPrice || invalidThreshold) return NextResponse.json({ error: "Check the percentage, price, and positive qualification/payout values." }, { status: 400 });

    if (next.monetization_status === "live") {
      if (next.music_enabled && !next.music_min_play_seconds) return NextResponse.json({ error: "Set a qualified music-play threshold before enabling live music monetization." }, { status: 409 });
      if (next.series_enabled && (!next.episode_min_watch_seconds || !next.episode_min_watch_percent)) return NextResponse.json({ error: "Set both episode watch-time thresholds before enabling live series monetization." }, { status: 409 });
      if ((next.memberships_enabled || next.merch_checkout_enabled || next.premium_content_enabled) && (current.square_connection_status !== "connected" || !(patch.square_location_id || current.square_location_id))) return NextResponse.json({ error: "Connect Square and select an active merchant location before memberships, merch, or premium checkout can go live." }, { status: 409 });
      if (next.memberships_enabled && !current.square_membership_plan_variation_id) return NextResponse.json({ error: "Create and link the Square monthly membership plan before enabling memberships." }, { status: 409 });
      if ((next.music_enabled || next.series_enabled || next.sponsorships_enabled || next.advertising_enabled || next.premium_content_enabled) &&
        (next.creator_share_percent === null || !next.minimum_payout_cents || !next.payout_schedule || current.payout_provider_status !== "connected")) {
        return NextResponse.json({ error: "Set the creator share, payout minimum and schedule, and verify the creator payout provider before going live with creator revenue." }, { status: 409 });
      }
    }

    const { data: saved, error: saveError } = await db.from("tmd_monetization_settings").update(patch).eq("id", true).select("*").single();
    if (saveError || !saved) return NextResponse.json({ error: "Could not save the CEO settings." }, { status: 500 });
    await db.from("tmd_monetization_audit_log").insert({
      actor_user_id: user.id,
      action: "monetization_settings_updated",
      target_type: "tmd_monetization_settings",
      target_id: "singleton",
      before_state: current,
      after_state: saved,
    });
    return NextResponse.json({ settings: saved, message: "CEO monetization controls saved. Payment collection remains off until each provider and revenue path is verified." });
  } catch {
    return NextResponse.json({ error: "Unable to save monetization settings." }, { status: 500 });
  }
}
