"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("TMD route error:", error);
  }, [error]);

  return (
    <main className="tmd-app-shell flex min-h-[65vh] items-center justify-center px-5 pb-32 pt-10 text-white">
      <section className="w-full max-w-lg rounded-[26px] border border-white/10 bg-[#090909] p-6 text-center sm:p-9">
        <p className="text-[10px] font-black tracking-[.3em] text-red-400">A QUICK RESET</p>
        <h1 className="mt-4 text-2xl font-black sm:text-3xl">That page hit a snag.</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">Your place in the District is still here. Try loading this page again.</p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400"
        >
          Try again
        </button>
        <a href="/" className="mt-4 block text-xs font-semibold text-zinc-400 underline underline-offset-4 hover:text-white">Return to TMD Home</a>
      </section>
    </main>
  );
}
