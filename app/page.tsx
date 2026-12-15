const features = [
  { name: "Music", detail: "Releases, albums & singles" },
  { name: "Artists", detail: "Meet the TMD roster" },
  { name: "Videos", detail: "Visuals & exclusive content" },
  { name: "Events", detail: "Shows, pop-ups & tickets" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <div>
          <p className="text-2xl font-black tracking-widest">TMD</p>
          <p className="text-xs tracking-[0.3em] text-zinc-400">
            THE MEMBERS DISTRICT
          </p>
        </div>
        <span className="rounded-full border border-white/20 px-3 py-1 text-xs">
          PRIVATE BETA
        </span>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-20">
        <p className="mb-4 text-sm font-semibold tracking-[0.35em] text-zinc-400">
          WELCOME TO THE DISTRICT
        </p>
        <h1 className="max-w-3xl text-5xl font-black leading-tight md:text-7xl">
          MORE THAN MUSIC.
          <br />
          THIS IS TMD.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-zinc-400">
          A home for the artists, the fans, and everybody building the culture.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <div
              key={feature.name}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"
            >
              <h2 className="text-2xl font-bold">{feature.name}</h2>
              <p className="mt-2 text-sm text-zinc-400">{feature.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-6 text-center text-xs tracking-widest text-zinc-500">
        TMD © THE MEMBERS DISTRICT
      </footer>
    </main>
  );
}
