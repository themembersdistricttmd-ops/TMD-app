import Link from "next/link";

export default function FounderPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#070707] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_8%,rgba(202,161,93,.16),transparent_34%),radial-gradient(ellipse_at_0%_48%,rgba(255,255,255,.045),transparent_35%)]" />
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between border-b border-white/10 px-5 py-6 sm:px-8">
        <Link href="/" className="text-2xl font-black tracking-[.3em]">TMD<span className="text-amber-300">.</span></Link>
        <nav className="flex items-center gap-5 text-xs font-semibold text-zinc-300 sm:gap-8">
          <Link href="/explore" className="transition hover:text-amber-200">Explore</Link>
          <Link href="/apply" className="rounded-full border border-amber-200/50 px-4 py-2.5 text-amber-100 transition hover:bg-amber-200 hover:text-black">Join the District ↗</Link>
        </nav>
      </header>

      <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[.35em] text-amber-200">
          <span className="h-px w-10 bg-amber-300" /> The people behind the movement
        </div>
        <div className="mt-7 grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.35em] text-zinc-500">The Members District presents</p>
            <h1 className="mt-5 text-6xl font-black uppercase leading-[.84] tracking-[-.075em] sm:text-8xl lg:text-[7.5rem]">
              Built from<br /><span className="text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,.65)]">the</span> ground<br /><span className="text-amber-200">up.</span>
            </h1>
          </div>
          <div className="max-w-md pb-2 lg:justify-self-end">
            <p className="text-lg leading-8 text-zinc-300 sm:text-xl">One vision. Two cities. A movement built for the people who make culture move.</p>
            <p className="mt-5 text-xs font-bold uppercase tracking-[.28em] text-zinc-500">Kansas City, Missouri <span className="px-2 text-amber-300">→</span> Los Angeles, California</p>
          </div>
        </div>

        <div className="mt-14 grid gap-5 lg:grid-cols-[.72fr_1.28fr]">
          <aside className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-[2rem] border border-amber-200/20 bg-[linear-gradient(145deg,rgba(177,132,64,.2),rgba(25,25,25,.94)_48%,#101010)] p-7 sm:p-9">
            <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-amber-100/10" />
            <div className="absolute -right-2 -top-2 h-44 w-44 rounded-full border border-amber-100/10" />
            <div className="relative">
              <p className="text-[10px] font-bold uppercase tracking-[.35em] text-amber-200">Founder & CEO · Artist</p>
              <h2 className="mt-5 text-5xl font-black tracking-[-.05em] sm:text-6xl">WAYNE35<span className="text-amber-200">.</span></h2>
              <p className="mt-2 text-xs font-bold uppercase tracking-[.3em] text-zinc-400">Founder of The Members District</p>
              <div className="mt-8 h-px w-12 bg-amber-200" />
              <h3 className="mt-6 text-3xl font-black leading-[.95] tracking-tight">The dream<br />came first.</h3>
            </div>
            <div className="relative mt-10">
              <p className="text-sm leading-7 text-zinc-300">“Just a kid from Midtown Kansas City with dreams bigger than everything around him.”</p>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[.3em] text-amber-200">The beginning of the story</p>
            </div>
          </aside>

          <article className="rounded-[2rem] border border-white/10 bg-white/[.035] p-7 sm:p-10 lg:p-12">
            <p className="text-[10px] font-bold uppercase tracking-[.35em] text-amber-200">The backstory · Wayne35</p>
            <h2 className="mt-5 max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">From Midtown Kansas City to Los Angeles.</h2>
            <p className="mt-7 text-base leading-8 text-zinc-300">
              A Kansas City, Missouri native, Wayne35 moved to Los Angeles shortly after high school with a vision bigger than the environment he came from: to become a professional recording artist, build his own brand, and create a movement that could reach both the streets and the radio.
            </p>
            <p className="mt-5 text-base leading-8 text-zinc-400">
              Just a kid from Midtown Kansas City with ambitions beyond his surroundings, he enrolled at the Los Angeles Film School to study music. Although he eventually stepped away from school, he never stepped away from the vision. He taught himself how to produce, create, and develop his sound—pushing his abilities further through determination, independence, and a commitment to the craft.
            </p>
          </article>
        </div>

        <div className="mt-20">
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-bold uppercase tracking-[.35em] text-amber-200">The evolution</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="border-l border-amber-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">01 / The roots</p>
              <h3 className="mt-3 text-2xl font-black">Kansas City</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Midtown beginnings. Big dreams. A vision that reached beyond the neighborhood.</p>
            </div>
            <div className="border-l border-amber-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">02 / The pursuit</p>
              <h3 className="mt-3 text-2xl font-black">Los Angeles</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">A move after high school to pursue music, learn the craft, and build a future in the industry.</p>
            </div>
            <div className="border-l border-amber-200/60 py-2 pl-5">
              <p className="text-xs font-bold uppercase tracking-[.25em] text-zinc-500">03 / The movement</p>
              <h3 className="mt-3 text-2xl font-black">The Members District</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Turning an independent journey into a place where artists, fans, and culture connect.</p>
            </div>
          </div>
        </div>

        <section className="relative mt-20 overflow-hidden rounded-[2rem] border border-amber-200/20 bg-[radial-gradient(ellipse_at_90%_0%,rgba(202,161,93,.18),transparent_45%),linear-gradient(120deg,#171411,#0c0c0c_65%)] p-8 sm:p-12 lg:p-16">
          <p className="text-[10px] font-bold uppercase tracking-[.35em] text-amber-200">The vision becomes TMD</p>
          <h2 className="mt-5 max-w-4xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">More than music.<br /><span className="text-amber-200">A district of our own.</span></h2>
          <p className="mt-7 max-w-3xl text-base leading-8 text-zinc-300">
            That journey helped shape the vision behind TMD—The Members District: a platform and movement built to bring artists, fans, and culture together under something bigger than music alone. The goal is to create a district where independent talent can be discovered, communities can connect, and the people building culture have a place to grow together.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/explore" className="rounded-full bg-amber-200 px-7 py-3.5 text-sm font-black text-black transition hover:bg-white">Explore the District ↗</Link>
            <Link href="/apply" className="rounded-full border border-white/20 px-7 py-3.5 text-sm font-bold text-white transition hover:border-amber-200 hover:text-amber-100">Artist applications</Link>
          </div>
        </section>
      </section>

      <footer className="relative border-t border-white/10 px-5 py-9 text-center">
        <p className="text-sm font-black tracking-[.35em]">TMD<span className="text-amber-300">.</span></p>
        <p className="mt-2 text-[9px] uppercase tracking-[.35em] text-zinc-600">Wayne35 · Founder & CEO · The Members District</p>
      </footer>
    </main>
  );
}