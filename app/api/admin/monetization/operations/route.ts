import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const adminUser = await requireTmdAdmin();
  let body: any;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid operations request." }, { status: 400 });
  }
  let db;
  try { db = createServiceClient(); } catch {
    return NextResponse.json({ error: "Finance operations are not configured on the server." }, { status: 503 });
  }

  const audit = async (action: string, entityType: string, entityId: string | null, details: Record<string, unknown>) => {
    const { error } = await db.from("tmd_monetization_audit_log").insert({
      actor_id: adminUser.id, action, entity_type: entityType, entity_id: entityId, details,
    });
    return error;
  };

  if (body.action === "review_earning") {
    if (typeof body.eventId !== "string" || !["approved", "rejected"].includes(body.status)) {
      return NextResponse.json({ error: "Choose an earning event and a valid review decision." }, { status: 400 });
    }
    const { data: before } = await db.from("creator_earning_events").select("*").eq("id", body.eventId).maybeSingle();
    if (!before || before.status !== "pending") return NextResponse.json({ error: "This earning event is no longer awaiting review." }, { status: 409 });
    const { data: saved, error } = await db.from("creator_earning_events")
      .update({ status: body.status, reviewed_at: new Date().toISOString() })
      .eq("id", body.eventId).eq("status", "pending").select("id").maybeSingle();
    if (error || !saved) return NextResponse.json({ error: "Could not update the earning event." }, { status: 500 });
    const auditError = await audit("creator_earning_" + body.status, "creator_earning_events", body.eventId, { previous_status: before.status });
    if (auditError) return NextResponse.json({ error: "Review saved but audit logging failed. Check the audit log before continuing." }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  if (body.action === "generate_statements") {
    const start = String(body.periodStart || "");
    const end = String(body.periodEnd || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) {
      return NextResponse.json({ error: "Choose a valid statement period." }, { status: 400 });
    }
    const nextDay = new Date(end + "T00:00:00.000Z");
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const { data: events, error } = await db.from("creator_earning_events")
      .select("id,artist_id,event_type,quantity,creator_earning_cents,currency")
      .eq("status", "approved").gte("occurred_at", start + "T00:00:00.000Z")
      .lt("occurred_at", nextDay.toISOString()).limit(10000);
    if (error) return NextResponse.json({ error: "Could not load approved earning events for this period." }, { status: 500 });

    const { data: revenueRows } = await db.from("tmd_revenue_transactions").select("creator_pool_cents,currency")
      .eq("status", "settled").gt("creator_pool_cents", 0)
      .gte("occurred_at", start + "T00:00:00.000Z").lt("occurred_at", nextDay.toISOString());
    const { data: publishedRows } = await db.from("creator_monthly_statements")
      .select("artist_id,music_stream_earnings_cents,episode_view_earnings_cents,currency")
      .eq("period_start", start).eq("period_end", end).eq("status", "published");
    const pools = new Map<string, number>();
    for (const row of revenueRows || []) pools.set(row.currency || "USD", (pools.get(row.currency || "USD") || 0) + Number(row.creator_pool_cents || 0));
    const lockedByCurrency = new Map<string, number>();
    const lockedArtists = new Set<string>();
    for (const row of publishedRows || []) {
      lockedArtists.add(row.artist_id);
      const currency = row.currency || "USD";
      lockedByCurrency.set(currency, (lockedByCurrency.get(currency) || 0) + Number(row.music_stream_earnings_cents || 0) + Number(row.episode_view_earnings_cents || 0));
    }
    for (const [currency, totalPool] of pools) {
      const availablePool = Math.max(0, totalPool - (lockedByCurrency.get(currency) || 0));
      const eligible = (events || []).filter(event => event.currency === currency && !lockedArtists.has(event.artist_id) && ["music_stream", "episode_view"].includes(event.event_type));
      const totalWeight = eligible.reduce((sum, event) => sum + Number(event.quantity || 1), 0);
      if (availablePool > 0 && totalWeight > 0) {
        let allocated = 0;
        for (let index = 0; index < eligible.length; index++) {
          const event = eligible[index];
          const amount = index === eligible.length - 1
            ? availablePool - allocated
            : Math.floor(availablePool * Number(event.quantity || 1) / totalWeight);
          allocated += amount;
          event.creator_earning_cents = amount;
          const { error: allocationError } = await db.from("creator_earning_events").update({ creator_earning_cents: amount }).eq("id", event.id);
          if (allocationError) return NextResponse.json({ error: "Creator pool allocation failed. No statements were generated." }, { status: 500 });
        }
      }
    }
    const groups = new Map<string, { currency: string; music: number; episodes: number; sponsorship: number }>();
    for (const event of events || []) {
      const key = event.artist_id + ":" + event.currency;
      const group = groups.get(key) || { currency: event.currency || "USD", music: 0, episodes: 0, sponsorship: 0 };
      const amount = Number(event.creator_earning_cents || 0);
      if (event.event_type === "music_stream") group.music += amount;
      else if (event.event_type === "episode_view") group.episodes += amount;
      else if (event.event_type === "sponsorship") group.sponsorship += amount;
      groups.set(key, group);
    }
    let created = 0;
    for (const [key, amounts] of groups) {
      const artistId = key.split(":")[0];
      const total = amounts.music + amounts.episodes + amounts.sponsorship;
      const { data: existing } = await db.from("creator_monthly_statements").select("id,status")
        .eq("artist_id", artistId).eq("period_start", start).eq("period_end", end).maybeSingle();
      if (existing?.status === "published") continue;
      const payload = {
        artist_id: artistId, period_start: start, period_end: end,
        music_stream_earnings_cents: amounts.music,
        episode_view_earnings_cents: amounts.episodes,
        sponsorship_earnings_cents: amounts.sponsorship,
        adjustments_cents: 0, total_earnings_cents: total,
        currency: amounts.currency, status: "draft",
      };
      const { error: saveError } = existing
        ? await db.from("creator_monthly_statements").update(payload).eq("id", existing.id)
        : await db.from("creator_monthly_statements").insert(payload);
      if (saveError) return NextResponse.json({ error: "Statement generation stopped because a statement could not be saved." }, { status: 500 });
      created++;
    }
    const auditError = await audit("creator_statements_generated", "creator_monthly_statements", null, { period_start: start, period_end: end, statement_count: created });
    if (auditError) return NextResponse.json({ error: "Statements saved but audit logging failed." }, { status: 500 });
    return NextResponse.json({ success: true, created, message: created + " draft statement(s) generated." });
  }

  if (body.action === "publish_statement") {
    const statementId = String(body.statementId || "");
    const { data: statement } = await db.from("creator_monthly_statements").select("id,status,total_earnings_cents").eq("id", statementId).maybeSingle();
    if (!statement || statement.status !== "draft") return NextResponse.json({ error: "Only a draft statement can be published." }, { status: 409 });
    const { error } = await db.from("creator_monthly_statements").update({ status: "published", published_at: new Date().toISOString() }).eq("id", statementId).eq("status", "draft");
    if (error) return NextResponse.json({ error: "Could not publish this statement." }, { status: 500 });
    const auditError = await audit("creator_statement_published", "creator_monthly_statements", statementId, { total_earnings_cents: statement.total_earnings_cents });
    if (auditError) return NextResponse.json({ error: "Statement published but audit logging failed." }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  if (body.action === "queue_payout") {
    const statementId = String(body.statementId || "");
    const method = body.method === "paper_check" ? "paper_check" : body.method === "ach" ? "ach_manual" : "";
    if (!method) return NextResponse.json({ error: "Choose paper check or ACH." }, { status: 400 });
    const { data: statement } = await db.from("creator_monthly_statements").select("*").eq("id", statementId).maybeSingle();
    if (!statement || statement.status !== "published" || Number(statement.total_earnings_cents) <= 0) {
      return NextResponse.json({ error: "Only a published statement with a positive balance can enter the payout queue." }, { status: 409 });
    }
    const { data: settings } = await db.from("tmd_monetization_settings").select("minimum_payout_cents,payout_provider_status").eq("id", "default").single();
    if (Number(statement.total_earnings_cents) < Number(settings?.minimum_payout_cents || 2500)) {
      return NextResponse.json({ error: "This statement is below the current minimum payout threshold." }, { status: 409 });
    }
    if (method === "ach_manual" && settings?.payout_provider_status !== "connected") {
      return NextResponse.json({ error: "ACH is not connected. You can queue a paper check or complete payout-provider setup first." }, { status: 409 });
    }
    const { data: existing } = await db.from("creator_payouts").select("id,status").eq("statement_id", statementId).maybeSingle();
    if (existing && !["failed", "cancelled"].includes(existing.status)) {
      return NextResponse.json({ error: "A payout already exists for this statement." }, { status: 409 });
    }
    const { data: payout, error } = await db.from("creator_payouts").insert({
      artist_id: statement.artist_id, statement_id: statement.id,
      amount_cents: statement.total_earnings_cents, currency: statement.currency,
      status: "pending", provider: method,
    }).select("id").single();
    if (error || !payout) return NextResponse.json({ error: "Could not create the payout queue record." }, { status: 500 });
    const auditError = await audit("creator_payout_queued", "creator_payouts", payout.id, { method, statement_id: statement.id, amount_cents: statement.total_earnings_cents });
    if (auditError) return NextResponse.json({ error: "Payout queued but audit logging failed." }, { status: 500 });
    return NextResponse.json({ success: true, payoutId: payout.id });
  }

  if (body.action === "mark_payout_paid") {
    const payoutId = String(body.payoutId || "");
    const reference = String(body.reference || "").trim().slice(0, 120);
    if (!reference) return NextResponse.json({ error: "Enter the check number or external transfer reference before marking paid." }, { status: 400 });
    const { data: payout } = await db.from("creator_payouts").select("id,status,amount_cents").eq("id", payoutId).maybeSingle();
    if (!payout || !["pending", "processing"].includes(payout.status)) return NextResponse.json({ error: "Only a pending payout can be marked paid." }, { status: 409 });
    const { error } = await db.from("creator_payouts").update({
      status: "paid", provider_transfer_id: reference, paid_at: new Date().toISOString(),
    }).eq("id", payoutId).in("status", ["pending", "processing"]);
    if (error) return NextResponse.json({ error: "Could not mark this payout as paid." }, { status: 500 });
    const auditError = await audit("creator_payout_marked_paid", "creator_payouts", payoutId, { reference, amount_cents: payout.amount_cents });
    if (auditError) return NextResponse.json({ error: "Payout updated but audit logging failed." }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unsupported finance operation." }, { status: 400 });
}
