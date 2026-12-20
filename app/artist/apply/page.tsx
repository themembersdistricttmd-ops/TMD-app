import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function submitArtistApplication(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join?mode=login&next=/artist/apply");

  const accountEmail = user.email?.trim().toLowerCase();
  if (!accountEmail) redirect("/artist/apply?error=email");

  const artistName = String(formData.get("artist_name") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const website = String(formData.get("website") || "").trim();
  const instagram = String(formData.get("instagram") || "").trim();
  const musicLink = String(formData.get("music_link") || "").trim();

  if (artistName.length < 2 || artistName.length > 80) redirect("/artist/apply?error=name");
  if (bio.length > 1000) redirect("/artist/apply?error=bio");
  for (const value of [website, instagram, musicLink]) {
    if (value && value.length > 300) redirect("/artist/apply?error=link");
  }

  const { data: existing } = await db.from("artist_applications")
    .select("id,status").eq("user_id", user.id)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();

  if (existing?.status === "approved") redirect("/artist/apply?state=approved");

  const applicationData = {
    user_id: user.id,
    artist_name: artistName,
    email: accountEmail,
    bio,
    links: { website, instagram, music: musicLink },
    status: "pending",
  };

  const { error } = existing
    ? await db.from("artist_applications").update(applicationData).eq("id", existing.id).eq("user_id", user.id)
    : await db.from("artist_applications").insert(applicationData);
  if (error) {
    if (error.code === "23505") redirect("/artist/apply?state=pending");
    redirect("/artist/apply?error=submit");
  }

  revalidatePath("/admin/applications");
  redirect("/artist/apply?state=submitted");
}

export default async function ArtistApplicationPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; error?: string }>;
}) {
  const params = await searchParams;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join?mode=login&next=/artist/apply");

  const [{ data: artist }, { data: application }] = await Promise.all([
    db.from("artist_profiles").select("id,stage_name,status")
      .eq("user_id", user.id).eq("status", "active").maybeSingle(),
    db.from("artist_applications").select("artist_name,status,created_at,bio,links")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  if (artist) redirect("/artist/studio");

  const state = params.state || application?.status || "";
  const applicationLinks = (application?.links ?? {}) as { website?: string; instagram?: string; music?: string };
  const messages: Record<string, string> = {
    email: "Your TMD account needs a confirmed email address before you can apply.",
    name: "Enter an artist name between 2 and 80 characters.",
    bio: "Keep your artist bio to 1,000 characters or fewer.",
    link: "One of your links is too long. Please shorten it.",
    submit: "We couldn't submit your application. Please try again.",
  };

  return (
    <main className="min-h-screen bg-[#090909] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-2xl">
        <Link href="/profile" className="text-sm text-zinc-400 transition hover:text-white">← Back to your profile</Link>
        <section className="relative mt-7 overflow-hidden rounded-[30px] border border-red-300/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(220, 38, 38,.2),transparent_45%),linear-gradient(145deg,#241010,#090909_72%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,.45)] sm:p-9">
          <p className="text-[10px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT · ARTIST INTAKE</p>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Bring your work to the District.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-300">Artist access begins with a member application. TMD reviews every application before an artist profile is activated. Applying does not automatically grant publishing access or a verification badge.</p>
        </section>

        {params.error && <p role="alert" className="mt-5 rounded-2xl border border-red-300/20 bg-red-300/10 p-4 text-sm text-red-100">{messages[params.error] || "Something went wrong."}</p>}

        {(state === "pending" || state === "submitted") && (
          <section className="mt-5 rounded-[26px] border border-red-300/20 bg-red-300/[.06] p-6">
            <p className="text-[10px] font-black tracking-[.25em] text-red-200">APPLICATION RECEIVED</p>
            <h2 className="mt-2 text-2xl font-black">Under TMD review.</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-300">Your application for {application?.artist_name || "artist access"} is pending. You can keep using your free member account while TMD reviews it. Artist tools unlock only after approval.</p>
            <span className="mt-4 inline-flex rounded-full border border-red-200/20 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-red-100">Pending review</span>
          </section>
        )}

        {state === "approved" && (
          <section className="mt-5 rounded-[26px] border border-red-300/20 bg-red-300/[.06] p-6">
            <p className="text-[10px] font-black tracking-[.25em] text-red-200">TMD ARTIST ACCESS APPROVED</p>
            <h2 className="mt-2 text-2xl font-black">Welcome to the roster.</h2>
            <p className="mt-2 text-sm text-zinc-300">Your artist profile is active and your Artist Studio is ready.</p>
            <Link href="/artist/studio" className="mt-5 inline-flex rounded-full bg-red-300 px-5 py-3 text-sm font-black text-[#050505]">Open Artist Studio →</Link>
          </section>
        )}

        {state !== "approved" && (
          <form id="artist-application-form" action={submitArtistApplication} className="mt-5 space-y-5 rounded-[26px] border border-white/10 bg-white/[.035] p-6 pb-8 sm:p-8">
            {state === "rejected" && <p className="rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-xs text-red-100">Your previous application was not approved. You may submit an updated application for review.</p>}
            <div><h2 className="text-xl font-black">{state === "pending" || state === "submitted" ? "Your artist application" : "Artist application"}</h2><p className="mt-1 text-xs text-zinc-500">Submitting as {user.email}</p></div>
            <label className="block text-xs font-bold text-zinc-300">Official artist / stage name<input name="artist_name" required minLength={2} maxLength={80} defaultValue={application?.artist_name || ""} placeholder="Your artist name" className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-red-300/60"/></label>
            <label className="block text-xs font-bold text-zinc-300">Artist bio<textarea name="bio" rows={5} maxLength={1000} defaultValue={application?.bio || ""} placeholder="Tell TMD about your sound, story and creative direction…" className="mt-2 w-full resize-y rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm leading-6 text-white outline-none transition placeholder:text-zinc-600 focus:border-red-300/60"/></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-zinc-300">Website / EPK<input name="website" type="url" maxLength={300} defaultValue={applicationLinks.website || ""} placeholder="https://" className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-red-300/60"/></label>
              <label className="block text-xs font-bold text-zinc-300">Instagram<input name="instagram" maxLength={300} defaultValue={applicationLinks.instagram || ""} placeholder="@yourartistpage or link" className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-red-300/60"/></label>
            </div>
            <label className="block text-xs font-bold text-zinc-300">Music / video link<input name="music_link" type="url" maxLength={300} defaultValue={applicationLinks.music || ""} placeholder="Link to your work" className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-red-300/60"/></label>
            <div className="rounded-2xl border border-red-300/15 bg-red-300/[.05] p-4"><p className="text-xs font-bold text-red-100">What happens next?</p><ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-5 text-zinc-400"><li>Your application appears in the TMD owner review queue.</li><li>You decide whether to approve or reject it.</li><li>Approval creates the artist profile and connects it to this member account.</li><li>Approved artists receive Artist Studio access. Music and video submissions still require TMD review before publishing.</li></ol></div>
            <button type="submit" className="w-full rounded-2xl bg-gradient-to-r from-red-300 to-red-500 px-5 py-4 text-sm font-black text-[#050505] shadow-[0_10px_30px_rgba(220, 38, 38,.18)] transition hover:brightness-110">{state === "pending" || state === "submitted" ? "Update application" : "Submit artist application"}</button>
          </form>
        )}
      </div>
      {state !== "approved" && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-[100000] mx-auto max-w-2xl">
          <button
            type="submit"
            form="artist-application-form"
            className="pointer-events-auto w-full rounded-2xl border border-red-300/30 bg-[#b91c2b] px-5 py-4 text-sm font-black text-white shadow-[0_12px_36px_rgba(0,0,0,.7)]"
          >
            Submit Application
          </button>
        </div>
      )}
    </main>
  );
}
