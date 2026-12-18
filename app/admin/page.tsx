import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

const metrics = [
  { label: "DISTRICT MEMBERS", value: "—", note: "Member analytics not connected", icon: "◎" },
  { label: "ACTIVE ARTISTS", value: "—", note: "Roster reporting in progress", icon: "✳" },
  { label: "CONTENT ENGAGEMENT", value: "—", note: "Plays and views not yet tracked", icon: "▶" },
  { label: "DISTRICT REVENUE", value: "—", note: "Payment data not connected", icon: "$" },
];

const operations = [
  { eyebrow: "TALENT", title: "Artist Applications", detail: "Review and approve incoming artists.", href: "/admin/applications", tag: "01" },
  { eyebrow: "ROSTER", title: "Artist Roster", detail: "Manage the TMD-approved lineup.", href: "/admin/artists", tag: "02" },
  { eyebrow: "MUSIC", title: "Music & Video", detail: "Review artist submissions and releases.", href: "/admin/submissions", tag: "03" },
  { eyebrow: "ORIGINAL PROGRAMMING", title: "TMD: The Series", detail: "Seasons, episodes, cast, confessionals and clearances.", href: "/admin/series", tag: "04" },
  { eyebrow: "LIVE EXPERIENCES", title: "Events & Pop-ups", detail: "Build and manage District experiences.", href: "/admin/events", tag: "05" },
  { eyebrow: "COMMUNITY", title: "Membership & VIP", detail: "Oversee membership access and VIP records.", href: "/admin/vip", tag: "06" },
  { eyebrow: "COMMERCE", title: "Gear & Drops", detail: "Manage merchandise and product drops.", href: "/admin/gear", tag: "07" },
  { eyebrow: "COMMUNICATION", title: "Announcements", detail: "Publish official District updates.", href: "/admin/announcements", tag: "08" },
];

function PanelTitle({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[9px] font-extrabold tracking-[.24em] text-red-400">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">{title}</h2>
      </div>
      {aside ? <span className="text-[9px] font-bold tracking-[.16em] text-zinc-500">{aside}</span> : null}
    </div>
  );
}

export default async function AdminDashboard() {
  await requireTmdAdmin();

  return (
    <main className="min-h-screen bg-[#070707] px-4 pb-12 pt-5 text-white sm:px-6 md:px-9 md:pt-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 transition hover:text-white">
            <span aria-hidden="true">←</span> Back to TMD
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/[0.08] px-3 py-2 text-[9px] font-extrabold tracking-[.18em] text-red-300">
            <span className="h-1.5 w-1.5 rounded-full bg-red-400" /> CEO ACCESS
          </div>
        </header>

        <section className="relative mb-6 overflow-hidden rounded-[26px] border border-white/10 bg-[#101010] p-6 sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-red-600/[0.12] blur-[90px]" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-red-500 via-red-500/30 to-transparent" />
          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4 flex items-center gap-2 text-[9px] font-black tracking-[.3em] text-red-400">
                <span className="h-px w-7 bg-red-500" /> THE MEMBERS DISTRICT <span className="text-zinc-600">/</span> EXECUTIVE CONTROL ROOM
              </div>
              <h1 className="text-4xl font-black leading-[.98] tracking-[-.045em] sm:text-5xl lg:text-6xl">
                The District<span className="text-red-500">.</span><br />
                <span className="text-zinc-400">At a glance.</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-6 text-zinc-400">
                Your executive view of the artists, audience, content, business and operations building TMD.
              </p>
            </div>
            <div className="relative min-w-[210px] border-l border-red-500/60 pl-5">
              <p className="text-[9px] font-bold tracking-[.22em] text-zinc-500">THE CEO DESK</p>
              <p className="mt-2 text-2xl font-black tracking-tight">WAYNE35</p>
              <p className="mt-1 text-[10px] font-semibold tracking-[.14em] text-zinc-500">FOUNDER · THE MEMBERS DISTRICT</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[9px] font-bold tracking-[.12em] text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> ANALYTICS SETUP IN PROGRESS
              </div>
            </div>
          </div>
        </section>

        <section className="mb-7">
          <PanelTitle eyebrow="EXECUTIVE SNAPSHOT" title="Business overview" aside="LIVE DATA WILL APPEAR HERE AS TRACKING IS CONNECTED" />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {metrics.map((metric) => (
              <article key={metric.label} className="relative min-h-[148px] overflow-hidden rounded-2xl border border-white/10 bg-[#101010] p-4 sm:p-5">
                <div className="absolute right-4 top-3 text-2xl font-light text-red-400/70">{metric.icon}</div>
                <p className="max-w-[75%] text-[9px] font-extrabold tracking-[.17em] text-zinc-500">{metric.label}</p>
                <p className="mt-5 text-4xl font-black tracking-tight text-white">{metric.value}</p>
                <p className="mt-2 text-[10px] leading-4 text-zinc-500">{metric.note}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mb-7 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <PanelTitle eyebrow="AUDIENCE INTELLIGENCE" title="Growth & engagement" aside="ANALYTICS NOT YET CONNECTED" />
            <div className="flex min-h-[205px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-5 py-8 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/[0.07] text-xl text-red-300">⌁</div>
              <p className="text-sm font-bold text-zinc-200">Your audience story will live here.</p>
              <p className="mt-2 max-w-md text-xs leading-5 text-zinc-500">Member growth, daily and monthly active users, retention, geographic reach and voluntary demographic insights will populate when analytics tracking is connected.</p>
            </div>
          </article>

          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <PanelTitle eyebrow="CONTENT PERFORMANCE" title="Music & The Series" />
            <div className="space-y-3">
              {[
                ["MUSIC", "Streams, plays & video views"],
                ["TMD: THE SERIES", "Episode views & watch time"],
                ["ARTISTS", "Top-performing artist content"],
              ].map(([name, detail]) => (
                <div key={name} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4">
                  <div>
                    <p className="text-[9px] font-extrabold tracking-[.17em] text-red-300">{name}</p>
                    <p className="mt-1 text-xs text-zinc-400">{detail}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/10 px-2 py-1 text-[8px] font-bold tracking-wider text-zinc-500">PENDING</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[10px] leading-4 text-zinc-600">No plays or views are being estimated or invented.</p>
          </article>
        </section>

        <section className="mb-7 grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <PanelTitle eyebrow="BUSINESS HEALTH" title="Revenue & membership" />
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/25 p-4">
                <p className="text-[9px] font-bold tracking-[.15em] text-zinc-500">REVENUE</p>
                <p className="mt-3 text-2xl font-black">Not connected</p>
                <p className="mt-1 text-[10px] text-zinc-600">Payment reporting</p>
              </div>
              <div className="rounded-xl bg-black/25 p-4">
                <p className="text-[9px] font-bold tracking-[.15em] text-zinc-500">MEMBERSHIP</p>
                <p className="mt-3 text-2xl font-black">Not tracked</p>
                <p className="mt-1 text-[10px] text-zinc-600">Free / VIP conversion</p>
              </div>
            </div>
          </article>
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <PanelTitle eyebrow="CEO PRIORITIES" title="Operational pulse" />
            <div className="flex min-h-[116px] flex-col justify-center rounded-xl border border-dashed border-white/10 bg-black/20 p-4">
              <p className="text-sm font-bold text-zinc-200">One place to see what needs your attention.</p>
              <p className="mt-2 text-xs leading-5 text-zinc-500">Pending artist reviews, content approvals, episode production, event readiness and outstanding clearances will be summarized here as operational reporting is wired in.</p>
            </div>
          </article>
        </section>

        <section>
          <PanelTitle eyebrow="EXECUTIVE TOOLS" title="Manage the District" aside="DIRECT ACCESS · 08 AREAS" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {operations.map((item) => (
              <Link key={item.href} href={item.href} className="group rounded-xl border border-white/10 bg-[#101010] p-4 transition hover:-translate-y-0.5 hover:border-red-500/40 hover:bg-[#151010]">
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-[9px] font-black tracking-[.18em] text-red-300">{item.eyebrow}</span>
                  <span className="text-[10px] font-bold text-zinc-600">{item.tag} <span className="text-red-400 transition group-hover:translate-x-1">↗</span></span>
                </div>
                <h3 className="text-sm font-extrabold text-white">{item.title}</h3>
                <p className="mt-2 text-[11px] leading-5 text-zinc-500">{item.detail}</p>
              </Link>
            ))}
          </div>
        </section>

        <footer className="mt-8 flex flex-col gap-2 border-t border-white/[0.08] pt-5 text-[9px] font-semibold tracking-[.12em] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <span>THE MEMBERS DISTRICT <span className="px-1 text-red-500">·</span> EXECUTIVE CONTROL ROOM</span>
          <span>AUTHORIZED OWNER ACCESS</span>
        </footer>
      </div>
    </main>
  );
}
