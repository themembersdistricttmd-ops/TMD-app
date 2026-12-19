export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

type ArtistApplication = {
  id: string;
  artist_name: string;
  email: string;
  bio: string | null;
  status: string;
  user_id: string | null;
  links: unknown;
  created_at: string;
};

async function updateApplication(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["approved", "rejected"].includes(status)) redirect("/admin/applications");

  const { error } = await db.rpc("tmd_review_artist_application", {
    p_application_id: id,
    p_status: status,
  });
  if (error) redirect("/admin/applications?error=review");

  revalidatePath("/admin/applications");
  revalidatePath("/admin/artists");
  revalidatePath("/profile");
  redirect("/admin/applications");
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTmdAdmin();
  const { error: queryError } = await searchParams;
  const db = await createClient();
  const { data, error } = await db.from("artist_applications").select("*").order("created_at", { ascending: false });
  const applications = (data ?? []) as ArtistApplication[];
  const messages: Record<string, string> = {
    load: "Could not load that application.",
    update: "Could not update the application status.",
    profile: "The application was approved, but its artist profile could not be created.",
    review: "The application could not be reviewed. It may already have been handled or its member account is not linked."
  };

  return (
    <main className="min-h-screen bg-black px-5 py-8 text-white md:px-10">
      <div className="mx-auto max-w-4xl">
        <a href="/admin" className="text-sm text-zinc-400 hover:text-white">← Back to dashboard</a>
        <h1 className="mt-8 text-3xl font-bold">Artist Applications</h1>
        <p className="mt-2 text-zinc-400">Review and manage artists applying to join TMD.</p>
        {queryError && <p role="alert" className="mt-5 rounded-lg border border-red-900 p-3 text-sm text-red-200">{messages[queryError] || "Something went wrong."}</p>}
        {error && <p className="mt-6 text-red-300">Unable to load applications.</p>}
        {!error && !applications?.length && <p className="mt-6 text-zinc-500">No artist applications yet.</p>}
        <div className="mt-6 grid gap-4">
          {applications?.map((application) => (
            <section key={application.id} className="rounded-xl border border-zinc-800 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-xl font-semibold">{application.artist_name}</h2><p className="mt-1 text-sm text-zinc-400">{application.email}</p><p className="mt-1 text-[10px] text-zinc-600">{application.user_id ? "Linked to a registered TMD member account" : "Legacy application · no member account linked"}</p></div>
                <span className="rounded-full border border-zinc-700 px-3 py-1 text-xs uppercase tracking-wider text-zinc-300">{application.status}</span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm text-zinc-300">{application.bio || "No bio provided."}</p>
              {application.links !== null && application.links !== undefined ? <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs text-zinc-500">{JSON.stringify(application.links, null, 2)}</pre> : null}
              <p className="mt-3 text-xs text-zinc-500">Submitted {new Date(application.created_at).toLocaleDateString()}</p>
              {application.status === "pending" && <form action={updateApplication} className="mt-5 flex gap-3">
                <input type="hidden" name="id" value={application.id} />
                <button name="status" value="approved" type="submit" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">Approve & activate verified artist profile</button>
                <button name="status" value="rejected" type="submit" className="rounded-lg border border-zinc-700 px-4 py-2 text-sm hover:border-white">Reject</button>
              </form>}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
