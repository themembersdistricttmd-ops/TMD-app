import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import VerifiedBadge from "@/components/VerifiedBadge";

type Props = { params: Promise<{ id: string }> };

export default async function ArtistProfilePage({ params }: Props) {
  const { id } = await params;
  const db = await createClient();
  const [{ data: artist }, { data: content }] = await Promise.all([
    db.from("artist_profiles").select("id,stage_name,bio,photo_url,created_at").eq("id", id).eq("status", "active").maybeSingle(),
    db.from("submissions").select("id,title,submission_type,file_url,created_at").eq("artist_id", id).eq("status", "approved").order("created_at", { ascending: false }),
  ]);
  if (!artist) notFound();
  const music = (content || []).filter(item => item.submission_type === "song");
  const videos = (content || []).filter(item => item.submission_type === "video");
  return (
    <main className="min-h-screen bg-transparent text-white">
      <header className="border-b border-white/10 px-5 py-5"><div className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/explore" className="text-sm text-zinc-400 hover:text-white">← Back to District</Link><span className="text-xl font-black tracking-[.25em]">TMD</span></div></header>
      <section className="mx-auto max-w-5xl px-5 py-10">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-800 via-zinc-950 to-black p-8 sm:p-12">
          {artist.photo_url && <img src={artist.photo_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25"/>}
          <div className="relative"><p className="text-[10px] tracking-[.35em] text-violet-200">TMD APPROVED ARTIST</p><div className="mt-4 flex flex-wrap items-center gap-3"><h1 className="text-4xl font-black sm:text-6xl">{artist.stage_name}</h1><VerifiedBadge className="h-7 w-7 sm:h-8 sm:w-8" label="TMD verified artist"/></div><p className="mt-5 max-w-2xl whitespace-pre-wrap leading-7 text-zinc-300">{artist.bio || "Official artist profile on The Members District."}</p><Link href="/create" className="mt-7 inline-flex rounded-full border border-sky-300/40 bg-sky-400/10 px-5 py-3 text-xs font-bold text-sky-100 hover:bg-sky-400/20">How you feeling?</Link></div>
        </div>
        <section className="mt-10"><h2 className="text-2xl font-bold">Music</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{music.map(item=><a key={item.id} href={item.file_url || "#"} target="_blank" rel="noreferrer" className="rounded-2xl border border-white/10 p-5 hover:border-white/30"><p className="text-xs text-zinc-500">♫ TMD RELEASE</p><h3 className="mt-2 font-semibold">{item.title}</h3><p className="mt-3 text-xs text-zinc-400">Listen / open ↗</p></a>)}</div>{music.length===0&&<p className="mt-3 text-sm text-zinc-500">Approved releases will appear here.</p>}</section>
        <section className="mt-10"><h2 className="text-2xl font-bold">Videos & episodes</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{videos.map(item=><a key={item.id} href={item.file_url || "#"} target="_blank" rel="noreferrer" className="rounded-2xl border border-white/10 p-5 hover:border-white/30"><p className="text-xs text-zinc-500">▶ TMD VIDEO</p><h3 className="mt-2 font-semibold">{item.title}</h3><p className="mt-3 text-xs text-zinc-400">Watch / open ↗</p></a>)}</div>{videos.length===0&&<p className="mt-3 text-sm text-zinc-500">Approved videos will appear here.</p>}</section>
      </section>
    </main>
  );
}
