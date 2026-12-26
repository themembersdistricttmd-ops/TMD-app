export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: event, error } = await db.from("events").select("id,title,description,location,event_date,image_url").eq("id", id).eq("status", "published").maybeSingle();
  if (error || !event) notFound();

  return <main className="min-h-screen bg-[#080808] px-4 pb-24 pt-5 text-white sm:px-8">
    <div className="mx-auto max-w-4xl">
      <header className="flex items-center justify-between border-b border-white/10 pb-4"><Link href="/explore" className="text-xl font-black tracking-[.2em]">TMD</Link><Link href="/explore" className="text-xs font-bold text-zinc-400 hover:text-white">← Back to Explore</Link></header>
      <article className="mt-7 overflow-hidden rounded-[28px] border border-white/10 bg-[#111]">
        {event.image_url ? <img src={event.image_url} alt={event.title} className="aspect-[16/9] w-full bg-black object-cover"/> : <div className="flex aspect-[16/9] items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_60%),#151010] text-6xl text-red-200">✦</div>}
        <div className="p-5 sm:p-9">
          <p className="text-[9px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT · OFFICIAL EVENT</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">{event.title}</h1>
          <div className="mt-5 grid gap-3 border-y border-white/10 py-4 sm:grid-cols-2"><div><p className="text-[9px] font-black tracking-[.18em] text-zinc-500">DATE & TIME</p><p className="mt-1 text-sm font-semibold">{event.event_date ? new Date(event.event_date).toLocaleString("en-US",{dateStyle:"full",timeStyle:"short"}) : "To be announced"}</p></div><div><p className="text-[9px] font-black tracking-[.18em] text-zinc-500">LOCATION</p><p className="mt-1 text-sm font-semibold">{event.location || "To be announced"}</p></div></div>
          <div className="mt-7"><p className="text-[9px] font-black tracking-[.2em] text-red-300">ABOUT THIS EVENT</p><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-300">{event.description}</p></div>
          <div className="mt-8 rounded-2xl border border-red-300/20 bg-red-300/[.05] p-5"><p className="text-sm font-black">Stay connected to the District.</p><p className="mt-1 text-xs leading-5 text-zinc-400">More details and official updates from TMD will appear here as the event approaches.</p><Link href="/explore" className="mt-4 inline-flex rounded-full bg-red-300 px-5 py-3 text-xs font-black text-black">Explore the District ↗</Link></div>
        </div>
      </article>
    </div>
  </main>;
}
