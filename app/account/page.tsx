import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // A signed-in member goes straight to their own profile.
  if (user) redirect("/profile");

  // Account is the entry point: registration and sign-in are separate,
  // equally clear choices. It must never render the District page.
  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-8 text-white sm:pt-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[30px] border border-white/10 bg-[#080808] shadow-[0_28px_100px_rgba(0,0,0,.65)] lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative flex min-h-[360px] flex-col justify-between overflow-hidden border-b border-white/10 bg-[radial-gradient(ellipse_at_80%_10%,rgba(229,57,69,.24),transparent_42%),linear-gradient(145deg,#171010,#050505_75%)] p-7 sm:p-10 lg:border-b-0 lg:border-r">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-4 -top-8 h-48 w-48 rounded-full border border-[#e53945]/25" />
          <div className="relative">
            <p className="text-[10px] font-black tracking-[.36em] text-[#f06b73]">TMD / THE MEMBERS DISTRICT</p>
            <h1 className="mt-8 max-w-xl text-5xl font-black leading-[.94] tracking-[-.06em] sm:text-6xl">YOUR PEOPLE.<br /><span className="text-[#e53945]">YOUR PLACE.</span></h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-zinc-300">Music, culture, limited releases and real-world experiences — connected through The Members District.</p>
          </div>
          <div className="relative mt-10 flex flex-wrap gap-2">
            {["FIRST LOOKS", "DISTRICT DROPS", "REAL CONNECTIONS"].map(label => (
              <span key={label} className="rounded-full border border-white/15 bg-black/25 px-3 py-2 text-[9px] font-black tracking-[.15em] text-zinc-300">{label}</span>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-center p-6 sm:p-10">
          <Link href="/" className="text-xs font-bold text-zinc-500 transition hover:text-white">← Back to TMD</Link>
          <p className="mt-9 text-[10px] font-black tracking-[.3em] text-[#e95a64]">YOUR ACCOUNT STARTS HERE</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">Welcome to TMD.</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-400">Already part of The Members District, or ready to make it official? Choose your next step.</p>

          <div className="mt-8 space-y-3">
            <Link href="/join?mode=signup&compact=1" className="group flex w-full items-center justify-between rounded-2xl bg-[#e53945] px-5 py-5 text-left transition hover:bg-[#f04b56]">
              <span>
                <span className="block text-base font-black text-white">Create an account</span>
                <span className="mt-1 block text-xs text-white/80">Join TMD with a free member account.</span>
              </span>
              <span aria-hidden="true" className="ml-4 text-xl text-white transition group-hover:translate-x-1">→</span>
            </Link>
            <Link href="/login?next=%2Fprofile" className="group flex w-full items-center justify-between rounded-2xl border border-white/20 bg-white/[.03] px-5 py-5 text-left transition hover:border-[#e53945]/70 hover:bg-[#e53945]/[.07]">
              <span>
                <span className="block text-base font-black text-white">Log in</span>
                <span className="mt-1 block text-xs text-zinc-400">Already have an account? Pick up where you left off.</span>
              </span>
              <span aria-hidden="true" className="ml-4 text-xl text-[#f06b73] transition group-hover:translate-x-1">→</span>
            </Link>
          </div>

          <p className="mt-6 text-center text-[10px] leading-5 text-zinc-600">A free TMD account makes you part of The Members District. Premium is optional.</p>
          <p className="mt-5 text-center text-[10px] leading-5 text-zinc-600">TMD — The Members District · 18+ community</p>
        </section>
      </div>
    </main>
  );
}
