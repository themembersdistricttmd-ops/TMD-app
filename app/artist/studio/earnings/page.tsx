import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default async function ArtistEarningsPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join?next=/artist/studio/earnings");

  const { data: artist } = await db.from("artist_profiles")
    .select("id,stage_name,status").eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!artist) redirect("/?access=artist-only");

  const [eventsResult, payoutsResult, statementsResult] = await Promise.all([
    db.from("creator_earning_events")
      .select("id,event_type,creator_earning_cents,quantity,qualified_watch_seconds,status,occurred_at,currency")
      .eq("artist_id", artist.id).order("occurred_at", { ascending: false }).limit(100),
    db.from("creator_payouts")
      .select("id,amount_cents,currency,status,created_at,paid_at")
      .eq("artist_id", artist.id).order("created_at", { ascending: false }).limit(20),
    db.from("creator_monthly_statements")
      .select("id,period_start,period_end,music_stream_earnings_cents,episode_view_earnings_cents,sponsorship_earnings_cents,advertising_earnings_cents,premium_content_earnings_cents,merchandise_earnings_cents,total_earnings_cents,currency,status,published_at")
      .eq("artist_id", artist.id).eq("status", "published")
      .order("period_start", { ascending: false }).limit(12),
  ]);

  const events = eventsResult.data ?? [];
  const payouts = payoutsResult.data ?? [];
  const statements = statementsResult.data ?? [];
  const trackingReady = !eventsResult.error && !payoutsResult.error && !statementsResult.error;
  const approved = events.filter((event) => event.status === "approved");
  const pending = events.filter((event) => event.status === "pending");
  const sum = (type: string, rows = approved) => rows
    .filter((event) => event.event_type === type)
    .reduce((total, event) => total + Number(event.creator_earning_cents || 0), 0);
  const approvedTotal = approved.reduce((total, event) => total + Number(event.creator_earning_cents || 0), 0);
  const pendingTotal = pending.reduce((total, event) => total + Number(event.creator_earning_cents || 0), 0);
  const paidTotal = payouts.filter((payout) => payout.status === "paid")
    .reduce((total, payout) => total + Number(payout.amount_cents || 0), 0);
  const currency = statements[0]?.currency || approved[0]?.currency || "USD";

  const channels = [
    { title: "Music streaming", description: "Verified plays of approved music released through TMD.", amount: sum("music_stream") },
    { title: "Episodes & video", description: "Qualified episode views and eligible watch time.", amount: sum("episode_view") },
    { title: "Sponsorships", description: "Approved brand campaigns and contracted creator placements.", amount: sum("sponsorship") },
    { title: "Advertising", description: "Approved creator earnings from eligible TMD ad revenue.", amount: sum("advertising") },
    { title: "Premium content", description: "Creator shares from verified paid content purchases.", amount: sum("premium_content") },
  ];

  return (
    <main className="tmd-app-shell min-h-screen px-5 pb-32 pt-8 text-white sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link href="/artist/studio" className="text-sm font-semibold text-zinc-400 hover:text-white">← Artist Studio</Link>
        <header className="mt-8">
          <p className="text-[10px] font-black tracking-[.32em] text-red-300">THE MEMBERS DISTRICT · CREATOR TOOLS</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Creator Earnings</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Your TMD revenue workspace, {artist.stage_name}.</p>
        </header>

        <section className="mt-7 rounded-[24px] border border-red-300/20 bg-red-400/[.06] p-5 sm:p-6">
          <p className="text-[10px] font-black tracking-[.25em] text-red-200">APPROVED EARNINGS</p>
          <p className="mt-3 text-4xl font-black tabular-nums">{trackingReady ? money(approvedTotal, currency) : "—"}</p>
          <p className="mt-2 text-xs leading-5 text-zinc-400">Only approved earning records are included. This is not a payout balance.</p>
          {!trackingReady && <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100">Creator monetization tables are not available yet. Apply the creator monetization Supabase migration to activate this reporting screen.</p>}
        </section>

        <section className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {channels.map((item) => (
            <article key={item.title} className="rounded-2xl border border-red-300/15 bg-[#111111]/85 p-4">
              <h2 className="text-sm font-black">{item.title}</h2>
              <p className="mt-3 text-2xl font-black tabular-nums">{trackingReady ? money(item.amount, currency) : "—"}</p>
              <p className="mt-2 text-xs leading-5 text-zinc-500">{item.description}</p>
            </article>
          ))}
        </section>

        <section className="mt-7 grid gap-3 sm:grid-cols-3">
          <article className="rounded-2xl border border-white/10 p-4"><p className="text-[9px] font-bold tracking-[.2em] text-zinc-500">PENDING REVIEW</p><p className="mt-2 text-xl font-black">{trackingReady ? money(pendingTotal, currency) : "—"}</p><p className="mt-1 text-xs text-zinc-500">{pending.length} activity records</p></article>
          <article className="rounded-2xl border border-white/10 p-4"><p className="text-[9px] font-bold tracking-[.2em] text-zinc-500">PAID OUT</p><p className="mt-2 text-xl font-black">{trackingReady ? money(paidTotal, currency) : "—"}</p><p className="mt-1 text-xs text-zinc-500">{payouts.filter((p) => p.status === "paid").length} completed payouts</p></article>
          <article className="rounded-2xl border border-white/10 p-4"><p className="text-[9px] font-bold tracking-[.2em] text-zinc-500">ACTIVITY RECORDS</p><p className="mt-2 text-xl font-black">{trackingReady ? events.length : "—"}</p><p className="mt-1 text-xs text-zinc-500">Latest 100 records</p></article>
        </section>

        <section className="mt-8">
          <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.28em] text-red-300/80">MONTHLY REPORTING</p><h2 className="mt-2 text-xl font-black">Creator statements</h2></div><span className="text-[10px] text-zinc-500">Published statements</span></div>
          {!statements.length ? <p className="mt-4 rounded-2xl border border-white/10 p-5 text-sm leading-6 text-zinc-500">Your monthly statements will appear here after TMD closes and publishes a reporting period.</p> : <div className="mt-4 grid gap-3">{statements.map((statement) => <article key={statement.id} className="rounded-2xl border border-white/10 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{new Date(statement.period_start + "T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3><strong>{money(Number(statement.total_earnings_cents), statement.currency)}</strong></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-500 sm:grid-cols-5"><span>Streams<br/><b className="text-zinc-200">{money(Number(statement.music_stream_earnings_cents), statement.currency)}</b></span><span>Episodes<br/><b className="text-zinc-200">{money(Number(statement.episode_view_earnings_cents), statement.currency)}</b></span><span>Sponsors<br/><b className="text-zinc-200">{money(Number(statement.sponsorship_earnings_cents), statement.currency)}</b></span><span>Ads<br/><b className="text-zinc-200">{money(Number(statement.advertising_earnings_cents || 0), statement.currency)}</b></span><span>Premium<br/><b className="text-zinc-200">{money(Number(statement.premium_content_earnings_cents || 0), statement.currency)}</b></span></div></article>)}</div>}
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 p-5">
          <h2 className="text-base font-black">Payout history</h2>
          {!payouts.length ? <p className="mt-2 text-sm leading-6 text-zinc-500">No payouts have been issued. Payment account setup and transfers will be enabled after TMD selects and configures its payout provider.</p> : <div className="mt-4 divide-y divide-white/10">{payouts.map((payout) => <div key={payout.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-semibold">{money(Number(payout.amount_cents), payout.currency)}</p><p className="mt-1 text-xs text-zinc-500">{new Date(payout.created_at).toLocaleDateString()}</p></div><span className="text-xs capitalize text-zinc-400">{payout.status}</span></div>)}</div>}
        </section>

        <p className="mt-7 text-[11px] leading-5 text-zinc-600">TMD only records monetization after content rights are verified and activity passes TMD's qualification and fraud checks. Views and streams are not automatically payable. No payment provider, earning rate, or payout schedule is represented as active until formally configured.</p>
      </div>
    </main>
  );
}
