import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";
import ExecutiveDashboard, { type DashboardData } from "./ExecutiveDashboard";

export const dynamic = "force-dynamic";

type DailySignup = { day: string; count: number };
type Demographics = {
  age_bands?: { label: string; count: number }[];
  interests?: { label: string; count: number }[];
  profiles_with_birth_date?: number;
  profiles_with_interests?: number;
};

export default async function AdminInsightsPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    events, artists, pendingApplications, pendingSubmissions, approvedMusic,
    publishedBeats, publishedGear, publishedEpisodes, totalEpisodes, publishedEvents,
    vipMembers, memberAnalytics, pendingGear, statements, payouts,
  ] = await Promise.all([
    db.from("analytics_events").select("session_id,user_id,path,event_type,created_at").gte("created_at", since).limit(10000),
    db.from("artist_profiles").select("id", { count: "exact", head: true }).eq("status", "active"),
    db.from("artist_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("submissions").select("id", { count: "exact", head: true }).eq("status", "approved").eq("submission_type", "song"),
    db.from("producer_beats").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("merch_items").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("series_episodes").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("series_episodes").select("id", { count: "exact", head: true }),
    db.from("events").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("vip_members").select("id", { count: "exact", head: true }).eq("status", "active"),
    db.rpc("tmd_admin_member_analytics"),
    db.from("merch_items").select("id", { count: "exact", head: true }).eq("status", "draft"),
    db.from("creator_monthly_statements").select("total_earnings_cents,status").eq("status", "published"),
    db.from("creator_payouts").select("amount_cents,status"),
  ]);

  const memberReport = (memberAnalytics.data ?? {}) as {
    total_accounts?: number;
    free_members?: number;
    active_vip_members?: number;
    joined_today?: number;
    joined_this_week?: number;
    joined_this_month?: number;
    daily_signups?: DailySignup[];
    demographics?: Demographics;
  };

  const eventRows = events.data ?? [];
  const trafficByDay = new Map<string, { views: number; sessions: Set<string> }>();
  const paths = new Map<string, { views: number; sessions: Set<string> }>();
  const signedInVisitors = new Set<string>();

  for (const row of eventRows) {
    if (row.user_id) signedInVisitors.add(row.user_id);
    if (row.event_type !== "page_view") continue;
    const day = new Date(row.created_at).toISOString().slice(0, 10);
    const daily = trafficByDay.get(day) ?? { views: 0, sessions: new Set<string>() };
    daily.views += 1;
    daily.sessions.add(row.session_id);
    trafficByDay.set(day, daily);

    const path = row.path || "/";
    const page = paths.get(path) ?? { views: 0, sessions: new Set<string>() };
    page.views += 1;
    page.sessions.add(row.session_id);
    paths.set(path, page);
  }

  const dailyTraffic = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - index));
    const day = date.toISOString().slice(0, 10);
    const record = trafficByDay.get(day);
    return { day, views: record?.views ?? 0, sessions: record?.sessions.size ?? 0 };
  });

  const topPages = [...paths.entries()]
    .map(([path, value]) => ({ path, views: value.views, sessions: value.sessions.size }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const publishedStatements = statements.data ?? [];
  const paidPayouts = (payouts.data ?? []).filter((row) => row.status === "paid");
  const revenueRecordedCents = publishedStatements.reduce((sum, row) => sum + Number(row.total_earnings_cents || 0), 0);
  const payoutsRecordedCents = paidPayouts.reduce((sum, row) => sum + Number(row.amount_cents || 0), 0);

  const data: DashboardData = {
    totalMembers: memberReport.total_accounts ?? 0,
    freeMembers: memberReport.free_members ?? 0,
    vipMembers: memberReport.active_vip_members ?? 0,
    pageViews: eventRows.filter((row) => row.event_type === "page_view").length,
    sessions: new Set(eventRows.map((row) => row.session_id)).size,
    signedInVisitors: signedInVisitors.size,
    dailyTraffic,
    dailySignups: memberReport.daily_signups ?? [],
    topPages,
    demographics: memberReport.demographics ?? null,
    activeArtists: artists.count ?? 0,
    pendingApplications: pendingApplications.count ?? 0,
    pendingSubmissions: pendingSubmissions.count ?? 0,
    approvedMusic: approvedMusic.count ?? 0,
    publishedBeats: publishedBeats.count ?? 0,
    publishedGear: publishedGear.count ?? 0,
    pendingGear: pendingGear.count ?? 0,
    publishedEpisodes: publishedEpisodes.count ?? 0,
    totalEpisodes: totalEpisodes.count ?? 0,
    publishedEvents: publishedEvents.count ?? 0,
    activeVipRecords: vipMembers.count ?? 0,
    revenueRecordedCents,
    payoutsRecordedCents,
    revenueLedgerConnected: publishedStatements.length > 0,
    dataWarnings: [
      events.error ? "Traffic analytics could not be read." : null,
      memberAnalytics.error ? "Member analytics could not be read." : null,
      statements.error ? "Creator statements could not be read." : null,
      payouts.error ? "Creator payouts could not be read." : null,
    ].filter((value): value is string => Boolean(value)),
  };

  return <ExecutiveDashboard data={data} />;
}
