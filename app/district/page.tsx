import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DistrictPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/join?next=/district");

  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-8 text-white">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <Link href="/" className="text-sm font-bold text-zinc-300">← TMD Home</Link>
          <span className="rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1.5 text-[9px] font-black tracking-[.2em] text-sky-200">THE MEMBERS DISTRICT</span>
        </header>
        <section className="relative mt-8 overflow-hidden rounded-[30px] border border-sky-300/20 bg-[radial-gradient(ellipse_at_85%_10%,rgba(22,140,255,.22),transparent_42%),linear-gradient(135deg,#0b1b30,#050a12_72%)] px-6 py-10 sm:px-10 sm:py-14">
          <p className="text-[10px] font-black tracking-[.38em] text-sky-300">WELCOME INSIDE</p>
          <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-6xl">YOUR DISTRICT.<br/><span className="text-sky-300">YOUR ACCESS.</span></h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-zinc-300">This is the exclusive District experience: a home for special drops, early access, opportunities, events, and connections belonging to The Members District.</p>
          <p className="mt-5 text-xs text-sky-100/70">Signed in as {user.email}</p>
        </section>
        <section className="mt-9">
          <p className="text-[10px] font-black tracking-[.32em] text-sky-300/80">INSIDE YOUR DISTRICT</p>
          <h2 className="mt-2 text-2xl font-black sm:text-3xl">Access that means something.</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <article className="rounded-[24px] border border-sky-300/15 bg-[#091321]/90 p-6"><p className="text-2xl text-sky-200">✦</p><h3 className="mt-4 text-xl font-black">Exclusive drops</h3><p className="mt-2 text-sm leading-6 text-zinc-400">First access to selected music, creative releases, merchandise, and announcements reserved for The Members District.</p></article>
            <article className="rounded-[24px] border border-sky-300/15 bg-[#091321]/90 p-6"><p className="text-2xl text-sky-200">⌁</p><h3 className="mt-4 text-xl font-black">Real opportunities</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Discover calls for collaborators, creators, event participation, and culture-building projects.</p></article>
            <article className="rounded-[24px] border border-sky-300/15 bg-[#091321]/90 p-6"><p className="text-2xl text-sky-200">◎</p><h3 className="mt-4 text-xl font-black">Events & experiences</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Get access to pop-ups, showcases, live experiences, and District gatherings.</p></article>
            <article className="rounded-[24px] border border-sky-300/15 bg-[#091321]/90 p-6"><p className="text-2xl text-sky-200">＋</p><h3 className="mt-4 text-xl font-black">Build together</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Connect with artists, makers, and people building culture across TMD.</p></article>
          </div>
        </section>
        <section className="mt-8 rounded-[24px] border border-sky-300/20 bg-sky-400/[.045] p-6">
          <p className="text-[10px] font-black tracking-[.3em] text-sky-300">DISTRICT MEMBERSHIP</p>
          <h2 className="mt-2 text-2xl font-black">$4.99 monthly</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The planned monthly price for the exclusive District experience. Subscription checkout and access verification are not active in this beta preview yet.</p>
        </section>
        <section className="mt-8 flex flex-col justify-between gap-4 rounded-[24px] border border-sky-300/15 bg-sky-400/[.045] p-5 sm:flex-row sm:items-center sm:p-6">
          <div><p className="text-[10px] font-black tracking-[.3em] text-sky-300">KEEP EXPLORING</p><h2 className="mt-2 text-lg font-black">The District is yours to discover.</h2><p className="mt-1 text-sm text-zinc-400">Find the artists and culture shaping TMD.</p></div>
          <Link href="/explore" className="shrink-0 rounded-full bg-sky-400 px-5 py-3 text-center text-xs font-black text-[#04101c]">Explore TMD</Link>
        </section>
      </div>
    </main>
  );
}
