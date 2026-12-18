import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

const sections = [
  { title: "Artist Applications", description: "Review and approve artist applications.", href: "/admin/applications" },
  { title: "Artists", description: "View and manage the TMD-approved roster.", href: "/admin/artists" },
  { title: "Music & Video Submissions", description: "Review content before it reaches members.", href: "/admin/submissions" },
  { title: "Events", description: "Create and publish TMD events.", href: "/admin/events" },
  { title: "Pop-ups", description: "Build neighborhood experiences and limited drops.", href: "/admin/popups" },
  { title: "Gear & Drops", description: "Manage merchandise listings and checkout links.", href: "/admin/gear" },
  { title: "Announcements", description: "Publish official District updates.", href: "/admin/announcements" },
  { title: "VIP Members", description: "Manage VIP membership records.", href: "/admin/vip" },
  { title: "TMD: The Series", description: "Manage seasons, episodes, cast, confessionals, production assets, and appearance clearances.", href: "/admin/series" },
];

export default async function AdminDashboard() {
  await requireTmdAdmin();
  return <main className="min-h-screen bg-transparent p-6 text-white md:p-10"><div className="mx-auto max-w-6xl">
    <header className="mb-8 border-b border-white/10 pb-6"><Link href="/" className="text-sm text-zinc-400 hover:text-white">← Back to TMD Homepage</Link><p className="mt-8 text-[10px] tracking-[.35em] text-violet-200">THE MEMBERS DISTRICT · BUILD PREVIEW</p><h1 className="mt-2 text-4xl font-black">TMD Management</h1><p className="mt-3 text-zinc-400">The control room for the District experience.</p><p className="mt-2 text-xs text-violet-200/80">Preview mode. Database changes still require owner authorization.</p></header>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sections.map((s,i)=><Link key={s.href} href={s.href} className="group rounded-2xl border border-white/10 bg-white/[0.02] p-6 transition hover:border-violet-200/40 hover:bg-white/[0.05]"><p className="text-[10px] tracking-[.3em] text-violet-200">{String(i+1).padStart(2,"0")}</p><h2 className="mt-4 text-lg font-bold">{s.title}</h2><p className="mt-2 text-sm leading-6 text-zinc-500">{s.description}</p><p className="mt-6 text-xs text-zinc-300 group-hover:text-white">Open section ↗</p></Link>)}</div>
  </div></main>;
}
