import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function safeNext(value?: string) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/profile";
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const params = await searchParams;
  const next = safeNext(params.next);

  if (user) redirect(next);
  const encodedNext = encodeURIComponent(next);

  return (
    <main className="tmd-welcome min-h-[100svh] overflow-x-hidden px-5 py-4 text-white sm:px-8 sm:py-6">
      <div className="tmd-welcome-grain" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-[calc(100svh-2rem)] w-full max-w-6xl flex-col items-center justify-center gap-3 sm:min-h-[calc(100svh-3rem)] sm:gap-5">
        <div className="flex w-full items-center justify-between">
          <span className="text-[9px] font-black tracking-[.38em] text-white/45">TMD / EST. FOR THE CULTURE</span>
          <span className="rounded-full border border-white/15 px-3 py-1.5 text-[9px] font-bold tracking-[.2em] text-white/55">OFFICIAL MEMBER ACCESS</span>
        </div>

        <section className="relative flex w-full flex-col items-center justify-center py-2 text-center sm:py-4">
          <div className="tmd-welcome-aura" aria-hidden="true" />
          <div className="relative w-[min(54vw,250px)] drop-shadow-[0_14px_45px_rgba(229,57,69,.13)] sm:w-[min(42vw,290px)]">
            <img src="/tmd-logo.svg" alt="TMD — The Members District" className="block h-auto w-full" />
          </div>
          <p className="mt-3 text-[10px] font-black tracking-[.48em] text-[#f05a65] sm:mt-4 sm:text-xs">WELCOME TO</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-black uppercase leading-[.92] tracking-[-.055em] sm:mt-3 sm:text-6xl md:text-7xl">
            Your place in<br className="sm:hidden" /> the culture.
          </h1>
          <p className="mt-3 max-w-lg text-xs leading-5 text-white/55 sm:mt-4 sm:text-base sm:leading-7">
            More than music. A community for the artists, the fans, and everybody building what’s next.
          </p>

          <div className="mt-5 grid w-full max-w-md gap-3 sm:mt-7 sm:grid-cols-2">
            <Link
              href={`/join?mode=signup&compact=1&next=${encodedNext}`}
              className="group flex min-h-[58px] items-center justify-center gap-3 rounded-full bg-[#e53945] px-6 py-4 text-xs font-black tracking-[.12em] text-white shadow-[0_10px_35px_rgba(229,57,69,.2)] transition hover:-translate-y-0.5 hover:bg-[#f04b56]"
            >
              CREATE ACCOUNT <span aria-hidden="true" className="text-base transition group-hover:translate-x-1">↗</span>
            </Link>
            <Link
              href={`/login?next=${encodedNext}`}
              className="group flex min-h-[58px] items-center justify-center gap-3 rounded-full border border-white/25 bg-white/[.035] px-6 py-4 text-xs font-black tracking-[.12em] text-white transition hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/[.08]"
            >
              LOG IN <span aria-hidden="true" className="text-base text-[#f05a65] transition group-hover:translate-x-1">→</span>
            </Link>
          </div>
          <p className="mt-3 text-[10px] leading-5 text-white/35">A free TMD account gets you in. Premium is optional.</p>
        </section>

        <footer className="flex w-full flex-col items-center justify-between gap-2 border-t border-white/10 pt-3 text-[8px] font-semibold tracking-[.16em] text-white/30 sm:flex-row sm:pt-4 sm:text-[9px] sm:tracking-[.2em]">
          <span>THE MEMBERS DISTRICT</span>
          <span>BUILT FOR THE CULTURE. MADE TO BELONG.</span>
        </footer>
      </div>
    </main>
  );
}
