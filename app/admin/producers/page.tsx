import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Producer = {
  id: string; slug: string; producer_name: string; role: string; title: string;
  bio: string | null; is_verified: boolean; status: string; user_id: string | null;
  created_at: string; producer_beats: { id: string; title: string; status: string; genre: string | null; created_at: string }[] | null;
};

export default async function AdminProducersPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const { data, error } = await db.from("producer_profiles")
    .select("id,slug,producer_name,role,title,bio,is_verified,status,user_id,created_at,producer_beats(id,title,status,genre,created_at)")
    .order("created_at", { ascending: false });
  const producers = (data ?? []) as Producer[];
  const active = producers.filter((producer) => producer.status === "active").length;
  const verified = producers.filter((producer) => producer.is_verified).length;
  const linked = producers.filter((producer) => Boolean(producer.user_id)).length;
  const beats = producers.reduce((total, producer) => total + (producer.producer_beats?.length ?? 0), 0);
  const published = producers.reduce((total, producer) => total + (producer.producer_beats ?? []).filter((beat) => beat.status === "published").length, 0);

  return <main className="min-h-screen bg-[#070707] px-4 pb-16 pt-6 text-white sm:px-6 md:px-9">
    <div className="mx-auto max-w-[1200px]">
      <Link href="/admin" className="text-xs font-semibold text-zinc-500 hover:text-white">← CEO Control Room</Link>
      <header className="mt-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT · EXECUTIVE OVERSIGHT</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Producer Management<span className="text-red-500">.</span></h1><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500">Your control-room view of the producer roster, account connections, verification and beat catalog activity.</p></div>
        <span className="rounded-full border border-red-500/25 bg-red-500/[.07] px-3 py-2 text-[9px] font-extrabold tracking-[.16em] text-red-200">CEO ACCESS</span>
      </header>
      {error ? <p className="mt-6 rounded-xl border border-amber-500/25 bg-amber-500/[.06] p-4 text-sm text-amber-100">Producer records could not be loaded. Check producer table access and admin policies.</p> : <>
        <section className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[[ "TOTAL PRODUCERS", producers.length ],[ "ACTIVE", active ],[ "VERIFIED", verified ],[ "LINKED ACCOUNTS", linked ],[ "PUBLISHED BEATS", published ]].map(([label,value])=><article key={label} className="rounded-2xl border border-white/10 bg-[#101010] p-4"><p className="text-[9px] font-extrabold tracking-[.14em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black tabular-nums">{value}</p></article>)}
        </section>
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">ROSTER & CATALOG</p><h2 className="mt-1 text-xl font-black">Every producer in the District</h2></div><p className="text-[10px] text-zinc-600">{beats} total catalog records · {published} published</p></div>
          {producers.length ? <div className="space-y-4">{producers.map((producer)=><article key={producer.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-black">{producer.producer_name}</h3>{producer.is_verified&&<span className="rounded-full border border-blue-400/30 bg-blue-400/10 px-2 py-1 text-[8px] font-black tracking-wider text-blue-300">VERIFIED</span>}</div><p className="mt-1 text-xs text-zinc-500">{producer.title}</p><p className="mt-2 text-[10px] font-semibold uppercase tracking-[.12em] text-zinc-600">{producer.role.replaceAll("_"," ")} · {producer.status} · {producer.user_id ? "Account linked" : "Account not linked"}</p></div>
              <Link href={`/producers/${producer.slug}`} className="rounded-full border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-300 hover:border-red-400/50 hover:text-white">Public profile ↗</Link>
            </div>
            {producer.bio&&<p className="mt-4 max-w-3xl text-xs leading-5 text-zinc-500">{producer.bio}</p>}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[[ "CATALOG", producer.producer_beats?.length ?? 0 ],[ "PUBLISHED", (producer.producer_beats ?? []).filter((beat)=>beat.status==="published").length ],[ "DRAFT / REVIEW", (producer.producer_beats ?? []).filter((beat)=>beat.status==="draft"||beat.status==="review").length ]].map(([label,value])=><div key={label} className="rounded-xl border border-white/[.07] bg-black/25 p-3"><p className="text-[8px] font-bold tracking-[.12em] text-zinc-600">{label}</p><p className="mt-2 text-xl font-black">{value}</p></div>)}
            </div>
            {(producer.producer_beats?.length ?? 0)>0 ? <div className="mt-4 border-t border-white/[.07] pt-4"><p className="mb-2 text-[9px] font-black tracking-[.16em] text-zinc-500">BEAT ACTIVITY</p><div className="space-y-2">{producer.producer_beats!.slice(0,8).map((beat)=><div key={beat.id} className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold text-zinc-300">{beat.title}{beat.genre ? <span className="ml-2 font-normal text-zinc-600">· {beat.genre}</span> : null}</span><span className="rounded-full border border-white/10 px-2 py-1 text-[8px] uppercase tracking-wider text-zinc-500">{beat.status}</span></div>)}</div></div> : <p className="mt-4 border-t border-white/[.07] pt-4 text-xs text-zinc-600">No beats have been added to this producer catalog yet.</p>}
          </article>)}</div> : <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">No producer profiles have been created yet.</div>}
        </section>
      </>}
      <footer className="mt-10 border-t border-white/[.08] pt-5 text-[9px] font-semibold tracking-[.12em] text-zinc-700">THE MEMBERS DISTRICT · PRODUCER OPERATIONS</footer>
    </div>
  </main>;
}
