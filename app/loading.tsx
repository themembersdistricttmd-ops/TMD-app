export default function Loading() {
  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-8 text-white sm:px-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-5xl">
        <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
        <div className="mt-7 rounded-[28px] border border-white/10 bg-[#090909] p-6 sm:p-10">
          <div className="h-3 w-36 animate-pulse rounded bg-white/10" />
          <div className="mt-5 h-10 max-w-lg animate-pulse rounded-lg bg-white/10 sm:h-14" />
          <div className="mt-4 h-3 max-w-xl animate-pulse rounded bg-white/10" />
          <div className="mt-2 h-3 max-w-md animate-pulse rounded bg-white/10" />
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="min-h-44 animate-pulse rounded-[22px] border border-white/10 bg-[#090909] p-5">
              <div className="h-3 w-20 rounded bg-white/10" />
              <div className="mt-8 h-5 w-2/3 rounded bg-white/10" />
              <div className="mt-3 h-3 w-full rounded bg-white/10" />
              <div className="mt-2 h-3 w-4/5 rounded bg-white/10" />
            </div>
          ))}
        </div>
        <p className="mt-7 text-center text-xs text-zinc-500">Loading The Members District…</p>
      </div>
    </main>
  );
}
