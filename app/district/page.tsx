"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { createClient } from "@/lib/supabase/client";
import * as tus from "tus-js-client";
import Cropper from "react-easy-crop";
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


function SectionHeading({ eyebrow, title, href, action = "View all" }: { eyebrow: string; title: string; href?: string; action?: string }) {
  return <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">{eyebrow}</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h2></div>{href && <Link href={href} className="shrink-0 text-xs font-bold text-red-300 hover:text-white">{action} ↗</Link>}</div>;
}

export default function DistrictPage() {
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

  const artistName = (id: string | null) => artists.find((artist) => artist.id === id)?.stage_name || "TMD Artist";

  return (
    <main className="tmd-app-shell min-h-screen w-full overflow-x-clip bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">THE DISTRICT<span className="text-red-400">.</span></h1></div>
          <Link href="/profile" className="rounded-full border border-white/15 bg-white/[.04] px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-red-400/40">Your profile ↗</Link>
        </header>

        <DistrictThoughtCards />

        <div className="mt-7 space-y-8">
          <section aria-label="District pulse">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><p className="text-[9px] font-black tracking-[.3em] text-red-300">WHAT'S MOVING RIGHT NOW</p><h2 className="mt-1 text-xl font-black">District Pulse<span className="text-red-400">.</span></h2></div>
              <span className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/[.07] px-3 py-1.5 text-[9px] font-black tracking-wider text-red-200"><span className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]" /> LIVE UPDATES</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-[#0c0c0c] p-3"><p className="text-2xl font-black tabular-nums">{loading ? "—" : artists.length}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-zinc-500">Artists</p></div>
              <div className="rounded-2xl border border-white/10 bg-[#0c0c0c] p-3"><p className="text-2xl font-black tabular-nums">{loading ? "—" : releases.length}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-zinc-500">Releases</p></div>
              <div className="rounded-2xl border border-white/10 bg-[#0c0c0c] p-3"><p className="text-2xl font-black tabular-nums">{loading ? "—" : announcements.length}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-zinc-500">Bulletins</p></div>
            </div>
          </section>

          <section className="overflow-hidden rounded-[22px] border border-red-500/20 bg-[radial-gradient(ellipse_at_100%_0%,rgba(220,38,38,.16),transparent_55%),#0c0c0c] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE CONVERSATION</p></div>
            <h2 className="mt-3 max-w-xl text-xl font-black leading-tight sm:text-2xl">What are you building that the world hasn't seen yet?</h2>
            <p className="mt-2 max-w-xl text-xs leading-5 text-zinc-400">A space for the ideas, work-in-progress, and conversations shaping the culture inside The Members District.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link href="/profile" className="rounded-full bg-red-600 px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-red-500">SHARE WHAT YOU'RE BUILDING ↗</Link>
              <span className="text-[9px] font-semibold text-zinc-600">COMMUNITY VOICES BELONG HERE</span>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">FROM THE TMD TEAM</p><h2 className="mt-1 text-xl font-black">District Bulletin<span className="text-red-400">.</span></h2></div><span className="text-[9px] font-bold tracking-wider text-zinc-600">OFFICIAL UPDATES</span></div>
            {loading ? <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#0c0c0c]" /> : announcements.length ? <div className="space-y-2">{announcements.slice(0, 3).map((item, index) => <article key={item.id} className="rounded-2xl border border-white/10 bg-[#0c0c0c] p-4"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/[.08] text-sm font-black text-red-300">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0"><h3 className="text-sm font-black">{item.title}</h3><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-zinc-400">{item.body}</p><p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-zinc-600">{new Date(item.created_at).toLocaleDateString()}</p></div></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-white/10 bg-[#0a0a0a] p-5"><p className="text-sm font-bold text-zinc-300">The board is quiet for now.</p><p className="mt-1 text-xs leading-5 text-zinc-500">Official announcements and community updates will show up here when they're published.</p></div>}
          </section>

          <section>
            <div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">NEW FROM THE ROSTER</p><h2 className="mt-1 text-xl font-black">Fresh off the block<span className="text-red-400">.</span></h2></div><Link href="/music" className="text-[10px] font-bold text-red-300">Open TMD Music ↗</Link></div>
            {loading ? <div className="h-28 animate-pulse rounded-2xl border border-white/10 bg-[#0c0c0c]" /> : releases.length ? <div className="space-y-2">{releases.slice(0, 3).map((release) => <article key={release.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0c0c0c] p-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[radial-gradient(circle,rgba(220,38,38,.22),#171010)] text-xl text-red-200">{release.submission_type === "song" ? "♫" : "▶"}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{release.title}</p><p className="mt-1 text-[10px] text-zinc-500">{artistName(release.artist_id)} · {release.submission_type === "song" ? "Music" : "Video"}</p></div><span className="text-[9px] font-bold text-zinc-600">{new Date(release.created_at).toLocaleDateString()}</span></article>)}</div> : <div className="rounded-2xl border border-dashed border-white/10 bg-[#0a0a0a] p-5"><p className="text-sm font-bold text-zinc-300">Something new is on the way.</p><p className="mt-1 text-xs leading-5 text-zinc-500">Approved TMD releases will appear here as they land.</p></div>}
          </section>
        </div>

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
  const [mentionResults, setMentionResults] = useState<{ user_id: string; username: string; display_name: string }[]>([]);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [cropOriginalFile, setCropOriginalFile] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [notice, setNotice] = useState("");
  const [dragX, setDragX] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [expandedVideo, setExpandedVideo] = useState(false);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const expandedVideoRef = useRef<HTMLVideoElement | null>(null);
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

  useEffect(() => {
    const match = draft.match(/(?:^|\s)@([a-zA-Z0-9_]{1,24})$/);
    if (!match || !db || !userId) { setMentionResults([]); setMentionOpen(false); return; }
    let alive = true;
    const query = match[1];
    const timer = window.setTimeout(async () => {
      const { data } = await db.from("member_profiles")
        .select("user_id,username,display_name")
        .not("username", "is", null)
        .ilike("username", query + "%")
        .neq("user_id", userId)
        .order("username")
        .limit(8);
      if (!alive) return;
      setMentionResults((data || []) as { user_id: string; username: string; display_name: string }[]);
      setMentionOpen(Boolean(data?.length));
    }, 180);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [draft, userId]);

  function insertMention(member: { user_id: string; username: string; display_name: string }) {
    const match = draft.match(/(?:^|\s)@([a-zA-Z0-9_]{1,24})$/);
    if (!match) return;
    const tokenStart = draft.length - match[0].length + (match[0].startsWith(" ") ? 1 : 0);
    setDraft((draft.slice(0, tokenStart) + "@" + member.username + " ").slice(0, 500));
    setMentionResults([]);
    setMentionOpen(false);
  }

  function selectThoughtMedia(file: File | null) {
    if (!file) return;
    setNotice("");
    if (file.type.startsWith("image/") || /\\.(jpg|jpeg|png|webp|gif|heic|heif|avif)$/i.test(file.name)) {
      if (file.size > 100 * 1024 * 1024) { setNotice("Photos and videos must be 100 MB or smaller."); return; }
      if (cropSource) URL.revokeObjectURL(cropSource);
      setCropOriginalFile(file);
      setCropSource(URL.createObjectURL(file));
      setCrop({ x: 0, y: 0 });
      setCropZoom(1);
      setCroppedAreaPixels(null);
      return;
    }
    setMediaFile(file);
  }

  async function applyPhotoCrop() {
    if (!cropSource || !cropOriginalFile || !croppedAreaPixels) return;
    try {
      const image = new Image();
      image.src = cropSource;
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("This photo format can't be cropped in this browser.")); });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(croppedAreaPixels.width);
      canvas.height = Math.round(croppedAreaPixels.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Photo crop isn't supported on this device.");
      context.drawImage(image, croppedAreaPixels.x, croppedAreaPixels.y, croppedAreaPixels.width, croppedAreaPixels.height, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error("Couldn't create the cropped photo.")), "image/jpeg", 0.94));
      const baseName = cropOriginalFile.name.replace(/\\.[^.]+$/, "") || "tmd-photo";
      setMediaFile(new File([blob], baseName + "-cropped.jpg", { type: "image/jpeg", lastModified: Date.now() }));
      URL.revokeObjectURL(cropSource);
      setCropSource(null);
      setCropOriginalFile(null);
      setCroppedAreaPixels(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't crop that photo.");
    }
  }

  async function publish() {
    const body = draft.trim();
    const file = mediaFile;
    if ((!body && !file) || !db || !userId || !canPost || saving || submittingRef.current) return;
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

    submittingRef.current = true;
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

  const card = deck[active] || null;
  useEffect(() => {
    setVideoMuted(false);
    setExpandedVideo(false);
    if (activeVideoRef.current) activeVideoRef.current.muted = false;
    if (expandedVideoRef.current) expandedVideoRef.current.muted = false;
  }, [card?.id]);
  useEffect(() => {
    const inlineVideo = activeVideoRef.current;
    const expanded = expandedVideoRef.current;
    if (expandedVideo) {
      inlineVideo?.pause();
      if (expanded) void expanded.play().catch(() => {});
    } else if (inlineVideo) {
      void inlineVideo.play().catch(() => {});
    }
  }, [expandedVideo]);
  const selectedMediaIsVideo = Boolean(mediaFile && (
    mediaFile.type.startsWith("video/") || ["mp4", "mov", "m4v", "webm", "3gp"].some(ext => mediaFile.name.toLowerCase().endsWith("." + ext))
  ));

  return (
    <section className="mt-5" aria-label="Artist Daily Thoughts">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          
          <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Artist Thoughts<span className="text-red-400">.</span></h2>
        </div>
        
      </div>

      {cropSource && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-4" role="dialog" aria-modal="true" aria-label="Crop photo before publishing">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#101010] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between"><div><p className="text-[9px] font-black tracking-[.22em] text-red-300">PHOTO EDITOR</p><h3 className="mt-1 text-lg font-black text-white">Crop before posting</h3></div><button type="button" onClick={() => { URL.revokeObjectURL(cropSource); setCropSource(null); setCropOriginalFile(null); }} className="rounded-full px-3 py-1 text-sm text-zinc-400 hover:text-white">Cancel</button></div>
            <div className="relative h-[min(62vh,440px)] w-full overflow-hidden rounded-xl bg-black"><Cropper image={cropSource} crop={crop} zoom={cropZoom} aspect={1 / 0.82} onCropChange={setCrop} onZoomChange={setCropZoom} onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)} /></div>
            <div className="mt-4 flex items-center gap-3"><span className="text-[10px] font-bold tracking-wider text-zinc-400">ZOOM</span><input aria-label="Photo zoom" type="range" min={1} max={3} step={0.01} value={cropZoom} onChange={event => setCropZoom(Number(event.target.value))} className="w-full accent-red-500" /></div>
            <p className="mt-2 text-[10px] text-zinc-500">Drag the photo to reposition it. This crop matches the Artist Thoughts card frame.</p>
            <button type="button" onClick={() => void applyPhotoCrop()} disabled={!croppedAreaPixels} className="mt-4 w-full rounded-full bg-red-600 px-5 py-3 text-xs font-black tracking-wider text-white hover:bg-red-500 disabled:opacity-40">USE CROPPED PHOTO</button>
          </div>
        </div>
      )}

      {canPost && (
        <form onSubmit={event => { event.preventDefault(); void publish(); }} className="mb-4 rounded-[20px] border border-white/10 bg-[#0b0b0b] p-4">
          <label htmlFor="district-daily-thought" className="block text-[9px] font-black tracking-[.18em] text-zinc-400">ADD A NEW DAILY THOUGHT</label>
          <div className="relative mt-2">
            <textarea id="district-daily-thought" value={draft} onChange={event => setDraft(event.target.value.slice(0, 500))} maxLength={500} rows={3} placeholder="What's on your mind today? Type @ to mention any TMD member." className="w-full resize-none rounded-xl border border-white/10 bg-black/50 p-3 text-sm leading-5 text-white outline-none placeholder:text-zinc-600 focus:border-red-500/50" />
            {mentionOpen && <div role="listbox" aria-label="TMD member mentions" className="absolute left-2 right-2 top-full z-40 mt-1 max-h-52 overflow-y-auto rounded-xl border border-white/15 bg-[#171717] p-1 shadow-2xl">
              {mentionResults.map(member => <button key={member.user_id} type="button" role="option" onClick={() => insertMention(member)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-red-500/15">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-black text-red-200">{member.display_name.slice(0,1).toUpperCase()}</span>
                <span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{member.display_name}</span><span className="block text-[10px] text-zinc-400">@{member.username}</span></span>
              </button>)}
            </div>}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-zinc-200 transition hover:border-red-400/60 hover:text-white">
              <span aria-hidden="true">＋</span> Add photo or video
              <input type="file" accept="image/*,video/*,.heic,.heif,.avif,.mov,.m4v,.3gp" className="sr-only" onChange={event => { selectThoughtMedia(event.target.files?.[0] || null); event.currentTarget.value = ""; }} />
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
              <div key={underCard.id} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px] border-[5px] border-[#9da4ad] bg-[#17191d] p-1 text-white shadow-xl" style={{ zIndex: 2 - index, transform: "translateY(" + ((index + 1) * 11) + "px) scale(" + (1 - (index + 1) * 0.025) + ")", transformOrigin: "top center" }}>
                <div className="flex items-center justify-between border-b-2 border-[#c1c6ce] bg-[#8f1729] px-3 py-2 text-sm font-black text-white"><span className="truncate">{underCard.name}</span><span className="text-[8px] font-black tracking-[.12em] text-white/90">ARTIST COLLECTION</span></div>
                <div className="mx-2 aspect-[1/0.82] overflow-hidden border-2 border-[#aeb5bf] bg-black">{underCard.mediaUrl && underCard.mediaType === "image" ? <img src={underCard.mediaUrl} alt="" className="h-full w-full object-contain" /> : underCard.mediaUrl && underCard.mediaType === "video" ? <video src={underCard.mediaUrl} muted playsInline className="h-full w-full object-contain" /> : underCard.avatar && <img src={underCard.avatar} alt="" className="h-full w-full object-contain" />}</div>
              </div>
            ))}

            <div
              key={card.id}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              className="absolute inset-0 z-10 cursor-grab overflow-hidden rounded-[18px] border-[5px] border-[#c0c6cf] bg-[#17191d] p-2 text-white shadow-[0_20px_60px_rgba(0,0,0,.65)] active:cursor-grabbing"
              style={{ transform: "translateX(" + dragX + "px) rotate(" + (dragX / 22) + "deg)", transition: leaving || !pointerStart.current ? "transform 220ms ease-out" : "none", touchAction: "pan-y" }}
            >
              <div className="flex min-h-9 items-center justify-between gap-2 border-b-[3px] border-[#c4c9d1] bg-[#941b2d] px-2 pb-2 pt-1 text-white">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-black">{card.name}</span>
                  <VerifiedBadge className="h-[15px] w-[15px]" label="Verified TMD artist" />
                </div>
                <span className="shrink-0 text-[8px] font-black tracking-[.12em] text-white/90">ARTIST COLLECTION</span>
              </div>
              <div className="relative mt-2 aspect-[1/0.82] overflow-hidden border-[3px] border-[#b7bec8] bg-black shadow-[inset_0_0_18px_rgba(255,255,255,.12)]">
                {card.mediaUrl && card.mediaType === "image" ? <img src={card.mediaUrl} alt={card.name + " thought"} draggable={false} className="h-full w-full object-contain" /> : card.mediaUrl && card.mediaType === "video" ? <><video ref={activeVideoRef} src={card.mediaUrl} autoPlay playsInline loop muted={videoMuted} preload="auto" className="h-full w-full object-contain" onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); setExpandedVideo(true); }} /><button type="button" aria-label={videoMuted ? "Turn video sound on" : "Mute video"} aria-pressed={!videoMuted} onPointerDown={event => event.stopPropagation()} onPointerMove={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onPointerCancel={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); const nextMuted = !videoMuted; setVideoMuted(nextMuted); if (activeVideoRef.current) activeVideoRef.current.muted = nextMuted; if (expandedVideoRef.current) expandedVideoRef.current.muted = nextMuted; }} className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white shadow-lg backdrop-blur-sm transition hover:bg-black" title={videoMuted ? "Turn sound on" : "Mute video"}>{videoMuted ? <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="m17 9 5 6m0-6-5 6" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13" /></svg>}</button></> : card.avatar ? <img src={card.avatar} alt={card.name + " profile"} draggable={false} className="h-full w-full object-contain" /> : <div className="flex h-full items-center justify-center text-7xl text-[#c4a66c]">{card.name.slice(0, 1).toUpperCase()}</div>}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/[.08]" />
              </div>
              <div className="mt-2 flex items-center justify-between border-b-2 border-[#aeb5bf] px-1 pb-1">
                <span className="text-[9px] font-black tracking-[.16em] text-[#e5e8ed]">TMD ARTIST CARD</span><span className="text-[8px] font-black tracking-[.12em] text-[#aeb5bf]">ARTIST EDITION</span>
              </div>
              <div className="mt-2 min-h-[112px] rounded-md border-2 border-[#747c87] bg-[#252930] p-3 shadow-inner">
                <p className="text-[8px] font-black tracking-[.16em] text-[#e45b70]">ARTIST THOUGHT</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-[12px] font-semibold leading-[1.4] text-white">{card.thought.split(/(@[A-Za-z0-9_]{3,24})/g).map((part, index) => part.startsWith("@") ? <Link key={index} href={"/member/" + part.slice(1)} onPointerDown={event => event.stopPropagation()} className="font-black text-red-300 underline decoration-red-300/40 underline-offset-2">{part}</Link> : part)}</p>
              </div>
              <div className="pointer-events-none absolute bottom-0 left-0 h-[54px] w-[48%]" style={{backgroundImage:"repeating-linear-gradient(90deg,#ff2438 0,#ff2438 2px,transparent 2px,transparent 4px,#ff2438 4px,#ff2438 5px,transparent 5px,transparent 8px,#ff2438 8px,#ff2438 11px,transparent 11px,transparent 13px)"}} aria-label={"Red barcode " + card.id} />
              <span className="absolute bottom-3 right-3 text-[8px] font-black tracking-[.12em] text-[#c1c6ce]">THE MEMBERS DISTRICT · {new Date(card.createdAt).getFullYear()}</span>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-sm py-12 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-red-500/30 bg-[#171717] text-[10px] font-black tracking-[.18em] text-red-300">TMD</div>
            <h3 className="mt-4 text-lg font-black">No artist thoughts yet.</h3>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Artist cards appear here only after an approved artist shares a thought.</p>
          </div>
        )}
        {expandedVideo && card?.mediaUrl && card.mediaType === "video" && (
          <div role="dialog" aria-modal="true" aria-label={card.name + " video"} onClick={() => setExpandedVideo(false)} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-3 sm:p-6">
            <button type="button" aria-label="Close expanded video" onClick={() => setExpandedVideo(false)} className="absolute right-4 top-4 z-[102] flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-2xl text-white">×</button>
            <div className="relative flex h-full w-full items-center justify-center" onClick={event => event.stopPropagation()}>
              <video ref={expandedVideoRef} src={card.mediaUrl} autoPlay playsInline loop muted={videoMuted} preload="auto" className="max-h-full max-w-full object-contain" onClick={event => event.stopPropagation()} />
              <button type="button" aria-label={videoMuted ? "Turn video sound on" : "Mute video"} aria-pressed={!videoMuted} onClick={() => { const nextMuted = !videoMuted; setVideoMuted(nextMuted); if (activeVideoRef.current) activeVideoRef.current.muted = nextMuted; if (expandedVideoRef.current) expandedVideoRef.current.muted = nextMuted; }} className="absolute bottom-4 right-4 z-[101] flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white shadow-lg backdrop-blur-sm">
                {videoMuted ? <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="m17 9 5 6m0-6-5 6" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13" /></svg>}
              </button>
            </div>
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

function LoadingGrid() {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0,1,2].map((item)=><div key={item} className="aspect-[4/5] animate-pulse rounded-[22px] border border-white/10 bg-[#101010]" />)}</div>;
}
function EmptyState({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return <div className="rounded-[22px] border border-white/10 bg-[#0c0c0c] p-6"><h3 className="text-lg font-black">{title}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">{body}</p><Link href={href} className="mt-4 inline-flex text-xs font-bold text-red-300">{action} ↗</Link></div>;
}
