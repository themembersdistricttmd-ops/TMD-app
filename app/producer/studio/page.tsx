import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import VerifiedBadge from "@/components/VerifiedBadge";

export const dynamic = "force-dynamic";

const money = (cents: number | null) => cents == null ? "Not set" : new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);

export default async function ProducerStudioPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join?mode=login&next=/producer/studio");

  // If this approved producer profile was pre-created before the account was linked,
  // safely claim it using the authenticated email recorded by Supabase Auth.
  await db.rpc("claim_tmd_producer_access");
  const { data: producer } = await db.from("producer_profiles")
    .select("id,producer_name,role,title,is_verified,status")
    .eq("user_id", user.id).eq("status","active").maybeSingle();
  if (!producer) redirect("/profile?access=producer-only");

  const { data: beats, error } = await db.from("producer_beats")
    .select("id,title,genre,bpm,status,nonexclusive_price_cents,exclusive_price_cents,created_at")
    .eq("producer_id",producer.id).order("created_at",{ascending:false});

  const published = (beats||[]).filter(beat=>beat.status==="published").length;
  const drafts = (beats||[]).filter(beat=>beat.status==="draft"||beat.status==="review").length;

  return <main className="tmd-app-shell min-h-screen px-5 pb-28 pt-8 text-white sm:px-8">
    <div className="mx-auto max-w-5xl">
      <Link href="/producers/vonnysinatra" className="text-sm text-zinc-400 hover:text-white">← Public producer profile</Link>
      <header className="mt-8">
        <p className="text-[10px] font-black tracking-[.3em] text-red-200">THE MEMBERS DISTRICT · PRODUCER ACCESS</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><h1 className="text-3xl font-black sm:text-4xl">{producer.producer_name} Studio</h1>{producer.is_verified&&<VerifiedBadge className="h-6 w-6" label="Official TMD Executive Producer"/>}</div>
        <p className="mt-2 text-sm text-zinc-400">{producer.title}. Your production workspace inside TMD.</p>
      </header>
      <section className="mt-7 grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-red-300/20 bg-red-300/[.05] p-5"><p className="text-[10px] font-bold tracking-wider text-red-200">PUBLISHED BEATS</p><p className="mt-2 text-3xl font-black">{published}</p></article>
        <article className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[10px] font-bold tracking-wider text-zinc-500">DRAFTS / REVIEW</p><p className="mt-2 text-3xl font-black">{drafts}</p></article>
        <article className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[10px] font-bold tracking-wider text-zinc-500">CATALOG TOTAL</p><p className="mt-2 text-3xl font-black">{beats?.length ?? 0}</p></article>
      </section>
      <section className="mt-8 rounded-2xl border border-red-300/20 bg-[#101010] p-5 sm:p-7">
        <p className="text-[10px] font-black tracking-[.25em] text-red-200">YOUR PRODUCER BUSINESS</p>
        <h2 className="mt-2 text-xl font-black">Your music. Your catalog. Your ownership.</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">This is your TMD workspace for building a production catalog. TMD is preparing beat upload, licensing checkout, sales reporting and payout tools. No external beat-store subscription is required for your TMD profile.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 p-4"><h3 className="font-bold">Beat catalog</h3><p className="mt-1 text-xs leading-5 text-zinc-500">Manage drafts, published instrumentals, artwork, previews and license details.</p></div>
          <div className="rounded-xl border border-white/10 p-4"><h3 className="font-bold">Sales & compensation</h3><p className="mt-1 text-xs leading-5 text-zinc-500">Track purchases, producer earnings, TMD's agreed share and payout history when checkout is activated.</p></div>
        </div>
      </section>
      <section className="mt-8">
        <div className="flex items-end justify-between"><div><p className="text-[10px] font-black tracking-[.25em] text-red-200">YOUR CATALOG</p><h2 className="mt-2 text-xl font-black">Beats & instrumentals</h2></div><span className="text-xs text-zinc-500">{beats?.length ?? 0} total</span></div>
        {error ? <p className="mt-4 rounded-xl border border-amber-300/20 p-4 text-sm text-amber-100">The producer catalog database update is not active yet.</p> : !beats?.length ? <p className="mt-4 rounded-xl border border-white/10 p-5 text-sm text-zinc-500">Your first beats will appear here once TMD's secure upload and publishing tools are enabled.</p> :
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{beats.map(beat=><article key={beat.id} className="rounded-xl border border-white/10 bg-[#101010] p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{beat.title}</h3><p className="mt-1 text-xs text-zinc-500">{[beat.genre,beat.bpm?beat.bpm+" BPM":null].filter(Boolean).join(" · ")}</p></div><span className="rounded-full border border-white/10 px-2 py-1 text-[9px] uppercase text-zinc-400">{beat.status}</span></div><div className="mt-3 flex gap-4 text-xs text-zinc-400"><span>Lease: {money(beat.nonexclusive_price_cents)}</span><span>Exclusive: {money(beat.exclusive_price_cents)}</span></div></article>)}</div>}
      </section>
      <p className="mt-8 text-[11px] leading-5 text-zinc-600">Verified producer access is granted by TMD administration. The blue badge recognizes the official role; it does not grant CEO-level administration or alter ownership of existing recordings.</p>
    </div>
  </main>;
}
