import Link from "next/link";

export default function NotFound() {
  return (
    <main className="tmd-app-shell flex min-h-[65vh] items-center justify-center px-5 pb-32 pt-10 text-white">
      <section className="w-full max-w-lg rounded-[26px] border border-white/10 bg-[#090909] p-6 text-center sm:p-9">
        <p className="text-[10px] font-black tracking-[.3em] text-red-400">404 / OFF THE MAP</p>
        <h1 className="mt-4 text-3xl font-black">This page isn't in the District.</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">The link may have moved, or this page may not be available yet.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-500">Back to TMD Home</Link>
      </section>
    </main>
  );
}
