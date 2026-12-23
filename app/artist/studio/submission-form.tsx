"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { uploadTMDMedia } from "@/lib/storage/resumable-upload";

const MAX_BYTES=500*1024*1024;
const AUDIO_EXT=new Set(["mp3","m4a","wav","aac","flac","ogg","opus","aiff","aif"]);
const VIDEO_EXT=new Set(["mp4","mov","webm","m4v"]);
const AUDIO_MIME=new Set(["audio/mpeg","audio/mp4","audio/x-m4a","audio/wav","audio/x-wav","audio/aac","audio/flac","audio/ogg","audio/opus","audio/aiff","audio/x-aiff"]);
const VIDEO_MIME=new Set(["video/mp4","video/quicktime","video/webm","video/x-m4v"]);
const ext=(file:File)=>file.name.split(".").pop()?.toLowerCase()||"";
const valid=(file:File,kind:"song"|"video")=>{if(file.type.startsWith("audio/"))return kind==="song"&&AUDIO_MIME.has(file.type);if(file.type.startsWith("video/"))return kind==="video"&&VIDEO_MIME.has(file.type);return kind==="song"?AUDIO_EXT.has(ext(file)):VIDEO_EXT.has(ext(file));};
const sizeLabel=(n:number)=>n<1048576?Math.round(n/1024)+" KB":(n/1048576).toFixed(1)+" MB";

export default function ArtistSubmissionForm({artistId}:{artistId:string}){
 const input=useRef<HTMLInputElement|null>(null);
 const [title,setTitle]=useState("");
 const [kind,setKind]=useState<"song"|"video">("song");
 const [file,setFile]=useState<File|null>(null);
 const [preview,setPreview]=useState<string|null>(null);
 const [licensed,setLicensed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [progress,setProgress]=useState(0);
 const [message,setMessage]=useState("");
 const [dragging,setDragging]=useState(false);

 useEffect(()=>{if(!file){setPreview(null);return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);

 function pick(next:File|null){setMessage("");setFile(next);}
 function setType(next:"song"|"video"){if(busy)return;setKind(next);setFile(null);setMessage("");if(input.current)input.current.value="";}
 function openPicker(){if(!input.current||busy)return;input.current.accept=kind==="song"?"audio/*,.mp3,.m4a,.wav,.aac,.flac,.ogg,.opus,.aiff":"video/*,.mp4,.mov,.webm,.m4v";input.current.value="";input.current.click();}

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setMessage("");
  if(!title.trim()){setMessage("Add a title before submitting.");return;}
  if(!file){setMessage(kind==="song"?"Choose an audio file first.":"Choose a video first.");return;}
  if(file.size>MAX_BYTES){setMessage("This file is larger than the 500 MB limit.");return;}
  if(!valid(file,kind)){setMessage(kind==="song"?"Choose an MP3, M4A, WAV, AAC, FLAC, OGG, OPUS, or AIFF audio file.":"Choose an MP4, MOV, WebM, or M4V video file.");return;}
  if(kind==="song"&&!licensed){setMessage("Confirm that you have the rights or proper clearance for the beat and recording.");return;}
  const db=createClient();if(!db){setMessage("TMD storage is not configured yet.");return;}
  setBusy(true);setProgress(0);let path:string|null=null;
  try{
   const {data:{user},error:authError}=await db.auth.getUser();
   if(authError||!user)throw new Error("Your session expired. Sign in again.");
   path=user.id+"/"+crypto.randomUUID()+"."+(ext(file)||(kind==="song"?"mp3":"mp4"));
   await uploadTMDMedia(db,"tmd-artist-submissions",path,file,value=>setProgress(value));
   const {error}=await db.from("submissions").insert({artist_id:artistId,title:title.trim(),submission_type:kind,file_url:path,beat_license_confirmed:kind==="song"?licensed:true,status:"pending"});
   if(error)throw error;
   setTitle("");setFile(null);setLicensed(false);setProgress(100);if(input.current)input.current.value="";
   setMessage("Your submission is in. It's now queued for TMD review.");window.location.reload();
  }catch(err){
   if(path)await db.storage.from("tmd-artist-submissions").remove([path]);
   setMessage(err instanceof Error?err.message:"Upload failed. Please try again.");
  }finally{setBusy(false);}
 }

 const music=kind==="song";
 return <form onSubmit={submit} className="mt-7 overflow-hidden rounded-[26px] border border-white/10 bg-[#101010] shadow-[0_24px_80px_rgba(0,0,0,.32)]">
  <header className="border-b border-white/[.07] px-5 py-5 sm:px-7">
   <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.32em] text-red-300">ARTIST STUDIO / SUBMISSIONS</p><h2 className="mt-2 text-xl font-black tracking-tight text-white sm:text-2xl">Put your work in motion.</h2><p className="mt-1 text-xs leading-5 text-zinc-500">Send music and visuals to the District for review.</p></div><div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-400/20 bg-red-400/[.07] text-xl text-red-200 sm:grid">{music?"♫":"▶"}</div></div>
   <div className="mt-5 grid grid-cols-2 rounded-2xl border border-white/10 bg-black/50 p-1">
    <button type="button" onClick={()=>setType("song")} aria-pressed={music} className={"flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition "+(music?"bg-[#292020] text-white ring-1 ring-red-300/25":"text-zinc-500 hover:text-zinc-200")}>♫ <span>Music</span></button>
    <button type="button" onClick={()=>setType("video")} aria-pressed={!music} className={"flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition "+(!music?"bg-[#292020] text-white ring-1 ring-red-300/25":"text-zinc-500 hover:text-zinc-200")}>▶ <span>Video</span></button>
   </div>
  </header>
  <div className="space-y-5 px-5 py-5 sm:px-7 sm:py-6">
   <label className="block"><span className="text-[10px] font-bold tracking-[.18em] text-zinc-400">TITLE</span><input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder={music?"Give this track a name":"Name this visual"} className="mt-2 w-full rounded-xl border border-white/10 bg-black/45 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-red-300/50 focus:ring-2 focus:ring-red-300/10"/></label>
   <input ref={input} id="artist-upload-file" type="file" accept={music?"audio/*,.mp3,.m4a,.wav,.aac,.flac,.ogg,.opus,.aiff":"video/*,.mp4,.mov,.webm,.m4v"} onChange={e=>pick(e.target.files?.[0]||null)} className="sr-only"/>
   {!file?<div onDragEnter={e=>{e.preventDefault();setDragging(true);}} onDragOver={e=>e.preventDefault()} onDragLeave={e=>{e.preventDefault();setDragging(false);}} onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)pick(e.dataTransfer.files?.[0]||null);}} className={"rounded-[22px] border border-dashed p-5 text-center transition sm:p-7 "+(dragging?"border-red-300/70 bg-red-300/[.08]":"border-white/15 bg-black/30 hover:border-white/25")}>
    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-red-300/20 bg-red-300/[.07] text-2xl text-red-200">{music?"♫":"▶"}</div><h3 className="mt-4 text-sm font-bold text-white">{music?"Bring your track in":"Add your video"}</h3><p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-zinc-500">{music?"Choose audio from Files, iCloud Drive, or your device.":"Choose a video from Photos / Gallery or browse your files."}</p>
    <button type="button" onClick={openPicker} disabled={busy} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-300 px-5 text-xs font-black text-black transition hover:bg-red-200 disabled:opacity-50">{music?"↑  Choose audio file":"▧  Choose video"}</button><p className="mt-3 text-[10px] text-zinc-600">MP3 / M4A / WAV / AAC / FLAC / OGG · MP4 / MOV / WebM · Up to 500 MB</p>
   </div>:<div className="overflow-hidden rounded-[22px] border border-white/10 bg-black/45">
    <div className="flex items-center gap-3 p-4"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-300/[.09] text-lg text-red-200">{music?"♫":"▶"}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{file.name}</p><p className="mt-1 text-[10px] text-zinc-500">{music?"AUDIO FILE":"VIDEO FILE"} · {sizeLabel(file.size)}</p></div><button type="button" onClick={()=>{pick(null);if(input.current)input.current.value="";}} disabled={busy} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-400 hover:border-red-300/30 hover:text-white disabled:opacity-40">Replace</button></div>
    <div className="border-t border-white/[.07] p-3 sm:p-4">{preview&&(music?<audio key={preview} src={preview} controls preload="metadata" className="w-full"/>:<video key={preview} src={preview} controls playsInline preload="metadata" className="max-h-[360px] w-full rounded-xl bg-black"/>)}</div>
   </div>}
   {music&&<label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[.07] bg-white/[.025] p-4 text-xs leading-5 text-zinc-400"><input type="checkbox" checked={licensed} onChange={e=>setLicensed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-red-300"/><span><strong className="font-bold text-zinc-200">Rights & clearance.</strong> I confirm I have the rights, permissions, and/or beat license required to submit this recording to TMD.</span></label>}
   {busy&&<div className="rounded-xl border border-white/10 bg-black/40 p-4"><div className="flex items-center justify-between text-[10px] font-bold"><span className="tracking-[.16em] text-zinc-300">UPLOADING TO TMD</span><span className="tabular-nums text-red-200">{progress}%</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-red-300 transition-[width] duration-300" style={{width:progress+"%"}}/></div><p className="mt-2 text-[10px] text-zinc-600">Keep this screen open while your file transfers.</p></div>}
   <div className="flex items-start gap-2 text-[10px] leading-5 text-zinc-600"><span className="mt-px text-red-300">●</span><p>Your upload stays private while it is under review. Submitting does not publish it to the District.</p></div>
   {message&&<p role="status" className="rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs leading-5 text-red-100">{message}</p>}
   <button disabled={busy||!file||!title.trim()||(music&&!licensed)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-300 px-5 text-sm font-black text-black transition hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-40">{busy?"Uploading your work…":"Submit for TMD review"} <span aria-hidden="true">→</span></button>
  </div>
 </form>;
}
