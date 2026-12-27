"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import TMDInstagramCamera from "@/components/TMDInstagramCamera";
import { createClient } from "@/lib/supabase/client";

type Track = { id: string; title: string; artist_id: string | null };
type Member = { user_id: string; display_name: string; username: string | null; avatar_url: string | null };
type TextLayer = { id: string; text: string; x: number; y: number; color: string; size: number; font: string };
type Sticker = { id: string; label: string; x: number; y: number };

const palette = ["#FFFFFF", "#F06B73", "#FFD166", "#A7F3D0", "#9CC7FF"];
const fonts = ["Modern", "Classic", "Strong", "Typewriter"];

export default function TMDStoryStudioPreview() {
  const db = useMemo(() => createClient(), []);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [tool, setTool] = useState<"edit" | "music" | "stickers" | "share">("edit");
  const [textLayers, setTextLayers] = useState<TextLayer[]>([]);
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState("");
  const [selectedColor, setSelectedColor] = useState("#FFFFFF");
  const [selectedFont, setSelectedFont] = useState("Modern");
  const [selectedSize, setSelectedSize] = useState(30);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackNames, setTrackNames] = useState<Record<string, string>>({});
  const [trackSearch, setTrackSearch] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [pollDraft, setPollDraft] = useState(false);
  const [questionDraft, setQuestionDraft] = useState(false);
  const [storyCaption, setStoryCaption] = useState("");

  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!db) return;
    let live = true;
    async function loadTracks() {
      const { data } = await db.from("submissions")
        .select("id,title,artist_id")
        .eq("status", "approved")
        .eq("submission_type", "song")
        .order("created_at", { ascending: false })
        .limit(30);
      if (!live) return;
      const rows = (data || []) as Track[];
      setTracks(rows);
      const artistIds = [...new Set(rows.map((row) => row.artist_id).filter((id): id is string => Boolean(id)))];
      if (artistIds.length) {
        const { data: artists } = await db.from("artist_profiles").select("id,stage_name").in("id", artistIds);
        if (live) setTrackNames(Object.fromEntries((artists || []).map((artist: {id:string;stage_name:string}) => [artist.id, artist.stage_name])));
      }
    }
    void loadTracks();
    return () => { live = false; };
  }, [db]);

  useEffect(() => {
    if (!selectedTrack || !audioRef.current) return;
    audioRef.current.src = "/api/releases/" + encodeURIComponent(selectedTrack.id);
    audioRef.current.load();
    if (musicPlaying) void audioRef.current.play().catch(() => setMusicPlaying(false));
  }, [selectedTrack, musicPlaying]);

  useEffect(() => {
    if (!db || tool !== "share") return;
    let live = true;
    async function loadMembers() {
      let query = db.from("member_profiles").select("user_id,display_name,username,avatar_url").limit(12);
      if (memberSearch.trim().length > 1) {
        const term = memberSearch.trim().replace(/[,%()]/g, "");
        query = query.or("display_name.ilike.%" + term + "%,username.ilike.%" + term + "%");
      }
      const { data } = await query;
      if (live) setMembers((data || []) as Member[]);
    }
    void loadMembers();
    return () => { live = false; };
  }, [db, tool, memberSearch]);

  const filteredTracks = tracks.filter((track) => track.title.toLowerCase().includes(trackSearch.toLowerCase()));
  const selectedLayer = textLayers.find((layer) => layer.id === selectedText) || null;

  function addText() {
    const text = textDraft.trim();
    if (!text) return;
    const layer: TextLayer = { id: crypto.randomUUID(), text, x: 50, y: 38, color: selectedColor, size: selectedSize, font: selectedFont };
    setTextLayers((current) => [...current, layer]);
    setSelectedText(layer.id);
    setTextDraft("");
    setTool("edit");
  }

  function moveText(event: PointerEvent<HTMLDivElement>) {
    const active = dragRef.current;
    const stage = stageRef.current;
    if (!active || !stage) return;
    const rect = stage.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((event.clientY - rect.top) / rect.height) * 100));
    setTextLayers((current) => current.map((layer) => layer.id === active.id ? { ...layer, x, y } : layer));
  }

  function addSticker(label: string) {
    setStickers((current) => [...current, { id: crypto.randomUUID(), label, x: 50 + (current.length % 3) * 7, y: 66 - (current.length % 3) * 8 }]);
    setTool("edit");
  }

  function toggleMember(id: string) {
    setSelectedMembers((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function sharePreview() {
    setNotice(selectedMembers.length ? "Preview only: " + selectedMembers.length + " recipient(s) selected. Nothing was sent." : "Choose a member to preview sending this Story.");
  }

  function resetEditor() {
    setFile(null);
    setTextLayers([]);
    setStickers([]);
    setSelectedTrack(null);
    setMusicPlaying(false);
    setStoryCaption("");
    setSelectedMembers([]);
    setNotice("");
    setTool("edit");
  }

  if (cameraOpen) {
    return <TMDInstagramCamera file={file} onFileChange={(next) => { setFile(next); if (next) setCameraOpen(false); }} onClose={() => setCameraOpen(false)} />;
  }

  return (
    <main className="min-h-[100svh] bg-[#070707] px-3 pb-8 pt-4 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-[9px] font-black tracking-[.32em] text-[#F06B73]">THE MEMBERS DISTRICT</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Story Studio</h1>
            <p className="mt-1 text-xs text-zinc-500">Interactive preview · Nothing publishes or sends</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#E53945]/40 bg-[#E53945]/10 px-3 py-1.5 text-[9px] font-black tracking-wider text-[#F06B73]">PREVIEW MODE</span>
            <button type="button" onClick={resetEditor} className="rounded-full border border-white/15 px-3 py-2 text-xs text-zinc-300">Reset</button>
          </div>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
          <section className="mx-auto w-full max-w-[440px]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[10px] font-black tracking-[.2em] text-zinc-500">STORY CANVAS</p>
              <button type="button" onClick={() => setViewerOpen(true)} className="rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold text-white">Preview story ↗</button>
            </div>
            <div
              ref={stageRef}
              onPointerMove={moveText}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
              className="relative mx-auto aspect-[9/16] w-full overflow-hidden rounded-[30px] border border-white/15 bg-[#121212] shadow-[0_25px_90px_rgba(0,0,0,.55)]"
            >
              {previewUrl && file?.type.startsWith("video/") ? <video src={previewUrl} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" /> :
                previewUrl ? <img src={previewUrl} alt="Story media preview" className="absolute inset-0 h-full w-full object-cover" /> :
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_15%,rgba(229,57,69,.30),transparent_38%),linear-gradient(155deg,#292020,#080808_72%)]">
                  <div className="absolute inset-x-8 top-[27%] text-center">
                    <p className="text-[9px] font-black tracking-[.45em] text-white/55">THE MEMBERS DISTRICT</p>
                    <h2 className="mt-4 text-5xl font-black leading-[.95] tracking-[-.06em]">YOUR<br/>MOMENT.</h2>
                    <p className="mt-4 text-[10px] font-bold tracking-[.2em] text-[#F06B73]">TMD STORIES</p>
                  </div>
                </div>}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
              <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-4">
                <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-full border border-white/50 bg-[#171717] text-[10px] font-black">TMD</span><span className="text-xs font-bold">Wayne35</span><span className="rounded-full bg-black/35 px-2 py-1 text-[8px] font-black tracking-wider text-white/70">YOUR STORY</span></div>
                <button type="button" onClick={() => setNotice("Preview mode: story viewer controls are active, but this draft is not published.")} aria-label="Story options" className="text-xl text-white">•••</button>
              </div>
              {textLayers.map((layer) => <div key={layer.id} onPointerDown={(event) => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { id: layer.id, pointerId: event.pointerId }; setSelectedText(layer.id); }} onClick={() => setSelectedText(layer.id)} style={{ left: layer.x + "%", top: layer.y + "%", color: layer.color, fontSize: layer.size + "px", fontFamily: layer.font === "Typewriter" ? "monospace" : layer.font === "Classic" ? "Georgia,serif" : "inherit", fontWeight: layer.font === "Strong" ? 900 : 700 }} className={"absolute z-30 max-w-[84%] -translate-x-1/2 -translate-y-1/2 cursor-grab whitespace-pre-wrap break-words rounded-lg px-2 py-1 text-center leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,.8)] " + (selectedText === layer.id ? "outline outline-1 outline-[#F06B73]/80" : "")}>{layer.text}</div>)}
              {stickers.map((sticker) => <div key={sticker.id} style={{ left: sticker.x + "%", top: sticker.y + "%" }} className="absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/45 px-3 py-2 text-sm font-bold backdrop-blur-md">{sticker.label}</div>)}
              {selectedTrack && <div className="absolute bottom-24 left-4 right-4 z-30 flex items-center gap-2 rounded-xl border border-white/20 bg-black/65 px-3 py-2 backdrop-blur-xl"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#E53945] text-sm">♫</span><span className="min-w-0 flex-1"><span className="block truncate text-[10px] font-black">{selectedTrack.title}</span><span className="block truncate text-[8px] text-white/60">{trackNames[selectedTrack.artist_id || ""] || "TMD Music"}</span></span><span className="text-[8px] text-white/65">TMD MUSIC</span></div>}
              {storyCaption && <div className="absolute bottom-8 left-5 right-5 z-30 text-center text-xs font-semibold text-white drop-shadow-lg">{storyCaption}</div>}
              <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10">
                <span className="text-[8px] font-black tracking-[.2em] text-white/70">TMD · THE MEMBERS DISTRICT</span>
                <span className="text-[9px] text-white/65">24H</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              <button type="button" onClick={() => setCameraOpen(true)} className="rounded-xl border border-white/15 bg-[#121212] px-2 py-3 text-[10px] font-bold">Camera</button>
              <label className="cursor-pointer rounded-xl border border-white/15 bg-[#121212] px-2 py-3 text-center text-[10px] font-bold">Gallery<input type="file" accept="image/*,video/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
              <button type="button" onClick={() => { setTool("edit"); setTextDraft(""); }} className="rounded-xl border border-white/15 bg-[#121212] px-2 py-3 text-[10px] font-bold">Text</button>
              <button type="button" onClick={() => setTool("music")} className="rounded-xl border border-[#E53945]/35 bg-[#E53945]/10 px-2 py-3 text-[10px] font-bold text-[#F06B73]">Music</button>
            </div>
          </section>

          <section className="space-y-3">
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-[#101010] p-1">
              {(["edit","music","stickers","share"] as const).map((item) => <button key={item} type="button" onClick={() => setTool(item)} className={"rounded-xl px-2 py-3 text-[10px] font-black capitalize " + (tool === item ? "bg-[#E53945] text-white" : "text-zinc-500")}>{item === "share" ? "Send" : item}</button>)}
            </div>

            {tool === "edit" && <div className="rounded-2xl border border-white/10 bg-[#101010] p-4">
              <p className="text-[10px] font-black tracking-[.2em] text-zinc-400">TEXT & CAPTIONS</p>
              <textarea value={textDraft} onChange={(event) => setTextDraft(event.target.value)} rows={2} placeholder="Add text to your photo or video…" className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-black p-3 text-sm text-white outline-none" />
              <div className="mt-3 flex flex-wrap gap-2">{fonts.map((font) => <button key={font} type="button" onClick={() => setSelectedFont(font)} className={"rounded-full border px-3 py-2 text-[10px] " + (selectedFont === font ? "border-[#E53945] bg-[#E53945]/15 text-white" : "border-white/10 text-zinc-400")}>{font}</button>)}</div>
              <div className="mt-3 flex items-center gap-3"><label className="text-[10px] text-zinc-500">Size</label><input type="range" min="16" max="54" value={selectedSize} onChange={(event) => setSelectedSize(Number(event.target.value))} className="min-w-0 flex-1" /><span className="w-8 text-right text-[10px] text-zinc-400">{selectedSize}</span></div>
              <div className="mt-3 flex items-center gap-2">{palette.map((color) => <button key={color} type="button" aria-label={"Text color " + color} onClick={() => setSelectedColor(color)} className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: color, borderColor: selectedColor === color ? "#E53945" : "rgba(255,255,255,.25)" }} />)}</div>
              <button type="button" onClick={addText} disabled={!textDraft.trim()} className="mt-4 w-full rounded-xl bg-[#E53945] px-4 py-3 text-xs font-black text-white disabled:opacity-40">Add text to story</button>
              {selectedLayer && <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-3"><span className="min-w-0 truncate text-xs text-zinc-300">Selected: {selectedLayer.text}</span><button type="button" onClick={() => { setTextLayers((items) => items.filter((item) => item.id !== selectedLayer.id)); setSelectedText(null); }} className="text-[10px] font-bold text-[#F06B73]">Remove</button></div>}
              <label className="mt-4 block text-[10px] font-bold text-zinc-500">Caption (optional)<input value={storyCaption} onChange={(event) => setStoryCaption(event.target.value)} placeholder="Add a short caption…" className="mt-2 w-full rounded-xl border border-white/10 bg-black p-3 text-sm text-white" /></label>
              <p className="mt-3 text-[10px] text-zinc-600">Drag text directly on the canvas to position it.</p>
            </div>}

            {tool === "music" && <div className="rounded-2xl border border-white/10 bg-[#101010] p-4">
              <div className="flex items-center justify-between"><p className="text-[10px] font-black tracking-[.2em] text-zinc-400">TMD MUSIC</p><span className="rounded-full bg-[#E53945]/15 px-2 py-1 text-[8px] font-black text-[#F06B73]">CATALOG</span></div>
              <input value={trackSearch} onChange={(event) => setTrackSearch(event.target.value)} placeholder="Search approved TMD music…" className="mt-3 w-full rounded-xl border border-white/10 bg-black p-3 text-sm text-white" />
              {selectedTrack && <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E53945]/30 bg-[#E53945]/10 p-3"><span className="text-xl">♫</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{selectedTrack.title}</span><span className="block text-[10px] text-zinc-400">Added to Story preview</span></span><button type="button" onClick={() => setMusicPlaying((value) => !value)} className="rounded-full border border-white/15 px-3 py-2 text-[10px]">{musicPlaying ? "Pause" : "Play"}</button></div>}
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">{filteredTracks.length ? filteredTracks.map((track) => <button key={track.id} type="button" onClick={() => { setSelectedTrack(track); setMusicPlaying(true); }} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-black/50 p-3 text-left hover:border-[#E53945]/40"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#E53945]/15 text-[#F06B73]">♫</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{track.title}</span><span className="block truncate text-[10px] text-zinc-500">{trackNames[track.artist_id || ""] || "TMD Music"}</span></span><span className="text-[10px] text-zinc-500">Add</span></button>) : <p className="rounded-xl border border-white/10 p-4 text-xs text-zinc-500">{tracks.length ? "No matching releases." : "No approved TMD songs are available in the catalog yet."}</p>}</div>
              <p className="mt-3 text-[10px] leading-5 text-zinc-600">This preview demonstrates track selection and playback. Publishing music with Stories requires the relevant synchronization and distribution rights.</p>
            </div>}

            {tool === "stickers" && <div className="rounded-2xl border border-white/10 bg-[#101010] p-4">
              <p className="text-[10px] font-black tracking-[.2em] text-zinc-400">INTERACTIVE STICKERS</p>
              <div className="mt-3 grid grid-cols-3 gap-2">{["🔥","❤️","😂","📍","#HASHTAG","@MENTION","🎟️","⏳","✨"].map((item) => <button key={item} type="button" onClick={() => addSticker(item)} className="rounded-xl border border-white/10 bg-black/50 px-2 py-4 text-sm font-bold">{item}</button>)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => { setPollDraft(true); addSticker("POLL · YES / NO"); }} className="rounded-xl border border-[#E53945]/30 bg-[#E53945]/10 p-3 text-xs font-bold">＋ Poll</button><button type="button" onClick={() => { setQuestionDraft(true); addSticker("ASK ME ANYTHING"); }} className="rounded-xl border border-white/10 bg-black/50 p-3 text-xs font-bold">＋ Question</button></div>
              {pollDraft && <p className="mt-3 rounded-xl border border-white/10 p-3 text-[10px] text-zinc-400">Poll preview added · YES / NO</p>}
              {questionDraft && <p className="mt-2 rounded-xl border border-white/10 p-3 text-[10px] text-zinc-400">Question sticker preview added</p>}
              <p className="mt-3 text-[10px] text-zinc-600">Stickers can be placed on the canvas. Interactive responses will be connected to TMD notifications and Story analytics in the full build.</p>
            </div>}

            {tool === "share" && <div className="rounded-2xl border border-white/10 bg-[#101010] p-4">
              <p className="text-[10px] font-black tracking-[.2em] text-zinc-400">SEND TO A MEMBER</p>
              <input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search TMD members…" className="mt-3 w-full rounded-xl border border-white/10 bg-black p-3 text-sm text-white" />
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">{members.map((member) => <button key={member.user_id} type="button" onClick={() => toggleMember(member.user_id)} className={"flex w-full items-center gap-3 rounded-xl border p-3 text-left " + (selectedMembers.includes(member.user_id) ? "border-[#E53945]/50 bg-[#E53945]/10" : "border-white/10 bg-black/40")}><span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-[#222] text-xs font-bold">{member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" /> : member.display_name.slice(0,1)}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{member.display_name}</span><span className="block text-[10px] text-zinc-500">@{member.username || "member"}</span></span><span className="text-xs text-[#F06B73]">{selectedMembers.includes(member.user_id) ? "✓" : "＋"}</span></button>)}</div>
              {!members.length && <p className="py-5 text-center text-xs text-zinc-500">Search for a member to preview sharing.</p>}
              <button type="button" onClick={sharePreview} className="mt-4 w-full rounded-xl bg-[#E53945] px-4 py-3 text-xs font-black">Send Story preview · {selectedMembers.length}</button>
              <p className="mt-3 text-[10px] leading-5 text-zinc-600">Preview only: this does not send a DM or publish a Story.</p>
            </div>}

            <div className="rounded-2xl border border-white/10 bg-[#101010] p-4">
              <p className="text-[10px] font-black tracking-[.2em] text-zinc-400">PUBLISHING FLOW</p>
              <p className="mt-2 text-xs leading-5 text-zinc-500">Camera → edit photo or video → add music, text and stickers → preview → share to Story or send to a member. This is an isolated design preview; your live Story publishing flow is unchanged.</p>
              <button type="button" onClick={() => setNotice("Preview complete. No Story has been published.")} className="mt-3 w-full rounded-xl border border-white/15 px-4 py-3 text-xs font-bold text-white">Finish preview</button>
            </div>
          </section>
        </div>
        {notice && <div role="status" className="fixed bottom-5 left-4 right-4 z-50 mx-auto max-w-lg rounded-xl border border-[#E53945]/30 bg-[#171010] px-4 py-3 text-xs text-white shadow-2xl">{notice}<button type="button" onClick={() => setNotice("")} className="ml-3 text-[#F06B73]">Dismiss</button></div>}
        <audio ref={audioRef} onEnded={() => setMusicPlaying(false)} className="hidden" />
      </div>

      {viewerOpen && <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 p-3" role="dialog" aria-modal="true" aria-label="Story preview viewer">
        <div className="relative aspect-[9/16] max-h-[92dvh] w-full max-w-[420px] overflow-hidden rounded-[28px] border border-white/15 bg-[#111]">
          {previewUrl && file?.type.startsWith("video/") ? <video src={previewUrl} autoPlay loop muted playsInline className="absolute inset-0 h-full w-full object-cover" /> : previewUrl ? <img src={previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_15%,rgba(229,57,69,.3),transparent_40%),linear-gradient(150deg,#231717,#080808)]" />}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4"><span className="text-xs font-bold">Wayne35 · TMD</span><button type="button" onClick={() => setViewerOpen(false)} className="text-2xl">×</button></div>
          {textLayers.map((layer) => <div key={layer.id} style={{left:layer.x+"%",top:layer.y+"%",color:layer.color,fontSize:layer.size+"px"}} className="absolute -translate-x-1/2 -translate-y-1/2 text-center font-black drop-shadow-lg">{layer.text}</div>)}
          {selectedTrack && <div className="absolute bottom-20 left-4 right-4 rounded-xl border border-white/20 bg-black/65 p-3 text-xs font-bold">♫ {selectedTrack.title} · TMD MUSIC</div>}
          {storyCaption && <p className="absolute bottom-8 left-5 right-5 text-center text-xs font-semibold">{storyCaption}</p>}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-4 pb-4 pt-10"><span className="text-[10px] text-white/70">Reply to Wayne35…</span><span className="flex gap-4 text-lg">♡　➤</span></div>
        </div>
      </div>}
    </main>
  );
}
