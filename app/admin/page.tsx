import Link from "next/link";

const sections = [
  { title: "Artist Applications", description: "Review and approve artist applications.", href: "/admin/applications" },
  { title: "Artists", description: "View and manage artist profiles.", href: "/admin/artists" },
  { title: "Music & Video Submissions", description: "Review submitted music and videos.", href: "/admin/submissions" },
  { title: "Events", description: "Create and manage TMD events.", href: "/admin/events" },
  { title: "Announcements", description: "Publish District announcements.", href: "/admin/announcements" },
  { title: "VIP Members", description: "Manage VIP membership records.", href: "/admin/vip" },
];

export default function AdminDashboard() {
  return (
    <main className="min-h-screen bg-black p-6 text-white md:p-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 border-b border-zinc-800 pb-6">
          <Link href="/" className="text-zinc-400 hover:text-white">← Back to TMD Homepage</Link>
          <p className="mt-8 text-sm tracking-widest text-zinc-500">THE MEMBERS DISTRICT · BUILD PREVIEW</p>
          <h1 className="mt-2 text-4xl font-bold">TMD Management Dashboard</h1>
          <p className="mt-3 text-zinc-400">Preview the management areas while we build out the District.</p>
          <p className="mt-2 text-xs text-amber-300">Temporary preview mode — management changes remain locked until owner access is restored.</p>
        </header>
        <h2 className="mb-5 text-xl font-semibold">Management Center</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map(section => (
            <Link key={section.href} href={section.href} className="block rounded-xl border border-zinc-800 p-6 transition hover:border-white">
              <h3 className="text-lg font-semibold">{section.title}</h3>
              <p className="mt-2 text-sm text-zinc-400">{section.description}</p>
              <p className="mt-5 text-sm">Open section →</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
