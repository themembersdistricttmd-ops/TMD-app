import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import VerifiedBadge from "@/components/VerifiedBadge";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export default async function ProducerProfilePage({ params }: Props) {
  const { slug } = await params;
  const db = await createClient();
  const { data: producer } = await db.from("producer_profiles")
    .select("id,slug,producer_name,role,title,bio,photo_url,cover_url,is_verified")
    .eq("slug", slug).eq("status", "active").maybeSingle();
  if (!producer) notFound();

  const { data: beats } = await db.from("producer_beats")
    .select("id,title,description,genre,bpm,musical_key,preview_url,artwork_url,nonexclusive_price_cents,exclusive_price_cents")
    .eq("producer_id", producer.id).eq("status", "published")
    .order("created_at", { ascending: false });

  return <main className="tmd-app-shell min-h-screen px-5 pb-28 pt-8 text-white sm:px-8">
    <div className="mx-auto max-w-5xl">
      <Link href="/explore" className="text-sm text-zinc-400 hover:text-white">← Back to Explore</Link>
      <section className="mt-6 overflow-hidden rounded-[28px] border border-red-300/20 bg-[radial-gradient(ellipse_at_80%_0%,rgba(220,38,38,.2),transparent_48%),linear-gradient(145deg,#1b1010,#080808_70%)]">
        <div className="relative min-h-44 overflow-hidden bg-[#111] sm:min-h-60">
          {producer.cover_url && <img src={producer.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60"/>}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-black/20 to-transparent"/>
          <div className="absolute bottom-5 left-5 flex items-end gap-4 sm:left-8">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#171717] text-2xl font-black sm:h-24 sm:w-24">
              {producer.photo_url ? <img src={producer.photo_url} alt={producer.producer_name} className="h-full w-full object-cover"/> : "VS"}
            </div>
            <div className="pb-1">
              <p className="text-[9px] font-black tracking-[.25em] text-red-200">TMD EXECUTIVE PRODUCER</p>
              <div className="mt-1 flex flex-wrap items-center gap-2"><h1 className="text-3xl font-black sm:text-4xl">{producer.producer_name}</h1>{producer.is_verified && <VerifiedBadge className="h-6 w-6" label="Official TMD Executive Producer"/>}</div>
            </div>
          </div>
        </div>
        <div className="p-5 sm:p-8">
          <h2 className="text-lg font-bold">{producer.title}</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-zinc-300">{producer.bio || "The creative force behind the sound of The Members District."}</p>
          <div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full border border-red-300/25 px-3 py-1.5 text-[10px] font-bold tracking-wider text-red-100">OFFICIAL TMD PRODUCER</span><span className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] text-zinc-400">THE SOUND BEHIND TMD</span></div>
        </div>
      </section>
      <section className="mt-9">
        <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.28em] text-red-200">PRODUCTION CATALOG</p><h2 className="mt-2 text-2xl font-black">Beats & instrumentals</h2></div><span className="text-xs text-zinc-500">{beats?.length ?? 0} published</span></div>
        {!beats?.length ? <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.025] p-6"><p className="font-semibold">The catalog is being built.</p><p className="mt-2 text-sm leading-6 text-zinc-500">VonnySinatra's beats and production releases will appear here as they are published through TMD.</p></div> :
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{beats.map(beat=><article key={beat.id} className="rounded-2xl border border-white/10 bg-[#101010] p-4">
            <div className="flex items-center gap-3">{beat.artwork_url ? <img src={beat.artwork_url} alt="" className="h-16 w-16 rounded-xl object-cover"/> : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-[#1c1111] text-xl">♫</div>}
              <div className="min-w-0"><h3 className="truncate font-bold">{beat.title}</h3><p className="mt-1 text-xs text-zinc-500">{[beat.genre,beat.bpm ? beat.bpm+" BPM" : null,beat.musical_key].filter(Boolean).join(" · ")}</p></div>
            </div>
            {beat.description && <p className="mt-3 text-sm leading-5 text-zinc-400">{beat.description}</p>}
            {beat.preview_url && <audio controls preload="none" src={beat.preview_url} className="mt-4 w-full"/>}
            <p className="mt-3 text-[10px] text-zinc-500">Licensing and purchase options will be shown once TMD's checkout is activated.</p>
          </article>)}</div>}
      </section>
    </div>
  </main>;
}
