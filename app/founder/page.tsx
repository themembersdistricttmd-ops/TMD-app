import Link from "next/link";

export default function FounderPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-transparent text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_8%,rgba(139,92,246,.20),transparent_34%),radial-gradient(ellipse_at_0%,rgba(255,255,255,.045),transparent_35%)]" />
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between border-b border-white/10 px-5 py-6 sm:px-8">
        <Link href="/" className="text-2xl font-black tracking-[.3em]">TMD<span className="text-violet-300">.</span></Link>
        <nav className="flex items-center gap-5 text-xs font-semibold text-zinc-300 sm:gap-8">
          <Link href="/explore" className="transition hover:text-violet-200">Explore</Link>
          <Link href="/apply" className="rounded-full border border-violet-200/50 px-4 py-2.5 text-violet-100 transition hover:bg-violet-200 hover:text-black">Join the District ↗</Link>
        </nav>
      </header>

      <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[.35em] text-violet-200">
          <span className="h-px w-10 bg-violet-300" /> Leadership
        </div>
        <div className="mt-7 grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.35em] text-zinc-500">The Members District</p>
            <h1 className="mt-5 text-6xl font-black uppercase leading-[.84] tracking-[-.075em] sm:text-8xl lg:text-[7.5rem]">
              A vision.<br /><span className="text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,.65)]">Built</span> with<br /><span className="text-violet-200">purpose.</span>
            </h1>
          </div>
          <div className="max-w-md pb-2 lg:justify-self-end">
            <p className="text-lg leading-8 text-zinc-300 sm:text-xl">Creating a platform where artists, fans, and the culture around them have room to connect, move, and grow.</p>
          </div>
        </div>

        <div className="mt-14 grid gap-5 lg:grid-cols-[.72fr_1.28fr]">
          <aside className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-[2rem] border border-violet-200/20 bg-[linear-gradient(145deg,rgba(168,85,247,.20),rgba(25,25,25,.94)_48%,#101010)] p-7 sm:p-9">
            <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-violet-100/10" />
            <div className="absolute -right-2 -top-2 h-44 w-44 rounded-full border border-violet-100/10" />
            <div className="relative">
              <p className="text-[10px] font-bold uppercase tracking-[.35em] text-violet-200">Founder & Chief Executive Officer</p>
              <h2 className="mt-5 text-5xl font-black tracking-[-.05em] sm:text-6xl">WAYNE35<span className="text-violet-200">.</span></h2>
              <p className="mt-2 text-xs font-bold uppercase tracking-[.3em] text-zinc-400">The Members District</p>
              <div className="mt-8 h-px w-12 bg-violet-200" />
            </div>
            <div className="relative mt-10">
              <p className="text-sm leading-7 text-zinc-300">Independent by nature. Focused on building something with lasting value for the culture.</p>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[.3em] text-violet-200">Founder’s perspective</p>
            </div>
          </aside>

          <article className="rounded-[2rem] border border-white/10 bg-white/[.035] p-7 sm:p-10 lg:p-12">
            <p className="text-[10px] font-bold uppercase tracking-[.35em] text-violet-200">The person behind TMD</p>
            <h2 className="mt-5 max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">Built from experience. Driven by possibility.</h2>
            <p className="mt-7 text-base leading-8 text-zinc-300">
              Wayne35 is an artist and self-taught music producer whose path has always been about creating independently and taking an idea further. After moving from Kansas City to Los Angeles shortly after high school, he studied music at the Los Angeles Film School before choosing a different route: learning by doing, developing his sound, and building his skills on his own terms.
            </p>
            <p className="mt-5 text-base leading-8 text-zinc-400">
              Music gave him a hands-on understanding of what independent artists face—the work behind a release, the need for real opportunities, and the importance of having control over what you build. TMD grew from that perspective. It is the next step: turning an independent mindset into a shared platform with space for artists, fans, and the people who help move culture forward.
            </p>
          </article>
        </div>

        <div className="mt-20">
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-bold uppercase tracking-[.35em] text-violet-200">What shaped the vision</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="border-l border-violet-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">01 / The craft</p>
              <h3 className="mt-3 text-2xl font-black">Music</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Creating, producing, refining a sound, and understanding the work that happens behind the scenes.</p>
            </div>
            <div className="border-l border-violet-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">02 / The approach</p>
              <h3 className="mt-3 text-2xl font-black">Independence</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Learning beyond the classroom, building through experience, and finding ways to make the vision real.</p>
            </div>
            <div className="border-l border-violet-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">03 / The next chapter</p>
              <h3 className="mt-3 text-2xl font-black">TMD</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Building a district that connects talent, community, opportunities, and culture in one place.</p>
            </div>
          </div>
        </div>

        <section className="relative mt-20 overflow-hidden rounded-[2rem] border border-violet-200/20 bg-[radial-gradient(ellipse_at_90%_0%,rgba(220, 38, 38,.20),transparent_45%),linear-gradient(120deg,#10162b,#070b18_65%)] p-8 sm:p-12 lg:p-16">
          <p className="text-[10px] font-bold uppercase tracking-[.35em] text-violet-200">The vision</p>
          <h2 className="mt-5 max-w-4xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">More than music.<br /><span className="text-violet-200">A place to belong.</span></h2>
          <p className="mt-7 max-w-3xl text-base leading-8 text-zinc-300">
            The Members District is being built as a home for artists and the people who support them. A place to discover music, follow creative journeys, find events and drops, and stay connected to the culture as it moves. The goal is simple: give the community more than a feed to scroll—give it a district to be part of.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/explore" className="rounded-full bg-violet-200 px-7 py-3.5 text-sm font-black text-black transition hover:bg-white">Explore the District ↗</Link>
            <Link href="/apply" className="rounded-full border border-white/20 px-7 py-3.5 text-sm font-bold text-white transition hover:border-violet-200 hover:text-violet-100">Artist applications</Link>
          </div>
        </section>
      </section>

      <footer className="relative border-t border-white/10 px-5 py-9 text-center">
        <p className="text-sm font-black tracking-[.35em]">TMD<span className="text-violet-300">.</span></p>
        <p className="mt-2 text-[9px] uppercase tracking-[.35em] text-zinc-600">Wayne35 · Founder & CEO · The Members District</p>
      </footer>
    </main>
  );
}