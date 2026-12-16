import Link from "next/link";

const pillars = [
  { n: "01", title: "The roster", text: "Meet the artists building the culture.", href: "/explore" },
  { n: "02", title: "Music & visuals", text: "Discover releases, videos and episodes.", href: "/explore" },
  { n: "03", title: "Real-world culture", text: "Find events, pop-ups and listening sessions.", href: "/explore" },
  { n: "04", title: "The District", text: "A home for fans, members and creators.", href: "/explore" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Link href="/" className="text-2xl font-black tracking-[.28em]">TMD</Link>
        <nav className="flex items-center gap-2 text-xs sm:gap-3 sm:text-sm"><Link href="/founder" className="hidden rounded-full px-3 py-2 text-zinc-300 hover:text-white sm:inline">Our Founder</Link><Link href="/explore" className="rounded-full border border-white/20 px-4 py-2 hover:border-white">Explore</Link><Link href="/apply" className="rounded-full bg-white px-4 py-2 font-bold text-black">Artist application</Link></nav>
      </header>
      <section className="relative mx-auto flex min-h-[68vh] max-w-7xl items-center overflow-hidden px-5 py-20 sm:px-8">
        <div className="absolute right-[-10%] top-[5%] h-[34rem] w-[34rem] rounded-full border border-white/[.06]"/><div className="absolute right-[2%] top-[17%] h-[24rem] w-[24rem] rounded-full border border-amber-100/[.08]"/>
        <div className="relative max-w-4xl"><p className="text-[10px] font-bold tracking-[.5em] text-amber-200">PRIVATE BETA · THE MEMBERS DISTRICT</p><h1 className="mt-7 text-5xl font-black leading-[.94] tracking-[-.05em] sm:text-8xl">MORE THAN<br/>MUSIC.<br/><span className="text-zinc-500">THIS IS TMD.</span></h1><p className="mt-7 max-w-xl text-base leading-8 text-zinc-400 sm:text-lg">A home for artists, fans and everybody building the culture. Discover the roster, follow the movement and be part of what comes next.</p><div className="mt-9 flex flex-wrap gap-3"><Link href="/explore" className="rounded-full bg-white px-7 py-3.5 text-sm font-bold text-black">Enter the District ↗</Link><Link href="/apply" className="rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold">Apply to join TMD</Link></div></div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8"><div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2">{pillars.map(p=><Link key={p.n} href={p.href} className="group bg-[#101010] p-7 transition hover:bg-[#191919] sm:p-9"><p className="text-xs tracking-[.3em] text-amber-200">{p.n}</p><h2 className="mt-5 text-2xl font-bold">{p.title}</h2><p className="mt-2 text-sm text-zinc-500">{p.text}</p><p className="mt-7 text-xs text-zinc-300 group-hover:text-white">Explore the District ↗</p></Link>)}</div></section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-[10px] tracking-[.35em] text-zinc-600">TMD — THE MEMBERS DISTRICT · MORE THAN MUSIC</footer>
    </main>
  );
}
