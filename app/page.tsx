import Link from "next/link";
import NotificationHeart from "@/components/NotificationHeart";

const destinations = [
  { eyebrow: "DISCOVER", title: "Artists & culture", copy: "Find the voices, creators, and talent shaping the District.", href: "/explore", action: "Explore the roster" },
  { eyebrow: "ORIGINAL SERIES", title: "TMD: The Series", copy: "Go behind the music and into the real stories, personalities, and moments shaping the District.", href: "/series", action: "Enter the series" },
  { eyebrow: "DISTRICT ACCESS", title: "Your District experience", copy: "Step into exclusive drops, early access, opportunities, events, and experiences belonging to The Members District.", href: "/district", action: "Enter the District" },
  { eyebrow: "MUSIC", title: "Wayne35", copy: "Listen in and get to know the artist behind the District.", href: "/wayne35", action: "Visit artist page" },
];

export default function Home() {
  return (
    <main className="tmd-app-shell min-h-screen bg-black px-4 pb-32 pt-7 text-white sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
          <NotificationHeart />
          <Link href="/login" className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-400/50 hover:text-white">
            Login
          </Link>
          </div>
        </div>

        <section className="relative mt-8 overflow-hidden rounded-[30px] border border-white/10 bg-[#0b0b0b] px-6 py-10 sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -right-20 -top-20 hidden h-80 w-80 rounded-full border border-red-500/10 sm:block" />
          <div className="pointer-events-none absolute -right-8 -top-8 hidden h-56 w-56 rounded-full border border-red-500/10 sm:block" />
          <div className="relative max-w-2xl">
            <p className="text-[10px] font-black tracking-[.38em] text-red-400">WELCOME TO YOUR DISTRICT</p>
            <h1 className="mt-5 text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">
              MORE THAN MUSIC.<br />THIS IS TMD.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-zinc-300 sm:text-base">
              A home for artists, fans, and everybody building the culture. Discover talent, access exclusive experiences, and find your place in The Members District.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/explore" className="rounded-full border border-red-500 bg-red-600 px-6 py-3 text-sm font-black text-white transition hover:bg-red-500">
                Explore the District
              </Link>
              <Link href="/district" className="rounded-full border border-white/20 bg-black px-6 py-3 text-sm font-bold text-white transition hover:border-red-400/50">
                Enter the District
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5">
            <p className="text-[10px] font-black tracking-[.32em] text-red-400/90">INSIDE THE DISTRICT</p>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">Your access starts here.</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {destinations.map((item, index) => (
              <Link
                key={item.title}
                href={item.href}
                className="group flex min-h-56 flex-col rounded-[24px] border border-white/10 bg-[#0b0b0b] p-5 transition hover:-translate-y-1 hover:border-red-500/40 hover:bg-[#101010]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-black tracking-[.28em] text-red-400">{item.eyebrow}</span>
                  <span className="text-sm text-zinc-500">0{index + 1}</span>
                </div>
                <h3 className="mt-7 text-xl font-black">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-zinc-400">{item.copy}</p>
                <span className="mt-6 text-xs font-bold text-red-300">{item.action} ↗</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-8 flex flex-col justify-between gap-4 rounded-[24px] border border-white/10 bg-[#0b0b0b] p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-[10px] font-black tracking-[.3em] text-red-400">THE DISTRICT IS BUILT WITH INTENTION</p>
            <h2 className="mt-2 text-lg font-black">Less noise. More access.</h2>
            <p className="mt-1 max-w-xl text-sm text-zinc-400">TMD is focused on discovery, belonging, and real opportunities—not an open promotion feed.</p>
          </div>
          <Link href="/apply" className="shrink-0 rounded-full border border-red-500/40 bg-black px-5 py-3 text-center text-xs font-black text-red-300 transition hover:border-red-400 hover:text-white">
            Apply as a TMD artist
          </Link>
        </section>
      </div>
    </main>
  );
}
