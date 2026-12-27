"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type DayMetric = { day: string; views: number; sessions: number };
type SignupMetric = { day: string; count: number };
type PageMetric = { path: string; views: number; sessions: number };
type Demographics = {
  age_bands?: { label: string; count: number }[];
  interests?: { label: string; count: number }[];
  profiles_with_birth_date?: number;
  profiles_with_interests?: number;
};

export type DashboardData = {
  totalMembers: number;
  freeMembers: number;
  vipMembers: number;
  pageViews: number;
  sessions: number;
  signedInVisitors: number;
  dailyTraffic: DayMetric[];
  dailySignups: SignupMetric[];
  topPages: PageMetric[];
  demographics: Demographics | null;
  activeArtists: number;
  pendingApplications: number;
  pendingSubmissions: number;
  approvedMusic: number;
  publishedBeats: number;
  publishedGear: number;
  pendingGear: number;
  publishedEpisodes: number;
  totalEpisodes: number;
  publishedEvents: number;
  activeVipRecords: number;
  revenueRecordedCents: number;
  payoutsRecordedCents: number;
  revenueLedgerConnected: boolean;
  dataWarnings: string[];
};

const number = (value: number) => value.toLocaleString("en-US");
const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dayLabel = (value: string) => new Date(value + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

function MetricCard({ label, value, detail, tone, href }: { label: string; value: string; detail: string; tone: string; href: string }) {
  return <Link href={href} className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-[#111216] p-4 transition hover:-translate-y-1 hover:border-white/25 sm:p-5 ${tone}`}>
    <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-current opacity-[.08] blur-2xl transition group-hover:opacity-20" />
    <p className="relative text-[10px] font-black tracking-[.16em] text-white/55">{label}</p>
    <p className="relative mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">{value}</p>
    <p className="relative mt-2 text-[11px] text-white/55">{detail}</p>
    <span className="relative mt-4 inline-flex text-[10px] font-bold text-white/75">Open records ↗</span>
  </Link>;
}

function SectionHeading({ kicker, title, aside }: { kicker: string; title: string; aside?: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.24em] text-orange-300">{kicker}</p><h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">{title}</h2></div>{aside}</div>;
}

export default function ExecutiveDashboard({ data }: { data: DashboardData }) {
  const [range, setRange] = useState<7 | 30>(30);
  const [selectedTrafficDay, setSelectedTrafficDay] = useState<string | null>(null);
  const [selectedSignupDay, setSelectedSignupDay] = useState<string | null>(null);
  const traffic = useMemo(() => data.dailyTraffic.slice(-range), [data.dailyTraffic, range]);
  const signups = useMemo(() => data.dailySignups.slice(-range), [data.dailySignups, range]);
  const selectedTraffic = traffic.find((item) => item.day === selectedTrafficDay) ?? traffic[traffic.length - 1];
  const selectedSignup = signups.find((item) => item.day === selectedSignupDay) ?? signups[signups.length - 1];
  const maxViews = Math.max(1, ...traffic.map((item) => item.views));
  const maxSessions = Math.max(1, ...traffic.map((item) => item.sessions));
  const maxSignups = Math.max(1, ...signups.map((item) => item.count));
  const ageBands = data.demographics?.age_bands ?? [];
  const interests = data.demographics?.interests ?? [];
  const maxAge = Math.max(1, ...ageBands.map((item) => item.count));
  const maxInterest = Math.max(1, ...interests.map((item) => item.count));
  const totalPending = data.pendingApplications + data.pendingSubmissions + data.pendingGear;

  return <main className="min-h-screen bg-[#08090d] px-3 pb-16 pt-4 text-white sm:px-6 sm:pt-7 lg:px-9">
    <div className="mx-auto max-w-[1500px]">
      <header className="relative mb-6 overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_80%_0%,rgba(249,115,22,.25),transparent_34%),radial-gradient(circle_at_15%_100%,rgba(225,29,72,.20),transparent_35%),linear-gradient(125deg,#17151b,#101116_55%,#19120f)] p-5 sm:p-8 lg:p-10">
        <div className="absolute right-8 top-8 hidden h-40 w-40 rounded-full border border-orange-300/20 sm:block" /><div className="absolute right-14 top-14 hidden h-28 w-28 rounded-full border border-rose-300/20 sm:block" />
        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div><div className="flex items-center gap-2 text-[9px] font-black tracking-[.28em] text-orange-200"><span className="h-px w-7 bg-orange-300" /> THE MEMBERS DISTRICT <span className="text-white/25">/</span> EXECUTIVE OFFICE</div>
            <p className="mt-5 text-xs font-bold text-white/50">WELCOME BACK, FOUNDER</p><h1 className="mt-1 text-4xl font-black tracking-[-.05em] sm:text-5xl lg:text-6xl">Wayne35<span className="text-orange-300">.</span></h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">Your company at a glance. Track audience, understand members, move the work, and make the next call.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/operations" className="rounded-xl bg-orange-300 px-4 py-3 text-xs font-black text-black transition hover:bg-orange-200">Open Command Center ↗</Link>
            <Link href="/admin/members" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-xs font-bold text-white hover:bg-white/10">Member directory</Link>
            <Link href="/admin/finance" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-xs font-bold text-white hover:bg-white/10">Creator finance</Link>
            <Link href="/admin/ads" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs font-black text-red-100 hover:bg-red-500/20">Ads Manager ↗</Link>
          </div>
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-white/40">EXECUTIVE SNAPSHOT</p><p className="mt-1 text-xs text-white/55">Live records · rolling 30-day audience window</p></div><span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-[9px] font-black tracking-[.12em] text-emerald-200">CONNECTED DATA · {number(data.totalMembers)} ACCOUNTS</span></div>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="REGISTERED MEMBERS" value={number(data.totalMembers)} detail={`${number(data.freeMembers)} free · ${number(data.vipMembers)} VIP`} tone="text-orange-300" href="/admin/members" />
        <MetricCard label="PAGE VIEWS" value={number(data.pageViews)} detail="Recorded page views · 30 days" tone="text-rose-300" href="/admin/insights#traffic" />
        <MetricCard label="VISITOR SESSIONS" value={number(data.sessions)} detail="Distinct browser sessions · 30 days" tone="text-amber-200" href="/admin/insights#traffic" />
        <MetricCard label="ACTIVE ARTISTS" value={number(data.activeArtists)} detail="Approved artist profiles" tone="text-yellow-200" href="/admin/artists" />
      </section>

      <section id="traffic" className="mt-7 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="AUDIENCE INTELLIGENCE" title="Traffic & engagement" aside={<div className="flex rounded-xl border border-white/10 bg-black/30 p-1"><button onClick={() => setRange(7)} className={`rounded-lg px-3 py-2 text-[10px] font-bold ${range === 7 ? "bg-orange-300 text-black" : "text-white/55"}`}>7 days</button><button onClick={() => setRange(30)} className={`rounded-lg px-3 py-2 text-[10px] font-bold ${range === 30 ? "bg-orange-300 text-black" : "text-white/55"}`}>30 days</button></div>} />
          <div className="mb-4 flex flex-wrap gap-4 text-[10px] font-bold text-white/60"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Page views</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-amber-300" /> Sessions</span></div>
          <div className="flex h-52 items-end gap-[3px] border-b border-white/10 pb-0 sm:gap-1">
            {traffic.map((item) => <button key={item.day} onClick={() => setSelectedTrafficDay(item.day)} title={`${dayLabel(item.day)} · ${item.views} views · ${item.sessions} sessions`} aria-label={`Select traffic for ${dayLabel(item.day)}`} className="group flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] rounded-t-md px-px hover:bg-white/[.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-300">
              <span className={`w-[48%] rounded-t-sm bg-rose-400/85 transition group-hover:bg-rose-300 ${selectedTraffic?.day === item.day ? "ring-2 ring-white/80" : ""}`} style={{ height: `${Math.max(item.views ? 4 : 1, item.views / maxViews * 92)}%` }} />
              <span className="w-[48%] rounded-t-sm bg-amber-300/80 transition group-hover:bg-amber-200" style={{ height: `${Math.max(item.sessions ? 4 : 1, item.sessions / maxSessions * 92)}%` }} />
            </button>)}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-white">{selectedTraffic ? dayLabel(selectedTraffic.day) : "No traffic data"}</p><p className="text-[11px] text-white/55">{number(selectedTraffic?.views ?? 0)} views <span className="mx-1 text-white/20">·</span> {number(selectedTraffic?.sessions ?? 0)} sessions</p></div>
          <p className="mt-3 text-[9px] text-white/35">Select any bar to inspect that day. Sessions are browser sessions, not verified unique people.</p>
        </article>

        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="CONVERSION SIGNAL" title="Member growth" />
          <div className="mb-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-orange-300/10 p-3"><p className="text-[8px] font-black tracking-wider text-orange-200/70">TODAY</p><p className="mt-1 text-2xl font-black">{number(data.dailySignups.slice(-1)[0]?.count ?? 0)}</p></div><div className="rounded-xl bg-rose-300/10 p-3"><p className="text-[8px] font-black tracking-wider text-rose-200/70">THIS WEEK</p><p className="mt-1 text-2xl font-black">{number(data.dailySignups.slice(-7).reduce((sum, item) => sum + item.count, 0))}</p></div><div className="rounded-xl bg-amber-300/10 p-3"><p className="text-[8px] font-black tracking-wider text-amber-100/70">THIS MONTH</p><p className="mt-1 text-2xl font-black">{number(data.dailySignups.reduce((sum, item) => sum + item.count, 0))}</p></div></div>
          <div className="flex h-36 items-end gap-1 border-b border-white/10">{signups.map((item) => <button key={item.day} onClick={() => setSelectedSignupDay(item.day)} title={`${dayLabel(item.day)} · ${item.count} signups`} aria-label={`Select signups for ${dayLabel(item.day)}`} className={`flex h-full min-w-0 flex-1 items-end rounded-t-sm px-px hover:bg-white/[.04] ${selectedSignup?.day === item.day ? "bg-white/[.07]" : ""}`}><span className={`w-full rounded-t-sm transition ${selectedSignup?.day === item.day ? "bg-orange-200" : "bg-gradient-to-t from-rose-500 to-orange-300"}`} style={{ height: `${Math.max(item.count ? 5 : 1, item.count / maxSignups * 94)}%` }} /></button>)}</div>
          <div className="mt-4 flex items-center justify-between gap-2"><p className="text-xs font-bold">{selectedSignup ? dayLabel(selectedSignup.day) : "Select a day"}</p><p className="text-xs text-orange-200">{number(selectedSignup?.count ?? 0)} new accounts</p></div>
          <Link href="/admin/members" className="mt-4 inline-flex text-[10px] font-black text-orange-200 hover:text-white">Open member directory ↗</Link>
        </article>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="WHO IS IN THE ROOM" title="Audience demographics" aside={<span className="text-[9px] text-white/40">Aggregated · no individual birth dates</span>} />
          {ageBands.length ? <><p className="mb-3 text-[10px] text-white/45">Age bands from member-provided birth dates</p><div className="space-y-4">{ageBands.map((item) => <div key={item.label}><div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold text-white/80">{item.label}</span><span className="font-black text-orange-200">{number(item.count)}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-300" style={{ width: `${item.count / maxAge * 100}%` }} /></div></div>)}</div><p className="mt-4 text-[9px] text-white/35">{number(data.demographics?.profiles_with_birth_date ?? 0)} profiles include a birth date. Only aggregated adult age bands are shown.</p></> : <div className="rounded-xl border border-dashed border-white/15 bg-black/20 p-5"><p className="text-sm font-bold text-white/80">Demographic reporting is being connected</p><p className="mt-2 text-xs leading-5 text-white/45">The member records contain birth-date and interest fields. The secure aggregate reporting update must be installed before these charts can display. No personal birth dates are shown here.</p></div>}
        </article>

        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="MEMBER INTERESTS" title="What the community follows" />
          {interests.length ? <div className="space-y-3">{interests.map((item, index) => <div key={item.label} className="flex items-center gap-3"><span className="w-6 text-[10px] font-black text-white/35">0{index + 1}</span><div className="min-w-0 flex-1"><div className="mb-1 flex justify-between gap-2 text-xs"><span className="truncate font-semibold">{item.label}</span><span className="font-black text-amber-200">{number(item.count)}</span></div><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-rose-400" style={{ width: `${item.count / maxInterest * 100}%` }} /></div></div></div>)}</div> : <div className="rounded-xl border border-dashed border-white/15 bg-black/20 p-5"><p className="text-sm font-bold text-white/80">Interest breakdown pending</p><p className="mt-2 text-xs leading-5 text-white/45">Member interests are available in signup metadata. The aggregate reporting update will surface the most selected interests here.</p></div>}
          <Link href="/admin/members" className="mt-5 inline-flex text-[10px] font-black text-amber-200 hover:text-white">Explore member records ↗</Link>
        </article>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="CONTENT & BRAND REACH" title="Most visited destinations" />
          <div className="space-y-2">{data.topPages.map((page, index) => <Link key={page.path} href={page.path} className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-black/20 p-3 transition hover:border-orange-300/35 hover:bg-white/[.04]"><span className="w-6 text-xs font-black text-orange-200">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{page.path}</p><p className="mt-1 text-[9px] text-white/40">{number(page.sessions)} sessions</p></div><div className="w-24"><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-300" style={{ width: `${page.views / Math.max(1, data.topPages[0]?.views ?? 1) * 100}%` }} /></div></div><span className="w-12 text-right text-xs font-black">{number(page.views)}</span><span className="text-white/35">↗</span></Link>)}</div>
          {!data.topPages.length && <p className="text-xs text-white/45">No page-view records in this period.</p>}
        </article>

        <article className="rounded-2xl border border-white/10 bg-[#111216] p-4 sm:p-6">
          <SectionHeading kicker="THE BUSINESS" title="Company performance" />
          <div className="grid grid-cols-2 gap-3">
            <Link href="/admin/submissions" className="rounded-xl bg-rose-400/10 p-4 transition hover:bg-rose-400/15"><p className="text-[9px] font-black tracking-wider text-rose-200/70">APPROVED MUSIC</p><p className="mt-2 text-3xl font-black">{number(data.approvedMusic)}</p><p className="mt-1 text-[9px] text-white/45">Open catalog ↗</p></Link>
            <Link href="/admin/series" className="rounded-xl bg-amber-300/10 p-4 transition hover:bg-amber-300/15"><p className="text-[9px] font-black tracking-wider text-amber-100/70">PUBLISHED EPISODES</p><p className="mt-2 text-3xl font-black">{number(data.publishedEpisodes)}<span className="text-sm text-white/35">/{number(data.totalEpisodes)}</span></p><p className="mt-1 text-[9px] text-white/45">Open production ↗</p></Link>
            <Link href="/admin/beats" className="rounded-xl bg-orange-300/10 p-4 transition hover:bg-orange-300/15"><p className="text-[9px] font-black tracking-wider text-orange-100/70">PUBLISHED BEATS</p><p className="mt-2 text-3xl font-black">{number(data.publishedBeats)}</p><p className="mt-1 text-[9px] text-white/45">Open beat store ↗</p></Link>
            <Link href="/admin/gear" className="rounded-xl bg-yellow-200/10 p-4 transition hover:bg-yellow-200/15"><p className="text-[9px] font-black tracking-wider text-yellow-100/70">LIVE MERCH</p><p className="mt-2 text-3xl font-black">{number(data.publishedGear)}</p><p className="mt-1 text-[9px] text-white/45">{number(data.pendingGear)} drafts waiting · open Closet ops ↗</p></Link>
          </div>
          <div className="mt-3 rounded-xl border border-white/[.08] bg-black/25 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-wider text-white/45">CREATOR EARNINGS RECORDED</p><p className="mt-2 text-2xl font-black">{data.revenueLedgerConnected ? money(data.revenueRecordedCents) : "Not connected"}</p><p className="mt-1 text-[9px] text-white/40">{number(data.payoutsRecordedCents)} cents paid through recorded payout ledger</p></div><Link href="/admin/finance" className="text-[10px] font-black text-orange-200">Finance ↗</Link></div></div>
        </article>
      </section>

      <section className="mt-4 rounded-2xl border border-white/10 bg-[linear-gradient(110deg,rgba(225,29,72,.12),rgba(249,115,22,.08),rgba(17,18,22,1)_55%)] p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.22em] text-orange-200">CEO ACTION BOARD</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Move the company forward.</h2><p className="mt-1 text-xs text-white/50">{number(totalPending)} items are waiting across your key queues.</p></div><Link href="/admin/operations" className="rounded-xl bg-white px-4 py-3 text-xs font-black text-black hover:bg-orange-100">Enter Command Center ↗</Link></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Link href="/admin/applications" className="rounded-xl border border-white/10 bg-black/30 p-4 hover:border-orange-200/40"><p className="text-[9px] font-black tracking-wider text-orange-200">TALENT INTAKE</p><p className="mt-2 text-3xl font-black">{number(data.pendingApplications)}</p><p className="mt-1 text-[10px] text-white/50">Applications to review ↗</p></Link>
          <Link href="/admin/submissions" className="rounded-xl border border-white/10 bg-black/30 p-4 hover:border-rose-200/40"><p className="text-[9px] font-black tracking-wider text-rose-200">A&R REVIEW</p><p className="mt-2 text-3xl font-black">{number(data.pendingSubmissions)}</p><p className="mt-1 text-[10px] text-white/50">Music submissions waiting ↗</p></Link>
          <Link href="/admin/gear" className="rounded-xl border border-white/10 bg-black/30 p-4 hover:border-yellow-200/40"><p className="text-[9px] font-black tracking-wider text-yellow-100">MERCHANDISE</p><p className="mt-2 text-3xl font-black">{number(data.pendingGear)}</p><p className="mt-1 text-[10px] text-white/50">Draft products to complete ↗</p></Link>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4"><p className="text-[9px] text-white/30">THE MEMBERS DISTRICT · EXECUTIVE OFFICE · LIVE DATABASE REPORTING</p><Link href="/admin" className="text-[10px] font-bold text-white/50 hover:text-white">CEO home ↗</Link></div>
      {data.dataWarnings.length > 0 && <div role="status" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/10 p-3 text-xs text-amber-100">{data.dataWarnings.join(" ")}</div>}
    </div>
  </main>;
}
