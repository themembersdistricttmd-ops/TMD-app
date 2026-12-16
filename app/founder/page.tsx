import Link from "next/link";

export default function FounderPage() {
  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Link href="/" className="text-2xl font-black tracking-[.28em]">TMD</Link>
        <Link href="/explore" className="rounded-full border border-white/20 px-4 py-2 text-xs hover:border-white">Enter the District ↗</Link>
      </header>
      <section className="mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        <p className="text-[10px] font-bold tracking-[.5em] text-amber-200">THE PEOPLE BEHIND THE DISTRICT</p>
        <div className="mt-8 grid gap-12 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <h1 className="text-5xl font-black leading-[.95] tracking-[-.05em] sm:text-7xl">BUILT WITH<br/><span className="text-zinc-500">PURPOSE.</span></h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-zinc-400">The Members District is built around a simple belief: culture is bigger than a release. It is the artists, the fans, the independent builders and the community that make the movement matter.</p>
            <p className="mt-4 max-w-xl text-base leading-8 text-zinc-400">TMD is creating a place for those people to connect, discover new work and take part in what comes next.</p>
          </div>
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(ellipse_at_70%_20%,rgba(180,140,80,.2),transparent_55%),linear-gradient(145deg,#202020,#080808)] p-8 sm:p-10">
            <p className="text-[10px] tracking-[.35em] text-amber-200">FOUNDER & CEO</p>
            <div className="mt-12 flex h-44 items-end border-b border-white/10 pb-5">
              <div><p className="text-3xl font-black">The Founder’s Story</p><p className="mt-2 text-sm text-zinc-500">A personal introduction to the vision behind TMD.</p></div>
            </div>
            <p className="mt-6 text-sm leading-7 text-zinc-400">The founder’s biography and message will be shared here as part of the TMD launch story.</p>
          </div>
        </div>
        <div className="mt-16 rounded-3xl border border-white/10 bg-white/[.03] p-7 sm:p-10">
          <p className="text-[10px] tracking-[.35em] text-amber-200">THE MISSION</p>
          <h2 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">More than a platform. A place to belong, build and move culture forward.</h2>
          <Link href="/explore" className="mt-8 inline-flex rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Explore TMD ↗</Link>
        </div>
      </section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-[10px] tracking-[.35em] text-zinc-600">TMD — THE MEMBERS DISTRICT</footer>
    </main>
  );
}
