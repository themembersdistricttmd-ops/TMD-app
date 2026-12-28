"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

type Props = { file: File | null; onFileChange: (file: File | null) => void; disabled?: boolean; onClose?: () => void };
type Mode = "story" | "post" | "live";
const filters = [
  { name: "Original", css: "none" },
  { name: "Noir", css: "grayscale(1) contrast(1.12)" },
  { name: "Warm", css: "sepia(.28) saturate(1.3)" },
  { name: "Vivid", css: "saturate(1.55) contrast(1.08)" },
  { name: "Fade", css: "brightness(1.08) contrast(.82) saturate(.78)" },
];

export default function TMDInstagramCamera({ file, onFileChange, disabled = false, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const fallbackRef = useRef<HTMLInputElement | null>(null);
  const shutterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didRecordRef = useRef(false);
  const suppressClickRef = useRef(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState("");
  const [recording, setRecording] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [mode, setMode] = useState<Mode>("story");
  const [filterIndex, setFilterIndex] = useState(0);
  const [overlayText, setOverlayText] = useState("");
  const [sticker, setSticker] = useState("");
  const [boomerang, setBoomerang] = useState(false);
  const [recentThumb, setRecentThumb] = useState<string | null>(null);
  const [liveInfo, setLiveInfo] = useState(false);
  const [editing, setEditing] = useState(Boolean(file));

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (file || disabled || mode === "live") { stopCamera(); return; }
    let cancelled = false;
    async function startCamera() {
      setCameraError("");
      if (!navigator.mediaDevices?.getUserMedia) { setCameraError("Live camera is not available in this browser."); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (cancelled) { stream.getTracks().forEach(track => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => undefined); }
        setCameraReady(true);
      } catch { if (!cancelled) setCameraError("Allow camera access to open the TMD camera."); }
    }
    void startCamera();
    return () => { cancelled = true; stopCamera(); };
  }, [file, disabled, facing, mode, stopCamera]);

  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext("2d"); if (!context) return;
    if (facing === "user") { context.translate(canvas.width, 0); context.scale(-1, 1); }
    context.filter = filters[filterIndex].css;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => { if (blob) { setEditing(true); onFileChange(new File([blob], "tmd-camera-" + Date.now() + ".jpg", { type: "image/jpeg" })); } }, "image/jpeg", .94);
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || recording || typeof MediaRecorder === "undefined") {
      if (typeof MediaRecorder === "undefined") setCameraError("Video recording is not supported here. Choose a video from your gallery.");
      return;
    }
    const mimeType = ["video/mp4;codecs=h264", "video/mp4", "video/webm;codecs=vp8", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
    try {
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const type = recorder.mimeType || "video/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size) { setEditing(true); onFileChange(new File([blob], "tmd-camera-" + Date.now() + (type.includes("mp4") ? ".mp4" : ".webm"), { type })); }
        setRecording(false);
      };
      recorderRef.current = recorder; recorder.start(); setRecording(true);
    } catch { setCameraError("Video recording couldn't start. Choose a video from your gallery."); }
  }
  function stopRecording() { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); }

  function shutterDown(event: PointerEvent<HTMLButtonElement>) {
    if (!cameraReady || disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId); didRecordRef.current = false;
    shutterTimerRef.current = setTimeout(() => { didRecordRef.current = true; startRecording(); }, 250);
  }
  function shutterUp() {
    if (shutterTimerRef.current) { clearTimeout(shutterTimerRef.current); shutterTimerRef.current = null; }
    if (didRecordRef.current) stopRecording(); else takePhoto();
    suppressClickRef.current = true;
  }
  function shutterClick() { if (suppressClickRef.current) { suppressClickRef.current = false; return; } takePhoto(); }

  async function finishPhotoEdit() {
    if (!file || !file.type.startsWith("image/")) { setEditing(false); onClose?.(); return; }
    const image = new Image();
    const source = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) { URL.revokeObjectURL(source); setEditing(false); onClose?.(); return; }
      ctx.filter = filters[filterIndex].css; ctx.drawImage(image, 0, 0);
      ctx.filter = "none";
      if (overlayText.trim()) {
        const fontSize = Math.max(28, Math.round(canvas.width * .065));
        ctx.font = "800 " + fontSize + "px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = Math.max(3, fontSize * .12);
        ctx.strokeStyle = "rgba(0,0,0,.72)"; ctx.fillStyle = "white";
        const lines = overlayText.trim().split("\n").slice(0, 4);
        lines.forEach((line, index) => { const y = canvas.height * .72 + index * fontSize * 1.18; ctx.strokeText(line, canvas.width / 2, y); ctx.fillText(line, canvas.width / 2, y); });
      }
      if (sticker) { ctx.font = Math.round(canvas.width * .15) + "px sans-serif"; ctx.textAlign = "center"; ctx.fillText(sticker, canvas.width * .82, canvas.height * .18); }
      canvas.toBlob(blob => {
        URL.revokeObjectURL(source);
        if (blob) onFileChange(new File([blob], file.name.replace(/\.[^.]+$/, "") + "-tmd.jpg", { type: "image/jpeg" }));
        onClose?.();
      }, "image/jpeg", .94);
    };
    image.onerror = () => { URL.revokeObjectURL(source); setEditing(false); onClose?.(); };
    image.src = source;
  }

  const previewUrl = file ? URL.createObjectURL(file) : null;
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  if (mode === "live" && !file) return (
    <div className="fixed inset-0 z-[100010] flex h-[100dvh] w-screen flex-col items-center justify-center bg-[#070707] px-7 text-center text-white">
      <button type="button" onClick={() => { setMode("story"); setLiveInfo(false); }} className="absolute left-5 top-[max(1rem,env(safe-area-inset-top))] rounded-full border border-white/20 px-4 py-2 text-sm">Back</button>
      <span className="mb-5 rounded-full border border-red-500/40 bg-red-500/10 px-4 py-2 text-[10px] font-black tracking-[.25em] text-red-300">TMD LIVE STUDIO</span>
      <div className="mb-4 grid h-20 w-20 place-items-center rounded-full border border-red-500/40 bg-red-500/10 text-3xl text-red-400">●</div>
      <h2 className="text-2xl font-black">Go Live on TMD</h2>
      <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-400">The camera and story tools are ready to build on. Live broadcasting still needs a streaming provider and server-side session setup before viewers can join and interact.</p>
      <p className="mt-5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-xs text-zinc-300">No broadcast will start from this preview.</p>
      <button type="button" onClick={() => setMode("story")} className="mt-7 rounded-full bg-red-500 px-7 py-3 text-sm font-black text-white">Back to camera</button>
    </div>
  );

  if (file && !editing) return <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-black/70 px-3 py-3"><span className="min-w-0 truncate text-xs text-zinc-300">{file.name}</span><div className="flex shrink-0 gap-2"><button type="button" disabled={disabled} onClick={() => onFileChange(null)} className="rounded-full border border-white/20 px-3 py-2 text-[11px] font-semibold text-white">Retake</button><button type="button" disabled={disabled} onClick={() => setEditing(true)} className="rounded-full border border-red-400/50 px-3 py-2 text-[11px] font-semibold text-white">Edit</button><button type="button" disabled={disabled} onClick={() => galleryRef.current?.click()} className="rounded-full border border-white/20 px-3 py-2 text-[11px] font-semibold text-white">Gallery</button></div><input ref={galleryRef} type="file" accept="image/*,video/*" className="hidden" onChange={event=>{const picked=event.target.files?.[0]||null;if(picked)setEditing(true);onFileChange(picked);event.currentTarget.value="";}}/></div>;

  if (file && editing) return (
    <div className="fixed inset-0 z-[100010] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#070707] text-white">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3 pt-[max(.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={() => onFileChange(null)} className="text-sm text-zinc-300">Retake</button>
        <span className="text-[10px] font-black tracking-[.22em]">TMD {mode.toUpperCase()} EDITOR</span>
        <button type="button" disabled={disabled} onClick={() => void finishPhotoEdit()} className="rounded-full bg-red-500 px-4 py-2 text-xs font-black disabled:opacity-40">Done</button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black">
        {file.type.startsWith("video/") ? <video key={previewUrl} src={previewUrl || undefined} controls playsInline loop={boomerang} className="max-h-full max-w-full object-contain" style={{ filter: filters[filterIndex].css }} /> : <img src={previewUrl || ""} alt="TMD media preview" className="max-h-full max-w-full object-contain" style={{ filter: filters[filterIndex].css }} />}
        {sticker && <span className="pointer-events-none absolute right-[12%] top-[14%] text-5xl drop-shadow-xl">{sticker}</span>}
        {overlayText && <p className="pointer-events-none absolute bottom-[15%] left-6 right-6 whitespace-pre-wrap text-center text-2xl font-black text-white [text-shadow:0_2px_8px_#000,2px_2px_0_#000]">{overlayText}</p>}
      </div>
      <div className="max-h-[42dvh] shrink-0 space-y-3 overflow-y-auto border-t border-white/10 bg-[#0b0b0b] px-4 py-3 pb-[max(.8rem,env(safe-area-inset-bottom))]">
        <div><p className="mb-2 text-[9px] font-black tracking-[.2em] text-zinc-500">FILTERS</p><div className="flex gap-2 overflow-x-auto">{filters.map((filter,index)=><button key={filter.name} type="button" onClick={()=>setFilterIndex(index)} className={"shrink-0 rounded-full border px-4 py-2 text-xs " + (filterIndex===index ? "border-red-400 bg-red-500/15 text-white" : "border-white/10 text-zinc-400")}>{filter.name}</button>)}</div></div>
        <div><p className="mb-2 text-[9px] font-black tracking-[.2em] text-zinc-500">TEXT ON SCREEN</p><textarea value={overlayText} onChange={event=>setOverlayText(event.target.value)} rows={2} maxLength={120} placeholder="Add a message…" className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-400/60"/></div>
        <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-zinc-500">STICKERS</p><div className="mt-2 flex gap-2">{["","✨","🔥","❤️","⭐","🎤"].map(value=><button key={value||"none"} type="button" onClick={()=>setSticker(value)} className={"grid h-9 w-9 place-items-center rounded-lg border text-lg " + (sticker===value ? "border-red-400 bg-red-500/15" : "border-white/10")}>{value||"×"}</button>)}</div></div>
          {file.type.startsWith("video/") && <button type="button" onClick={()=>setBoomerang(value=>!value)} className={"rounded-xl border px-3 py-2 text-xs font-bold " + (boomerang ? "border-red-400 bg-red-500/15 text-white" : "border-white/10 text-zinc-400")}>↔ Boomerang loop {boomerang?"ON":"OFF"}</button>}
        </div>
        {file.type.startsWith("video/") && <p className="text-[10px] text-zinc-600">Boomerang currently loops the preview only; exporting a reversed loop clip needs a video-processing step.</p>}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100010] h-[100dvh] w-screen overflow-hidden bg-black text-white">
      <div className="relative h-full w-full bg-black">
        <video ref={videoRef} autoPlay muted playsInline className={"absolute inset-0 h-full w-full object-cover " + (facing==="user"?"scale-x-[-1]":"")} style={{filter:filters[filterIndex].css}} />
        {!cameraReady && <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center"><div className="mb-3 h-10 w-10 animate-pulse rounded-full border border-white/20 bg-white/10"/><p className="max-w-xs text-sm font-semibold text-white">{cameraError||"Opening camera…"}</p>{cameraError&&<button type="button" onClick={()=>fallbackRef.current?.click()} className="mt-4 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold">Open phone camera</button>}</div>}
        <div className="absolute left-4 right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 flex items-center justify-between">
          <button type="button" aria-label="Close camera" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/45 text-2xl">×</button>
          <span className="rounded-full bg-black/45 px-3 py-1.5 text-[9px] font-black tracking-[.2em]">THE MEMBERS DISTRICT</span>
          <button type="button" aria-label="Switch camera" onClick={()=>setFacing(value=>value==="environment"?"user":"environment")} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/40 text-xl">↻</button>
        </div>
        <div className="absolute left-0 right-0 top-[max(4.5rem,calc(env(safe-area-inset-top)+4rem))] z-20 flex justify-center gap-7">
          {(["story","post","live"] as Mode[]).map(value=><button key={value} type="button" onClick={()=>setMode(value)} className={"border-b-2 pb-2 text-[11px] font-black uppercase tracking-[.18em] " + (mode===value?"border-red-500 text-white":"border-transparent text-white/55")}>{value}</button>)}
        </div>
        {mode==="live" ? <div className="absolute inset-x-6 top-1/2 z-20 -translate-y-1/2 rounded-2xl border border-white/15 bg-black/75 p-5 text-center backdrop-blur-xl"><p className="font-black">TMD LIVE</p><p className="mt-2 text-xs leading-5 text-zinc-300">Live broadcasting requires a streaming provider connection. It is not enabled in this preview.</p><button type="button" onClick={()=>setMode("story")} className="mt-4 rounded-full bg-red-500 px-5 py-2 text-xs font-bold">Back to camera</button></div> : <>
          <div className="absolute right-4 top-[34%] z-20 flex flex-col gap-3">
            <button type="button" onClick={()=>setFilterIndex(index=>(index+1)%filters.length)} className="rounded-full border border-white/20 bg-black/45 px-3 py-2 text-[10px] font-bold backdrop-blur-xl">✧ Filter</button>
            <button type="button" onClick={()=>setSticker(value=>value?"":"✨")} className="rounded-full border border-white/20 bg-black/45 px-3 py-2 text-lg backdrop-blur-xl">✦</button>
          </div>
          <div className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] left-0 right-0 z-20">
            <div className="mb-5 flex justify-center gap-3 overflow-x-auto px-4">{filters.map((filter,index)=><button key={filter.name} type="button" onClick={()=>setFilterIndex(index)} className={"shrink-0 rounded-full border px-3 py-2 text-[10px] font-bold backdrop-blur-xl " + (filterIndex===index?"border-red-400 bg-red-500/30 text-white":"border-white/20 bg-black/40 text-white/75")}>{filter.name}</button>)}</div>
            <div className="flex items-center justify-center gap-10">
              <button type="button" aria-label="Open gallery" onClick={()=>galleryRef.current?.click()} className="h-12 w-12 overflow-hidden rounded-xl border border-white/30 bg-black/50 text-xl">{recentThumb?<img src={recentThumb} alt="Recent media" className="h-full w-full object-cover"/>:"▧"}</button>
              <button type="button" disabled={!cameraReady||disabled} aria-label="Take photo; hold to record video" onPointerDown={shutterDown} onPointerUp={shutterUp} onPointerCancel={()=>{if(shutterTimerRef.current){clearTimeout(shutterTimerRef.current);shutterTimerRef.current=null;}if(didRecordRef.current)stopRecording();}} onClick={shutterClick} onContextMenu={event=>event.preventDefault()} className={"grid h-[76px] w-[76px] place-items-center rounded-full border-[4px] bg-white/10 p-1.5 "+(recording?"border-red-500":"border-white")}>
                <span className={"block h-full w-full rounded-full "+(recording?"scale-75 rounded-xl bg-red-500":"bg-white")}/>
              </button>
              <button type="button" onClick={()=>setMode("live")} className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-400/60 bg-red-500/15 text-[10px] font-black text-red-100">LIVE</button>
            </div>
            <p className="mt-3 text-center text-[9px] font-bold tracking-[.18em] text-white/65">{recording?"RECORDING · RELEASE TO STOP":mode==="story"?"STORY · TAP PHOTO / HOLD VIDEO":"POST · TAP PHOTO / HOLD VIDEO"}</p>
          </div>
        </>}
      </div>
      {cameraError&&<p role="status" className="absolute bottom-2 left-4 right-4 z-30 text-center text-[11px] text-zinc-300">{cameraError}</p>}
      <input ref={galleryRef} type="file" accept="image/*,video/*" className="hidden" onChange={event=>{const picked=event.target.files?.[0]||null;if(picked){const reader=new FileReader();reader.onload=()=>setRecentThumb(typeof reader.result==="string"?reader.result:null);reader.readAsDataURL(picked);}if(picked)setEditing(true);onFileChange(picked);event.currentTarget.value="";}}/>
      <input ref={fallbackRef} type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={event=>{onFileChange(event.target.files?.[0]||null);event.currentTarget.value="";}}/>
    </div>
  );
}
