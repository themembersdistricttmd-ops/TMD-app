import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const booleanFields = [
  "memberships_enabled", "merch_checkout_enabled", "premium_content_enabled",
  "music_streaming_enabled", "series_streaming_enabled", "ads_enabled", "sponsorships_enabled",
] as const;

export async function PATCH(request: Request) {
  const user = await requireTmdAdmin();
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const db = await createClient();
  try {
    const { data: current, error: readError } = await db.from("tmd_monetization_settings").select("*").eq("id", "default").single();
    if (readError || !current) return NextResponse.json({ error: "Monetization settings are unavailable." }, { status: 503 });

    const patch: Record<string, unknown> = { updated_by: user.id, updated_at: new Date().toISOString() };
    for (const key of booleanFields) if (typeof body[key] === "boolean") patch[key] = body[key];

    if (body.creator_share_percent !== undefined) {
      const share = Number(body.creator_share_percent);
      if (!Number.isFinite(share) || share < 0 || share > 100) return NextResponse.json({ error: "Creator share must be between 0 and 100 percent." }, { status: 400 });
      patch.creator_share_percent = share;
      patch.platform_share_percent = 100 - share;
    }
    if (body.minimum_payout_cents !== undefined) {
      const amount = Number(body.minimum_payout_cents);
      if (!Number.isSafeInteger(amount) || amount < 1) return NextResponse.json({ error: "Minimum payout must be a positive whole number of cents." }, { status: 400 });
      patch.minimum_payout_cents = amount;
    }
    if (body.music_qualification_seconds !== undefined) {
      const seconds = Number(body.music_qualification_seconds);
      if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 3600) return NextResponse.json({ error: "Music qualification must be between 1 and 3600 seconds." }, { status: 400 });
      patch.music_qualification_seconds = seconds;
    }
    if (body.series_qualification_percent !== undefined) {
      const percent = Number(body.series_qualification_percent);
      if (!Number.isFinite(percent) || percent < 1 || percent > 100) return NextResponse.json({ error: "Series qualification must be between 1 and 100 percent." }, { status: 400 });
      patch.series_qualification_percent = percent;
    }
    if (body.square_membership_plan_variation_id !== undefined) {
      if (typeof body.square_membership_plan_variation_id !== "string" || body.square_membership_plan_variation_id.length > 255) {
        return NextResponse.json({ error: "Square membership plan variation ID is invalid." }, { status: 400 });
      }
      patch.square_membership_plan_variation_id = body.square_membership_plan_variation_id.trim() || null;
    }
    if (body.payout_schedule !== undefined) {
      if (!["monthly", "quarterly", "manual"].includes(String(body.payout_schedule))) return NextResponse.json({ error: "Choose a supported payout schedule." }, { status: 400 });
      patch.payout_schedule = body.payout_schedule;
    }

    const { data: saved, error: saveError } = await db.from("tmd_monetization_settings").update(patch).eq("id", "default").select("*").single();
    if (saveError || !saved) return NextResponse.json({ error: "Could not save CEO monetization settings." }, { status: 500 });

    const { error: auditError } = await db.from("tmd_monetization_audit_log").insert({
      actor_id: user.id,
      action: "monetization_settings_updated",
      entity_type: "tmd_monetization_settings",
      entity_id: "default",
      before_data: current,
      after_data: saved,
      details: { source: "CEO finance controls" },
    });
    if (auditError) return NextResponse.json({ error: "Settings saved, but the audit record failed. Contact an administrator before relying on this change." }, { status: 500 });

    return NextResponse.json({ settings: saved, message: "Settings saved. Live collection remains off until payment and revenue workflows are verified." });
  } catch {
    return NextResponse.json({ error: "Unable to save monetization settings." }, { status: 500 });
  }
}
