"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const sections = [
  { title: "Artist Applications", description: "Review and approve artist applications.", href: "/admin/applications" },
  { title: "Artists", description: "View and manage artist profiles.", href: "/admin/artists" },
  { title: "Music & Video Submissions", description: "Review submitted music and videos.", href: "/admin/submissions" },
  { title: "Events", description: "Create and manage TMD events.", href: "/admin/events" },
  { title: "Announcements", description: "Publish District announcements.", href: "/admin/announcements" },
  { title: "VIP Members", description: "Manage VIP membership records.", href: "/admin/vip" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function verifyOwner() {
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          router.replace("/admin/login");
          return;
        }
        const { data: admin, error: adminError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (adminError) {
          if (active) setError("TMD signed you in, but could not verify CEO access. Check admin_users permissions in Supabase.");
          return;
        }
        if (!admin) {
          await supabase.auth.signOut();
          router.replace("/admin/login?error=unauthorized");
          return;
        }
        if (active) setEmail(user.email || "TMD Owner");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load the TMD dashboard.");
      } finally {
        if (active) setChecking(false);
      }
    }
    verifyOwner();
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  if (checking) {
    return <main className="min-h-screen bg-black text-white flex items-center justify-center p-6"><p className="text-zinc-400">Opening your TMD owner dashboard…</p></main>;
  }

  if (error) {
    return <main className="min-h-screen bg-black text-white flex items-center justify-center p-6"><section className="max-w-xl rounded-2xl border border-red-900 bg-zinc-950 p-8"><h1 className="text-2xl font-bold">TMD dashboard could not verify access</h1><p className="mt-4 text-red-200">{error}</p><Link className="mt-6 inline-block underline" href="/admin/login">Return to owner login</Link></section></main>;
  }

  return (
    <main className="min-h-screen bg-black text-white p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        <header className="border-b border-zinc-800 pb-6 mb-8">
          <Link href="/" className="text-zinc-400 hover:text-white">← Back to TMD Homepage</Link>
          <p className="text-sm tracking-widest text-zinc-500 mt-8">THE MEMBERS DISTRICT · CEO CONTROL CENTER</p>
          <h1 className="text-4xl font-bold mt-2">Owner Dashboard</h1>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-zinc-400">Welcome back, {email}.</p>
            <button onClick={signOut} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm hover:border-white">Sign out</button>
          </div>
        </header>
        <h2 className="text-xl font-semibold mb-5">Management Center</h2>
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
