import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-[#090909] px-5 py-8 text-white md:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link href="/" className="text-2xl font-black tracking-[0.25em]">TMD</Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link href="/explore" className="rounded-full border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-white">Explore District</Link>
          <Link href="/apply" className="rounded-full bg-white px-4 py-2 font-semibold text-black">Artist application</Link>
        </nav>
      </header>
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center py-24 text-center">
        <p className="text-xs font-semibold tracking-[0.45em] text-zinc-500">PRIVATE BETA</p>
        <h1 className="mt-6 text-5xl font-black leading-tight tracking-tight sm:text-7xl">WELCOME TO<br />THE DISTRICT.</h1>
        <p className="mt-7 max-w-2xl text-base leading-8 text-zinc-400 sm:text-lg">More Than Music. This is TMD — a home for artists, fans, and everybody building the culture.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/explore" className="rounded-full bg-white px-7 py-3 font-semibold text-black hover:bg-zinc-200">Enter the District</Link>
          <Link href="/apply" className="rounded-full border border-zinc-700 px-7 py-3 font-semibold text-white hover:border-white">Apply to join TMD</Link>
        </div>
      </section>
      <footer className="text-center text-xs tracking-widest text-zinc-600">TMD — THE MEMBERS DISTRICT</footer>
    </main>
  );
}
