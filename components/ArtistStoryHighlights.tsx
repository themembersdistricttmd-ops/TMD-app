"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type HighlightItem = { id:string; media_url:string; media_type:"image"|"video"; sort_order:number };
type Highlight = { id:string; title:string; cover_url:string|null; sort_order:number; items:HighlightItem[] };

export default function ArtistStoryHighlights({artistId,currentUserId,isOwnerArtist}:{artistId:string;currentUserId:string|null;isOwnerArtist:boolean}) {
  const db=useMemo(()=>createClient(),[]);
  const [highlights,setHighlights]=useState<Highlight[]>([]);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");
  const [title,setTitle]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [active,setActive]=useState<{highlight:number;item:number}|null>(null);
  const [storyMuted,setStoryMuted]=useState(true);
  const [storyPaused,setStoryPaused]=useState(false);
  const [storyProgress,setStoryProgress]=useState(0);
  const videoRef=useRef<HTMLVideoElement|null>(null);
  const touchStart=useRef<{x:number;y:number}|null>(null);
  const holdTimer=useRef<number|null>(null);
  const longPress=useRef(false);
  const [addingTo,setAddingTo]=useState<string|null>(null);

  async function load(){
    if(!db||!artistId||artistId==="member"){setHighlights([]);setLoading(false);return;}
    const {data,error}=await db.from("artist_story_highlights").select("id,title,cover_url,sort_order,artist_story_highlight_items(id,media_url,media_type,sort_order)").eq("artist_id",artistId).order("sort_order",{ascending:true}).order("created_at",{ascending:true});
    if(error){setNotice("Highlights couldn't load.");setLoading(false);return;}
    setHighlights((data||[]).map((h:any)=>({...h,items:(h.artist_story_highlight_items||[]).sort((a:HighlightItem,b:HighlightItem)=>a.sort_order-b.sort_order)})).filter((h:Highlight)=>h.items.length>0));
    setLoading(false);
  }
  useEffect(()=>{void load();},[artistId]);

  async function saveHighlight(existingId?:string){
    if(!db||!currentUserId||!isOwnerArtist||!file||busy)return;
    if(!file.type.startsWith("image/")&&!file.type.startsWith("video/")){setNotice("Choose a photo or video.");return;}
    const isVideo=file.type.startsWith("video/");
    if(file.size>(isVideo?100:15)*1024*1024){setNotice(isVideo?"Videos must be 100 MB or smaller.":"Images must be 15 MB or smaller.");return;}
    const cleanTitle=title.trim();
    if(!existingId&&(!cleanTitle||cleanTitle.length>32)){setNotice("Give this highlight a title (1–32 characters).");return;}
    setBusy(true);setNotice("");
    let createdId:string|undefined;let path:string|undefined;
    try{
      let highlightId=existingId;
      if(!highlightId){
        const {data,error}=await db.from("artist_story_highlights").insert({artist_id:artistId,user_id:currentUserId,title:cleanTitle,sort_order:highlights.length}).select("id").single();
        if(error)throw error;
        highlightId=data.id;createdId=data.id;
      }
      const ext=file.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
      path=currentUserId+"/"+artistId+"/"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await db.storage.from("tmd-artist-highlights").upload(path,file,{upsert:false,contentType:file.type});
      if(uploadError)throw uploadError;
      const mediaUrl=db.storage.from("tmd-artist-highlights").getPublicUrl(path).data.publicUrl;
      const {error:itemError}=await db.from("artist_story_highlight_items").insert({highlight_id:highlightId,artist_id:artistId,user_id:currentUserId,media_url:mediaUrl,media_type:isVideo?"video":"image",storage_path:path,sort_order:0});
      if(itemError)throw itemError;
      if(createdId){
        await db.from("artist_story_highlights").update({cover_url:mediaUrl}).eq("id",createdId);
      }
      setTitle("");setFile(null);setAddingTo(null);
      await load();setNotice("Highlight saved to the artist profile.");
    }catch(e){
      if(path)await db.storage.from("tmd-artist-highlights").remove([path]);
      if(createdId)await db.from("artist_story_highlights").delete().eq("id",createdId);
      setNotice(e instanceof Error?e.message:"Couldn't save this highlight. Try again.");
    }finally{setBusy(false);}
  }

  async function renameHighlight(h:Highlight){
    if(!db||!currentUserId||!isOwnerArtist)return;
    const next=window.prompt("Rename this highlight (up to 32 characters):",h.title)?.trim();
    if(!next||next===h.title)return;
    if(next.length>32){setNotice("Highlight titles can be up to 32 characters.");return;}
    const {error}=await db.from("artist_story_highlights").update({title:next}).eq("id",h.id).eq("user_id",currentUserId);
    if(error){setNotice("Couldn't rename this highlight.");return;}
    setHighlights(v=>v.map(x=>x.id===h.id?{...x,title:next}:x));
  }

  async function reorderHighlight(h:Highlight,direction:-1|1){
    if(!db||!currentUserId||!isOwnerArtist)return;
    const index=highlights.findIndex(x=>x.id===h.id),target=index+direction;
    if(target<0||target>=highlights.length)return;
    const next=[...highlights];[next[index],next[target]]=[next[target],next[index]];
    setHighlights(next);
    const results=await Promise.all(next.map((item,i)=>db.from("artist_story_highlights").update({sort_order:i}).eq("id",item.id).eq("user_id",currentUserId)));
    if(results.some(x=>x.error)){setNotice("The highlight order couldn't be saved. Refresh and try again.");await load();}
  }

  async function changeCover(h:Highlight,cover:File){
    if(!db||!currentUserId||!isOwnerArtist)return;
    if(!cover.type.startsWith("image/")){setNotice("A highlight cover must be an image.");return;}
    if(cover.size>15*1024*1024){setNotice("Highlight covers must be 15 MB or smaller.");return;}
    setBusy(true);
    const ext=cover.name.split(".").pop()?.toLowerCase()||"jpg";
    const path=currentUserId+"/"+artistId+"/cover-"+crypto.randomUUID()+"."+ext;
    try{
      const {error:uploadError}=await db.storage.from("tmd-artist-highlights").upload(path,cover,{upsert:false,contentType:cover.type});
      if(uploadError)throw uploadError;
      const url=db.storage.from("tmd-artist-highlights").getPublicUrl(path).data.publicUrl;
      const {error}=await db.from("artist_story_highlights").update({cover_url:url}).eq("id",h.id).eq("user_id",currentUserId);
      if(error)throw error;
      setHighlights(v=>v.map(x=>x.id===h.id?{...x,cover_url:url}:x));
      setNotice("Highlight cover updated.");
    }catch(e){await db.storage.from("tmd-artist-highlights").remove([path]);setNotice(e instanceof Error?e.message:"Couldn't update the cover.");}
    finally{setBusy(false);}
  }

  async function removeHighlight(h:Highlight){
    if(!db||!isOwnerArtist||!currentUserId||!window.confirm("Delete this highlight and all its media?"))return;
    setBusy(true);
    try{
      const {data}=await db.from("artist_story_highlight_items").select("storage_path").eq("highlight_id",h.id);
      const paths=(data||[]).map((x:any)=>x.storage_path).filter(Boolean);
      const {error}=await db.from("artist_story_highlights").delete().eq("id",h.id).eq("user_id",currentUserId);
      if(error)throw error;
      if(paths.length)await db.storage.from("tmd-artist-highlights").remove(paths);
      setHighlights(v=>v.filter(x=>x.id!==h.id));setNotice("Highlight deleted.");
    }catch(e){setNotice(e instanceof Error?e.message:"Couldn't delete this highlight.");}
    finally{setBusy(false);}
  }

  const selected=active?highlights[active.highlight]:null;
  const selectedItem=selected?.items[active?.item||0];
  function move(delta:number){
    if(!active||!selected)return;
    const next=active.item+delta;
    if(next<0)return;
    if(next>=selected.items.length){setActive(null);return;}
    setActive({...active,item:next});
  }

  useEffect(()=>{setStoryProgress(0);setStoryPaused(false);setStoryMuted(true);},[active?.highlight,active?.item]);
  useEffect(()=>{
    if(!active||!selectedItem||selectedItem.media_type==="video"||storyPaused)return;
    const timer=window.setTimeout(()=>move(1),5000);
    return()=>window.clearTimeout(timer);
  },[active,selectedItem?.id,storyPaused]);
  useEffect(()=>{const video=videoRef.current;if(!video)return;if(storyPaused)video.pause();else void video.play().catch(()=>{});},[storyPaused,active]);

  return <section className="mb-8 rounded-2xl border border-white/10 bg-[#0d0d0d] p-4 sm:p-5">
    <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.28em] text-red-300">THE ARTIST'S DISTRICT</p><h2 className="mt-1 text-lg font-black">Story Highlights</h2></div>{isOwnerArtist&&<span className="rounded-full border border-red-300/25 px-3 py-1 text-[9px] font-bold tracking-wider text-red-200">ARTIST PERK</span>}</div>
    {loading?<p className="mt-4 text-xs text-zinc-500">Loading highlights…</p>:<div className="mt-4 flex gap-4 overflow-x-auto pb-2">{highlights.map((h,i)=><div key={h.id} className="flex w-[76px] shrink-0 flex-col items-center gap-2"><button onClick={()=>setActive({highlight:i,item:0})} className="rounded-full bg-gradient-to-br from-red-300 via-red-700 to-zinc-800 p-[3px]" aria-label={"View "+h.title}><span className="block h-[66px] w-[66px] overflow-hidden rounded-full border-2 border-[#0d0d0d] bg-zinc-900">{h.cover_url?<img src={h.cover_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xl">▶</span>}</span></button><span className="max-w-full truncate text-[11px] text-zinc-300">{h.title}</span>{isOwnerArtist&&<div className="flex flex-wrap justify-center gap-x-2 gap-y-1"><button onClick={()=>setAddingTo(h.id)} className="text-[10px] text-red-200">＋ Add</button><button onClick={()=>renameHighlight(h)} className="text-[10px] text-zinc-400">Rename</button><button onClick={()=>reorderHighlight(h,-1)} className="text-[10px] text-zinc-500" aria-label="Move highlight left">←</button><button onClick={()=>reorderHighlight(h,1)} className="text-[10px] text-zinc-500" aria-label="Move highlight right">→</button><label className="cursor-pointer text-[10px] text-zinc-400">Cover<input type="file" accept="image/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void changeCover(h,f);e.currentTarget.value="";}}/></label><button onClick={()=>removeHighlight(h)} className="text-[10px] text-zinc-500">Delete</button></div>}</div>)}
    {isOwnerArtist&&<button onClick={()=>{setAddingTo("new");setTitle("");setFile(null);}} className="flex w-[76px] shrink-0 flex-col items-center gap-2"><span className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-dashed border-red-300/50 bg-[#171010] text-2xl text-red-200">＋</span><span className="text-[11px] text-zinc-300">New</span></button>}
    {!highlights.length&&!isOwnerArtist&&<p className="py-4 text-xs text-zinc-500">This artist hasn't added highlights yet.</p>}</div>}
    {isOwnerArtist&&addingTo&&<div className="mt-4 rounded-xl border border-red-300/20 bg-black p-4"><p className="text-sm font-bold">{addingTo==="new"?"Create a highlight":"Add to highlight"}</p>{addingTo==="new"&&<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={32} placeholder="Highlight title (e.g. Studio, Shows)" className="mt-3 w-full rounded-lg border border-white/10 bg-[#111] px-3 py-2.5 text-sm outline-none focus:border-red-300/50"/>}<label className="mt-3 block cursor-pointer rounded-lg border border-dashed border-white/20 px-3 py-4 text-center text-xs text-zinc-300">{file?file.name:"Choose photo or video"}<input type="file" accept="image/*,video/*" className="hidden" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><div className="mt-3 flex justify-end gap-3"><button onClick={()=>setAddingTo(null)} className="text-xs text-zinc-400">Cancel</button><button disabled={!file||busy} onClick={()=>saveHighlight(addingTo==="new"?undefined:addingTo)} className="rounded-full bg-red-300 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{busy?"Saving…":"Save highlight"}</button></div></div>}
    {notice&&<p className="mt-3 text-xs text-zinc-400" role="status">{notice}</p>}
    {active&&selected&&selectedItem&&<div className="fixed inset-0 z-[100000] bg-black text-white" role="dialog" aria-modal="true" aria-label={selected.title}
      onTouchStart={event=>{touchStart.current={x:event.touches[0].clientX,y:event.touches[0].clientY};}}
      onTouchEnd={event=>{const start=touchStart.current;if(!start)return;const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;touchStart.current=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy))move(dx<0?1:-1);else if(dy>85)setActive(null);}}
      onPointerDown={()=>{longPress.current=false;if(holdTimer.current!==null)window.clearTimeout(holdTimer.current);holdTimer.current=window.setTimeout(()=>{longPress.current=true;setStoryPaused(true);},220);}}
      onPointerUp={()=>{if(holdTimer.current!==null)window.clearTimeout(holdTimer.current);holdTimer.current=null;if(longPress.current)setStoryPaused(false);}}
      onPointerCancel={()=>{if(holdTimer.current!==null)window.clearTimeout(holdTimer.current);holdTimer.current=null;setStoryPaused(false);}}>
      <div className="absolute inset-0 flex items-center justify-center bg-black">
        {selectedItem.media_type==="video"
          ? <video key={selectedItem.id} ref={videoRef} src={selectedItem.media_url} autoPlay playsInline muted={storyMuted} controls={false} onTimeUpdate={event=>{const v=event.currentTarget;setStoryProgress(v.duration?v.currentTime/v.duration*100:0);}} onEnded={()=>move(1)} className="h-full w-full object-contain"/>
          : <img key={selectedItem.id} src={selectedItem.media_url} alt={selected.title} className="h-full w-full object-contain"/>}
      </div>
      <style>{`@keyframes tmdHighlightProgress{from{width:0%}to{width:100%}}`}</style>
      <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/75 to-transparent px-3 pb-8 pt-[max(env(safe-area-inset-top),14px)]">
        <div className="mb-3 flex gap-1">{selected.items.map((item,index)=><span key={item.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"><span className="block h-full rounded-full bg-white" style={{width:index<active.item?"100%":index===active.item?(selectedItem.media_type==="video"?storyProgress+"%":"0%"):"0%",animation:index===active.item&&selectedItem.media_type==="image"?"tmdHighlightProgress 5s linear forwards":undefined,animationPlayState:storyPaused?"paused":"running",transition:selectedItem.media_type==="video"?"width 100ms linear":undefined}}/></span>)}</div>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{selected.title}</p><p className="text-[10px] text-white/65">The Members District · {active.item+1} of {selected.items.length}</p></div>
          {selectedItem.media_type==="video"&&<button type="button" onClick={()=>setStoryMuted(value=>!value)} aria-label={storyMuted?"Unmute highlight":"Mute highlight"} className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-lg">{storyMuted?"◖":"◗"}</button>}
          <button type="button" onClick={()=>setActive(null)} aria-label="Close highlights" className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-3xl font-light">×</button>
        </div>
      </div>
      <button type="button" aria-label="Previous story" onClick={()=>{if(longPress.current){longPress.current=false;return;}move(-1);}} className="absolute inset-y-20 left-0 z-10 w-[35%] bg-transparent"/>
      <button type="button" aria-label="Next story" onClick={()=>{if(longPress.current){longPress.current=false;return;}move(1);}} className="absolute inset-y-20 right-0 z-10 w-[65%] bg-transparent"/>
    </div>}
  </section>;
}
