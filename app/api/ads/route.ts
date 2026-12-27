import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const placements = ["feed", "music", "series", "explore", "closet"];

export async function GET(request: Request) {
  const placement = new URL(request.url).searchParams.get("placement") || "";
  if (!placements.includes(placement)) return NextResponse.json({ campaign: null }, { headers: { "Cache-Control": "no-store" } });
  try {
    const db = createMonetizationAdminClient();
    const { data: settings } = await db.from("tmd_monetization_settings")
      .select("monetization_status,advertising_enabled").eq("id", true).single();
    if (!settings?.advertising_enabled || !["test", "live"].includes(settings.monetization_status)) {
      return NextResponse.json({ campaign: null }, { headers: { "Cache-Control": "no-store" } });
    }
    const now = Date.now();
    const { data: campaigns } = await db.from("tmd_ad_campaigns")
      .select("id,advertiser_name,campaign_name,placement,creative_reference,destination_url,budget_cents,spent_cents,starts_at,ends_at")
      .eq("placement", placement).eq("status", "active")
      .gt("budget_cents", 0).order("created_at", { ascending: true }).limit(25);
    const campaign = (campaigns || []).find((item: any) =>
      Number(item.budget_cents) > Number(item.spent_cents || 0) &&
      (!item.starts_at || new Date(item.starts_at).getTime() <= now) &&
      (!item.ends_at || new Date(item.ends_at).getTime() > now)
    );
    if (!campaign) return NextResponse.json({ campaign: null }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({
      campaign: {
        id: campaign.id,
        advertiserName: campaign.advertiser_name,
        campaignName: campaign.campaign_name,
        placement: campaign.placement,
        creativeReference: campaign.creative_reference,
        destinationUrl: campaign.destination_url,
      },
      impressionEventKey: randomUUID(),
      clickEventKey: randomUUID(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ campaign: null }, { headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (typeof body?.campaignId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.campaignId) ||
      !["impression", "click"].includes(body.eventType) ||
      typeof body.eventKey !== "string" || !/^[0-9a-f-]{36}$/i.test(body.eventKey)) {
      return NextResponse.json({ error: "Invalid ad event." }, { status: 400 });
    }
    const db = createMonetizationAdminClient();
    const { data: settings } = await db.from("tmd_monetization_settings")
      .select("monetization_status,advertising_enabled").eq("id", true).single();
    if (!settings?.advertising_enabled || !["test", "live"].includes(settings.monetization_status)) {
      return NextResponse.json({ recorded: false }, { status: 200 });
    }
    const { data: campaign } = await db.from("tmd_ad_campaigns").select("id,status")
      .eq("id", body.campaignId).eq("status", "active").maybeSingle();
    if (!campaign) return NextResponse.json({ error: "Campaign is not active." }, { status: 404 });

    const userDb = await createClient();
    const { data: { user } } = await userDb.auth.getUser();
    const { error } = await db.from("tmd_ad_events").insert({
      campaign_id: campaign.id, event_key: body.eventKey,
      event_type: body.eventType, viewer_user_id: user?.id || null,
      session_id: typeof body.sessionId === "string" ? body.sessionId.slice(0, 128) : null,
    });
    if (error?.code === "23505") return NextResponse.json({ recorded: true, duplicate: true });
    if (error) return NextResponse.json({ error: "Ad event could not be recorded." }, { status: 500 });
    return NextResponse.json({ recorded: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Ad event tracking is unavailable." }, { status: 503 });
  }
}
