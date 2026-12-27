import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import MonetizationControls from "./monetization-controls";
import MonetizationOperations from "./operations";

export const dynamic = "force-dynamic";
const money = (cents: number, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default async function FinanceOperationsPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const [eventsResult, payoutsResult, statementsResult, sponsorshipsResult, settingsResult,
    revenueResult, rightsResult, campaignsResult, artistsResult, musicResult, episodesResult,
    ordersResult, membershipsResult] = await Promise.all([
    db.from("creator_earning_events").select("id,artist_id,event_type,event_key,quantity,creator_earning_cents,gross_revenue_cents,currency,status,occurred_at").order("occurred_at", { ascending: false }).limit(200),
    db.from("creator_payouts").select("id,artist_id,statement_id,amount_cents,currency,status,provider,created_at,paid_at").order("created_at", { ascending: false }).limit(100),
    db.from("creator_monthly_statements").select("id,artist_id,period_start,period_end,total_earnings_cents,currency,status,published_at").order("period_start", { ascending: false }).limit(100),
    db.from("creator_sponsorships").select("id,artist_id,title,sponsor_name,gross_fee_cents,creator_share_cents,currency,status,starts_at,ends_at").order("created_at", { ascending: false }).limit(100),
    db.from("tmd_monetization_settings").select("*").eq("id", true).maybeSingle(),
    db.from("tmd_revenue_transactions").select("id,source,provider_event_id,gross_cents,net_cents,creator_pool_cents,platform_revenue_cents,status,occurred_at").order("occurred_at", { ascending: false }).limit(100),
    db.from("tmd_content_rights").select("id,content_type,content_id,artist_id,rights_status,master_rights_confirmed,publishing_rights_confirmed,video_license_confirmed,notes").order("updated_at", { ascending: false }).limit(100),
    db.from("tmd_ad_campaigns").select("id,advertiser_name,campaign_name,placement,status,budget_cents,spent_cents").order("created_at", { ascending: false }).limit(100),
    db.from("artist_profiles").select("id,stage_name").eq("status", "active").order("stage_name"),
    db.from("submissions").select("id,title,artist_id").eq("status", "approved").order("created_at", { ascending: false }).limit(200),
    db.from("series_episodes").select("id,title").eq("status", "published").order("created_at", { ascending: false }).limit(200),
    db.from("tmd_orders").select("id,order_type,status,total_cents,currency,created_at,paid_at").order("created_at", { ascending: false }).limit(100),
    db.from("tmd_memberships").select("id,user_id,status,provider,current_period_end,created_at").order("created_at", { ascending: false }).limit(100),
  ]);

  const events = eventsResult.data || [];
  const payouts = payoutsResult.data || [];
  const statements = statementsResult.data || [];
  const artists = artistsResult.data || [];
  const artistName = new Map(artists.map((artist: any) => [artist.id, artist.stage_name]));
  const operationsEvents = events.map((event: any) => ({ ...event, artist_name: artistName.get(event.artist_id) || event.artist_id.slice(0, 8) }));
  const approved = events.filter((event: any) => event.status === "approved");
  const pending = events.filter((event: any) => event.status === "pending");
  const paid = payouts.filter((payout: any) => payout.status === "paid");
  const queued = payouts.filter((payout: any) => ["pending", "processing"].includes(payout.status));
  const approvedTotal = approved.reduce((sum: number, event: any) => sum + Number(event.creator_earning_cents || 0), 0);
  const pendingTotal = pending.reduce((sum: number, event: any) => sum + Number(event.creator_earning_cents || 0), 0);
  const paidTotal = paid.reduce((sum: number, payout: any) => sum + Number(payout.amount_cents || 0), 0);
  const revenue = revenueResult.data || [];
  const settledRevenue = revenue.filter((item: any) => item.status === "settled");
  const grossTotal = settledRevenue.reduce((sum: number, item: any) => sum + Number(item.gross_cents || 0), 0);
  const platformTotal = settledRevenue.reduce((sum: number, item: any) => sum + Number(item.platform_revenue_cents || 0), 0);
  const dataErrors = [eventsResult.error, payoutsResult.error, statementsResult.error, sponsorshipsResult.error,
    settingsResult.error, revenueResult.error, rightsResult.error, campaignsResult.error, ordersResult.error, membershipsResult.error].filter(Boolean);
  const operationsProps = {
    events: operationsEvents,
    rights: rightsResult.data || [],
    revenue,
    campaigns: campaignsResult.data || [],
    artists,
    music: (musicResult.data || []).map((item: any) => ({ id: item.id, title: item.title || "Untitled release", artist_id: item.artist_id })),
    episodes: episodesResult.data || [],
    statements: statements.map((item: any) => ({ id: item.id, artist_id: item.artist_id, period_start: item.period_start, period_end: item.period_end, total_earnings_cents: item.total_earnings_cents, status: item.status })),
  };

  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs text-zinc-500 hover:text-white">← CEO Desk</Link>
    <p className="mt-7 text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · BUSINESS OPERATIONS</p>
    <h1 className="mt-2 text-4xl font-black">Revenue & Creator Finance<span className="text-red-400">.</span></h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">CEO workspace for platform revenue, creator earnings, rights clearance, advertising, reporting and payment readiness. Artists do not control these operations.</p>
    <MonetizationControls initialSettings={settingsResult.data || null} />
    {dataErrors.length > 0 && <p className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100">Some monetization tables are not available in the connected database yet. The development migrations must be applied before these operations can run. Missing records are not treated as zero revenue.</p>}
    <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ["SETTLED GROSS REVENUE", revenueResult.error ? "—" : money(grossTotal)],
        ["TMD PLATFORM SHARE", revenueResult.error ? "—" : money(platformTotal)],
        ["APPROVED CREATOR EARNINGS", eventsResult.error ? "—" : money(approvedTotal)],
        ["PAYOUT QUEUE", payoutsResult.error ? "—" : queued.length],
      ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.16em] text-zinc-500">{label}</p><p className="mt-3 text-xl font-black tabular-nums sm:text-2xl">{value}</p></div>)}
    </section>
    <MonetizationOperations {...operationsProps} />
    <section className="mt-9 grid gap-5 lg:grid-cols-2">
      <div><p className="text-[9px] font-black tracking-[.2em] text-red-300">PAYOUT OPERATIONS</p><h2 className="mt-1 text-xl font-black">Payout queue & history</h2>{!payouts.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No payouts have been issued. Creator transfers remain disabled until a verified payout provider and tax onboarding are configured.</p> : <div className="mt-4 space-y-2">{payouts.map((item: any) => <article key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101010] p-4"><div><p className="font-bold">{money(Number(item.amount_cents), item.currency)}</p><p className="mt-1 text-[10px] text-zinc-500">{item.provider || "No provider"} · {new Date(item.created_at).toLocaleDateString()}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[10px] capitalize text-zinc-300">{item.status}</span></article>)}</div>}</div>
      <div><p className="text-[9px] font-black tracking-[.2em] text-red-300">MONTH-END CLOSE</p><h2 className="mt-1 text-xl font-black">Published creator statements</h2>{!statements.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No creator statements have been published.</p> : <div className="mt-4 space-y-2">{statements.filter((item: any) => item.status === "published").map((item: any) => <article key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101010] p-4"><div><p className="font-bold">{artistName.get(item.artist_id) || item.artist_id.slice(0, 8)}</p><p className="mt-1 text-[10px] text-zinc-500">{item.period_start} – {item.period_end}</p></div><strong>{money(Number(item.total_earnings_cents), item.currency)}</strong></article>)}</div>}</div>
    </section>
    <section className="mt-9 grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">MEMBERSHIP OPERATIONS</p><h2 className="mt-1 text-xl font-black">Membership status</h2><p className="mt-2 text-xs text-zinc-500">Provider-confirmed memberships only. Pending checkout does not grant paid access.</p><p className="mt-4 text-2xl font-black">{membershipsResult.error ? "—" : (membershipsResult.data || []).filter((item: any) => item.status === "active").length}</p><p className="text-[10px] text-zinc-500">Active memberships</p></div>
      <div className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">COMMERCE OPERATIONS</p><h2 className="mt-1 text-xl font-black">Orders</h2><p className="mt-2 text-xs text-zinc-500">Merch, membership and premium-content orders reconciled against Square webhooks.</p><p className="mt-4 text-2xl font-black">{ordersResult.error ? "—" : (ordersResult.data || []).filter((item: any) => item.status === "paid" || item.status === "fulfilled").length}</p><p className="text-[10px] text-zinc-500">Paid / fulfilled orders</p></div>
    </section>
    <section className="mt-9 rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">ACCOUNTING GUARDRAILS</p><div className="mt-3 grid gap-3 text-xs leading-5 text-zinc-400 sm:grid-cols-2"><p>Qualified streams and views are activity metrics, not money. They become creator earnings only when a real revenue pool is recorded, rights are cleared, and the CEO allocation is approved.</p><p>Square customer checkout and creator payouts are separate systems. TMD’s Square connection is not assumed active; no creator payout is sent or marked paid without a verified provider transfer.</p></div></section>
  </div></main>;
}
