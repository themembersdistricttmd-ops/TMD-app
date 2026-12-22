"use client";

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

type Props = {
  file: File | null;
  onFileChange: (file: File | null) => void;
  disabled?: boolean;
  onClose?: () => void;
};

export default function TMDInstagramCamera({ file, onFileChange, disabled = false, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const fallbackRef = useRef<HTMLInputElement | null>(null);
  const shutterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didRecordRef = useRef(false);
  const suppressShutterClickRef = useRef(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState("");
  const [recording, setRecording] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [recentThumb, setRecentThumb] = useState<string|null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (file || disabled) {
      stopCamera();
      return;
    }
    let cancelled = false;
    async function startCamera() {
      setCameraError("");
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Live camera is not available in this browser.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch {
        if (!cancelled) setCameraError("Allow camera access to open the TMD camera.");
      }
    }
    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [file, disabled, facing, stopCamera]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    if (facing === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onFileChange(new File([blob], "tmd-camera-" + Date.now() + ".jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.94);
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || recording || typeof MediaRecorder === "undefined") {
      if (typeof MediaRecorder === "undefined") setCameraError("Video recording is not supported here. Choose a video from your gallery.");
      return;
    }
    const mimeType = ["video/mp4;codecs=h264", "video/mp4", "video/webm;codecs=vp8", "video/webm"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    try {
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const type = recorder.mimeType || "video/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size) onFileChange(new File([blob], "tmd-camera-" + Date.now() + (type.includes("mp4") ? ".mp4" : ".webm"), { type }));
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setCameraError("Video recording couldn't start. Choose a video from your gallery.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  function shutterDown(event: PointerEvent<HTMLButtonElement>) {
    if (!cameraReady || disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    didRecordRef.current = false;
    shutterTimerRef.current = setTimeout(() => {
      didRecordRef.current = true;
      startRecording();
    }, 250);
  }

  function shutterUp() {
    if (shutterTimerRef.current) {
      clearTimeout(shutterTimerRef.current);
      shutterTimerRef.current = null;
    }
    if (didRecordRef.current) stopRecording();
    else takePhoto();
    suppressShutterClickRef.current = true;
  }

  function shutterClick() {
    if (suppressShutterClickRef.current) {
      suppressShutterClickRef.current = false;
      return;
    }
    takePhoto();
  }

  if (file) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-black/70 px-3 py-3">
        <span className="min-w-0 truncate text-xs text-zinc-300">{file.name}</span>
        <div className="flex shrink-0 gap-2">
          <button type="button" disabled={disabled} onClick={() => onFileChange(null)} className="rounded-full border border-white/20 px-3 py-2 text-[11px] font-semibold text-white">Retake</button>
          <button type="button" disabled={disabled} onClick={() => galleryRef.current?.click()} className="rounded-full border border-white/20 px-3 py-2 text-[11px] font-semibold text-white">Gallery</button>
        </div>
        <input ref={galleryRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event) => { const picked=event.target.files?.[0]||null; if(picked){const reader=new FileReader();reader.onload=()=>setRecentThumb(typeof reader.result==="string"?reader.result:null);reader.readAsDataURL(picked);} onFileChange(picked); event.currentTarget.value = ""; }} />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100010] h-[100dvh] w-screen overflow-hidden bg-black">
      <div className="relative h-full w-full items-center justify-center bg-black">
        <video ref={videoRef} autoPlay muted playsInline className={"absolute inset-0 h-full w-full object-cover " + (facing === "user" ? "scale-x-[-1]" : "")} />
        {!cameraReady && <div className="relative z-10 max-w-xs px-6 text-center"><div className="mx-auto mb-3 h-10 w-10 animate-pulse rounded-full border border-white/20 bg-white/10" /><p className="text-sm font-semibold text-white">{cameraError || "Opening camera…"}</p>{cameraError && <button type="button" onClick={() => fallbackRef.current?.click()} className="mt-4 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white">Open phone camera</button>}</div>}
        <div className="absolute left-4 right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 flex items-center justify-between">
          <button type="button" aria-label="Close camera" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/45 text-2xl text-white backdrop-blur-xl">×</button>
          <span className="rounded-full bg-black/45 px-3 py-1.5 text-[9px] font-black tracking-[.2em] text-white/80 backdrop-blur-xl">TMD CAMERA</span>
          <button type="button" aria-label="Switch camera" onClick={() => setFacing(value => value === "environment" ? "user" : "environment")} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-xl">↻</button>
        </div>
        <div className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] left-0 right-0 z-20 flex items-center justify-center gap-10">
          <button type="button" aria-label="Open gallery" onClick={() => galleryRef.current?.click()} className="h-12 w-12 overflow-hidden rounded-xl border border-white/30 bg-black/50 text-xl text-white backdrop-blur-xl">{recentThumb?<img src={recentThumb} alt="Most recently selected" className="h-full w-full object-cover"/>:"▧"}</button>
          <button type="button" disabled={!cameraReady || disabled} aria-label="Take photo; hold to record video" onPointerDown={shutterDown} onPointerUp={shutterUp} onPointerCancel={()=>{if(shutterTimerRef.current){clearTimeout(shutterTimerRef.current);shutterTimerRef.current=null;}if(didRecordRef.current)stopRecording();}} onClick={shutterClick} onContextMenu={(event)=>event.preventDefault()} className={"grid h-[76px] w-[76px] place-items-center rounded-full border-[4px] bg-white/10 p-1.5 shadow-[0_0_0_1px_rgba(255,255,255,.25)] " + (recording ? "border-red-500" : "border-white")}>
            <span className={"block h-full w-full rounded-full " + (recording ? "scale-75 rounded-xl bg-red-500" : "bg-white")} />
          </button>
        </div>
      </div>
      {cameraError && <p role="status" className="px-4 py-2 text-center text-[11px] text-zinc-400">{cameraError}</p>}
      <input ref={galleryRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event) => { onFileChange(event.target.files?.[0] || null); event.currentTarget.value = ""; }} />
      <input ref={fallbackRef} type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(event) => { onFileChange(event.target.files?.[0] || null); event.currentTarget.value = ""; }} />
    </div>
  );
}
