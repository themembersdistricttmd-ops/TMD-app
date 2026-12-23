export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

const destinations = [
  { key:"applications", label:"Talent applications", href:"/admin/applications", note:"Review artist applications and activate approved profiles." },
  { key:"submissions", label:"Music submissions", href:"/admin/submissions", note:"Listen to submitted work and approve the official catalog." },
  { key:"producers", label:"Producer roster", href:"/admin/beats", note:"Activate producer accounts and manage verification." },
  { key:"beats", label:"Beat listings", href:"/admin/beats", note:"Review beat listings, licensing prices and publishing." },
  { key:"episodes", label:"Series episodes", href:"/admin/series", note:"Review episodes, schedule releases and publish shows." },
  { key:"gear", label:"Merch drafts", href:"/admin/gear", note:"Complete product details and publish upcoming merch drops." },
  { key:"events", label:"Events", href:"/admin/events", note:"Prepare District experiences and publish event details." },
  { key:"clearances", label:"Production clearances", href:"/admin/series", note:"Resolve cast, appearance and location permissions." },
];

export default async function OperationsDeskPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const [
    applications, submissions, producers, beats, episodes, gear, events, clearances,
    publishedGear, lowStock, publishedEpisodes, publishedMusic, publishedBeats,
  ] = await Promise.all([
    db.from("artist_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("submissions").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("producer_profiles").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("producer_beats").select("id",{count:"exact",head:true}).eq("status","review"),
    db.from("series_episodes").select("id",{count:"exact",head:true}).in("status",["review","approved"]),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","draft"),
    db.from("events").select("id",{count:"exact",head:true}).eq("status","draft"),
    db.from("series_appearance_releases").select("id",{count:"exact",head:true}).neq("release_status","signed"),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","published").lte("stock_quantity",5),
    db.from("series_episodes").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("submissions").select("id",{count:"exact",head:true}).eq("status","approved").eq("submission_type","song"),
    db.from("producer_beats").select("id",{count:"exact",head:true}).eq("status","published"),
  ]);
  const queues = [
    { ...destinations[0], count:applications.count, error:applications.error },
    { ...destinations[1], count:submissions.count, error:submissions.error },
    { ...destinations[2], count:producers.count, error:producers.error },
    { ...destinations[3], count:beats.count, error:beats.error },
    { ...destinations[4], count:episodes.count, error:episodes.error },
    { ...destinations[5], count:gear.count, error:gear.error },
    { ...destinations[6], count:events.count, error:events.error },
    { ...destinations[7], count:clearances.count, error:clearances.error },
  ];
  const attention = queues.reduce((sum,item)=>sum+(item.count||0),0);
  const metrics = [
    ["APPROVED MUSIC",publishedMusic.count],["PUBLISHED BEATS",publishedBeats.count],
    ["LIVE EPISODES",publishedEpisodes.count],["LIVE MERCH",publishedGear.count],
    ["LOW-STOCK ITEMS",lowStock.count],
  ];
  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs text-zinc-500 hover:text-white">← CEO Desk</Link>
    <p className="mt-7 text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · OPERATIONS</p>
    <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Command Center<span className="text-red-400">.</span></h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">One live work queue across talent, music, producers, Series, Merch and District events. Every count comes from the production database; open a department to take action.</p>
    <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {metrics.map(([label,value])=><div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.16em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black">{value ?? "—"}</p></div>)}
    </section>
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">ACTION REQUIRED</p><h2 className="mt-1 text-2xl font-black">Department work queue</h2></div><span className="text-[10px] text-zinc-500">{attention} records waiting across departments</span></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {queues.map(item=><Link key={item.key} href={item.href} className="group rounded-2xl border border-white/10 bg-[#101010] p-5 transition hover:border-red-300/40 hover:bg-[#151111]">
          <div className="flex items-start justify-between gap-4"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">DEPARTMENT WORKSPACE</p><h3 className="mt-2 text-lg font-black">{item.label}</h3><p className="mt-2 text-xs leading-5 text-zinc-500">{item.note}</p></div><div className="min-w-12 rounded-xl border border-white/10 bg-black px-3 py-2 text-center"><p className="text-xl font-black tabular-nums">{item.error?"!":item.count ?? "—"}</p><p className="text-[8px] font-bold tracking-wider text-zinc-600">{item.error?"ERROR":"OPEN"}</p></div></div>
          <p className="mt-4 text-xs font-bold text-zinc-300 group-hover:text-red-300">Open department →</p>
        </Link>)}
      </div>
    </section>
    <section className="mt-10 rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
      <p className="text-[9px] font-black tracking-[.2em] text-red-300">OPERATOR SHORTCUTS</p><h2 className="mt-1 text-xl font-black">Move between divisions</h2>
      <div className="mt-4 flex flex-wrap gap-3">{[["Merch","/admin/gear"],["Beat Store","/admin/beats"],["Music submissions","/admin/submissions"],["Series production","/admin/series"],["Member accounts","/admin/members"],["Events & Pop-ups","/admin/events"],["Announcements","/admin/announcements"]].map(([label,href])=><Link key={href} href={href} className="rounded-full border border-white/10 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:border-red-300/50 hover:text-white">{label} ↗</Link>)}</div>
    </section>
    <p className="mt-8 border-t border-white/10 pt-5 text-[10px] leading-5 text-zinc-600">This is an operations queue, not a financial ledger. No sales, subscription revenue, commissions or payouts are displayed until verified payment and transaction records exist.</p>
  </div></main>;
}
