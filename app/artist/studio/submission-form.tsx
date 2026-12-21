"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 500 * 1024 * 1024;
const ACCEPTED = ["audio/mpeg","audio/mp4","audio/wav","audio/x-wav","audio/aac","audio/flac","video/mp4","video/quicktime","video/webm"];

export default function ArtistSubmissionForm({ artistId }: { artistId: string }) {
  const inputRef = useRef<HTMLInputElement|null>(null);
  const [title,setTitle]=useState("");
  const [kind,setKind]=useState<"song"|"video">("song");
  const [file,setFile]=useState<File|null>(null);
  const [previewUrl,setPreviewUrl]=useState<string|null>(null);
  useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);},[previewUrl]);
  function chooseFile(next:File|null){setPreviewUrl(current=>{if(current)URL.revokeObjectURL(current);return next&&next.type.startsWith("video/")?URL.createObjectURL(next):null;});setFile(next);}
  const [licensed,setLicensed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMessage("");
    if(!file){setMessage("Choose an audio or video file first.");return;}
    if(file.size>MAX_BYTES){setMessage("File is larger than the 500 MB limit.");return;}
    if(!ACCEPTED.includes(file.type)){setMessage("Use an MP3, WAV, AAC, FLAC, MP4, MOV, or WebM file.");return;}
    if(kind==="song"&&!licensed){setMessage("Confirm that you have the rights or proper clearance for the beat and recording.");return;}
    const db=createClient(); if(!db){setMessage("TMD storage is not configured yet.");return;}
    setBusy(true);
    let uploadedPath:string|null=null;
    try {
      const {data:{user},error:authError}=await db.auth.getUser();
      if(authError||!user) throw new Error("Please sign in again.");
      const ext=file.name.split(".").pop()?.toLowerCase()||"bin";
      uploadedPath=user.id+"/"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await db.storage.from("tmd-artist-submissions").upload(uploadedPath,file,{contentType:file.type,upsert:false,cacheControl:"3600"});
      if(uploadError) throw uploadError;
      const {error:insertError}=await db.from("submissions").insert({artist_id:artistId,title:title.trim(),submission_type:kind,file_url:uploadedPath,beat_license_confirmed:kind==="song"?licensed:true,status:"pending"});
      if(insertError) throw insertError;
      setTitle("");chooseFile(null);setLicensed(false);
      if(inputRef.current)inputRef.current.value="";
      setMessage("Submission received. It is now pending TMD review.");
      window.location.reload();
    } catch(err) {
      if(uploadedPath) await db.storage.from("tmd-artist-submissions").remove([uploadedPath]);
      setMessage(err instanceof Error?err.message:"Upload failed. Please try again.");
    } finally {setBusy(false);}
  }
  return <form onSubmit={submit} className="mt-7 rounded-2xl border border-white/10 bg-white/[.03] p-5 sm:p-7">
    <p className="text-[10px] font-bold tracking-[.25em] text-red-300">NEW SUBMISSION</p><h2 className="mt-2 text-xl font-bold">Send work to TMD</h2>
    <label className="mt-5 block text-xs font-semibold text-zinc-300">Title<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Track or video title" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-red-300/50"/></label>
    <div className="mt-4"><span className="text-xs font-semibold text-zinc-300">Submission type</span><div className="mt-2 flex gap-2"><button type="button" onClick={()=>{setKind("song");chooseFile(null);if(inputRef.current)inputRef.current.value="";}} className={`rounded-full px-4 py-2 text-xs font-bold ${kind==="song"?"bg-red-300 text-black":"border border-white/15 text-zinc-300"}`}>Music</button><button type="button" onClick={()=>{setKind("video");setFile(null);if(inputRef.current)inputRef.current.value="";}} className={`rounded-full px-4 py-2 text-xs font-bold ${kind==="video"?"bg-red-300 text-black":"border border-white/15 text-zinc-300"}`}>Video</button></div></div>
    <label className="mt-4 block text-xs font-semibold text-zinc-300">File (up to 500 MB)<input ref={inputRef} id="artist-upload-file" required type="file" accept={kind==="song"?"audio/mpeg,audio/mp4,audio/wav,audio/aac,audio/flac":"video/mp4,video/quicktime,video/webm"} onChange={e=>chooseFile(e.target.files?.[0]||null)} className="mt-2 block w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-red-300 file:px-3 file:py-2 file:text-xs file:font-bold file:text-black"/></label>
    {file&&<div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-3"><p className="truncate text-xs text-zinc-300">{file.name} · {(file.size/1024/1024).toFixed(1)} MB</p>{kind==="video"&&<video key={file.name+file.size} src={previewUrl||undefined} controls playsInline preload="metadata" className="mt-3 max-h-64 w-full rounded-lg bg-black"/>}</div>}
    {kind==="song"&&<label className="mt-4 flex items-start gap-3 text-xs leading-5 text-zinc-300"><input type="checkbox" checked={licensed} onChange={e=>setLicensed(e.target.checked)} className="mt-1 accent-red-300"/>I confirm I have the rights, permissions, and/or beat license required to submit this recording to TMD.</label>}
    <p className="mt-4 text-xs leading-5 text-zinc-500">Submissions are private and visible to TMD reviewers and your authorized artist account. Uploading does not publish content.</p>
    {message&&<p role="status" className="mt-4 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs text-red-100">{message}</p>}
    <button disabled={busy} className="mt-5 w-full rounded-xl bg-red-300 px-5 py-3 text-sm font-black text-black disabled:opacity-50">{busy?"Uploading…":"Submit for TMD review"}</button>
  </form>;
}
