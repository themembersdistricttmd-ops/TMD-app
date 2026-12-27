"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { createClient } from "@/lib/supabase/client";
import * as tus from "tus-js-client";
import { SUPABASE_PUBLISHABLE_KEY } from "@/lib/supabase/config";

type Artist = {
  id: string;
  user_id: string | null;
  stage_name: string;
  bio: string | null;
  photo_url: string | null;
  avatar_url: string | null;
  cover_url: string | null;
};
type Release = {
  id: string;
  artist_id: string | null;
  title: string;
  submission_type: "song" | "video";
  created_at: string;
};
type Announcement = { id: string; title: string; body: string; created_at: string };

const tabs = [
  { id: "pulse", label: "The Pulse", mark: "◉" },
  { id: "artists", label: "Artists", mark: "✳" },
  { id: "music", label: "Music", mark: "♫" },
  { id: "experiences", label: "Experiences", mark: "⌁" },
  { id: "drops", label: "Drops", mark: "✦" },
] as const;
type DistrictTab = typeof tabs[number]["id"];

function SectionHeading({ eyebrow, title, href, action = "View all" }: { eyebrow: string; title: string; href?: string; action?: string }) {
  return <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">{eyebrow}</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h2></div>{href && <Link href={href} className="shrink-0 text-xs font-bold text-red-300 hover:text-white">{action} ↗</Link>}</div>;
}

export default function DistrictPage() {
  const [activeTab, setActiveTab] = useState<DistrictTab>("pulse");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const db = createClient();
      if (!db) { if (alive) setLoading(false); return; }
      try {
        const [artistResult, releaseResult, announcementResult] = await Promise.all([
          db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status", "active").order("created_at", { ascending: false }).limit(24),
          db.from("submissions").select("id,artist_id,title,submission_type,created_at").eq("status", "approved").in("submission_type", ["song", "video"]).order("created_at", { ascending: false }).limit(12),
          db.from("announcements").select("id,title,body,created_at").eq("published", true).order("created_at", { ascending: false }).limit(6),
        ]);
        if (artistResult.error) throw artistResult.error;
        if (releaseResult.error) throw releaseResult.error;
        if (!alive) return;
        const rows = (artistResult.data || []) as Omit<Artist, "avatar_url">[];
        const ids = rows.map((artist) => artist.user_id).filter((id): id is string => Boolean(id));
        const profileResult = ids.length
          ? await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id", ids)
          : { data: [] as { user_id: string; avatar_url: string | null; cover_url: string | null }[] };
        const profileMap = new Map((profileResult.data || []).map((profile) => [profile.user_id, profile]));
        setArtists(rows.map((artist) => {
          const profile = profileMap.get(artist.user_id || "");
          return { ...artist, avatar_url: profile?.avatar_url || artist.photo_url, cover_url: profile?.cover_url || artist.cover_url };
        }));
        setReleases((releaseResult.data || []) as Release[]);
        setAnnouncements(announcementResult.data || []);
      } catch {
        if (alive) setNotice("Some District updates couldn't load. Try refreshing in a moment.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  const featured = artists.find((artist) => artist.stage_name.trim().toLowerCase() === "wayne35") || artists[0] || null;
  const artistName = (id: string | null) => artists.find((artist) => artist.id === id)?.stage_name || "TMD Artist";
  const featuredHref = featured?.stage_name.toLowerCase() === "wayne35" ? "/wayne35" : featured ? "/artists/" + featured.id : "/explore";

  return (
    <main className="tmd-app-shell min-h-screen w-full overflow-x-clip bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">THE DISTRICT<span className="text-red-400">.</span></h1></div>
          <Link href="/profile" className="rounded-full border border-white/15 bg-white/[.04] px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-red-400/40">Your profile ↗</Link>
        </header>

        <DistrictThoughtCards />

        <nav aria-label="District sections" className="sticky top-0 z-30 -mx-4 mt-4 border-y border-white/10 bg-black/95 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto">
            {tabs.map((tab) => <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} aria-pressed={activeTab === tab.id} className={"flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-black transition " + (activeTab === tab.id ? "!border-red-500/60 !bg-red-600 !text-white shadow-[0_6px_24px_rgba(220,38,38,.18)]" : "border-white/10 bg-[#101010] text-zinc-400 hover:border-red-500/40 hover:text-white")}><span>{tab.mark}</span>{tab.label}</button>)}
          </div>
        </nav>

        {activeTab === "pulse" && <div className="mt-8 space-y-9">
          <section><SectionHeading eyebrow="FRESH OFF THE DISTRICT" title="New music & releases" href="/music" /><ReleaseShelf releases={releases.slice(0, 4)} artistName={artistName} loading={loading} audioRef={audioRef} /></section>
          <QuickLinks setActiveTab={setActiveTab} />
        </div>}

        {activeTab === "artists" && <section className="mt-8"><SectionHeading eyebrow="MEET THE PEOPLE MOVING CULTURE" title="District artists" href="/explore" action="Explore all" /><p className="mb-5 text-sm leading-6 text-zinc-400">Get familiar with the voices, faces, and creative energy in the roster.</p>{loading ? <LoadingGrid /> : artists.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{artists.map((artist) => <Link key={artist.id} href={artist.stage_name.toLowerCase() === "wayne35" ? "/wayne35" : "/artists/" + artist.id} className="group overflow-hidden rounded-[22px] border border-white/10 bg-[#0c0c0c] transition hover:-translate-y-1 hover:border-red-400/40"><div className="relative aspect-[4/5] overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_60%),#151010]">{artist.cover_url && <img src={artist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-65 transition duration-500 group-hover:scale-105" />}<div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/10" />{artist.avatar_url && <img src={artist.avatar_url} alt={artist.stage_name} className="absolute bottom-3 left-3 h-14 w-14 rounded-xl border border-white/30 object-cover shadow-xl" />}<span className="absolute right-3 top-3"><VerifiedBadge className="h-5 w-5" label="Verified TMD artist" /></span><div className="absolute bottom-4 left-[4.7rem] right-3"><h3 className="truncate text-base font-black">{artist.stage_name}</h3><p className="text-[10px] text-zinc-300">{artist.stage_name.toLowerCase() === "wayne35" ? "CEO / Founder" : "TMD Artist"}</p></div></div></Link>)}</div> : <EmptyState title="The roster is getting ready." body="Approved artist profiles will appear here as they join the District." href="/explore" action="Explore TMD" />}</section>}

        {activeTab === "music" && <section className="mt-8"><SectionHeading eyebrow="ON REPEAT IN THE DISTRICT" title="Music & releases" href="/music" action="Open TMD Music" /><p className="mb-5 text-sm leading-6 text-zinc-400">New sounds and approved releases from the TMD roster.</p><ReleaseShelf releases={releases} artistName={artistName} loading={loading} audioRef={audioRef} /><Link href="/music" className="mt-6 inline-flex rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white hover:bg-red-500">Open the music experience ↗</Link></section>}

        {activeTab === "experiences" && <section className="mt-8"><SectionHeading eyebrow="MORE THAN WHAT'S ON SCREEN" title="Experiences" href="/series" action="Watch TMD Originals" /><div className="grid gap-3 sm:grid-cols-2"><Link href="/series" className="group relative min-h-[230px] overflow-hidden rounded-[24px] border border-white/10 bg-[radial-gradient(ellipse_at_80%_10%,rgba(220,38,38,.25),transparent_55%),linear-gradient(130deg,#201010,#090909)] p-6 transition hover:border-red-400/40"><p className="text-3xl text-red-300">▶</p><h3 className="mt-10 text-2xl font-black">TMD Originals</h3><p className="mt-2 max-w-sm text-sm leading-6 text-zinc-400">Series, stories, and real moments from inside the culture.</p><span className="mt-5 inline-block text-xs font-bold text-red-300">Watch now ↗</span></Link><div className="rounded-[24px] border border-white/10 bg-[#0d0d0d] p-6"><p className="text-[9px] font-black tracking-[.28em] text-red-300">DISTRICT BULLETIN</p><h3 className="mt-3 text-xl font-black">What's coming up</h3>{loading ? <p className="mt-4 text-sm text-zinc-500">Loading updates…</p> : announcements.length ? <div className="mt-4 space-y-4">{announcements.slice(0, 4).map((item) => <article key={item.id} className="border-t border-white/10 pt-3"><h4 className="text-sm font-bold">{item.title}</h4><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{item.body}</p></article>)}</div> : <p className="mt-4 text-sm leading-6 text-zinc-500">New pop-ups, showcases, and District announcements will appear here.</p>}</div></div></section>}

        {activeTab === "drops" && <section className="mt-8"><SectionHeading eyebrow="TMD GEAR · LIMITED RELEASES" title="The Drops" href="/closet" action="Enter the Closet" /><div className="relative mt-5 overflow-hidden rounded-[26px] border border-red-500/25 bg-[radial-gradient(ellipse_at_85%_5%,rgba(220,38,38,.25),transparent_45%),linear-gradient(120deg,#1a090b,#080808_72%)] p-7 sm:p-10"><p className="text-[9px] font-black tracking-[.32em] text-red-300">THE MEMBERS DISTRICT COLLECTION</p><h3 className="mt-3 text-3xl font-black sm:text-5xl">WEAR THE<br/><span className="text-red-300">DISTRICT.</span></h3><p className="mt-3 max-w-lg text-sm leading-6 text-zinc-300">Limited pieces, TMD essentials, and drops made for the culture. Step inside the Closet and see what’s on the rack.</p><Link href="/closet" className="mt-6 inline-flex rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">Enter the TMD Closet ↗</Link></div></section>}

        {notice && <p role="status" className="mt-7 rounded-xl border border-red-300/15 bg-red-400/[.06] p-3 text-xs text-red-100/80">{notice}</p>}
        <footer className="mt-12 border-t border-white/10 pt-5 text-[9px] font-black tracking-[.28em] text-zinc-600">THE MEMBERS DISTRICT · A KILLA KEN FOLK EXPERIENCE</footer>
      </div>
    </main>
  );
}



function DistrictThoughtCards() {
  type DeckCard = {
    id: string;
    authorId: string;
    name: string;
    avatar: string | null;
    thought: string;
    mediaUrl: string | null;
    mediaType: "image" | "video" | null;
    createdAt: string;
  };
  const [userId, setUserId] = useState<string | null>(null);
  const [ownArtist, setOwnArtist] = useState<{ name: string; avatar: string | null }>({ name: "TMD ARTIST", avatar: null });
  const [canPost, setCanPost] = useState(false);
  const [deck, setDeck] = useState<DeckCard[]>([]);
  const [active, setActive] = useState(0);
  const [draft, setDraft] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [notice, setNotice] = useState("");
  const [dragX, setDragX] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const submittingRef = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const db = createClient();

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!db) { if (alive) setLoading(false); return; }
      try {
        const [{ data: { session } }, artistResult, thoughtResult] = await Promise.all([
          db.auth.getSession(),
          db.from("artist_profiles").select("id,user_id,stage_name,photo_url").eq("status", "active").limit(100),
          db.from("artist_thoughts").select("id,author_id,body,media_url,media_type,created_at").gte("created_at", (() => { const today = new Date(); today.setHours(0, 0, 0, 0); return today.toISOString(); })()).order("created_at", { ascending: false }).limit(150),
        ]);
        if (artistResult.error) throw artistResult.error;
        if (thoughtResult.error) throw thoughtResult.error;

        const currentUser = session?.user?.id || null;
        const activeArtists = artistResult.data || [];
        const artistByUser = new Map(activeArtists.map((artist: any) => [artist.user_id, artist]));
        const artistIds = activeArtists.map((artist: any) => artist.user_id).filter(Boolean);
        const profileResult = artistIds.length
          ? await db.from("member_profiles").select("user_id,avatar_url").in("user_id", artistIds)
          : { data: [] as { user_id: string; avatar_url: string | null }[] };
        const avatarByUser = new Map((profileResult.data || []).map((profile: any) => [profile.user_id, profile.avatar_url]));

        const thoughtCards: DeckCard[] = (thoughtResult.data || [])
          .filter((thought: any) => artistByUser.has(thought.author_id))
          .map((thought: any) => {
            const artist: any = artistByUser.get(thought.author_id);
            return {
              id: thought.id,
              authorId: thought.author_id,
              name: artist.stage_name || "TMD ARTIST",
              avatar: avatarByUser.get(thought.author_id) || artist.photo_url || null,
              thought: thought.body || "",
              mediaUrl: thought.media_url || null,
              mediaType: thought.media_type || null,
              createdAt: thought.created_at,
            };
          });

        for (let i = thoughtCards.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [thoughtCards[i], thoughtCards[j]] = [thoughtCards[j], thoughtCards[i]];
        }
        if (alive) {
          setUserId(currentUser);
          const currentArtist: any = activeArtists.find((artist: any) => artist.user_id === currentUser);
          setOwnArtist({ name: currentArtist?.stage_name || "TMD ARTIST", avatar: avatarByUser.get(currentUser || "") || currentArtist?.photo_url || null });
          setCanPost(Boolean(currentUser && currentArtist));
          setDeck(thoughtCards);
          setActive(0);
        }
      } catch {
        if (alive) setNotice("The Artist Thoughts deck couldn't load. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  async function publish() {
    const body = draft.trim();
    const file = mediaFile;
    if ((!body && !file) || !db || !userId || !canPost || saving || submittingRef.current) return;
    submittingRef.current = true;
    if (file && !file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setNotice("Choose a photo or video for your thought.");
      return;
    }
    const extension = file?.name.split(".").pop()?.toLowerCase() || "";
    const imageExtensions = ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "avif"];
    const videoExtensions = ["mp4", "mov", "m4v", "webm", "3gp"];
    const isVideo = Boolean(file && (file.type.startsWith("video/") || videoExtensions.includes(extension)));
    const isImage = Boolean(file && (file.type.startsWith("image/") || imageExtensions.includes(extension)));
    if (file && !isImage && !isVideo) {
      setNotice("That file format isn't supported. Choose a photo or video.");
      return;
    }
    if (file && file.size > 100 * 1024 * 1024) {
      setNotice("Photos and videos must be 100 MB or smaller.");
      return;
    }
    const mimeByExtension: Record<string, string> = {
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
      gif: "image/gif", heic: "image/heic", heif: "image/heif", avif: "image/avif",
      mp4: "video/mp4", mov: "video/quicktime", m4v: "video/x-m4v",
      webm: "video/webm", "3gp": "video/3gpp",
    };
    const contentType = file
      ? (mimeByExtension[extension] || file.type || (isVideo ? "video/mp4" : "image/jpeg"))
      : null;

    // Put the card in the visible deck immediately; persistence happens after the UI update.
    const optimisticId = "pending-" + crypto.randomUUID();
    const previewUrl = file ? URL.createObjectURL(file) : null;
    const optimisticCard: DeckCard = {
      id: optimisticId,
      authorId: userId,
      name: ownArtist.name,
      avatar: ownArtist.avatar,
      thought: body,
      mediaUrl: previewUrl,
      mediaType: file ? (isVideo ? "video" : "image") : null,
      createdAt: new Date().toISOString(),
    };
    setDeck(current => [optimisticCard, ...current]);
    setActive(0);
    setDragX(0);
    setSaving(true);
    setUploadProgress(0);
    setNotice("");

    let storagePath: string | null = null;
    try {
      const { data: authData, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!authData.user || authData.user.id !== userId) throw new Error("Your sign-in expired. Sign in again and retry.");
      let mediaUrl: string | null = null;
      const mediaType = file ? (isVideo ? "video" : "image") : null;
      if (file) {
        storagePath = userId + "/" + crypto.randomUUID() + "." + (extension || (isVideo ? "mp4" : "jpg"));
        const { data: { session } } = await db.auth.getSession();
        if (!session?.access_token) throw new Error("Your sign-in expired. Sign in again and retry the upload.");
        await new Promise<void>((resolve, reject) => {
          const upload = new tus.Upload(file, {
            endpoint: "https://yrcsmmdidcpiufmksrpd.storage.supabase.co/storage/v1/upload/resumable",
            retryDelays: [0, 3000, 5000, 10000, 20000],
            headers: {
              authorization: "Bearer " + session.access_token,
              apikey: SUPABASE_PUBLISHABLE_KEY,
            },
            uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            chunkSize: 6 * 1024 * 1024,
            metadata: {
              bucketName: "tmd-thoughts",
              objectName: storagePath as string,
              contentType: contentType as string,
              cacheControl: "3600",
            },
            onError: reject,
            onProgress: (bytesSent, bytesTotal) => {
              setUploadProgress(Math.min(100, Math.round((bytesSent / bytesTotal) * 100)));
            },
            onSuccess: () => resolve(),
          });
          upload.start();
        });
        mediaUrl = db.storage.from("tmd-thoughts").getPublicUrl(storagePath).data.publicUrl;
      }

      const { data, error } = await db.from("artist_thoughts")
        .insert({ author_id: userId, body: body || null, media_url: mediaUrl, media_type: mediaType, storage_path: storagePath })
        .select("id,author_id,body,media_url,media_type,created_at")
        .single();
      if (error) throw error;

      const savedCard: DeckCard = {
        id: data.id,
        authorId: data.author_id,
        name: ownArtist.name,
        avatar: ownArtist.avatar,
        thought: data.body || "",
        mediaUrl: data.media_url || null,
        mediaType: data.media_type || null,
        createdAt: data.created_at,
      };
      setDeck(current => current.map(item => item.id === optimisticId ? savedCard : item));
      setDraft("");
      setMediaFile(null);
      setNotice("Thought card added to the deck.");
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    } catch (error) {
      if (storagePath) await db.storage.from("tmd-thoughts").remove([storagePath]);
      setDeck(current => current.filter(item => item.id !== optimisticId));
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setNotice(error instanceof Error ? "Couldn't publish the thought: " + error.message : "Your thought couldn't be saved. Please try again.");
    } finally {
      submittingRef.current = false;
      setSaving(false);
      setUploadProgress(0);
    }
  }

  function completeSwipe(direction: number) {
    if (leaving || !deck.length) return;
    setLeaving(true);
    setDragX(direction * 900);
    window.setTimeout(() => {
      setDeck(current => {
        if (active + 1 < current.length) return current;
        const shuffled = [...current];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
      });
      setActive(current => current + 1 < deck.length ? current + 1 : 0);
      setDragX(0);
      setLeaving(false);
    }, 220);
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (leaving) return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointerStart.current || leaving) return;
    setDragX(event.clientX - pointerStart.current.x);
  }
  function onPointerUp() {
    if (!pointerStart.current) return;
    const distance = dragX;
    pointerStart.current = null;
    if (Math.abs(distance) > 90) completeSwipe(distance > 0 ? 1 : -1);
    else setDragX(0);
  }
  function onPointerCancel() {
    pointerStart.current = null;
    if (!leaving) setDragX(0);
  }

  const orbMarks = ["✦", "✧", "✥", "✣", "✤", "✺", "✷"];
  const card = deck[active] || null;
  const selectedMediaIsVideo = Boolean(mediaFile && (
    mediaFile.type.startsWith("video/") || ["mp4", "mov", "m4v", "webm", "3gp"].some(ext => mediaFile.name.toLowerCase().endsWith("." + ext))
  ));

  return (
    <section className="mt-5" aria-label="Artist Daily Thoughts">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · ARTIST DECK</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Daily Thoughts<span className="text-red-400">.</span></h2>
        </div>
        <span className="rounded-full border border-red-500/30 bg-red-500/[.08] px-3 py-1.5 text-[9px] font-black tracking-[.15em] text-red-200">ARTIST THOUGHT DECK</span>
      </div>

      {canPost && (
        <form onSubmit={event => { event.preventDefault(); void publish(); }} className="mb-4 rounded-[20px] border border-white/10 bg-[#0b0b0b] p-4">
          <label htmlFor="district-daily-thought" className="block text-[9px] font-black tracking-[.18em] text-zinc-400">ADD A NEW DAILY THOUGHT</label>
          <textarea id="district-daily-thought" value={draft} onChange={event => setDraft(event.target.value.slice(0, 500))} maxLength={500} rows={3} placeholder="What's on your mind today?" className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/50 p-3 text-sm leading-5 text-white outline-none placeholder:text-zinc-600 focus:border-red-500/50" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-zinc-200 transition hover:border-red-400/60 hover:text-white">
              <span aria-hidden="true">＋</span> Add photo or video
              <input type="file" accept="image/*,video/*,.heic,.heif,.avif,.mov,.m4v,.3gp" className="sr-only" onChange={event => { setMediaFile(event.target.files?.[0] || null); setNotice(""); event.currentTarget.value = ""; }} />
            </label>
            <span className="text-[10px] text-zinc-600">{draft.length}/500</span>
          </div>
          {mediaFile && <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/40 px-3 py-2"><span className="min-w-0 truncate text-xs text-zinc-300">{selectedMediaIsVideo ? "VIDEO" : "PHOTO"} · {mediaFile.name}</span><button type="button" onClick={() => setMediaFile(null)} className="shrink-0 text-xs text-red-300">Remove</button></div>}
          {saving && mediaFile && <div className="mt-3">
            <div className="mb-1 flex justify-between text-[10px] text-zinc-400"><span>Uploading media…</span><span>{uploadProgress}%</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-red-500 transition-[width]" style={{ width: uploadProgress + "%" }} /></div>
          </div>}
          <div className="mt-3 flex justify-end">
            <button type="submit" disabled={(!draft.trim() && !mediaFile) || saving} className="rounded-full bg-red-600 px-5 py-2.5 text-xs font-black text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40">{saving ? (mediaFile ? "UPLOADING " + uploadProgress + "%…" : "ADDING CARD…") : "＋ ADD THOUGHT CARD"}</button>
          </div>
        </form>
      )}

      <div className="rounded-[24px] border border-white/10 bg-[#0b0b0b] p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <p className="text-[9px] font-black tracking-[.22em] text-zinc-500">SWIPE THROUGH ARTIST THOUGHTS</p>
          <p className="text-[10px] font-bold tabular-nums text-zinc-500">{deck.length ? (active + 1) + " / " + deck.length : "0 CARDS"}</p>
        </div>

        {loading ? (
          <div className="flex min-h-[520px] items-center justify-center text-xs text-zinc-500">Loading artist thoughts…</div>
        ) : card ? (
          <div className="relative mx-auto h-[570px] w-full max-w-[390px] select-none" style={{ touchAction: "pan-y" }}>
            {deck.slice(active + 1, active + 3).map((underCard, index) => (
              <div key={underCard.id} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px] border-[4px] border-[#80623a] bg-[#cbb47e] shadow-xl" style={{ zIndex: 2 - index, transform: "translateY(" + ((index + 1) * 11) + "px) scale(" + (1 - (index + 1) * 0.025) + ")", transformOrigin: "top center" }}>
                <div className="flex items-center justify-between px-4 py-3 text-sm font-black text-[#261b0e]"><span className="truncate">{underCard.name}</span><span className="text-[10px]">✦ ✦ ✦</span></div>
                <div className="mx-3 aspect-[1/0.82] overflow-hidden border-[3px] border-[#72552f] bg-[#160e0c]">{underCard.mediaUrl && underCard.mediaType === "image" ? <img src={underCard.mediaUrl} alt="" className="h-full w-full object-cover" /> : underCard.mediaUrl && underCard.mediaType === "video" ? <video src={underCard.mediaUrl} muted playsInline className="h-full w-full object-cover" /> : underCard.avatar && <img src={underCard.avatar} alt="" className="h-full w-full object-cover" />}</div>
              </div>
            ))}

            <div
              key={card.id}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              className="absolute inset-0 z-10 cursor-grab overflow-hidden rounded-[22px] border-[4px] border-[#a17b43] bg-[#d7c18d] p-2 text-[#261b0e] shadow-[0_20px_60px_rgba(0,0,0,.55)] active:cursor-grabbing"
              style={{ transform: "translateX(" + dragX + "px) rotate(" + (dragX / 22) + "deg)", transition: leaving || !pointerStart.current ? "transform 220ms ease-out" : "none", touchAction: "pan-y" }}
            >
              <div className="flex min-h-9 items-center justify-between gap-2 border-b border-[#72552f]/60 px-2 pb-2 pt-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-black">{card.name}</span>
                  <VerifiedBadge className="h-[15px] w-[15px]" label="Verified TMD artist" />
                </div>
                <div className="flex shrink-0 items-center gap-0.5" aria-label="Seven original wish orbs">
                  {orbMarks.map((mark, index) => <span key={index} className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#9b6824] text-[9px] text-[#783d0c] shadow-[inset_0_1px_4px_rgba(255,255,255,.8),0_1px_3px_rgba(0,0,0,.3)]" style={{ background: "radial-gradient(circle at 32% 26%, #fff4bf 0%, #f6c75d 34%, #d88720 72%, #8d4d13 100%)" }}>{mark}</span>)}
                </div>
              </div>
              <div className="relative mt-2 aspect-[1/0.82] overflow-hidden border-[3px] border-[#72552f] bg-[#160e0c]">
                {card.mediaUrl && card.mediaType === "image" ? <img src={card.mediaUrl} alt={card.name + " thought"} draggable={false} className="h-full w-full object-cover" /> : card.mediaUrl && card.mediaType === "video" ? <video src={card.mediaUrl} controls playsInline loop muted className="h-full w-full object-cover" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} /> : card.avatar ? <img src={card.avatar} alt={card.name + " profile"} draggable={false} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-7xl text-[#c4a66c]">{card.name.slice(0, 1).toUpperCase()}</div>}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
              </div>
              <div className="mt-2 flex items-center justify-between border-b border-[#72552f]/50 px-1 pb-1">
                <span className="text-[9px] font-black tracking-[.12em]">DAILY THOUGHT</span>
                <span className="text-[8px] font-black">[ARTIST / STATUS]</span>
              </div>
              <div className="mt-2 min-h-[112px] border border-[#80623a] bg-[#f0e4c2] p-3">
                <p className="text-[8px] font-black tracking-[.14em] text-[#72552f]">THOUGHT OF THE DAY</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-5 text-[#241b10]">{card.thought}</p>
              </div>
              <div className="flex items-center justify-between px-1 pb-1 pt-2 text-[8px] font-black tracking-[.12em] text-[#5c4729]">
                <span>THE MEMBERS DISTRICT</span>
                <span>ATK {card.name.toLowerCase() === "wayne35" ? "3500" : "0000"} · DEF {card.name.toLowerCase() === "wayne35" ? "3500" : "0000"}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-sm py-12 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#a17b43] bg-[#d7c18d] text-4xl text-[#72552f]">✦</div>
            <h3 className="mt-4 text-lg font-black">No artist thoughts yet.</h3>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Artist cards appear here only after an approved artist shares a thought.</p>
          </div>
        )}
        {notice && <p role="status" className="mt-3 text-xs text-red-200">{notice}</p>}
        {card && <p className="mt-3 text-center text-[9px] font-bold tracking-[.12em] text-zinc-600">SWIPE LEFT OR RIGHT TO SEE THE NEXT THOUGHT</p>}
      </div>
    </section>
  );
}

function ReleaseShelf({ releases, artistName, loading, audioRef }: { releases: Release[]; artistName: (id: string | null) => string; loading: boolean; audioRef: React.RefObject<HTMLAudioElement | null> }) {
  if (loading) return <LoadingGrid />;
  if (!releases.length) return <EmptyState title="The next release is loading." body="Approved TMD songs and videos will show here as they arrive." href="/music" action="Open TMD Music" />;
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{releases.map((release) => <article key={release.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0c0c0c]"><div className="flex aspect-[16/8] items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_60%),linear-gradient(135deg,#1a1010,#080808)]"><span className="text-5xl text-red-200">{release.submission_type === "song" ? "♫" : "▶"}</span></div><div className="p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">{release.submission_type === "song" ? "TMD MUSIC" : "TMD VIDEO"}</p><h3 className="mt-1 truncate text-sm font-black">{release.title}</h3><p className="mt-1 text-[10px] text-zinc-500">{artistName(release.artist_id)}</p>{release.submission_type === "song" ? <audio ref={audioRef} controls preload="none" className="mt-3 h-8 w-full" src={"/api/releases/" + encodeURIComponent(release.id)}>Audio playback is not supported.</audio> : <Link href="/explore" className="mt-3 inline-flex text-xs font-bold text-red-300">Watch in Explore ↗</Link>}</div></article>)}</div>;
}

function QuickLinks({ setActiveTab }: { setActiveTab: (tab: DistrictTab) => void }) {
  return <section><SectionHeading eyebrow="PICK YOUR NEXT MOVE" title="Explore the District" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{label:"Meet the artists",tab:"artists" as const,mark:"✳"},{label:"Find your next track",tab:"music" as const,mark:"♫"},{label:"See what's coming",tab:"experiences" as const,mark:"⌁"},{label:"Shop TMD drops",tab:"drops" as const,mark:"✦"}].map((item)=><button key={item.tab} type="button" onClick={()=>setActiveTab(item.tab)} className="rounded-[20px] border border-white/10 bg-[#0c0c0c] p-4 text-left transition hover:border-red-400/40"><span className="text-2xl text-red-300">{item.mark}</span><p className="mt-3 text-sm font-black">{item.label}</p><span className="mt-2 inline-block text-[10px] font-bold text-red-300">Explore ↗</span></button>)}</div></section>;
}

function LoadingGrid() {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0,1,2].map((item)=><div key={item} className="aspect-[4/5] animate-pulse rounded-[22px] border border-white/10 bg-[#101010]" />)}</div>;
}
function EmptyState({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return <div className="rounded-[22px] border border-white/10 bg-[#0c0c0c] p-6"><h3 className="text-lg font-black">{title}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">{body}</p><Link href={href} className="mt-4 inline-flex text-xs font-bold text-red-300">{action} ↗</Link></div>;
}
