import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

const groups = [
  {
    number: "01",
    title: "Artist Operations",
    description: "The roster, talent pipeline, and artist approvals.",
    accent: "from-red-500/20",
    items: [
      { title: "Artist Applications", description: "Review incoming applications and approve new talent.", href: "/admin/applications", mark: "AA" },
      { title: "Artist Roster", description: "Manage the TMD-approved artist lineup.", href: "/admin/artists", mark: "AR" },
    ],
  },
  {
    number: "02",
    title: "Content & Production",
    description: "Keep releases and original programming moving.",
    accent: "from-rose-500/20",
    items: [
      { title: "Music & Video", description: "Review submissions before they reach the District.", href: "/admin/submissions", mark: "MV" },
      { title: "TMD: The Series", description: "Seasons, episodes, cast, confessionals, and production clearances.", href: "/admin/series", mark: "TS" },
    ],
  },
  {
    number: "03",
    title: "Events & Experiences",
    description: "Bring the District into the real world.",
    accent: "from-red-400/15",
    items: [
      { title: "Events", description: "Create, organize, and publish TMD events.", href: "/admin/events", mark: "EV" },
      { title: "Pop-ups", description: "Build neighborhood experiences and limited drops.", href: "/admin/popups", mark: "PU" },
    ],
  },
  {
    number: "04",
    title: "District Commerce",
    description: "Manage what the community sees and discovers.",
    accent: "from-red-600/15",
    items: [
      { title: "Gear & Drops", description: "Manage merchandise listings and checkout links.", href: "/admin/gear", mark: "GD" },
      { title: "Announcements", description: "Publish official District updates.", href: "/admin/announcements", mark: "AN" },
    ],
  },
  {
    number: "05",
    title: "Membership & Access",
    description: "Oversee the people who make up the District.",
    accent: "from-rose-600/15",
    items: [
      { title: "VIP Members", description: "Manage VIP membership records and access.", href: "/admin/vip", mark: "VIP" },
    ],
  },
];

export default async function AdminDashboard() {
  await requireTmdAdmin();

  return (
    <main className="min-h-screen bg-transparent px-4 py-6 text-white sm:px-6 md:px-10 md:py-9">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 transition hover:text-white">
            <span aria-hidden="true">←</span> Back to TMD
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-2 text-[10px] font-bold tracking-[.16em] text-red-300">
            <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
            OWNER ACCESS
          </div>
        </div>

        <section className="relative mb-7 overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b] p-6 sm:p-8 md:p-10">
          <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-red-600/10 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-red-500/70 via-red-500/10 to-transparent" />
          <div className="relative">
            <p className="text-[10px] font-extrabold tracking-[.34em] text-red-400">THE MEMBERS DISTRICT <span className="text-zinc-600">/</span> CONTROL ROOM</p>
            <div className="mt-4 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Owner Dashboard<span className="text-red-500">.</span></h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">Your command center for the District. Manage artists, oversee production, publish experiences, and keep the community moving.</p>
              </div>
              <div className="shrink-0 border-l-2 border-red-500/70 pl-4">
                <p className="text-[9px] font-bold tracking-[.22em] text-zinc-500">THE DISTRICT</p>
                <p className="mt-1 text-lg font-extrabold tracking-wide text-white">BUILT TOGETHER.</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.28em] text-zinc-500">MANAGEMENT AREAS</p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight">Operations overview</h2>
          </div>
          <p className="hidden text-[10px] font-semibold tracking-[.16em] text-zinc-600 sm:block">05 DEPARTMENTS <span className="px-1 text-red-500">/</span> 09 TOOLS</p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group, index) => (
            <section key={group.number} className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#090909] p-5 sm:p-6 ${index === 4 ? "lg:col-span-2" : ""}`}>
              <div className="pointer-events-none absolute right-0 top-0 h-36 w-36 rounded-full bg-red-600/[0.045] blur-2xl" />
              <div className="relative">
                <div className="mb-5 flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 min-w-9 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 px-2 text-xs font-black text-red-300">{group.number}</span>
                    <div>
                      <h3 className="text-base font-extrabold tracking-tight sm:text-lg">{group.title}</h3>
                      <p className="mt-1 text-xs leading-5 text-zinc-500">{group.description}</p>
                    </div>
                  </div>
                  <span className="pt-1 text-[9px] font-bold tracking-[.16em] text-zinc-600">{String(group.items.length).padStart(2, "0")} {group.items.length === 1 ? "TOOL" : "TOOLS"}</span>
                </div>
                <div className={`grid gap-3 ${group.items.length > 1 ? "sm:grid-cols-2" : "sm:grid-cols-2"}`}>
                  {group.items.map((item) => (
                    <Link key={item.href} href={item.href} className="group flex min-h-[112px] items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-red-500/40 hover:bg-red-500/[0.045]">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#151515] text-[10px] font-black tracking-wide text-red-300 transition group-hover:border-red-500/30 group-hover:bg-red-500/10">{item.mark}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{item.title}</span>
                          <span aria-hidden="true" className="text-sm text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-red-300">↗</span>
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-zinc-500">{item.description}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-6 flex flex-col gap-2 border-t border-white/[0.08] py-5 text-[10px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <span>THE MEMBERS DISTRICT <span className="px-1 text-red-500">·</span> OWNER CONTROL</span>
          <span>Administrative access is restricted to authorized owner accounts.</span>
        </footer>
      </div>
    </main>
  );
}
