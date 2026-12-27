import { NextResponse } from "next/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const placements = ["feed", "story", "explore", "series", "music", "all"] as const;
const statuses = ["draft", "scheduled", "active", "paused", "completed", "cancelled"] as const;
const formats = ["pre_roll", "mid_roll", "audio_interstitial", "display"] as const;
const clean = (value: unknown, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";

export async function GET() {
  const user = await requireTmdAdmin();
  const db = await createClient();
  const [campaignResult, eventResult] = await Promise.all([
    db.from("tmd_ad_campaigns").select("id,title,sponsor_name,description,creative_url,destination_url,placement,status,budget_cents,spent_cents,currency,starts_at,ends_at,metadata,created_by,created_at,updated_at").order("created_at", { ascending: false }).limit(200),
    db.from("tmd_ad_events").select("campaign_id,event_type,revenue_cents").limit(20000),
  ]);
  if (campaignResult.error) return NextResponse.json({ error: "Campaign records could not be loaded." }, { status: 503 });
  const metrics = new Map<string, { impressions: number; clicks: number; views: number; conversions: number; revenueCents: number }>();
  for (const event of eventResult.data ?? []) {
    const current = metrics.get(event.campaign_id) ?? { impressions: 0, clicks: 0, views: 0, conversions: 0, revenueCents: 0 };
    if (event.event_type === "impression") current.impressions += 1;
    if (event.event_type === "click") current.clicks += 1;
    if (event.event_type === "video_view") current.views += 1;
    if (event.event_type === "conversion") current.conversions += 1;
    current.revenueCents += Number(event.revenue_cents || 0);
    metrics.set(event.campaign_id, current);
  }
  return NextResponse.json({
    campaigns: (campaignResult.data ?? []).map(c => ({ ...c, metadata: c.created_by === user.id ? { ...(c.metadata && typeof c.metadata === "object" ? c.metadata as Record<string, unknown> : {}), approval_status: "approved" } : c.metadata, metrics: metrics.get(c.id) ?? { impressions: 0, clicks: 0, views: 0, conversions: 0, revenueCents: 0 } })),
    metricsAvailable: !eventResult.error,
    metricsWarning: eventResult.error ? "Ad event metrics are temporarily unavailable." : null,
  });
}

export async function POST(request: Request) {
  const user = await requireTmdAdmin();
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid campaign details." }, { status: 400 }); }
  const title = clean(body.title, 120);
  const sponsor = clean(body.sponsor_name, 120);
  const placement = clean(body.placement, 20);
  const format = clean(body.format, 30);
  const budget = Number(body.budget_cents);
  if (!title || !sponsor) return NextResponse.json({ error: "Campaign title and sponsor name are required." }, { status: 400 });
  if (!placements.includes(placement as typeof placements[number])) return NextResponse.json({ error: "Choose a valid ad placement." }, { status: 400 });
  if (!formats.includes(format as typeof formats[number])) return NextResponse.json({ error: "Choose a valid ad format." }, { status: 400 });
  if (!Number.isSafeInteger(budget) || budget < 0) return NextResponse.json({ error: "Budget must be a non-negative whole number of cents." }, { status: 400 });
  const starts = clean(body.starts_at, 40) || null;
  const ends = clean(body.ends_at, 40) || null;
  if (starts && Number.isNaN(Date.parse(starts))) return NextResponse.json({ error: "Start date is invalid." }, { status: 400 });
  if (ends && Number.isNaN(Date.parse(ends))) return NextResponse.json({ error: "End date is invalid." }, { status: 400 });
  if (starts && ends && Date.parse(ends) <= Date.parse(starts)) return NextResponse.json({ error: "End date must be after start date." }, { status: 400 });
  const creative = clean(body.creative_url, 1000);
  const destination = clean(body.destination_url, 1000);
  const publish = body.publish === true;
  if (publish && (!creative || budget <= 0)) return NextResponse.json({ error: "Upload an ad creative and enter a campaign budget before publishing." }, { status: 400 });
  if (publish && ends && Date.parse(ends) <= Date.now()) return NextResponse.json({ error: "Choose an end date in the future before publishing." }, { status: 400 });
  for (const [label, value] of [["Creative URL", creative], ["Destination URL", destination]] as const) {
    if (value) { try { const url = new URL(value); if (!["https:", "http:"].includes(url.protocol)) throw new Error(); } catch { return NextResponse.json({ error: label + " must be a valid http or https URL." }, { status: 400 }); } }
  }
  const metadata = {
    format,
    ad_breaks: Array.isArray(body.ad_breaks) ? body.ad_breaks.slice(0, 12).map(v => Math.max(0, Math.min(2700, Number(v) || 0))) : [],
    approval_status: "approved",
    authorized_by: user.id,
    authorized_at: new Date().toISOString(),
    ...(publish ? { approved_by: user.id, approved_at: new Date().toISOString(), published_by: user.id, published_at: new Date().toISOString() } : {}),
  };
  const db = await createClient();
  const { data, error } = await db.from("tmd_ad_campaigns").insert({
    title, sponsor_name: sponsor, description: clean(body.description, 2000),
    creative_url: creative || null, destination_url: destination || null,
    placement, status: publish ? (starts && Date.parse(starts) > Date.now() ? "scheduled" : "active") : "draft", budget_cents: budget, currency: "USD",
    starts_at: starts, ends_at: ends, created_by: user.id, metadata,
  }).select("id,title,sponsor_name,description,creative_url,destination_url,placement,status,budget_cents,spent_cents,currency,starts_at,ends_at,metadata,created_at,updated_at").single();
  if (error || !data) return NextResponse.json({ error: "Campaign could not be saved." }, { status: 500 });
  return NextResponse.json({ campaign: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await requireTmdAdmin();
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid update." }, { status: 400 }); }
  const id = clean(body.id, 64);
  const status = clean(body.status, 20);
  const hasApprovalDecision = body.approval_status !== undefined;
  if (!id || (!hasApprovalDecision && !statuses.includes(status as typeof statuses[number]))) return NextResponse.json({ error: "Choose a valid campaign, status, or approval decision." }, { status: 400 });
  const db = await createClient();
  const { data: current, error: readError } = await db.from("tmd_ad_campaigns").select("id,status,metadata,starts_at,ends_at,budget_cents,created_by").eq("id", id).single();
  if (readError || !current) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  const existingMetadata: Record<string, unknown> = current.metadata && typeof current.metadata === "object" && !Array.isArray(current.metadata) ? current.metadata as Record<string, unknown> : {};
  if (body.approval_status !== undefined) {
    if (!["approved", "rejected"].includes(String(body.approval_status))) return NextResponse.json({ error: "Choose a valid approval decision." }, { status: 400 });
    const metadata = {
      ...existingMetadata,
      approval_status: body.approval_status,
      approved_by: body.approval_status === "approved" ? user.id : null,
      approved_at: body.approval_status === "approved" ? new Date().toISOString() : null,
    };
    const { data, error } = await db.from("tmd_ad_campaigns").update({ metadata, updated_at: new Date().toISOString() }).eq("id", id).select("id,status,metadata").single();
    if (error || !data) return NextResponse.json({ error: "Campaign approval could not be saved." }, { status: 500 });
    return NextResponse.json({ campaign: data });
  }
  if (status === "active") {
    if (existingMetadata.approval_status !== "approved" && current.created_by !== user.id) return NextResponse.json({ error: "This campaign needs CEO review before activation." }, { status: 409 });
    if (Number(current.budget_cents || 0) <= 0) return NextResponse.json({ error: "Add a campaign budget before activation." }, { status: 409 });
    const now = Date.now();
    if (current.starts_at && new Date(current.starts_at).getTime() > now) return NextResponse.json({ error: "This campaign is scheduled to start later. Use Scheduled until its start time." }, { status: 409 });
    if (current.ends_at && new Date(current.ends_at).getTime() <= now) return NextResponse.json({ error: "This campaign's end date has passed." }, { status: 409 });
  }
  const metadata = {
    ...existingMetadata,
    ...(current.created_by === user.id && existingMetadata.approval_status !== "approved" ? { approval_status: "approved", authorized_by: user.id, authorized_at: new Date().toISOString() } : {}),
    last_status_change_by: user.id,
    last_status_change_at: new Date().toISOString(),
  };
  const { data, error } = await db.from("tmd_ad_campaigns").update({ status, metadata, updated_at: new Date().toISOString() }).eq("id", id).select("id,status,metadata").single();
  if (error || !data) return NextResponse.json({ error: "Campaign status could not be updated." }, { status: 500 });
  return NextResponse.json({ campaign: data });
}
