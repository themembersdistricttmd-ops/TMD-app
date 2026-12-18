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
  return (
    <main className="min-h-screen bg-transparent px-5 py-8 text-white md:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 border-b border-white/10 pb-6">
          <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Back to TMD</Link>
          <p className="mt-8 text-[10px] font-bold tracking-[.35em] text-red-400">THE MEMBERS DISTRICT · OWNER CONTROL</p>
          <h1 className="mt-2 text-4xl font-black">CEO Dashboard</h1>
          <p className="mt-3 max-w-2xl text-zinc-400">Manage TMD from your browser. Review artists and submissions, publish updates, organize events and drops, manage VIP access, and run TMD: The Series.</p>
          <p className="mt-3 text-xs text-zinc-500">Changes are restricted to authorized TMD owner accounts. Each section saves through the app’s connected database.</p>
        </header>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section, index) => (
            <Link key={section.href} href={section.href} className="group rounded-2xl border border-white/10 bg-white/[0.02] p-6 transition hover:border-red-400/40 hover:bg-white/[0.05]">
              <p className="text-[10px] font-bold tracking-[.3em] text-red-400">{String(index + 1).padStart(2, "0")}</p>
              <h2 className="mt-4 text-lg font-bold">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{section.description}</p>
              <p className="mt-6 text-xs font-semibold text-zinc-300 group-hover:text-white">Open section ↗</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
