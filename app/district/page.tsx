"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Announcement = { id: string; title: string; body: string; created_at: string };
type EventItem = { id: string; title: string; description: string | null; location: string | null; event_date: string | null };
type PopupItem = { id: string; title: string; description: string | null; location: string | null; event_date: string | null; image_url: string | null };
type DropItem = { id: string; title: string; description: string | null; price: number | null; image_url: string | null; product_url: string | null };

const panel = "rounded-[24px] border border-sky-300/15 bg-[#081321]/85 shadow-[0_18px_55px_rgba(0,0,0,.22)]";
const eyebrow = "text-[9px] font-black tracking-[.28em] text-sky-300";

function formatDate(value: string | null) {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date to be announced" : date.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function DistrictPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [popups, setPopups] = useState<PopupItem[]>([]);
  const [drops, setDrops] = useState<DropItem[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [interested, setInterested] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const loadDistrict = useCallback(async () => {
    const db = createClient();
    if (!db) {
      setNotice("The District preview is available, but live listings need the Supabase connection.");
      setAuthChecked(true);
      setLoading(false);
      return;
    }

    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;

      if (!user) {
        // Keep this an in-app transition; a full document reload causes a visible flash.
        router.replace("/join?next=/district");
        return;
      }

      setEmail(user.email || "");
      setAuthChecked(true);

      const [announcementResult, eventResult, popupResult, dropResult] = await Promise.all([
        db.from("announcements").select("id,title,body,created_at").eq("published", true).order("created_at", { ascending: false }).limit(8),
        db.from("events").select("id,title,description,location,event_date").eq("status", "published").order("event_date", { ascending: true }).limit(8),
        db.from("pop_ups").select("id,title,description,location,event_date,image_url").eq("status", "published").order("event_date", { ascending: true }).limit(8),
        db.from("merch_items").select("id,title,description,price,image_url,product_url").eq("status", "published").order("created_at", { ascending: false }).limit(8),
      ]);

      if (announcementResult.error || eventResult.error) throw announcementResult.error || eventResult.error;
      setAnnouncements(announcementResult.data || []);
      setEvents(eventResult.data || []);
      setPopups(popupResult.data || []);
      setDrops(dropResult.data || []);
      if (popupResult.error || dropResult.error) setNotice("Some District shelves are waiting for the latest database setup. Published announcements and events are still available.");
    } catch {
      setAuthChecked(true);
      setNotice("We couldn't load the live District listings. Please refresh in a moment.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem("tmd:district:saved") || "[]"));
      setInterested(JSON.parse(localStorage.getItem("tmd:district:interested") || "[]"));
    } catch { /* Ignore unavailable local preferences. */ }
    loadDistrict();
  }, [loadDistrict]);

  function toggleList(id: string, kind: "saved" | "interested") {
    const setter = kind === "saved" ? setSaved : setInterested;
    const key = kind === "saved" ? "tmd:district:saved" : "tmd:district:interested";
    setter(current => {
      const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* The page remains usable without local storage. */ }
      return next;
    });
  }

  if (!authChecked) {
    return (
      <main className="tmd-app-shell flex min-h-[65vh] items-center justify-center px-5 pb-32 pt-10 text-white" aria-busy="true">
        <div className="w-full max-w-md rounded-[24px] border border-sky-300/15 bg-[#081321]/85 p-7 text-center">
          <p className={eyebrow}>THE MEMBERS DISTRICT</p>
          <p className="mt-3 text-sm font-semibold text-zinc-200">Opening your District…</p>
          <div className="mx-auto mt-5 h-1 w-24 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-sky-300" />
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-6 text-white sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <Link href="/" className="text-sm font-black tracking-[.2em] text-white">TMD <span className="text-sky-300">/ DISTRICT</span></Link>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-sky-300/20 bg-sky-400/5 px-3 py-1.5 text-[9px] font-black tracking-[.18em] text-sky-100 sm:inline">THE MEMBERS DISTRICT</span>
            <Link href="/profile" className="rounded-full border border-white/15 px-3 py-2 text-xs font-bold text-zinc-200">Your District profile</Link>
          </div>
        </header>

        <section className="relative mt-6 overflow-hidden rounded-[30px] border border-sky-300/20 bg-[radial-gradient(ellipse_at_85%_5%,rgba(0,150,255,.25),transparent_42%),radial-gradient(ellipse_at_5%_100%,rgba(59,130,246,.12),transparent_45%),linear-gradient(135deg,#0b1728,#05080e_72%)] px-6 py-9 sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-sky-200/10" />
          <div className="relative">
            <p className={eyebrow}>COME FOR THE CULTURE. STAY FOR THE CONNECTION.</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">THERE'S A PLACE<br/><span className="text-sky-300">FOR YOU HERE.</span></h1>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">More than a feed. More than a follow. The Members District brings artists, creators, tastemakers, and culture lovers closer to the things they care about — with first looks, limited pieces, real-world experiences, and a community that keeps creating what’s next. Find your people. Discover something new. Be part of the story while it’s being written.</p>
            <p className="mt-5 text-[11px] text-sky-100/65">Signed in{email ? ` as ${email}` : ""}</p>
            <div className="mt-7 flex flex-wrap gap-2">
              <a href="#drops" className="rounded-full bg-sky-300 px-5 py-3 text-xs font-black text-[#03101b]">See exclusive drops</a>
              <a href="#experiences" className="rounded-full border border-white/20 bg-white/[.04] px-5 py-3 text-xs font-bold text-white">Explore experiences</a>
            </div>
          </div>
        </section>

        <section className="mt-7 grid gap-3 sm:grid-cols-2">
          <a href="#drops" className={panel + " group p-5 transition hover:border-sky-300/35"}><p className="text-2xl text-sky-200">✦</p><h2 className="mt-3 text-lg font-black">Exclusive drops</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Limited gear, selected releases, and first access to what is next.</p><span className="mt-4 inline-block text-xs font-bold text-sky-200">Explore drops ↗</span></a>
          <a href="#opportunities" className={panel + " group p-5 transition hover:border-sky-300/35"}><p className="text-2xl text-sky-200">⌁</p><h2 className="mt-3 text-lg font-black">Opportunities</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Find calls for collaborators, creators, and people ready to contribute.</p><span className="mt-4 inline-block text-xs font-bold text-sky-200">See opportunities ↗</span></a>
          <a href="#experiences" className={panel + " group p-5 transition hover:border-sky-300/35"}><p className="text-2xl text-sky-200">◎</p><h2 className="mt-3 text-lg font-black">Events & experiences</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Pop-ups, showcases, meetups, and moments beyond the screen.</p><span className="mt-4 inline-block text-xs font-bold text-sky-200">Find experiences ↗</span></a>
          <a href="#community" className={panel + " group p-5 transition hover:border-sky-300/35"}><p className="text-2xl text-sky-200">＋</p><h2 className="mt-3 text-lg font-black">Community projects</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Discover District announcements and ways to build something together.</p><span className="mt-4 inline-block text-xs font-bold text-sky-200">Get involved ↗</span></a>
        </section>

        <section id="drops" className="mt-10 scroll-mt-24">
          <div className="flex items-end justify-between gap-3"><div><p className={eyebrow}>FIRST ACCESS</p><h2 className="mt-2 text-2xl font-black">Exclusive drops</h2></div><span className="text-[10px] text-zinc-500">TMD selected</span></div>
          {loading ? <p className="mt-4 text-sm text-zinc-500">Loading District drops…</p> : drops.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{drops.map(drop => <article key={drop.id} className={panel + " overflow-hidden"}>{drop.image_url && <img src={drop.image_url} alt="" className="h-40 w-full object-cover"/>}<div className="p-5"><div className="flex items-start justify-between gap-3"><h3 className="font-black">{drop.title}</h3>{drop.price != null && <span className="text-sm font-bold text-sky-200">${Number(drop.price).toFixed(2)}</span>}</div>{drop.description && <p className="mt-2 text-sm leading-6 text-zinc-400">{drop.description}</p>}<div className="mt-4 flex flex-wrap gap-2"><button onClick={() => toggleList(drop.id, "saved")} className="rounded-full border border-sky-300/25 px-4 py-2 text-xs font-bold text-sky-100">{saved.includes(drop.id) ? "Saved ✓" : "Save drop"}</button>{drop.product_url && <a href={drop.product_url} target="_blank" rel="noreferrer" className="rounded-full bg-sky-300 px-4 py-2 text-xs font-black text-[#03101b]">View drop ↗</a>}</div></div></article>)}</div> : <div className={panel + " mt-4 p-5"}><p className="text-sm text-zinc-300">No drops have been published yet.</p><p className="mt-1 text-xs text-zinc-500">New District releases and gear will appear here when TMD publishes them.</p></div>}
        </section>

        <section id="one-of-one" className="mt-10 scroll-mt-24">
          <div className="relative overflow-hidden rounded-[28px] border border-sky-300/25 bg-[radial-gradient(ellipse_at_90%_0%,rgba(14,165,233,.22),transparent_42%),linear-gradient(135deg,#101b2c,#070b12_72%)] p-6 sm:p-8">
            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border border-sky-200/10" />
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className={eyebrow}>THE DISTRICT APPRECIATION SERIES</p>
                <span className="rounded-full border border-sky-200/25 bg-sky-300/10 px-3 py-1.5 text-[9px] font-black tracking-[.18em] text-sky-100">QUARTERLY MEMBER GIFT</span>
              </div>
              <h2 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">ONE OF ONE.<br/><span className="text-sky-300">ONE AND DONE.</span></h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">Imagine opening a package from TMD and finding a piece made in a run so limited it will never come back. That’s the spirit of One of One. Every eligible active paid member is set to receive a surprise appreciation piece each quarter — our way of saying you’re not just watching the culture happen. You’re part of it.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4"><p className="text-2xl font-black text-sky-200">01</p><h3 className="mt-2 text-sm font-black">A surprise piece</h3><p className="mt-1 text-xs leading-5 text-zinc-400">A surprise TMD piece chosen for your quarterly member gift.</p></div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4"><p className="text-2xl font-black text-sky-200">02</p><h3 className="mt-2 text-sm font-black">Limited by design</h3><p className="mt-1 text-xs leading-5 text-zinc-400">Made in a limited run, then retired. No restocks. No second run.</p></div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4"><p className="text-2xl font-black text-sky-200">03</p><h3 className="mt-2 text-sm font-black">Every quarter</h3><p className="mt-1 text-xs leading-5 text-zinc-400">A new chance to feel the love from TMD every quarter.</p></div>
              </div>
              <div className="mt-6 rounded-2xl border border-sky-200/15 bg-sky-300/[.06] p-4 sm:p-5">
                <p className="text-[9px] font-black tracking-[.25em] text-sky-200">THE ONE-AND-DONE RULE</p>
                <p className="mt-2 text-sm leading-6 text-zinc-200">These pieces aren’t mass-market merch. They’re little chapters in TMD history, created for the people who make the District what it is. When a design’s run is finished, it’s archived for good. If you have one, you were there.</p>
              </div>
              <p className="mt-4 text-[10px] leading-5 text-zinc-500">Program preview: paid-member verification, quarterly fulfillment, shipping-address collection, and gift assignment are not activated in this beta yet. TMD will publish the eligibility cutoff and fulfillment details before the first gift cycle.</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {["Q1 · JAN–MAR","Q2 · APR–JUN","Q3 · JUL–SEP","Q4 · OCT–DEC"].map((quarter) => <div key={quarter} className={panel + " p-4 text-center"}><p className="text-[10px] font-black tracking-[.16em] text-sky-200">{quarter}</p><p className="mt-2 text-xs text-zinc-400">District appreciation</p></div>)}
          </div>
        </section>

        <section id="opportunities" className="mt-10 scroll-mt-24">
          <p className={eyebrow}>MAKE YOUR MOVE</p><h2 className="mt-2 text-2xl font-black">Opportunities</h2>
          <div className={panel + " mt-4 p-5 sm:p-6"}><div className="flex items-start gap-4"><span className="text-2xl text-sky-200">⌁</span><div><h3 className="font-black">Your next opportunity could start here.</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Have a talent, an idea, or just the energy to make something happen? This is where TMD will share ways to connect, collaborate, and help shape what comes next. Official opportunities will appear here as they open.</p><Link href="/apply" className="mt-4 inline-flex rounded-full border border-sky-300/25 px-4 py-2.5 text-xs font-bold text-sky-100">Apply to join TMD ↗</Link></div></div></div>
        </section>

        <section id="experiences" className="mt-10 scroll-mt-24">
          <p className={eyebrow}>GET OUT IN THE WORLD</p><h2 className="mt-2 text-2xl font-black">Events & experiences</h2>
          {loading ? <p className="mt-4 text-sm text-zinc-500">Loading experiences…</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[...events.map(event => ({...event, kind:"EVENT" as const})), ...popups.map(popup => ({...popup, kind:"POP-UP" as const}))].map(item => <article key={item.kind + item.id} className={panel + " overflow-hidden"}>{item.kind === "POP-UP" && item.image_url && <img src={item.image_url} alt="" className="h-40 w-full object-cover"/>}<div className="p-5"><p className={eyebrow}>{item.kind}</p><h3 className="mt-2 text-lg font-black">{item.title}</h3>{item.description && <p className="mt-2 text-sm leading-6 text-zinc-400">{item.description}</p>}<p className="mt-3 text-xs text-sky-100/80">{formatDate(item.event_date)}{item.location ? " · " + item.location : ""}</p><button onClick={() => toggleList(item.id, "interested")} className="mt-4 rounded-full border border-sky-300/25 px-4 py-2 text-xs font-bold text-sky-100">{interested.includes(item.id) ? "Interested ✓" : "I'm interested"}</button></div></article>)}
            {!events.length && !popups.length && <div className={panel + " p-5 sm:col-span-2"}><p className="text-sm text-zinc-300">No events or pop-ups have been announced yet.</p><p className="mt-1 text-xs text-zinc-500">Published experiences will show up here.</p></div>}
          </div>}
        </section>

        <section id="community" className="mt-10 scroll-mt-24">
          <p className={eyebrow}>WHAT'S HAPPENING INSIDE</p><h2 className="mt-2 text-2xl font-black">District announcements</h2>
          {loading ? <p className="mt-4 text-sm text-zinc-500">Loading announcements…</p> : announcements.length ? <div className="mt-4 space-y-3">{announcements.map(item => <article key={item.id} className={panel + " p-5"}><p className={eyebrow}>TMD UPDATE · {formatDate(item.created_at)}</p><h3 className="mt-2 text-lg font-black">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{item.body}</p></article>)}</div> : <div className={panel + " mt-4 p-5"}><p className="text-sm text-zinc-300">No District announcements yet.</p><p className="mt-1 text-xs text-zinc-500">Official updates and community project calls will appear here.</p></div>}
        </section>

        <section className={panel + " mt-10 p-5 sm:p-7"}>
          <p className={eyebrow}>THE MEMBERS DISTRICT</p><h2 className="mt-2 text-xl font-black">Don't just watch what's next. Be part of it.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">The District is being built for people who want more from the culture: closer connections, memorable experiences, limited TMD pieces, and a place to contribute. Step inside, meet your people, and help shape what comes next. Some membership and booking features are still being activated during beta.</p>
          <div className="mt-5 flex flex-wrap gap-2"><Link href="/explore" className="rounded-full bg-sky-300 px-5 py-3 text-xs font-black text-[#03101b]">Explore artists & culture</Link><Link href="/profile" className="rounded-full border border-white/15 px-5 py-3 text-xs font-bold text-white">Open your free profile</Link></div>
        </section>
        {notice && <p role="status" className="mt-5 rounded-xl border border-sky-300/15 bg-sky-400/[.06] p-3 text-xs leading-5 text-sky-100/80">{notice}</p>}
      </div>
    </main>
  );
}
