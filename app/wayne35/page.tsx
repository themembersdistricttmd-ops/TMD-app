import Link from "next/link";
import VerifiedBadge from "@/components/VerifiedBadge";

export default function Wayne35ArtistPage() {
  return (
    <main className="min-h-screen bg-transparent text-white">
      <header className="border-b border-white/10 px-5 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/explore" className="text-sm text-zinc-400 hover:text-white">← Back to District</Link>
          <Link href="/" className="text-xl font-black tracking-[.25em]">TMD</Link>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-16 pt-10 sm:pt-16">
        <div className="relative overflow-hidden rounded-[2rem] border border-red-500/25 bg-[radial-gradient(ellipse_at_78%_18%,rgba(220,38,38,.24),transparent_38%),linear-gradient(135deg,#241010,#090909_68%)] p-7 sm:p-12">
          <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full border border-red-200/10 sm:h-96 sm:w-96" />
          <div className="relative">
            <p className="text-[10px] font-bold tracking-[.4em] text-red-400">TMD FEATURED ARTIST</p>
            <div className="mt-5 flex flex-wrap items-center gap-3"><h1 className="text-5xl font-black tracking-tight sm:text-7xl">WAYNE35</h1><VerifiedBadge className="h-8 w-8 sm:h-9 sm:w-9" label="Verified TMD owner · CEO & Founder"/></div>
            <p className="mt-4 text-sm font-semibold tracking-[.22em] text-zinc-300">RECORDING ARTIST · SONGWRITER · FOUNDER</p>
            <p className="mt-6 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">
              Wayne35 is an independent recording artist and the Founder &amp; CEO of The Members District. A Kansas City native who made his way to Los Angeles shortly after high school, he set out to build a career in music while creating something of his own beyond the music.
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">
              His journey as an artist has shaped his approach to business, creativity, and independence. Wayne35 brings his own perspective, sound, and story to every record—while building TMD into a platform where artists and the culture around them can grow together.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/member/wayne35__" className="rounded-full bg-red-600 px-5 py-3 text-xs font-bold text-white hover:bg-red-500">Follow Wayne35 on TMD</Link>
              <a href="https://www.instagram.com/Wayne35__/" target="_blank" rel="noreferrer" className="rounded-full border border-white/20 px-5 py-3 text-xs font-bold text-white hover:border-red-400/50">Instagram ↗</a>
              <Link href="/explore" className="rounded-full border border-white/25 px-5 py-3 text-xs font-semibold hover:bg-white/10">Explore TMD</Link>
            </div>
          </div>
        </div>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[10px] tracking-[.3em] text-red-400">THE MUSIC</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Releases &amp; visuals</h2></div>
            <span className="text-xs text-zinc-500">Wayne35 catalog</span>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-[9px] tracking-[.25em] text-zinc-500">MUSIC</p>
              <h3 className="mt-3 text-lg font-bold">Official releases</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-400">Wayne35 releases will be featured here as the official catalog is added to TMD.</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-[9px] tracking-[.25em] text-zinc-500">VIDEO</p>
              <h3 className="mt-3 text-lg font-bold">Music videos &amp; episodes</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-400">Official visuals and On the Pavement with Wayne35 will have a home here.</p>
            </article>
          </div>
        </section>

        <section className="mt-10 overflow-hidden rounded-[1.75rem] border border-red-500/25 bg-[#090909] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] font-bold tracking-[.3em] text-red-400">WAYNE35 · NEXT CHAPTER</p>
            <span className="inline-flex rounded-full border border-red-500/30 bg-red-500/[.06] px-3 py-1.5 text-[9px] font-bold tracking-[.2em] text-red-100">IN THE WORKS</span>
          </div>
          <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">BigSHITTY🌍</h2>
          <p className="mt-2 text-xs font-bold tracking-[.2em] text-red-400">THE UPCOMING WAYNE35 ALBUM</p>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-300">
            The next Wayne35 album is in the works. This page will grow with the project—tracklist, previews, credits, and release information will be added as they are ready to share.
          </p>
          <p className="mt-5 text-[10px] font-semibold tracking-[.22em] text-zinc-500">MORE DETAILS COMING AS THE PROJECT TAKES SHAPE</p>
        </section>
        <section className="mt-10 rounded-2xl border border-red-500/25 bg-[radial-gradient(ellipse_at_90%_0%,rgba(220,38,38,.16),transparent_42%),linear-gradient(135deg,#16090b,#070707_72%)] p-6 sm:p-8">
          <p className="text-[10px] tracking-[.3em] text-red-400">WHAT'S NEXT</p>
          <h2 className="mt-3 text-2xl font-bold">Upcoming projects</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">New Wayne35 projects and release announcements will be posted here. Check back for official titles, artwork, previews, and release dates.</p>
          <span className="mt-5 inline-flex rounded-full border border-red-500/25 px-4 py-2 text-[10px] font-semibold tracking-[.18em] text-red-100">UPDATES COMING SOON</span>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-white/10 p-6">
            <p className="text-[9px] tracking-[.25em] text-zinc-500">BEHIND THE MOVEMENT</p>
            <h2 className="mt-3 text-xl font-bold">On the Pavement with Wayne35</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Conversations, studio moments, and the work behind building the movement.</p>
          </article>
          <article className="rounded-2xl border border-white/10 p-6">
            <p className="text-[9px] tracking-[.25em] text-zinc-500">BUILT INDEPENDENTLY</p>
            <h2 className="mt-3 text-xl font-bold">The Members District</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Wayne35 is the artist. TMD is the platform and movement he founded. Beats By Azim remains a separate production identity.</p>
            <Link href="/founder" className="mt-4 inline-flex text-xs font-semibold text-red-400 hover:text-white">Meet the founder ↗</Link>
          </article>
        </section>
      </section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-[10px] tracking-[.3em] text-zinc-600">WAYNE35 · THE MEMBERS DISTRICT</footer>
    </main>
  );
}
