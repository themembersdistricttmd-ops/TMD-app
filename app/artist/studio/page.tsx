import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ArtistSubmissionForm from "./submission-form";

export const dynamic = "force-dynamic";

export default async function ArtistStudioPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join");
  const { data: artist } = await db.from("artist_profiles").select("id,stage_name,status").eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!artist) redirect("/?access=artist-only");

  const { data: submissions } = await db.from("submissions").select("id,title,submission_type,status,created_at,beat_license_confirmed").eq("artist_id", artist.id).order("created_at", { ascending: false });

  return <main className="min-h-screen bg-[#050a12] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-4xl">
    <a href="/profile" className="text-sm text-zinc-400 hover:text-white">← Back to TMD</a>
    <p className="mt-8 text-[10px] font-black tracking-[.32em] text-sky-300">THE MEMBERS DISTRICT · ARTIST ACCESS</p>
    <h1 className="mt-2 text-3xl font-black sm:text-4xl">Artist Studio</h1>
    <p className="mt-2 text-sm text-zinc-400">Welcome, {artist.stage_name}. Submit music and visuals directly to TMD for review.</p>
    <div className="mt-7 rounded-2xl border border-sky-300/20 bg-sky-300/[.06] p-5"><p className="text-sm font-bold text-sky-100">Your publishing lane</p><p className="mt-2 text-sm leading-6 text-zinc-300">Uploads enter TMD review as pending submissions. Only TMD can approve and publish content to the District. Your artist access does not grant member posting or story permissions.</p></div>\n    <a href="/artist/studio/earnings" className="mt-4 inline-flex rounded-full border border-sky-300/25 px-5 py-3 text-xs font-black text-sky-100 hover:bg-sky-400/10">Open Creator Earnings →</a>
    <ArtistSubmissionForm artistId={artist.id}/>
    <section className="mt-10"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">Your submissions</h2><span className="text-xs text-zinc-500">{submissions?.length ?? 0} total</span></div>
      {!submissions?.length&&<p className="mt-4 text-sm text-zinc-500">Your submitted music and videos will appear here.</p>}
      <div className="mt-4 grid gap-3">{submissions?.map(item=><article key={item.id} className="rounded-xl border border-white/10 bg-white/[.03] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-xs uppercase tracking-wider text-zinc-500">{item.submission_type} · {new Date(item.created_at).toLocaleDateString()}</p></div><span className="rounded-full border border-sky-300/20 px-3 py-1 text-[10px] uppercase tracking-wider text-sky-200">{item.status}</span></div><p className="mt-3 text-xs text-zinc-500">Beat/license confirmation: {item.beat_license_confirmed?"Confirmed":"Not applicable / not confirmed"}</p></article>)}</div>
    </section>
  </div></main>;
}
