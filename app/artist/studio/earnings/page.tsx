import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const earningTypes = [
  {
    title: "Music streaming",
    description: "Qualified plays of approved music released through TMD.",
    status: "Stream tracking not connected",
  },
  {
    title: "Episodes & video",
    description: "Qualified episode views and eligible watch time on TMD.",
    status: "View tracking not connected",
  },
  {
    title: "Sponsorships",
    description: "Approved brand partnerships and contracted creator placements.",
    status: "No sponsorships recorded",
  },
];

export default async function ArtistEarningsPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/join?next=/artist/studio/earnings");

  const { data: artist } = await db
    .from("artist_profiles")
    .select("id,stage_name,status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!artist) redirect("/?access=artist-only");

  return (
    <main className="tmd-app-shell min-h-screen px-5 pb-32 pt-8 text-white sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link href="/artist/studio" className="text-sm font-semibold text-zinc-400 hover:text-white">← Artist Studio</Link>
        <header className="mt-8">
          <p className="text-[10px] font-black tracking-[.32em] text-sky-300">THE MEMBERS DISTRICT · CREATOR TOOLS</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Earnings</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Your creator revenue workspace, {artist.stage_name}.</p>
        </header>

        <section className="mt-7 rounded-[24px] border border-sky-300/20 bg-sky-400/[.06] p-5 sm:p-6">
          <span className="inline-flex rounded-full border border-amber-200/20 bg-amber-300/10 px-3 py-1 text-[9px] font-black tracking-[.2em] text-amber-100">IN DEVELOPMENT</span>
          <h2 className="mt-4 text-xl font-black">One place for everything you earn on TMD.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-300">TMD is preparing transparent reporting for music streams, episode views, and sponsorships. Earnings and payouts will appear here after qualified activity tracking, rights verification, and payment setup are live.</p>
          <p className="mt-4 text-xs leading-5 text-zinc-500">No earnings are being calculated or paid through this preview yet. We will never display estimated balances as money owed.</p>
        </section>

        <section className="mt-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black tracking-[.28em] text-sky-300/80">REVENUE CHANNELS</p>
              <h2 className="mt-2 text-xl font-black">Your TMD earning sources</h2>
            </div>
            <span className="text-[10px] text-zinc-500">Setup preview</span>
          </div>
          <div className="mt-4 grid gap-3">
            {earningTypes.map((item) => (
              <article key={item.title} className="rounded-2xl border border-sky-300/15 bg-[#091321]/85 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-black">{item.title}</h3>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-semibold text-zinc-400">{item.status}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 p-5">
          <h2 className="text-base font-black">Payouts</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Payout account connections, payment history, royalty statements, and tax documentation will be added after TMD's payment provider and creator agreements are configured.</p>
          <span className="mt-4 inline-flex rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-bold tracking-[.16em] text-zinc-500">PAYOUTS NOT ENABLED</span>
        </section>
      </div>
    </main>
  );
}
