import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const nav: { group: string; items: [string, string, string][] }[] = [
  { group: "COMMAND", items: [["Command Center", "/admin", "⌂"], ["Analytics & Audience", "/admin#analytics", "◫"], ["Members & Access", "/admin/members", "◉"]] },
  { group: "TALENT & CONTENT", items: [["Artist Applications", "/admin/applications", "✳"], ["Artist Roster", "/admin/artists", "♟"], ["Music & Submissions", "/admin/submissions", "♫"], ["Beat Marketplace", "/admin/beats", "▤"], ["TMD: The Series", "/admin/series", "▣"]] },
  { group: "BUSINESS", items: [["Events & Experiences", "/admin/events", "✦"], ["Pop-ups", "/admin/popups", "⌖"], ["Merchandising", "/admin/gear", "◇"], ["Membership & VIP", "/admin/vip", "♛"], ["Finance", "/admin/finance", "$"]] },
  { group: "COMMUNICATION", items: [["Announcements", "/admin/announcements", "↗"], ["Member Support", "/admin/support", "✉"]] },
];

type Daily = { day: string; count: number };
type Pair = { label: string; count: number };
type MemberReport = { total_accounts?: number; active_accounts?: number; free_members?: number; active_vip_members?: number; joined_today?: number; joined_this_week?: number; joined_this_month?: number; daily_signups?: Daily[] };
type Demographics = { profiled_members?: number; age_bands?: Pair[]; top_interests?: Pair[] };
type EventRow = { session_id: string | null; user_id: string | null; path: string | null; event_type: string; created_at: string };

const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-US");
const pct = (part: number, total: number) => total > 0 ? Math.round(part / total * 100) : 0;

function Metric({ label, value, note, accent = "red" }: { label: string; value: string | number; note: string; accent?: string }) {
  const accents: Record<string, string> = { red: "text-red-400", cyan: "text-cyan-300", amber: "text-amber-300", violet: "text-violet-300", green: "text-emerald-300" };
  return <article className="rounded-2xl border border-white/[.09] bg-[#111214] p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2"><p className="text-[9px] font-extrabold tracking-[.16em] text-zinc-500">{label}</p><span className={`h-2 w-2 rounded-full ${accent === "cyan" ? "bg-cyan-300" : accent === "amber" ? "bg-amber-300" : accent === "violet" ? "bg-violet-300" : accent === "green" ? "bg-emerald-300" : "bg-red-400"}`} /></div>
    <p className={`mt-4 text-3xl font-black tracking-tight sm:text-4xl ${accents[accent] ?? accents.red}`}>{value}</p>
    <p className="mt-2 text-[10px] leading-4 text-zinc-500">{note}</p>
  </article>;
}

function SectionHeading({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: string }) {
  return <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="text-[9px] font-black tracking-[.22em] text-red-400">{eyebrow}</p><h2 className="mt-1 text-lg font-black tracking-tight text-white sm:text-xl">{title}</h2></div>{aside && <span className="text-[9px] font-bold tracking-[.13em] text-zinc-600">{aside}</span>}</div>;
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-white/[.09] bg-[#111214] p-4 sm:p-5 ${className}`}>{children}</section>;
}

function BarList({ rows, empty, color = "bg-red-500" }: { rows: Pair[]; empty: string; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <p className="rounded-xl border border-dashed border-white/10 p-5 text-xs text-zinc-500">{empty}</p>;
  return <div className="space-y-4">{rows.map((r, i) => <div key={r.label}>
    <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px]"><span className="truncate text-zinc-300">{r.label}</span><span className="font-bold tabular-nums text-white">{fmt(r.count)}</span></div>
    <div className="h-2 overflow-hidden rounded-full bg-white/[.07]"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(r.count ? 2 : 0, r.count / max * 100)}%` }} /></div>
  </div>)}</div>;
}

function Donut({ free, vip }: { free: number; vip: number }) {
  const total = free + vip;
  const vipPct = pct(vip, total);
  return <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
    <div className="relative h-40 w-40 shrink-0 rounded-full" style={{ background: total ? `conic-gradient(#ef4444 0% ${vipPct}%, #38bdf8 ${vipPct}% 100%)` : "#27272a" }}>
      <div className="absolute inset-[19px] flex flex-col items-center justify-center rounded-full bg-[#111214]"><span className="text-3xl font-black text-white">{fmt(total)}</span><span className="text-[9px] font-bold tracking-[.15em] text-zinc-500">MEMBERS</span></div>
    </div>
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /><span className="text-xs text-zinc-300">Free members</span></div><div className="text-right"><p className="text-sm font-black text-white">{fmt(free)}</p><p className="text-[9px] text-zinc-500">{pct(free,total)}%</p></div></div>
      <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-red-500" /><span className="text-xs text-zinc-300">VIP members</span></div><div className="text-right"><p className="text-sm font-black text-white">{fmt(vip)}</p><p className="text-[9px] text-zinc-500">{vipPct}%</p></div></div>
      <p className="text-[9px] leading-4 text-zinc-600">Distribution of registered accounts by current access record.</p>
    </div>
  </div>;
}

function SignupChart({ rows }: { rows: Daily[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <p className="text-xs text-zinc-500">Signup history is not available yet.</p>;
  return <div>
    <div className="flex h-44 items-end gap-[3px]">{rows.map((r) => <div key={r.day} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${r.day}: ${r.count} signups`}><div className="w-full rounded-t-[3px] bg-gradient-to-t from-red-700 to-orange-400 opacity-90 transition group-hover:opacity-100" style={{ height: `${r.count ? Math.max(4, r.count / max * 100) : 1}%` }} /></div>)}</div>
    <div className="mt-2 flex justify-between text-[9px] text-zinc-600"><span>30 days ago</span><span>15 days</span><span>Today</span></div>
    <p className="mt-3 text-[9px] text-zinc-600">Daily new member registrations. Hover a bar for the exact date and count.</p>
  </div>;
}

export default async function AdminDashboard() {
  await requireTmdAdmin();
  const db = await createClient();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [views, eventResult, artists, applications, submissions, episodes, liveEpisodes, music, beats, merch, events, vip, announcements, memberResult, demographicResult] = await Promise.all([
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
    db.rpc("tmd_admin_demographic_analytics"),
  ]);

  const member = (memberResult.data ?? {}) as MemberReport;
  const demographics = (demographicResult.data ?? {}) as Demographics;
  const rows = (eventResult.data ?? []) as EventRow[];
  const sessions = new Set(rows.map((r) => r.session_id).filter(Boolean));
  const signedIn = new Set(rows.map((r) => r.user_id).filter(Boolean));
  const pages = new Map<string, number>();
  rows.forEach((r) => { if (r.event_type === "page_view" && r.path) pages.set(r.path, (pages.get(r.path) ?? 0) + 1); });
  const topPages = [...pages.entries()].sort((a,b) => b[1]-a[1]).slice(0,6).map(([label,count]) => ({label,count}));
  const totalAccounts = member.total_accounts ?? 0;
  const vipCount = member.active_vip_members ?? 0;
  const freeCount = member.free_members ?? Math.max(0,totalAccounts-vipCount);
  const pending = (applications.count ?? 0) + (submissions.count ?? 0);
  const errors = [views,eventResult,artists,applications,submissions,episodes,liveEpisodes,music,beats,merch,events,vip,announcements,memberResult,demographicResult].filter((x) => x.error);
  const tasks = [
    { label: "Artist applications", count: applications.count ?? 0, href: "/admin/applications", color: "bg-amber-400" },
    { label: "Music submissions", count: submissions.count ?? 0, href: "/admin/submissions", color: "bg-violet-400" },
  ];

  return <div className="min-h-screen bg-[#08090b] text-white">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-white/[.08] bg-[#0d0e10] px-4 py-5 lg:flex">
      <Link href="/admin" className="mb-8 block px-3"><p className="text-[9px] font-black tracking-[.28em] text-zinc-500">THE MEMBERS DISTRICT</p><p className="mt-1 text-xl font-black tracking-tight">EXECUTIVE<span className="text-red-500">.</span></p><p className="mt-1 text-[9px] font-bold tracking-[.18em] text-red-300">CEO WORKSPACE</p></Link>
      {nav.map((group) => <div key={group.group} className="mb-5"><p className="mb-2 px-3 text-[8px] font-black tracking-[.2em] text-zinc-600">{group.group}</p><div className="space-y-1">{group.items.map(([label,href,icon]) => <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[11px] font-semibold transition ${href === "/admin" ? "border border-red-500/20 bg-red-500/10 text-white" : "text-zinc-400 hover:bg-white/[.05] hover:text-white"}`}><span className="w-4 text-center text-sm text-red-400">{icon}</span>{label}</Link>)}</div></div>)}
      <div className="mt-auto rounded-xl border border-white/[.08] bg-black/30 p-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><span className="text-[9px] font-black tracking-[.16em] text-emerald-300">CEO ACCESS ACTIVE</span></div><p className="mt-3 text-sm font-black">WAYNE35</p><p className="text-[9px] text-zinc-500">Founder · The Members District</p><Link href="/" className="mt-3 block text-[10px] font-bold text-zinc-400 hover:text-white">← Back to TMD</Link></div>
    </aside>

    <main className="min-h-screen px-4 pb-12 pt-5 sm:px-6 lg:ml-[248px] lg:px-8 lg:pt-7 xl:px-10">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-white/[.08] pb-5">
          <div><p className="text-[9px] font-black tracking-[.24em] text-red-400">THE MEMBERS DISTRICT / EXECUTIVE OFFICE</p><h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Command Center<span className="text-red-500">.</span></h1><p className="mt-1 text-xs text-zinc-500">The operating picture across audience, talent, content and commerce.</p></div>
          <div className="flex items-center gap-3"><span className="rounded-full border border-red-500/25 bg-red-500/[.08] px-3 py-2 text-[9px] font-black tracking-[.15em] text-red-300">CEO ACCESS</span><span className="hidden text-right sm:block"><span className="block text-xs font-black">WAYNE35</span><span className="text-[9px] text-zinc-500">FOUNDER</span></span></div>
        </header>

        <section className="mb-8">
          <SectionHeading eyebrow="BUSINESS PULSE" title="The numbers that move the District" aside="ROLLING 30-DAY VIEW" />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="PAGE VIEWS" value={fmt(views.count)} note="Recorded public page views" accent="red" />
            <Metric label="VISITOR SESSIONS" value={fmt(sessions.size)} note="Distinct browser sessions" accent="cyan" />
            <Metric label="REGISTERED MEMBERS" value={fmt(totalAccounts)} note={`+${fmt(member.joined_this_month)} joined this month`} accent="violet" />
            <Metric label="ACTIVE ARTISTS" value={fmt(artists.count)} note="Approved active artist profiles" accent="amber" />
          </div>
        </section>

        <section id="analytics" className="mb-8 scroll-mt-5">
          <SectionHeading eyebrow="AUDIENCE INTELLIGENCE" title="Know who's in the room" aside="AGGREGATED MEMBER DATA" />
          <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
            <Panel><div className="mb-5 flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.17em] text-cyan-300">MEMBERSHIP MIX</p><h3 className="mt-1 text-sm font-extrabold">Free vs. VIP composition</h3></div><span className="text-[9px] text-zinc-600">ALL ACCOUNTS</span></div><Donut free={freeCount} vip={vipCount} /></Panel>
            <Panel><div className="mb-5"><p className="text-[9px] font-black tracking-[.17em] text-orange-300">ACQUISITION</p><h3 className="mt-1 text-sm font-extrabold">Member signup velocity</h3></div><SignupChart rows={member.daily_signups ?? []} /></Panel>
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Panel><div className="mb-5"><p className="text-[9px] font-black tracking-[.17em] text-violet-300">AGE PROFILE</p><h3 className="mt-1 text-sm font-extrabold">Audience age bands</h3><p className="mt-1 text-[10px] text-zinc-600">{fmt(demographics.profiled_members)} members with age data · grouped, never individually displayed</p></div><BarList rows={demographics.age_bands ?? []} empty="Demographic reporting is waiting for the new aggregate report to be installed and member profile data to be available." color="bg-gradient-to-r from-violet-600 to-fuchsia-400" /></Panel>
            <Panel><div className="mb-5"><p className="text-[9px] font-black tracking-[.17em] text-amber-300">MEMBER INTERESTS</p><h3 className="mt-1 text-sm font-extrabold">What the community is into</h3><p className="mt-1 text-[10px] text-zinc-600">Top signup interests, aggregated across members</p></div><BarList rows={demographics.top_interests ?? []} empty="No interest selections are available yet. Interests are only shown as anonymous totals." color="bg-gradient-to-r from-amber-500 to-orange-300" /></Panel>
          </div>
          <p className="mt-3 text-[9px] leading-4 text-zinc-600">TMD currently captures signup age and selected interests. Gender, precise location, income and other sensitive demographic attributes are not collected, so they are not inferred or fabricated here.</p>
        </section>

        <section className="mb-8">
          <SectionHeading eyebrow="TRAFFIC & DISCOVERY" title="Where attention is going" aside="LAST 30 DAYS" />
          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel><div className="mb-5"><p className="text-[9px] font-black tracking-[.17em] text-cyan-300">CONTENT DISCOVERY</p><h3 className="mt-1 text-sm font-extrabold">Most visited destinations</h3></div><BarList rows={topPages} empty="No page-view events have been recorded yet." color="bg-gradient-to-r from-cyan-600 to-sky-300" /><p className="mt-4 text-[9px] text-zinc-600">{fmt(signedIn.size)} signed-in accounts generated a tracked visit in this period. Session totals are not unique people.</p></Panel>
            <Panel><div className="mb-5"><p className="text-[9px] font-black tracking-[.17em] text-emerald-300">CONTENT PORTFOLIO</p><h3 className="mt-1 text-sm font-extrabold">What TMD has live</h3></div><div className="grid grid-cols-2 gap-3">{[[ "Music catalog", music.count, "text-violet-300" ],[ "Series episodes", liveEpisodes.count, "text-cyan-300" ],[ "Beat listings", beats.count, "text-amber-300" ],[ "Merch products", merch.count, "text-red-300" ],[ "Published events", events.count, "text-emerald-300" ],[ "Announcements", announcements.count, "text-pink-300" ]].map(([label,value,color])=><div key={String(label)} className="rounded-xl border border-white/[.06] bg-black/20 p-3"><p className="text-[9px] font-bold text-zinc-500">{label}</p><p className={`mt-2 text-2xl font-black ${color}`}>{fmt(value as number | null)}</p></div>)}</div></Panel>
          </div>
        </section>

        <section className="mb-8">
          <SectionHeading eyebrow="EXECUTIVE ACTION CENTER" title="Work that needs a decision" aside="OPEN DEPARTMENT QUEUES" />
          <div className="grid gap-3 md:grid-cols-2">
            {tasks.map((task) => <Link key={task.href} href={task.href} className="group flex items-center justify-between rounded-2xl border border-white/[.09] bg-[#111214] p-4 transition hover:border-red-500/30 hover:bg-[#171719]"><div className="flex items-center gap-3"><span className={`h-9 w-1 rounded-full ${task.color}`} /><div><p className="text-sm font-bold">{task.label}</p><p className="mt-1 text-[10px] text-zinc-500">Open queue and review submissions</p></div></div><div className="flex items-center gap-3"><span className="text-2xl font-black">{fmt(task.count)}</span><span className="text-red-400 transition group-hover:translate-x-1">→</span></div></Link>)}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="NEW MEMBERS TODAY" value={fmt(member.joined_today)} note={`${fmt(member.joined_this_week)} new this week`} accent="cyan" />
            <Metric label="ACTIVE VIP ACCESS" value={fmt(vip.count)} note="Active VIP records" accent="amber" />
            <Metric label="PUBLISHED EPISODES" value={fmt(liveEpisodes.count)} note={`Of ${fmt(episodes.count)} total episodes`} accent="violet" />
            <Metric label="OPEN DECISIONS" value={fmt(pending)} note="Pending artist and music reviews" accent="red" />
          </div>
        </section>

        <section className="mb-8">
          <SectionHeading eyebrow="BUSINESS CONTROL" title="Run each division" aside="DIRECT OPERATING ACCESS" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{nav.flatMap((g) => g.items).filter((item) => item[1] !== "/admin" && item[1] !== "/admin#analytics").map(([label,href,icon])=><Link key={href} href={href} className="group rounded-xl border border-white/[.08] bg-[#111214] p-4 transition hover:border-red-500/30 hover:bg-[#171719]"><div className="mb-4 flex items-center justify-between"><span className="text-lg text-red-400">{icon}</span><span className="text-xs text-zinc-600 transition group-hover:translate-x-1 group-hover:text-red-300">↗</span></div><p className="text-xs font-extrabold text-zinc-200">{label}</p><p className="mt-1 text-[9px] text-zinc-600">Open division</p></Link>)}</div>
        </section>

        {errors.length > 0 && <p role="status" className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/[.06] p-3 text-xs text-amber-200">Some reporting sources returned errors. Affected charts may be incomplete; confirm the corresponding Supabase migrations and access policies.</p>}
        {demographicResult.error && <p className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/[.06] p-3 text-xs text-amber-200">Audience demographics need the new aggregate analytics migration applied in Supabase before those charts can populate.</p>}
        <footer className="border-t border-white/[.08] pt-5 text-[9px] font-bold tracking-[.14em] text-zinc-600">THE MEMBERS DISTRICT · EXECUTIVE OFFICE · CEO WORKSPACE</footer>
      </div>
    </main>
  </div>;
}
