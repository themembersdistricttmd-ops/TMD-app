"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";

type Props={src:string;className?:string;poster?:string|null;onClick?:()=>void};

export default function TMDFeedVideo({src,className="",poster,onClick}:Props){
 const ref=useRef<HTMLVideoElement|null>(null);
 const visible=useRef(false);
 const manuallyMuted=useRef(false);
 const id=useId();
 const [muted,setMuted]=useState(false);

 const play=useCallback(async()=>{
  const video=ref.current;if(!video)return;
  if(!manuallyMuted.current)video.muted=false;
  try{await video.play();setMuted(video.muted);}
  catch{
   video.muted=true;setMuted(true);
   try{await video.play();}catch{/* Browser may require a tap before playback. */}
  }
 },[]);

 useEffect(()=>{
  const video=ref.current;if(!video)return;
  const stopOther=(event:Event)=>{if((event as CustomEvent<string>).detail!==id)video.pause();};
  window.addEventListener("tmd:feed-video-active",stopOther);
  const activate=()=>{window.dispatchEvent(new CustomEvent("tmd:feed-video-active",{detail:id}));void play();};
  if(!("IntersectionObserver" in window)){visible.current=true;activate();return()=>window.removeEventListener("tmd:feed-video-active",stopOther);}
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const inView=entry.isIntersecting&&entry.intersectionRatio>=0.55;
    if(inView&&!visible.current){visible.current=true;activate();}
    else if(!inView&&visible.current){visible.current=false;video.pause();}
   }
  },{threshold:[0,0.25,0.55,0.75]});
  observer.observe(video);
  return()=>{observer.disconnect();window.removeEventListener("tmd:feed-video-active",stopOther);video.pause();};
 },[id,play,src]);

 function toggleSound(event:React.MouseEvent<HTMLButtonElement>){
  event.preventDefault();event.stopPropagation();
  const video=ref.current;if(!video)return;
  const next=!video.muted;video.muted=next;manuallyMuted.current=next;setMuted(next);
  if(!next)void video.play().catch(()=>{video.muted=true;setMuted(true);});
 }
 function hover(){window.dispatchEvent(new CustomEvent("tmd:feed-video-active",{detail:id}));void play();}
 return <div className="relative w-full overflow-hidden bg-black">
  <video ref={ref} src={src} poster={poster||undefined} playsInline loop preload="none" onClick={onClick} onMouseEnter={hover} className={className}/>
  <button type="button" onClick={toggleSound} aria-label={muted?"Unmute video":"Mute video"} title={muted?"Unmute":"Mute"} className="absolute bottom-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-black/70 text-white shadow-lg backdrop-blur">
   <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/>{muted?<><path d="m16 9 6 6"/><path d="m22 9-6 6"/></>:<><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></>}</svg>
  </button>
 </div>;
}
