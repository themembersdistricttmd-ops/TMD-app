"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string | null };
type Post = { id: string; author_id: string; body: string; media_url: string | null; category: string; created_at: string };
type Story = { id: string; author_id: string; body: string | null; media_url: string | null; media_type: string | null; created_at: string; expires_at: string };
type Comment = { id: string; post_id: string; author_id: string; body: string; created_at: string };
type FeedPost = Post & { member?: Member; likes: number; liked: boolean; comments: Comment[] };
type CameraLens = { id: string; label: string; filter: string };
const CAMERA_LENSES: CameraLens[] = [
  { id: "original", label: "Original", filter: "none" },
  { id: "vivid", label: "Vivid", filter: "saturate(1.65) contrast(1.08)" },
  { id: "golden", label: "Golden", filter: "sepia(.28) saturate(1.35) brightness(1.06)" },
  { id: "cool", label: "Ice", filter: "saturate(1.12) hue-rotate(12deg) contrast(1.08)" },
  { id: "dream", label: "Dream", filter: "brightness(1.12) saturate(1.18) blur(.25px)" },
  { id: "mono", label: "Mono", filter: "grayscale(1) contrast(1.12)" },
  { id: "noir", label: "Noir", filter: "grayscale(1) contrast(1.55) brightness(.82)" },
  { id: "neon", label: "Neon", filter: "saturate(2) contrast(1.2) hue-rotate(-12deg)" },
  { id: "fade", label: "Fade", filter: "saturate(.72) contrast(.88) brightness(1.08)" },
];

export default function Home() {
  // Initialize Supabase only in the browser, not during server prerender.
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = useCallback(() => {
    if (!dbRef.current) dbRef.current = createClient();
    return dbRef.current;
  }, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [draft, setDraft] = useState("");
  const [storyDraft, setStoryDraft] = useState("");
  const [storyUploading, setStoryUploading] = useState(false);
  const photoCaptureRef = useRef<HTMLInputElement>(null);
  const videoCaptureRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<"photo" | "video">("photo");
  const [recording, setRecording] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [flashOn, setFlashOn] = useState(false);
  const [cameraLens, setCameraLens] = useState("original");
  const [cameraZoom, setCameraZoom] = useState(1);
  const lensRailRef = useRef<HTMLDivElement>(null);
  const pinchStartRef = useRef<number | null>(null);
  const pinchZoomStartRef = useRef(1);
  const [focusPoint, setFocusPoint] = useState<{x:number;y:number}|null>(null);
  const [capturedMedia, setCapturedMedia] = useState<File | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentOpen, setCommentOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState("");
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [showCameraText, setShowCameraText] = useState(false);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [feedTab, setFeedTab] = useState<"for-you" | "following">("for-you");

  const loadFeed = useCallback(async () => {
    const db = getDb();
    if (!db) { setMessage("The TMD feed is ready to display, but Supabase still needs to be connected in the deployment settings."); setLoading(false); return; }
    setLoading(true);
    const [{ data: auth }, { data: postRows, error: postError }, { data: storyRows }] = await Promise.all([
      db.auth.getUser(),
      db.from("posts").select("id,author_id,body,media_url,category,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(40),
      db.from("story_items").select("id,author_id,body,media_url,media_type,created_at,expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(24),
    ]);
    const currentUser = auth.user?.id || null;
    setUserId(currentUser);
    if (postError) {
      setMessage(postError.message.includes("does not exist") ? "The social feed database update still needs to be applied in Supabase." : "The feed could not load. Check the Supabase connection and social-feed migration.");
      setLoading(false);
      return;
    }
    const postIds = (postRows || []).map(p => p.id);
    const [{ data: likesRows }, { data: commentRows }, { data: followsRows }] = await Promise.all([
      postIds.length ? db.from("post_likes").select("post_id,user_id").in("post_id", postIds) : Promise.resolve({ data: [] as {post_id:string;user_id:string}[] }),
      postIds.length ? db.from("post_comments").select("id,post_id,author_id,body,created_at").in("post_id", postIds).order("created_at", { ascending: true }) : Promise.resolve({ data: [] as Comment[] }),
      currentUser ? db.from("member_follows").select("followed_id").eq("follower_id", currentUser) : Promise.resolve({ data: [] as {followed_id:string}[] }),
    ]);
    const authorIds = Array.from(new Set([...(postRows || []).map(p => p.author_id), ...(storyRows || []).map(s => s.author_id), ...(commentRows || []).map(c => c.author_id)]));
    const { data: profileRows } = authorIds.length
      ? await db.from("member_profiles").select("user_id,username,display_name,avatar_url,bio").in("user_id", authorIds)
      : { data: [] as Member[] };
    const profileMap: Record<string, Member> = {};
    (profileRows || []).forEach(m => { profileMap[m.user_id] = m; });
    setMembers(profileMap);
    const followed = new Set((followsRows || []).map(f => f.followed_id));
    setFollowingIds(Array.from(followed));
    const likes = likesRows || [];
    const comments = commentRows || [];
    setPosts((postRows || []).map(p => ({
      ...p,
      member: profileMap[p.author_id],
      likes: likes.filter(l => l.post_id === p.id).length,
      liked: likes.some(l => l.post_id === p.id && l.user_id === currentUser),
      comments: comments.filter(c => c.post_id === p.id).map(c => ({...c, member: profileMap[c.author_id]} as Comment)),
    })));
    setStories(storyRows || []);
    setLoading(false);
  }, [getDb]);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  async function publishPost() {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = draft.trim();
    if (!body || posting) return;
    setPosting(true); setMessage("");
    const { error } = await db.from("posts").insert({ author_id: userId, body, status: "published", category: "Community" });
    if (error) setMessage("Your post wasn't published. " + error.message);
    else { setDraft(""); await loadFeed(); }
    setPosting(false);
  }

  async function publishStory(file?: File) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = storyDraft.trim();
    if (!file && !body) return;
    if (file && file.size > 50 * 1024 * 1024) { setMessage("Choose a photo or video smaller than 50 MB."); return; }
    setStoryUploading(true); setMessage("");
    let mediaUrl: string | null = null;
    let mediaType: string | null = null;
    if (file) {
      const extension = file.name.split(".").pop()?.toLowerCase() || (file.type.startsWith("video/") ? "mp4" : "jpg");
      const path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await db.storage.from("tmd-stories").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setMessage("Media upload failed. Make sure the TMD Stories storage migration has been applied. " + uploadError.message);
        setStoryUploading(false); return;
      }
      const { data } = db.storage.from("tmd-stories").getPublicUrl(path);
      mediaUrl = data.publicUrl;
      mediaType = file.type.startsWith("video/") ? "video" : "image";
    }
    const { error } = await db.from("story_items").insert({ author_id: userId, body: body || null, media_url: mediaUrl, media_type: mediaType });
    if (error) setMessage("Story couldn't be published. " + error.message);
    else { setStoryDraft(""); await loadFeed(); }
    setStoryUploading(false);
  }

  function stopCamera() {
    discardRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
    cameraStreamRef.current?.getTracks().forEach(track => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    setRecording(false);
    setCameraOpen(false);
  }

  async function openCamera(mode: "photo" | "video", facing: "environment" | "user" = cameraFacing) {
    setCameraError("");
    discardRecordingRef.current = false;
    setCameraMode(mode);
    setCameraFacing(facing);
    setFlashOn(false);
    setCapturedMedia(null);
    if (capturedPreviewUrl) { URL.revokeObjectURL(capturedPreviewUrl); setCapturedPreviewUrl(null); }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera isn't available in this browser. Try Safari on your iPhone or use Gallery.");
      return;
    }
    try {
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: mode === "video",
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          cameraVideoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      setCameraError("TMD couldn't access your camera. Allow camera and microphone access in your browser settings, then try again.");
    }
  }

  async function capturePhoto() {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera is still starting. Try again in a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setCameraError("Couldn't capture this photo. Please try again."); return; }
    const zoom = Math.max(1, cameraZoom);
    const cropWidth = video.videoWidth / zoom;
    const cropHeight = video.videoHeight / zoom;
    const cropX = (video.videoWidth - cropWidth) / 2;
    const cropY = (video.videoHeight - cropHeight) / 2;
    const selectedLens = CAMERA_LENSES.find(lens => lens.id === cameraLens);
    context.filter = selectedLens?.filter || "none";
    if (cameraFacing === "user") { context.translate(canvas.width, 0); context.scale(-1, 1); }
    context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    context.filter = "none";
    canvas.toBlob(async blob => {
      if (!blob) { setCameraError("Couldn't capture this photo. Please try again."); return; }
      const file = new File([blob], `tmd-story-${Date.now()}.jpg`, { type: "image/jpeg" });
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
      if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
      setCameraOpen(false);
      setCapturedMedia(file);
      setCapturedPreviewUrl(URL.createObjectURL(file));
    }, "image/jpeg", 0.92);
  }

  function startVideoRecording() {
    const stream = cameraStreamRef.current;
    if (!stream) return;
    try {
      const preferredType = ["video/mp4;codecs=h264,aac", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = preferredType ? new MediaRecorder(stream, { mimeType: preferredType }) : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) recordedChunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        if (discardRecordingRef.current) { discardRecordingRef.current = false; return; }
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "video/mp4" });
        const extension = blob.type.includes("webm") ? "webm" : "mp4";
        const file = new File([blob], `tmd-story-${Date.now()}.${extension}`, { type: blob.type || (extension === "webm" ? "video/webm" : "video/mp4") });
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
        setCameraOpen(false);
        setRecording(false);
        setCapturedMedia(file);
        setCapturedPreviewUrl(URL.createObjectURL(file));
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setCameraError("Video recording isn't supported by this browser. Try Gallery or take a photo.");
    }
  }

  async function switchCamera() {
    if (recording) return;
    await openCamera(cameraMode, cameraFacing === "environment" ? "user" : "environment");
  }

  async function toggleFlash() {
    const track = cameraStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const capabilities = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
    if (!capabilities.torch) { setCameraError("Flash isn't supported by this camera."); return; }
    try {
      const next = !flashOn;
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setFlashOn(next);
    } catch { setCameraError("Couldn't change the flash setting on this device."); }
  }

  async function publishCapturedMedia() {
    if (!capturedMedia || storyUploading) return;
    const file = capturedMedia;
    setCapturedMedia(null);
    if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    setCapturedPreviewUrl(null);
    setShowCameraText(false);
    await publishStory(file);
  }

  function retakeCapturedMedia() {
    if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    setCapturedPreviewUrl(null);
    setCapturedMedia(null);
    openCamera(cameraMode, cameraFacing);
  }

  function finishVideoRecording() {
    if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
  }

  async function handleStoryFile(file?: File) {
    if (!file) return;
    await publishStory(file);
    setShowCameraText(false);
    if (photoCaptureRef.current) photoCaptureRef.current.value = "";
    if (videoCaptureRef.current) videoCaptureRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
  }

  async function toggleLike(post: FeedPost) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const action = post.liked
      ? db.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : db.from("post_likes").insert({ post_id: post.id, user_id: userId });
    const { error } = await action;
    if (error) setMessage("Couldn't update your reaction. Please try again.");
    else await loadFeed();
  }

  async function addComment(postId: string) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = (commentDrafts[postId] || "").trim();
    if (!body) return;
    const { error } = await db.from("post_comments").insert({ post_id: postId, author_id: userId, body });
    if (error) setMessage("Couldn't add your comment. Please try again.");
    else { setCommentDrafts(s => ({...s, [postId]: ""})); await loadFeed(); }
  }

  async function toggleFollow(authorId: string) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const { data: existing } = await db.from("member_follows").select("follower_id").eq("follower_id", userId).eq("followed_id", authorId).maybeSingle();
    const result = existing
      ? await db.from("member_follows").delete().eq("follower_id", userId).eq("followed_id", authorId)
      : await db.from("member_follows").insert({ follower_id: userId, followed_id: authorId });
    if (result.error) setMessage("Couldn't update follow. Please try again.");
    else await loadFeed();
  }

  const storyMembers = useMemo(() => Array.from(new Set(stories.map(s => s.author_id))).map(id => ({ id, member: members[id], stories: stories.filter(s => s.author_id === id) })), [stories, members]);
  const visiblePosts = feedTab === "following" ? posts.filter(post => followingIds.includes(post.author_id)) : posts;

  return (
    <main className="tmd-app-shell min-h-screen text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050a13]/90 px-4 py-4 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div><p className="text-[10px] font-black tracking-[.32em] text-sky-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-2xl font-black tracking-tight">For You</h1></div>
          <Link href="/create" className="rounded-full border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-200">How you feeling?</Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-3 pb-32 pt-4 sm:px-5">
        <section aria-label="District Stories" className="mb-5">
          <div className="mb-3 flex items-end justify-between">
            <div><p className="text-[9px] font-black tracking-[.32em] text-sky-300/80">LIVE FROM THE DISTRICT</p><h2 className="mt-1 text-lg font-black tracking-tight">Stories <span className="text-sky-300">/</span> <span className="text-sm font-medium text-zinc-500">24 hours</span></h2></div>
            <span className="text-[9px] font-bold tracking-[.22em] text-zinc-500">{stories.length ? "MEMBER SIGNALS" : "YOUR DISTRICT"}</span>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button onClick={()=>openCamera("photo")} className="group relative flex h-[142px] w-[112px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-sky-300/40 bg-[radial-gradient(ellipse_at_80%_0%,rgba(53,228,255,.28),transparent_52%),linear-gradient(145deg,#102a49,#050a13_75%)] p-3 text-left shadow-[0_0_24px_rgba(22,140,255,.12)]">
              <span className="absolute -right-5 -top-6 h-20 w-20 rounded-full border border-sky-300/20 shadow-[0_0_24px_rgba(53,228,255,.22)]" />
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-sky-200/50 bg-sky-400/20 text-xl font-light text-sky-100 shadow-[0_0_18px_rgba(53,228,255,.25)]">+</span>
              <span><span className="block text-[11px] font-black text-white">Your signal</span><span className="mt-1 block text-[9px] leading-3 text-sky-100/65">Add to the District</span></span>
            </button>
            {storyMembers.map(({id,member,stories:memberStories},index)=><button key={id} onClick={()=>setActiveStory(memberStories[memberStories.length-1])} className="group relative flex h-[142px] w-[112px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-sky-300/25 bg-[#09182a] p-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,.08)]">
              <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(22,140,255,.28),transparent_65%)]" />
              <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-2xl border border-cyan-200/60 bg-gradient-to-br from-sky-300/30 to-blue-700/30 text-base font-black text-cyan-100 shadow-[0_0_18px_rgba(53,228,255,.22)]">{memberStories[0]?.media_url?<img src={memberStories[0].media_url} alt="" className="h-full w-full object-cover"/>:member?.avatar_url?<img src={member.avatar_url} alt="" className="h-full w-full object-cover"/>:(member?.display_name||"M").slice(0,1).toUpperCase()}</span>
              <span className="relative min-w-0"><span className="block truncate text-[11px] font-black text-white">{member?.display_name||"District Member"}</span><span className="mt-1 block text-[9px] font-semibold tracking-wide text-sky-200/70">{String(memberStories.length).padStart(2,"0")} {memberStories.length===1?"STORY":"STORIES"}</span></span>
              <span className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_9px_3px_rgba(53,228,255,.45)]" />
            </button>)}
          </div>
        </section>
        <section className="mb-5 rounded-[24px] border border-sky-300/20 bg-[linear-gradient(145deg,rgba(13,31,54,.96),rgba(5,10,19,.98))] p-4 shadow-[0_12px_38px_rgba(0,0,0,.24)]">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-cyan-200/40 bg-sky-400/15 text-sm font-black text-cyan-100">{(members[userId||""]?.display_name||"M").slice(0,1).toUpperCase()}</div>
            <Link href="/create" className="flex min-h-11 flex-1 items-center rounded-full border border-white/10 bg-black/25 px-4 text-sm text-zinc-400 transition hover:border-sky-300/40 hover:text-white">Share something with the District…</Link>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/[.07] pt-3">
            <Link href="/create" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-400/10"><span className="text-base">▧</span> Photo / Video</Link>
            <Link href="/create" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-sky-400/10"><span className="text-base">✎</span> Status</Link>
            <Link href="/create" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-400/10"><span className="text-base">＋</span> Create</Link>
          </div>
        </section>
        <div className="mb-4 flex items-center justify-between">
          <div><p className="text-[9px] font-black tracking-[.28em] text-sky-300/70">THE DISTRICT FEED</p><h2 className="mt-1 text-xl font-black tracking-tight">Your community</h2></div>
          <div className="flex rounded-full border border-sky-300/20 bg-[#071321] p-1">
            <button onClick={()=>setFeedTab("for-you")} className={feedTab==="for-you"?"rounded-full bg-sky-500 px-3 py-2 text-[10px] font-black text-white shadow-[0_0_14px_rgba(22,140,255,.28)]":"rounded-full px-3 py-2 text-[10px] font-bold text-zinc-400"}>For You</button>
            <button onClick={()=>setFeedTab("following")} className={feedTab==="following"?"rounded-full bg-sky-500 px-3 py-2 text-[10px] font-black text-white shadow-[0_0_14px_rgba(22,140,255,.28)]":"rounded-full px-3 py-2 text-[10px] font-bold text-zinc-400"}>Following</button>
          </div>
        </div>
        {cameraOpen&&<div className="tmd-camera-shell fixed inset-0 z-[150] flex flex-col overflow-hidden text-white">
          <div className="tmd-camera-topbar relative z-20 flex items-center justify-between px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))]">
            <button onClick={stopCamera} aria-label="Close camera" className="tmd-camera-icon-btn"><span className="text-xl">×</span></button>
            <div className="text-center"><p className="text-[9px] font-black tracking-[.42em] text-cyan-200/75">THE MEMBERS DISTRICT</p><p className="mt-1 text-sm font-black tracking-[.2em]">STUDIO <span className="text-cyan-300">/</span> CAMERA</p></div>
            <div className="flex items-center gap-2"><button onClick={toggleFlash} aria-label="Toggle flash" className={`tmd-camera-icon-btn ${flashOn?"is-active":""}`}><span className="text-base">ϟ</span></button><button onClick={switchCamera} aria-label="Flip camera" className="tmd-camera-icon-btn"><span className="text-base">↻</span></button></div>
          </div>
          <div className="tmd-camera-stage relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();setFocusPoint({x:e.clientX-rect.left,y:e.clientY-rect.top});}} onTouchStart={e=>{if(e.touches.length===2){const dx=e.touches[0].clientX-e.touches[1].clientX;const dy=e.touches[0].clientY-e.touches[1].clientY;pinchStartRef.current=Math.hypot(dx,dy);pinchZoomStartRef.current=cameraZoom;}}} onTouchMove={e=>{if(e.touches.length===2&&pinchStartRef.current){const dx=e.touches[0].clientX-e.touches[1].clientX;const dy=e.touches[0].clientY-e.touches[1].clientY;const distance=Math.hypot(dx,dy);setCameraZoom(Math.min(3,Math.max(1,pinchZoomStartRef.current*(distance/pinchStartRef.current))));}}} onTouchEnd={()=>{pinchStartRef.current=null;}}>
            <video ref={cameraVideoRef} autoPlay muted playsInline style={{filter:CAMERA_LENSES.find(lens=>lens.id===cameraLens)?.filter||"none",transform:`scale(${cameraZoom}) scaleX(${cameraFacing==="user"?-1:1})`}} className="h-full w-full object-cover transition-[filter,transform] duration-200"/>
            <div className="tmd-camera-viewfinder pointer-events-none absolute inset-3"/>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/45 to-transparent"/>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/55 to-transparent"/>
            {focusPoint&&<div className="pointer-events-none absolute z-10 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-cyan-100/90 shadow-[0_0_18px_rgba(53,228,255,.5)]" style={{left:focusPoint.x,top:focusPoint.y}}/>}
            <div className="absolute left-7 top-7 z-10 flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-xl"><span className={`h-1.5 w-1.5 rounded-full ${recording?"animate-pulse bg-red-400":"bg-cyan-300 shadow-[0_0_9px_#35e4ff]"}`}/><span className="text-[9px] font-black tracking-[.2em]">{recording?"RECORDING":"LIVE PREVIEW"}</span></div>
            <div className="absolute right-6 top-1/2 z-10 flex -translate-y-1/2 flex-col items-center gap-3"><button onClick={()=>setCameraZoom(1)} className="tmd-camera-zoom-chip"><span className="block text-xs font-black">{cameraZoom.toFixed(1)}×</span><span className="text-[8px] tracking-wider text-white/55">ZOOM</span></button><span className="h-14 w-px bg-gradient-to-b from-transparent via-cyan-200/70 to-transparent"/></div>
            {recording&&<div className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-red-300/25 bg-black/50 px-4 py-2 text-[10px] font-black tracking-[.2em] text-red-200 backdrop-blur-xl"><span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-red-400"/>REC</div>}
          </div>
          <div className="tmd-camera-console relative z-20 px-4 pb-[max(18px,env(safe-area-inset-bottom))] pt-3">
            <div className="mb-3 flex items-center justify-between px-1"><div><p className="text-[9px] font-black tracking-[.3em] text-cyan-200/65">SIGNATURE LOOKS</p><p className="mt-0.5 text-xs font-bold text-white">{CAMERA_LENSES.find(lens=>lens.id===cameraLens)?.label||"Original"} <span className="ml-1 text-[10px] font-medium text-white/35">/ swipe to explore</span></p></div><button onClick={()=>setCameraLens("original")} className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-black tracking-wider text-white/55">RESET LOOK</button></div>
            <div ref={lensRailRef} className="tmd-lens-rail mb-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{CAMERA_LENSES.map(lens=><button key={lens.id} onClick={()=>setCameraLens(lens.id)} className={`tmd-lens-option flex w-[62px] shrink-0 snap-center flex-col items-center gap-1.5 rounded-2xl px-1 py-2 ${cameraLens===lens.id?"is-selected":""}`}><span className="tmd-lens-orb h-11 w-11 rounded-full" style={{backgroundImage:"radial-gradient(circle at 35% 30%,#d4f7ff,#1764a8 48%,#07101d)",filter:lens.filter}}/><span className="text-[9px] font-bold">{lens.label}</span></button>)}</div>
            <div className="mb-4 flex items-center gap-3 px-1"><span className="text-[9px] font-black tracking-wider text-white/45">1×</span><input aria-label="Camera zoom" type="range" min="1" max="3" step=".1" value={cameraZoom} onChange={e=>setCameraZoom(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-sky-400"/><span className="min-w-8 text-right text-[10px] font-black text-cyan-100">{cameraZoom.toFixed(1)}×</span></div>
            <div className="tmd-camera-control-dock flex items-center justify-between gap-3 rounded-[26px] px-4 py-3">
              <button disabled={recording} onClick={()=>galleryRef.current?.click()} className="tmd-camera-side-action"><span className="text-xl">▧</span><span>Gallery</span></button>
              <div className="flex items-center gap-4"><button onClick={()=>{if(!recording&&cameraMode!=="photo")openCamera("photo",cameraFacing);}} className={`tmd-camera-mode ${cameraMode==="photo"?"is-active":""}`}>PHOTO</button><button onClick={()=>{if(!recording&&cameraMode!=="video")openCamera("video",cameraFacing);}} className={`tmd-camera-mode ${cameraMode==="video"?"is-active":""}`}>VIDEO</button></div>
              <button disabled={recording} onClick={()=>setShowCameraText(true)} className="tmd-camera-side-action"><span className="text-xl font-black">Aa</span><span>Text</span></button>
            </div>
            <div className="flex flex-col items-center pt-4"><button onClick={()=>{if(recording)finishVideoRecording();else if(cameraMode==="video")startVideoRecording();else capturePhoto();}} aria-label={recording?"Stop recording":cameraMode==="video"?"Start recording":"Take photo"} className={`tmd-camera-shutter ${recording?"is-recording":""}`}><span/></button><span className="mt-2 text-[8px] font-black tracking-[.3em] text-white/40">{recording?"TAP TO FINISH":cameraMode==="photo"?"MAKE YOUR MOMENT":"START RECORDING"}</span></div>
            {showCameraText&&<div className="absolute inset-x-4 bottom-28 z-[160] rounded-3xl border border-cyan-200/30 bg-[#061321]/95 p-4 shadow-[0_0_35px_rgba(0,153,255,.3)] backdrop-blur-xl"><div className="mb-3 flex items-center justify-between"><span className="text-xs font-black tracking-[.2em] text-cyan-200">TEXT STORY</span><button onClick={()=>setShowCameraText(false)} className="rounded-full border border-white/20 px-3 py-1 text-sm text-white">✕</button></div><textarea autoFocus value={storyDraft} onChange={e=>setStoryDraft(e.target.value)} maxLength={500} placeholder="Write something for your District…" className="min-h-36 w-full resize-none rounded-2xl border border-cyan-200/20 bg-black/35 p-4 text-lg text-white outline-none placeholder:text-zinc-500 focus:border-cyan-200/60"/><div className="mt-3 flex items-center justify-end"><button disabled={!storyDraft.trim()||storyUploading} onClick={async()=>{await publishStory();setShowCameraText(false);stopCamera();}} className="rounded-full bg-sky-500 px-5 py-2.5 text-xs font-black text-white disabled:opacity-40">{storyUploading?"Publishing…":"Share text story"}</button></div></div>}
          </div>
        </div>}{capturedMedia&&capturedPreviewUrl&&<div className="fixed inset-0 z-[155] flex flex-col bg-[#02050b]"><div className="flex items-center justify-between px-5 py-4"><span className="text-xs font-black tracking-[.25em] text-cyan-300">PREVIEW YOUR STORY</span><button onClick={()=>{setCapturedMedia(null);URL.revokeObjectURL(capturedPreviewUrl);setCapturedPreviewUrl(null);openCamera(cameraMode,cameraFacing);}} className="rounded-full border border-white/20 px-4 py-2 text-sm text-white">Back to camera</button></div><div className="flex min-h-0 flex-1 items-center justify-center p-3">{capturedMedia.type.startsWith("video/")?<video src={capturedPreviewUrl} controls playsInline className="max-h-full max-w-full rounded-2xl object-contain"/>:<img src={capturedPreviewUrl} alt="Captured story preview" className="max-h-full max-w-full rounded-2xl object-contain"/>}</div><div className="flex items-center justify-center gap-4 px-5 py-6"><button onClick={retakeCapturedMedia} className="rounded-full border border-white/20 px-6 py-3 text-sm font-bold text-white">Retake</button><button onClick={publishCapturedMedia} disabled={storyUploading} className="rounded-full bg-sky-500 px-8 py-3 text-sm font-black text-white disabled:opacity-50">{storyUploading?"Publishing…":"Share to Story"}</button></div></div>}
        {cameraError&&!cameraOpen&&<div className="fixed inset-x-4 bottom-24 z-[160] mx-auto max-w-md rounded-2xl border border-sky-300/30 bg-[#071321] p-4 text-sm text-sky-100 shadow-2xl"><div className="flex items-start justify-between gap-3"><p>{cameraError}</p><button onClick={()=>setCameraError("")} className="text-zinc-400">✕</button></div></div>}
        {activeStory&&<div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#02050b]/95 p-4 backdrop-blur-xl" onClick={()=>setActiveStory(null)}><article onClick={e=>e.stopPropagation()} className="relative flex min-h-[440px] w-full max-w-sm flex-col justify-between overflow-hidden rounded-[30px] border border-cyan-200/30 bg-[radial-gradient(ellipse_at_70%_5%,rgba(53,228,255,.25),transparent_50%),linear-gradient(160deg,#102847,#030811_75%)] p-5 shadow-[0_0_60px_rgba(0,119,255,.22)]"><div className="h-1 overflow-hidden rounded-full bg-white/15"><div className="h-full w-full bg-gradient-to-r from-sky-300 to-cyan-200"/></div><div className="mt-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-200/50 bg-sky-400/20 font-black text-cyan-100">{(members[activeStory.author_id]?.display_name||"M").slice(0,1).toUpperCase()}</div><div><p className="text-sm font-black">{members[activeStory.author_id]?.display_name||"District Member"}</p><p className="text-[10px] text-sky-200/70">{new Date(activeStory.created_at).toLocaleString()}</p></div><button onClick={()=>setActiveStory(null)} className="ml-auto rounded-full border border-white/20 px-3 py-1 text-sm">✕</button></div>{activeStory.media_url&&activeStory.media_type==="video"?<video src={activeStory.media_url} controls autoPlay playsInline className="my-6 max-h-[62vh] w-full rounded-2xl object-contain"/>:activeStory.media_url?<img src={activeStory.media_url} alt="Story" className="my-6 max-h-[62vh] w-full rounded-2xl object-contain"/>:null}{activeStory.body&&<p className="whitespace-pre-wrap break-words py-8 text-center text-2xl font-bold leading-relaxed">{activeStory.body}</p>}<p className="text-center text-[9px] font-black tracking-[.3em] text-cyan-200/65">THE MEMBERS DISTRICT</p></article></div>}
        {message&&<p role="status" className="mb-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{message}</p>}
        {loading?<div className="rounded-2xl border border-white/10 p-12 text-center text-sm text-zinc-500">Loading your feed…</div>:visiblePosts.length===0?<div className="rounded-2xl border border-dashed border-sky-400/25 bg-sky-400/[.035] p-10 text-center"><p className="text-lg font-black">{feedTab==="following"?"Your Following feed is quiet.":"Your feed is warming up."}</p><p className="mt-2 text-sm leading-6 text-zinc-400">{feedTab==="following"?"Follow members and artists to see their updates here.":"Follow artists and members, explore different interests, and the District will fill with real posts from the community."}</p><Link href="/explore" className="mt-5 inline-flex rounded-full bg-sky-500 px-5 py-2.5 text-xs font-black text-white">Explore the District</Link></div>:
        <div className="space-y-4">{visiblePosts.map(post=><article key={post.id} className="overflow-hidden rounded-[24px] border border-sky-400/15 bg-[linear-gradient(155deg,rgba(11,24,42,.98),rgba(5,10,18,.98))] shadow-[0_14px_42px_rgba(0,0,0,.30)] transition hover:border-sky-300/30">
          <div className="flex items-center gap-3 px-4 pt-4"><div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-sky-400/30 bg-sky-500/15 text-sm font-black text-sky-200">{post.member?.avatar_url?<img src={post.member.avatar_url} alt="" className="h-full w-full object-cover"/>:(post.member?.display_name||"M").slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><Link href={post.member?.username?`/member/${encodeURIComponent(post.member.username)}`:"/profile"} className="truncate text-sm font-bold hover:text-sky-300">{post.member?.display_name||"District Member"}</Link><p className="truncate text-[10px] text-zinc-500">@{post.member?.username||"member"} · {new Date(post.created_at).toLocaleString()}</p></div><span className="rounded-full border border-sky-400/20 bg-sky-400/10 px-2.5 py-1 text-[9px] font-bold text-sky-200">{post.category||"Community"}</span>{userId&&userId!==post.author_id&&<button onClick={()=>toggleFollow(post.author_id)} className="rounded-full border border-sky-300/35 px-3 py-1.5 text-[10px] font-bold text-sky-200">{followingIds.includes(post.author_id)?"Following":"Follow"}</button>}</div>
          <p className="whitespace-pre-wrap break-words px-4 py-4 text-[15px] leading-7 text-zinc-100">{post.body}</p>
          {post.media_url&&<div className="border-y border-white/5 bg-black/30">{/\.(mp4|webm|mov)(\?|$)/i.test(post.media_url)?<video src={post.media_url} controls playsInline className="max-h-[620px] w-full object-contain"/>:<img src={post.media_url} alt="Post media" className="max-h-[620px] w-full object-contain"/>}</div>}
          <div className="flex items-center gap-6 border-t border-sky-400/10 px-4 py-3"><button onClick={()=>toggleLike(post)} className={post.liked?"font-bold text-sky-300":"text-zinc-400"}>♥ {post.liked?"Liked":"Like"} · {post.likes}</button><button onClick={()=>setCommentOpen(commentOpen===post.id?null:post.id)} className="text-zinc-400">◯ Comment · {post.comments.length}</button><button onClick={()=>{if(navigator.share) navigator.share({text:post.body}).catch(()=>{}); else navigator.clipboard?.writeText(post.body);}} className="ml-auto text-zinc-500">Share</button></div>
          {commentOpen===post.id&&<div className="space-y-3 border-t border-white/5 bg-black/20 p-4">{post.comments.map(comment=><div key={comment.id} className="rounded-xl bg-white/[.04] p-3"><p className="text-[10px] font-bold text-sky-200">{(comment as Comment & {member?:Member}).member?.display_name||"Member"}</p><p className="mt-1 text-sm text-zinc-300">{comment.body}</p></div>)}<div className="flex gap-2"><input value={commentDrafts[post.id]||""} onChange={e=>setCommentDrafts(s=>({...s,[post.id]:e.target.value}))} maxLength={1000} placeholder="Add a comment…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#030912] px-3 py-2.5 text-sm"/><button onClick={()=>addComment(post.id)} className="rounded-xl bg-sky-500 px-4 text-xs font-black text-white">Send</button></div></div>}
        </article>)}</div>}
      </div>
    </main>
  );
}
