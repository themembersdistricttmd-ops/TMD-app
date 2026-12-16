"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Artist = { id: string; stage_name?: string; bio?: string | null; status?: string | null };
type EventItem = { id: string; title?: string; description?: string | null; location?: string | null; event_date?: string | null };
type Announcement = { id: string; title?: string; body?: string; created_at?: string };

type Tab = "artists" | "events" | "announcements" | "popups";

export default function ExploreDistrictPage() {
  const [tab, setTab] = useState<Tab>("artists");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadNote, setLoadNote] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [interested, setInterested] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDistrict() {
      try {
        const supabase = createClient();
        const [artistResult, eventResult, announcementResult] = await Promise.all([
          supabase.from("artist_profiles").select("id,stage_name,bio,status").eq("status", "active").order("created_at", { ascending: false }),
          supabase.from("events").select("id,title,description,location,event_date").eq("status", "published").order("event_date", { ascending: true }),
          supabase.from("announcements").select("id,title,body,created_at").eq("published", true).order("created_at", { ascending: false }),
        ]);
        if (!active) return;
        if (!artistResult.error) setArtists(artistResult.data || []);
        if (!eventResult.error) setEvents(eventResult.data || []);
        if (!announcementResult.error) setAnnouncements(announcementResult.data || []);
        if (artistResult.error || eventResult.error || announcementResult.error) {
          setLoadNote("Some District sections are waiting on their database setup. You can still explore the preview.");
        }
      } catch {
        if (active) setLoadNote("Connect the TMD data service to load live District content.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDistrict();
    return () => { active = false; };
  }, []);

  const tabs = useMemo(() => [
    { id: "artists" as const, label: "Artists" },
    { id: "events" as const, label: "Events" },
    { id: "announcements" as const, label: "Announcements" },
    { id: "popups" as const, label: "Pop-ups" },
  ], []);

  function toggleSaved(id: string) {
    setSaved(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <header className="border-b border-white/10 px-5 py-5 md:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-[0.25em]">TMD</Link>
          <Link href="/apply" className="rounded-full border border-white/20 px-4 py-2 text-sm hover:border-white">Join the District</Link>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 md:px-10">
        <p className="text-xs font-semibold tracking-[0.4em] text-zinc-500">THE MEMBERS DISTRICT</p>
        <div className="mt-4 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div><h1 className="text-4xl font-black tracking-tight sm:text-6xl">Explore the District.</h1><p className="mt-4 max-w-2xl text-zinc-400">Artists, events, announcements and culture—all in one place.</p></div>
          <span className="w-fit rounded-full border border-amber-500/40 px-3 py-1 text-xs text-amber-200">Private beta preview</span>
        </div>

        <nav aria-label="District sections" className="mt-10 flex gap-2 overflow-x-auto border-b border-white/10 pb-3">
          {tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${tab === item.id ? "bg-white text-black" : "bg-white/5 text-zinc-300 hover:bg-white/10"}`}>{item.label}</button>)}
        </nav>

        {loadNote && <p className="mt-5 rounded-xl border border-amber-900/60 bg-amber-950/20 p-4 text-sm text-amber-100">{loadNote}</p>}
        {loading && <p className="mt-8 text-sm text-zinc-500">Loading the District…</p>}

        {!loading && tab === "artists" && <section className="mt-8">
          <div className="mb-5 flex items-end justify-between"><div><h2 className="text-2xl font-bold">Meet the artists</h2><p className="mt-1 text-sm text-zinc-500">Discover the people building the culture.</p></div><span className="text-xs text-zinc-500">{artists.length} profiles</span></div>
          {artists.length === 0 ? <EmptyState title="Artist profiles are getting ready." detail="Approved TMD artists will appear here with their bios, music and videos." /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{artists.map(artist => <article key={artist.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><div className="flex h-36 items-end rounded-xl bg-gradient-to-br from-zinc-700 via-zinc-900 to-black p-4"><span className="text-xs tracking-[0.3em] text-zinc-400">TMD ARTIST</span></div><h3 className="mt-4 text-xl font-bold">{artist.stage_name || "TMD Artist"}</h3><p className="mt-2 min-h-12 text-sm text-zinc-400">{artist.bio || "Artist profile on The Members District."}</p><button onClick={() => toggleSaved(artist.id)} className="mt-4 rounded-full border border-white/20 px-4 py-2 text-sm hover:border-white">{saved.includes(artist.id) ? "Saved ✓" : "Save artist"}</button></article>)}</div>}
        </section>}

        {!loading && tab === "events" && <section className="mt-8">
          <h2 className="text-2xl font-bold">District events</h2><p className="mt-1 text-sm text-zinc-500">Find the next place to connect.</p>
          {events.length === 0 ? <EmptyState title="The next event is on the way." detail="Published TMD events will show up here with dates, locations and details." /> : <div className="mt-5 grid gap-4 md:grid-cols-2">{events.map(event => <article key={event.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6"><p className="text-xs tracking-[0.25em] text-zinc-500">TMD EVENT</p><h3 className="mt-3 text-2xl font-bold">{event.title || "District event"}</h3><p className="mt-3 text-sm text-zinc-400">{event.description}</p><p className="mt-4 text-sm text-zinc-300">{event.event_date ? new Date(event.event_date).toLocaleString() : "Date to be announced"}{event.location ? " · " + event.location : ""}</p><button onClick={() => toggleSaved(event.id)} className="mt-5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black">{saved.includes(event.id) ? "Interested ✓" : "I'm interested"}</button></article>)}</div>}
        </section>}

        {!loading && tab === "announcements" && <section className="mt-8"><h2 className="text-2xl font-bold">From TMD</h2><p className="mt-1 text-sm text-zinc-500">News and updates from the District.</p>{announcements.length === 0 ? <EmptyState title="No announcements just yet." detail="Official TMD updates will appear here." /> : <div className="mt-5 grid gap-3">{announcements.map(item => <article key={item.id} className="rounded-2xl border border-white/10 p-5"><h3 className="text-xl font-semibold">{item.title}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{item.body}</p></article>)}</div>}</section>}

        {!loading && tab === "popups" && <section className="mt-8"><p className="text-xs tracking-[0.3em] text-zinc-500">LIMITED DROPS · IRL EXPERIENCES</p><h2 className="mt-3 text-2xl font-bold">TMD Pop-ups</h2><p className="mt-2 max-w-xl text-zinc-400">Pop-up experiences, exclusive drops and District meetups will live here.</p><div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-800 via-zinc-950 to-black p-7 sm:p-10"><span className="text-xs tracking-[0.35em] text-zinc-400">THE DISTRICT, OUT IN THE WORLD</span><h3 className="mt-6 max-w-xl text-3xl font-black sm:text-5xl">Something is coming to your neighborhood.</h3><p className="mt-4 max-w-lg text-sm leading-6 text-zinc-400">Be first to hear about TMD pop-ups, community link-ups and limited releases.</p><button onClick={() => setInterested(value => !value)} className="mt-7 rounded-full bg-white px-6 py-3 text-sm font-bold text-black">{interested ? "You're on the preview list ✓" : "Keep me in the loop"}</button><p className="mt-3 text-xs text-zinc-500">Preview interaction only; sign-up storage will be connected before launch.</p></div></section>}
      </section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-xs tracking-[0.25em] text-zinc-600">TMD — THE MEMBERS DISTRICT</footer>
    </main>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-12 text-center"><h3 className="text-lg font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">{detail}</p></div>;
}
