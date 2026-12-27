import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function audit(db: any, actorId: string, action: string, targetType: string, targetId: string, before: unknown, after: unknown) {
  await db.from("tmd_monetization_audit_log").insert({
    actor_user_id: actorId, action, target_type: targetType, target_id: targetId,
    before_state: before ?? null, after_state: after ?? null,
  });
}

export async function POST(request: Request) {
  const user = await requireTmdAdmin();
  let body: any;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const db = createMonetizationAdminClient();
  try {
    if (body.action === "review_earning_event") {
      if (!UUID.test(body.eventId || "") || !["approved", "rejected"].includes(body.status)) {
        return NextResponse.json({ error: "Choose a valid earning event and review status." }, { status: 400 });
      }
      const { data: before } = await db.from("creator_earning_events").select("*").eq("id", body.eventId).maybeSingle();
      if (!before || before.status !== "pending") return NextResponse.json({ error: "This event is no longer awaiting review." }, { status: 409 });
      const { data: saved, error } = await db.from("creator_earning_events").update({
        status: body.status, reviewed_at: new Date().toISOString(),
      }).eq("id", body.eventId).eq("status", "pending").select("*").maybeSingle();
      if (error || !saved) return NextResponse.json({ error: "The earning event could not be updated." }, { status: 500 });
      await audit(db, user.id, "creator_earning_event_reviewed", "creator_earning_event", saved.id, before, saved);
      return NextResponse.json({ ok: true, event: saved });
    }

    if (body.action === "update_content_rights") {
      const { contentType, contentId, artistId } = body;
      if (!["music", "episode"].includes(contentType) || !UUID.test(contentId || "") || !UUID.test(artistId || "")) {
        return NextResponse.json({ error: "Choose a valid content item and creator." }, { status: 400 });
      }
      const master = body.masterRightsConfirmed === true;
      const publishing = body.publishingRightsConfirmed === true;
      const video = body.videoLicenseConfirmed === true;
      if (body.status === "approved" && (contentType === "music" ? (!master || !publishing) : !video)) {
        return NextResponse.json({ error: "All required rights confirmations must be checked before approval." }, { status: 409 });
      }
      if (contentType === "music") {
        const { data: content } = await db.from("submissions").select("id,artist_id").eq("id", contentId).maybeSingle();
        if (!content || content.artist_id !== artistId) return NextResponse.json({ error: "The selected creator does not own this music submission." }, { status: 409 });
      } else {
        const { data: episode } = await db.from("series_episodes").select("id").eq("id", contentId).maybeSingle();
        const { data: artist } = await db.from("artist_profiles").select("id").eq("id", artistId).eq("status", "active").maybeSingle();
        if (!episode || !artist) return NextResponse.json({ error: "The selected episode or creator is unavailable." }, { status: 404 });
      }
      const { data: before } = await db.from("tmd_content_rights").select("*").eq("content_type", contentType).eq("content_id", contentId).maybeSingle();
      const status = ["approved", "rejected", "pending"].includes(body.status) ? body.status : "pending";
      const { data: saved, error } = await db.from("tmd_content_rights").upsert({
        content_type: contentType, content_id: contentId, artist_id: artistId,
        rights_status: status, master_rights_confirmed: master,
        publishing_rights_confirmed: publishing, video_license_confirmed: video,
        documentation_reference: typeof body.documentationReference === "string" ? body.documentationReference.slice(0, 500) : null,
        notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : "",
        approved_by: status === "approved" ? user.id : null,
        approved_at: status === "approved" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "content_type,content_id" }).select("*").single();
      if (error || !saved) return NextResponse.json({ error: "Content rights could not be saved." }, { status: 500 });
      await audit(db, user.id, "content_rights_updated", "tmd_content_rights", saved.id, before, saved);
      return NextResponse.json({ ok: true, rights: saved });
    }

    if (body.action === "record_streaming_pool") {
      const source = body.source;
      if (!["music_streaming_pool", "series_streaming_pool"].includes(source)) {
        return NextResponse.json({ error: "Choose a music or series streaming revenue pool." }, { status: 400 });
      }
      const reference = typeof body.reference === "string" ? body.reference.trim().slice(0, 200) : "";
      const eventId = typeof body.providerEventId === "string" ? body.providerEventId.trim().slice(0, 180) : "";
      const gross = Number(body.grossCents), tax = Number(body.taxCents || 0), fees = Number(body.feeCents || 0);
      if (!reference || !eventId || !Number.isSafeInteger(gross) || !Number.isSafeInteger(tax) || !Number.isSafeInteger(fees) || gross <= 0 || tax < 0 || fees < 0 || tax + fees > gross) {
        return NextResponse.json({ error: "Enter the verified statement reference and valid gross, tax, and fee amounts." }, { status: 400 });
      }
      const { data: existing } = await db.from("tmd_revenue_transactions").select("id").eq("provider", "manual").eq("provider_event_id", eventId).maybeSingle();
      if (existing) return NextResponse.json({ error: "That statement reference has already been recorded." }, { status: 409 });
      const net = gross - tax - fees;
      const { data: saved, error } = await db.from("tmd_revenue_transactions").insert({
        provider: "manual", provider_event_id: eventId, source,
        gross_cents: gross, tax_cents: tax, processing_fee_cents: fees,
        net_cents: net, creator_pool_cents: 0, platform_revenue_cents: 0,
        currency: "USD", status: "settled",
        metadata: { evidence_reference: reference, recorded_by: user.id },
      }).select("id,source,gross_cents,net_cents,status,occurred_at").single();
      if (error || !saved) return NextResponse.json({ error: "The verified revenue record could not be saved." }, { status: 500 });
      await audit(db, user.id, "streaming_pool_revenue_recorded", "tmd_revenue_transaction", saved.id, null, saved);
      return NextResponse.json({ ok: true, transaction: saved });
    }

    if (body.action === "allocate_creator_pool") {
      if (!UUID.test(body.revenueTransactionId || "") || !DATE.test(body.periodStart || "") || !DATE.test(body.periodEnd || "")) {
        return NextResponse.json({ error: "Choose a valid pool transaction and date range." }, { status: 400 });
      }
      const { data, error } = await db.rpc("tmd_allocate_creator_pool", {
        p_revenue_transaction_id: body.revenueTransactionId,
        p_period_start: body.periodStart,
        p_period_end: body.periodEnd,
      });
      if (error) return NextResponse.json({ error: error.message || "Creator pool allocation failed." }, { status: 409 });
      await audit(db, user.id, "creator_pool_allocated", "tmd_revenue_transaction", body.revenueTransactionId, null, data);
      return NextResponse.json({ ok: true, allocation: data });
    }

    if (body.action === "create_ad_campaign") {
      const placement = body.placement;
      const advertiser = typeof body.advertiserName === "string" ? body.advertiserName.trim().slice(0, 120) : "";
      const name = typeof body.campaignName === "string" ? body.campaignName.trim().slice(0, 160) : "";
      const budget = Number(body.budgetCents);
      if (!advertiser || !name || !["feed", "music", "series", "explore", "closet"].includes(placement) || !Number.isSafeInteger(budget) || budget <= 0) {
        return NextResponse.json({ error: "Add an advertiser, campaign name, placement, and positive budget." }, { status: 400 });
      }
      const { data: saved, error } = await db.from("tmd_ad_campaigns").insert({
        advertiser_name: advertiser, campaign_name: name, placement, budget_cents: budget,
        starts_at: body.startsAt || null, ends_at: body.endsAt || null,
        creative_reference: typeof body.creativeReference === "string" ? body.creativeReference.slice(0, 500) : null,
        destination_url: typeof body.destinationUrl === "string" ? body.destinationUrl.slice(0, 1000) : null,
        status: "draft",
      }).select("*").single();
      if (error || !saved) return NextResponse.json({ error: "The ad campaign could not be created." }, { status: 500 });
      await audit(db, user.id, "ad_campaign_created", "tmd_ad_campaign", saved.id, null, saved);
      return NextResponse.json({ ok: true, campaign: saved });
    }

    if (body.action === "update_ad_campaign") {
      if (!UUID.test(body.campaignId || "") || !["draft", "pending_approval", "active", "paused", "completed", "cancelled"].includes(body.status)) {
        return NextResponse.json({ error: "Choose a valid campaign and status." }, { status: 400 });
      }
      const { data: before } = await db.from("tmd_ad_campaigns").select("*").eq("id", body.campaignId).maybeSingle();
      if (!before) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
      const { data: saved, error } = await db.from("tmd_ad_campaigns").update({ status: body.status, updated_at: new Date().toISOString() }).eq("id", body.campaignId).select("*").single();
      if (error || !saved) return NextResponse.json({ error: "Campaign status could not be updated." }, { status: 500 });
      await audit(db, user.id, "ad_campaign_status_updated", "tmd_ad_campaign", saved.id, before, saved);
      return NextResponse.json({ ok: true, campaign: saved });
    }

    if (body.action === "generate_statement") {
      const artistId = body.artistId, start = body.periodStart, end = body.periodEnd;
      if (!UUID.test(artistId || "") || !DATE.test(start || "") || !DATE.test(end || "") || end < start) {
        return NextResponse.json({ error: "Choose a creator and valid statement period." }, { status: 400 });
      }
      const { data: existing } = await db.from("creator_monthly_statements").select("id,status").eq("artist_id", artistId).eq("period_start", start).eq("period_end", end).maybeSingle();
      if (existing?.status === "published") return NextResponse.json({ error: "This statement is already published and cannot be overwritten." }, { status: 409 });
      const { data: events, error: eventError } = await db.from("creator_earning_events")
        .select("event_type,creator_earning_cents").eq("artist_id", artistId).eq("status", "approved")
        .gt("creator_earning_cents", 0).gte("occurred_at", start).lt("occurred_at", new Date(new Date(end + "T00:00:00Z").getTime() + 86400000).toISOString());
      if (eventError) return NextResponse.json({ error: "Creator earning records could not be read." }, { status: 500 });
      const total = (type: string) => (events || []).filter((event: any) => event.event_type === type).reduce((sum: number, event: any) => sum + Number(event.creator_earning_cents || 0), 0);
      const statement = {
        artist_id: artistId, period_start: start, period_end: end,
        music_stream_earnings_cents: total("music_stream"),
        episode_view_earnings_cents: total("episode_view"),
        sponsorship_earnings_cents: total("sponsorship"),
        advertising_earnings_cents: total("advertising"),
        premium_content_earnings_cents: total("premium_content"),
        merchandise_earnings_cents: total("merchandise"),
        total_earnings_cents: (events || []).reduce((sum: number, event: any) => sum + Number(event.creator_earning_cents || 0), 0),
        currency: "USD", status: "draft", published_at: null,
      };
      if (statement.total_earnings_cents <= 0) return NextResponse.json({ error: "No approved, revenue-backed creator earnings exist for this period." }, { status: 409 });
      const { data: saved, error } = await db.from("creator_monthly_statements").upsert(statement, { onConflict: "artist_id,period_start,period_end" }).select("*").single();
      if (error || !saved) return NextResponse.json({ error: "The creator statement could not be generated." }, { status: 500 });
      await audit(db, user.id, "creator_statement_generated", "creator_monthly_statement", saved.id, existing, saved);
      return NextResponse.json({ ok: true, statement: saved });
    }

    if (body.action === "publish_statement") {
      if (!UUID.test(body.statementId || "")) return NextResponse.json({ error: "Choose a valid creator statement." }, { status: 400 });
      const { data: before } = await db.from("creator_monthly_statements").select("*").eq("id", body.statementId).maybeSingle();
      if (!before || before.status !== "draft" || Number(before.total_earnings_cents) <= 0) return NextResponse.json({ error: "Only a positive draft statement can be published." }, { status: 409 });
      const { data: saved, error } = await db.from("creator_monthly_statements").update({ status: "published", published_at: new Date().toISOString() }).eq("id", body.statementId).eq("status", "draft").select("*").single();
      if (error || !saved) return NextResponse.json({ error: "The creator statement could not be published." }, { status: 500 });
      await audit(db, user.id, "creator_statement_published", "creator_monthly_statement", saved.id, before, saved);
      return NextResponse.json({ ok: true, statement: saved });
    }

    return NextResponse.json({ error: "Unsupported monetization operation." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "The monetization operation could not be completed." }, { status: 500 });
  }
}
