export const dynamic = "force-dynamic";

import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function updateSubmission(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["approved", "rejected"].includes(status)) redirect("/admin/submissions");

  const { data, error } = await db.from("submissions")
    .update({ status })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error || !data) redirect("/admin/submissions?error=update");

  revalidatePath("/admin/submissions");
  revalidatePath("/admin/operations");
  revalidatePath("/music");
  redirect("/admin/submissions?updated=1");
}

async function deleteSubmission(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  const id = String(formData.get("id") || "");
  if (!id) redirect("/admin/submissions?error=delete");

  const { data: item, error: readError } = await db.from("submissions")
    .select("id,file_url,cover_art_path")
    .eq("id", id)
    .maybeSingle();
  if (readError || !item) redirect("/admin/submissions?error=delete");

  const paths = [item.file_url, item.cover_art_path].filter((path): path is string => Boolean(path));
  if (paths.length) {
    const { error: storageError } = await db.storage.from("tmd-artist-submissions").remove(paths);
    if (storageError) redirect("/admin/submissions?error=delete-files");
  }

  const { data: deleted, error: deleteError } = await db.from("submissions")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) redirect("/admin/submissions?error=delete");

  revalidatePath("/admin/submissions");
  revalidatePath("/admin/operations");
  revalidatePath("/music");
  redirect("/admin/submissions?deleted=1");
}

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string; deleted?: string }>;
}) {
  await requireTmdAdmin();
  const params = await searchParams;
  const db = await createClient();
  const [{ data: submissions, error }, { data: artists }] = await Promise.all([
    db.from("submissions")
      .select("id,title,submission_type,artist_id,file_url,cover_art_path,status,created_at,beat_license_confirmed")
      .order("created_at", { ascending: false }),
    db.from("artist_profiles").select("id,stage_name"),
  ]);

  const artistNames = new Map((artists || []).map((artist) => [artist.id, artist.stage_name]));
  const submissionsWithMedia = await Promise.all((submissions || []).map(async (item) => {
    const [{ data: media }, { data: artwork }] = await Promise.all([
      item.file_url ? db.storage.from("tmd-artist-submissions").createSignedUrl(item.file_url, 60 * 30) : Promise.resolve({ data: null }),
      item.cover_art_path ? db.storage.from("tmd-artist-submissions").createSignedUrl(item.cover_art_path, 60 * 30) : Promise.resolve({ data: null }),
    ]);
    return {
      ...item,
      signed_file_url: media?.signedUrl || null,
      signed_cover_art_url: artwork?.signedUrl || null,
      artist_name: artistNames.get(item.artist_id) || "TMD Artist",
    };
  }));

  return (
    <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/operations" className="text-xs text-zinc-500 hover:text-white">← Back to Command Center</Link>
        <p className="mt-7 text-[9px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT · A&R OPERATIONS</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Music & Video Review</h1>
        <p className="mt-2 text-sm text-zinc-400">Listen to the actual submitted track or watch the video, then approve or reject it for the official catalog.</p>

        {params.deleted && <p role="status" className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[.07] p-3 text-sm text-emerald-100">Release removed from TMD Music and its uploaded audio and cover art were deleted.</p>}
        {params.updated && <p role="status" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">Submission review decision saved.</p>}
        {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">{params.error === "delete-files" ? "The uploaded audio or artwork could not be removed, so the release was left in place." : "The requested music action could not be completed. Refresh and try again."}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">The submission queue could not load: {error.message}</p>}

        {!error && !submissionsWithMedia.length && <section className="mt-7 rounded-2xl border border-dashed border-white/15 bg-white/[.02] p-8 text-center"><h2 className="font-bold">No submissions yet</h2><p className="mt-2 text-sm text-zinc-500">When an approved artist submits music or video, it will appear here for review.</p></section>}

        <div className="mt-6 grid gap-4">
          {submissionsWithMedia.map((item) => (
            <article key={item.id} className="rounded-2xl border border-white/10 bg-[#111] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-[9px] font-black tracking-[.18em] text-red-300">{item.artist_name}</p><h2 className="mt-1 text-xl font-black">{item.title}</h2><p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-500">{item.submission_type} · submitted {new Date(item.created_at).toLocaleDateString()}</p></div>
                <span className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">{item.status}</span>
              </div>

              {item.signed_cover_art_url && <div className="mt-5 flex items-center gap-4 rounded-xl border border-white/10 bg-black/40 p-3"><img src={item.signed_cover_art_url} alt="Submitted cover art" className="h-24 w-24 rounded-lg object-cover"/><div><p className="text-[9px] font-black tracking-[.18em] text-red-200">RELEASE COVER ART</p><p className="mt-1 text-xs text-zinc-400">Artist-supplied artwork</p></div></div>}
              {item.signed_file_url && item.submission_type === "song" && <div className="mt-5 rounded-xl border border-white/10 bg-black/40 p-4"><p className="mb-3 text-[9px] font-black tracking-[.18em] text-zinc-500">TRACK PREVIEW</p><audio src={item.signed_file_url} controls preload="metadata" className="w-full"/></div>}
              {item.signed_file_url && item.submission_type === "video" && <video src={item.signed_file_url} controls playsInline preload="metadata" className="mt-5 max-h-[520px] w-full rounded-xl bg-black"/>}
              {!item.signed_file_url && <p className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[.05] p-3 text-xs text-amber-100">The private media file could not be opened. Check storage permissions before approving.</p>}

              <p className="mt-4 text-xs text-zinc-500">Beat/license confirmation: {item.beat_license_confirmed ? "Confirmed" : "Not confirmed / not applicable"}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {item.status === "pending" && <form action={updateSubmission} className="flex flex-wrap gap-3">
                  <input type="hidden" name="id" value={item.id}/>
                  <button type="submit" name="status" value="approved" disabled={!item.signed_file_url} className="rounded-xl bg-red-300 px-5 py-3 text-xs font-black text-black disabled:cursor-not-allowed disabled:opacity-40">Approve & publish</button>
                  <button type="submit" name="status" value="rejected" className="rounded-xl border border-white/15 px-5 py-3 text-xs font-bold text-zinc-200 hover:border-red-300/50 hover:text-white">Reject submission</button>
                </form>}
                <form action={deleteSubmission} onSubmit={(event) => { if (!window.confirm("Permanently delete this release and its uploaded audio and cover art? This also removes it from public TMD Music.")) event.preventDefault(); }} className="flex">
                  <input type="hidden" name="id" value={item.id}/>
                  <button type="submit" className="rounded-xl border border-red-400/30 px-5 py-3 text-xs font-bold text-red-200 hover:border-red-300 hover:bg-red-300/10">Delete release</button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
