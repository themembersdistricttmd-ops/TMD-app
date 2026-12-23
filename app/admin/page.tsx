import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

const operations = [
  { eyebrow: "EXECUTIVE OPERATIONS", title: "Command Center", detail: "One live work queue across every TMD division.", href: "/admin/operations", tag: "OPS" },
  { eyebrow: "BUSINESS OPERATIONS", title: "Revenue & Creator Finance", detail: "Review recorded creator earnings, sponsorships, statements and payouts.", href: "/admin/finance", tag: "FIN" },
  { eyebrow: "MEMBERS", title: "Member Accounts", detail: "Track registrations, membership status and growth.", href: "/admin/members", tag: "00" },
  { eyebrow: "TALENT", title: "Artist Applications", detail: "Review and approve incoming artists.", href: "/admin/applications", tag: "01" },
  { eyebrow: "ROSTER", title: "Artist Roster", detail: "Manage the TMD-approved lineup.", href: "/admin/artists", tag: "02" },
  { eyebrow: "MUSIC", title: "Music Catalog & Releases", detail: "Review submissions, approve tracks and manage the official listening catalog.", href: "/admin/submissions", tag: "03" },
  { eyebrow: "ORIGINAL PROGRAMMING", title: "TMD: The Series", detail: "Seasons, episodes, cast, confessionals and clearances.", href: "/admin/series", tag: "04" },
  { eyebrow: "LIVE EXPERIENCES", title: "Events & Pop-ups", detail: "Build and manage District experiences.", href: "/admin/events", tag: "05" },
  { eyebrow: "COMMUNITY", title: "Membership & VIP", detail: "Oversee membership access and VIP records.", href: "/admin/vip", tag: "06" },
  { eyebrow: "COMMERCE", title: "Beat Store & Producers", detail: "Approve producers, review beat listings, control license prices and publishing.", href: "/admin/beats", tag: "07" },
  { eyebrow: "MERCHANDISE", title: "Merch", detail: "Manage TMD merchandise, collections, product photography and drops.", href: "/admin/gear", tag: "08" },
  { eyebrow: "COMMUNICATION", title: "Announcements", detail: "Publish official District updates.", href: "/admin/announcements", tag: "09" },
  { eyebrow: "COMMUNITY CARE", title: "Member Support", detail: "Reply to fan questions and manage support requests.", href: "/admin/support", tag: "10" },
];

function PanelTitle({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: string }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-extrabold tracking-[.24em] text-red-400">{eyebrow}</p><h2 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">{title}</h2></div>{aside ? <span className="text-[9px] font-bold tracking-[.16em] text-zinc-500">{aside}</span> : null}</div>;
}

function Metric({ label, value, note, icon }: { label: string; value: string | number; note: string; icon: string }) {
  return <article className="relative min-h-[148px] overflow-hidden rounded-2xl border border-white/10 bg-[#101010] p-4 sm:p-5"><div className="absolute right-4 top-3 text-2xl font-light text-red-400/70">{icon}</div><p className="max-w-[75%] text-[9px] font-extrabold tracking-[.17em] text-zinc-500">{label}</p><p className="mt-5 text-4xl font-black tracking-tight text-white">{value}</p><p className="mt-2 text-[10px] leading-4 text-zinc-500">{note}</p></article>;
}

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  await requireTmdAdmin();
  const db = await createClient();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    pageViews, events, artists, pendingApplications, pendingSubmissions,
    episodes, publishedEpisodes, approvedMusic, publishedBeats, publishedGear, publishedEvents, vipMembers, announcements, memberAnalytics,
  ] = await Promise.all([
    db.from("analytics_events").select("id", { count: "exact", head: true }).eq("event_type", "page_view").gte("created_at", since),
    db.from("analytics_events").select("session_id,user_id,path,event_type,created_at").gte("created_at", since).limit(10000),
    db.from("artist_profiles").select("id", { count: "exact", head: true }).eq("status", "active"),
    db.from("artist_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("series_episodes").select("id", { count: "exact", head: true }),
    db.from("series_episodes").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("submissions").select("id", { count: "exact", head: true }).eq("status", "approved").eq("submission_type", "song"),
    db.from("producer_beats").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("merch_items").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("events").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("vip_members").select("id", { count: "exact", head: true }).eq("status", "active"),
    db.from("announcements").select("id", { count: "exact", head: true }).eq("published", true),
    db.rpc("tmd_admin_member_analytics"),
  ]);

  const memberReport = (memberAnalytics.data ?? {}) as { total_accounts?: number; active_accounts?: number; free_members?: number; active_vip_members?: number; joined_today?: number; joined_this_week?: number; joined_this_month?: number; daily_signups?: { day: string; count: number }[] };
  const eventRows = events.data ?? [];
  const sessions = new Set(eventRows.map((row) => row.session_id));
  const signedInVisitors = new Set(eventRows.map((row) => row.user_id).filter(Boolean));
  const paths = new Map<string, number>();
  for (const row of eventRows) {
    if (row.event_type === "page_view") paths.set(row.path, (paths.get(row.path) ?? 0) + 1);
  }
  const topPages = [...paths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const dataErrors = [pageViews, events, artists, pendingApplications, pendingSubmissions, episodes, publishedEpisodes, approvedMusic, publishedBeats, publishedGear, publishedEvents, vipMembers, announcements, memberAnalytics].filter((item) => item.error);
  const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-US");

  return (
    <main className="min-h-screen bg-[#070707] px-4 pb-12 pt-5 text-white sm:px-6 md:px-9 md:pt-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 transition hover:text-white">← Back to TMD</Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/[0.08] px-3 py-2 text-[9px] font-extrabold tracking-[.18em] text-red-300"><span className="h-1.5 w-1.5 rounded-full bg-red-400" /> CEO ACCESS</div>
        </header>

        <section className="relative mb-6 overflow-hidden rounded-[26px] border border-white/10 bg-[#101010] p-6 sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-red-600/[0.12] blur-[90px]" />
          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl"><div className="mb-4 flex items-center gap-2 text-[9px] font-black tracking-[.3em] text-red-400"><span className="h-px w-7 bg-red-500" /> THE MEMBERS DISTRICT <span className="text-zinc-600">/</span> EXECUTIVE CONTROL ROOM</div><h1 className="text-4xl font-black leading-[.98] tracking-[-.045em] sm:text-5xl lg:text-6xl">The District<span className="text-red-500">.</span><br/><span className="text-zinc-400">At a glance.</span></h1><p className="mt-5 max-w-xl text-sm leading-6 text-zinc-400">Your executive view of the artists, audience, content, business and operations building TMD.</p></div>
            <div className="relative min-w-[210px] border-l border-red-500/60 pl-5"><p className="text-[9px] font-bold tracking-[.22em] text-zinc-500">THE CEO DESK</p><p className="mt-2 text-2xl font-black tracking-tight">WAYNE35</p><p className="mt-1 text-[10px] font-semibold tracking-[.14em] text-zinc-500">FOUNDER · THE MEMBERS DISTRICT</p><div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[9px] font-bold tracking-[.12em] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> PAGEVIEW TRACKING ACTIVE</div></div>
          </div>
        </section>

        <section className="mb-7"><PanelTitle eyebrow="EXECUTIVE SNAPSHOT" title="Business overview" aside="LAST 30 DAYS · LIVE DATABASE COUNTS"/><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric label="PAGE VIEWS" value={fmt(pageViews.count)} note="Recorded page views" icon="◎"/>
          <Metric label="VISITOR SESSIONS" value={fmt(sessions.size)} note="Distinct analytics sessions" icon="⌁"/>
          <Metric label="SIGNED-IN VISITORS" value={fmt(signedInVisitors.size)} note="Distinct signed-in accounts" icon="✳"/>
          <Metric label="ACTIVE ARTISTS" value={fmt(artists.count)} note="Approved active artist profiles" icon="▶"/>
        </div></section>

        <section className="mb-7">
          <PanelTitle eyebrow="DISTRICT MEMBERSHIP" title="Member growth" aside="LIVE ACCOUNT DATA · LAST 30 DAYS" />
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="TOTAL ACCOUNTS" value={fmt(memberReport.total_accounts)} note="All registered accounts" icon="◉" />
            <Metric label="ACTIVE FREE MEMBERS" value={fmt(memberReport.free_members)} note="Accounts without active VIP access" icon="＋" />
            <Metric label="ACTIVE VIP MEMBERS" value={fmt(memberReport.active_vip_members)} note="Active VIP access records matched to accounts" icon="✦" />
            <Metric label="NEW THIS MONTH" value={fmt(memberReport.joined_this_month)} note={`${fmt(memberReport.joined_today)} today · ${fmt(memberReport.joined_this_week)} this week`} icon="↗" />
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-red-300">REGISTRATION TREND</p><h3 className="mt-1 text-sm font-extrabold text-white">New accounts · 30 days</h3></div><Link href="/admin/members" className="text-xs font-bold text-red-300 hover:text-white">View all member accounts →</Link></div>
            <div className="flex h-36 items-end gap-1">
              {(memberReport.daily_signups ?? []).map((day) => {
                const max = Math.max(1, ...(memberReport.daily_signups ?? []).map((item) => item.count));
                const height = day.count ? Math.max(5, day.count / max * 100) : 2;
                return <div key={day.day} title={`${day.day}: ${day.count} new members`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"><div className="w-full rounded-t-sm bg-red-500/80" style={{ height: `${height}%` }} /><span className="text-[7px] text-zinc-600">{new Date(day.day + "T12:00:00").getDate() % 5 === 0 ? new Date(day.day + "T12:00:00").getDate() : ""}</span></div>;
              })}
            </div>
            <p className="mt-2 text-[9px] text-zinc-600">Bars show registrations per day. The report refreshes whenever the CEO Desk is opened.</p>
          </div>
        </section>

        <section className="mb-7 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6"><PanelTitle eyebrow="AUDIENCE INTELLIGENCE" title="Most visited destinations" aside="LAST 30 DAYS"/>
            {topPages.length ? <div className="space-y-4">{topPages.map(([path,count])=><div key={path}><div className="mb-2 flex justify-between gap-3 text-xs"><span className="truncate font-semibold text-zinc-300">{path}</span><span className="font-bold tabular-nums text-white">{fmt(count)}</span></div><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-red-500" style={{width:`${Math.max(4, count / Math.max(...topPages.map(x=>x[1])) * 100)}%`}}/></div></div>)}</div> : <div className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-500">No page views have been recorded yet. Visit the public app to begin building the audience report.</div>}
            <p className="mt-5 text-[10px] leading-4 text-zinc-600">Session counts are browser sessions, not verified unique people. Location and demographic reporting are not collected.</p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6"><PanelTitle eyebrow="CONTENT PERFORMANCE" title="Music & The Series"/>
            <div className="space-y-3">{[["APPROVED MUSIC",`${fmt(approvedMusic.count)} tracks in the public listening catalog`],["PUBLISHED EPISODES",`${fmt(publishedEpisodes.count)} of ${fmt(episodes.count)} production episodes are live`],["BEAT STORE",`${fmt(publishedBeats.count)} published producer listings`],["TMD GEAR",`${fmt(publishedGear.count)} published merchandise listings`]].map(([name,detail])=><div key={name} className="rounded-xl border border-white/[.07] bg-black/20 p-4"><p className="text-[9px] font-extrabold tracking-[.17em] text-red-300">{name}</p><p className="mt-1 text-xs text-zinc-400">{detail}</p></div>)}</div><div className="mt-4 flex flex-wrap gap-4"><Link href="/music" className="text-xs font-bold text-red-300">Open public TMD Music →</Link><Link href="/series" className="text-xs font-bold text-red-300">Open TMD Series →</Link></div>
            </article>
        </section>

        <section className="mb-7 grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6"><PanelTitle eyebrow="BUSINESS HEALTH" title="Membership & revenue"/>
            <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-black/25 p-4"><p className="text-[9px] font-bold tracking-[.15em] text-zinc-500">ACTIVE VIP RECORDS</p><p className="mt-3 text-3xl font-black">{fmt(vipMembers.count)}</p><p className="mt-1 text-[10px] text-zinc-600">Current VIP table</p></div><div className="rounded-xl bg-black/25 p-4"><p className="text-[9px] font-bold tracking-[.15em] text-zinc-500">REVENUE</p><p className="mt-3 text-xl font-black">Not connected</p><p className="mt-1 text-[10px] text-zinc-600">No payment ledger configured</p></div></div>
          </article>
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6"><PanelTitle eyebrow="CEO PRIORITIES" title="Operational pulse"/>
            <div className="grid grid-cols-2 gap-3">{[["PENDING APPLICATIONS",pendingApplications.count],["PENDING SUBMISSIONS",pendingSubmissions.count],["PUBLISHED EVENTS",publishedEvents.count],["PUBLISHED ANNOUNCEMENTS",announcements.count]].map(([label,value])=><div key={label} className="rounded-xl bg-black/25 p-4"><p className="text-[9px] font-bold tracking-[.12em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black">{fmt(value as number | null)}</p></div>)}</div>
          </article>
        </section>
        {dataErrors.length>0&&<p className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/[.06] p-3 text-xs text-amber-200">Some reporting queries could not load. Counts shown for those sources may be incomplete; check Supabase access policies.</p>}
        <section><PanelTitle eyebrow="EXECUTIVE TOOLS" title="Manage the District" aside="DIRECT ACCESS · 11 AREAS"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{operations.map(item=><Link key={item.href} href={item.href} className="group rounded-xl border border-white/10 bg-[#101010] p-4 transition hover:-translate-y-0.5 hover:border-red-500/40 hover:bg-[#151010]"><div className="mb-5 flex items-center justify-between"><span className="text-[9px] font-black tracking-[.18em] text-red-300">{item.eyebrow}</span><span className="text-[10px] font-bold text-zinc-600">{item.tag} <span className="text-red-400">↗</span></span></div><h3 className="text-sm font-extrabold text-white">{item.title}</h3><p className="mt-2 text-[11px] leading-5 text-zinc-500">{item.detail}</p></Link>)}</div></section>
        <footer className="mt-8 flex flex-col gap-2 border-t border-white/[0.08] pt-5 text-[9px] font-semibold tracking-[.12em] text-zinc-600 sm:flex-row sm:items-center sm:justify-between"><span>THE MEMBERS DISTRICT · EXECUTIVE CONTROL ROOM</span><span>AUTHORIZED OWNER ACCESS</span></footer>
      </div>
    </main>
  );
}
