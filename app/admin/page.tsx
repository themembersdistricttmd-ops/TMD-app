
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export default async function AdminDashboard() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) {
    redirect("/admin/login?error=unauthorized");
  }

  const sections = [
    {
      title: "Artist Applications",
      description: "Review and approve artist applications.",
      href: "/admin/applications",
    },
    {
      title: "Artists",
      description: "View artist profiles.",
      href: "/admin/artists",
    },
    {
      title: "Music & Video Submissions",
      description: "Review submitted music and videos.",
      href: "/admin/submissions",
    },
    {
      title: "Events",
      description: "Create and manage TMD events.",
      href: "/admin/events",
    },
    {
      title: "Announcements",
      description: "Publish district announcements.",
      href: "/admin/announcements",
    },
    {
      title: "VIP Members",
      description: "Manage VIP membership records.",
      href: "/admin/vip",
    },
  ];

  return (
    <main className="min-h-screen bg-black text-white p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        <header className="border-b border-gray-800 pb-6 mb-8">
          <Link href="/" className="text-gray-400 hover:text-white">
            ← Back to TMD Homepage
          </Link>

          <p className="text-sm tracking-widest text-gray-500 mt-8">
            THE MEMBERS DISTRICT
          </p>

          <h1 className="text-4xl font-bold mt-2">
            Administration
          </h1>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-gray-400">Welcome back, {user.email}.</p>
            <form action={signOut}>
              <button type="submit" className="rounded-lg border border-gray-700 px-4 py-2 text-sm hover:border-white">Sign out</button>
            </form>
          </div>
        </header>

        <h2 className="text-xl font-semibold mb-5">
          Management Center
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="block border border-gray-800 rounded-xl p-6 hover:border-white transition"
            >
              <h3 className="text-lg font-semibold">
                {section.title}
              </h3>
              <p className="text-gray-400 text-sm mt-2">
                {section.description}
              </p>
              <p className="text-sm mt-5">Open section →</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
