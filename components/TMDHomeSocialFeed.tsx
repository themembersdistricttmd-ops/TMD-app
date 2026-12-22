"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import NotificationSignal from "@/components/NotificationSignal";
import TMDInstagramCamera from "@/components/TMDInstagramCamera";

type FeedPost = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; location_name?:string|null; status:string; created_at:string; display_name:string; username:string; avatar_url:string|null; verified:boolean; has_story:boolean; like_count:number; liked:boolean };
type StoryItem = { id:string; media_url:string; media_type:"image"|"video" };

export default function TMDHomeSocialFeed() {
  const db = useMemo(() => createClient(), []);
  const [userId,setUserId] = useState<string|null>(null);
  const [artistId,setArtistId] = useState<string|null>(null);
  const [canPublish,setCanPublish] = useState(false);
  const [myName,setMyName] = useState("District Member");
  const [myAvatar,setMyAvatar] = useState<string|null>(null);
  const [posts,setPosts] = useState<FeedPost[]>([]);
  const [storyItems,setStoryItems] = useState<StoryItem[]>([]);
  const [activeStory,setActiveStory] = useState<number|null>(null);
  const [composerOpen,setComposerOpen] = useState(false);
  const [file,setFile] = useState<File|null>(null);
  const [filePreview,setFilePreview] = useState<string|null>(null);
  const [caption,setCaption] = useState("");
  const [publishing,setPublishing] = useState(false);
  const [loading,setLoading] = useState(true);
  const [notice,setNotice] = useState("");
  const [likeBusy,setLikeBusy] = useState<Record<string,boolean>>({});
  const [openPostMenu,setOpenPostMenu] = useState<string|null>(null);
  const [editingPost,setEditingPost] = useState<string|null>(null);
  const [editBody,setEditBody] = useState("");
  const [destination,setDestination] = useState<"feed"|"story">("feed");
  const [locationLabel,setLocationLabel] = useState("");
  const [locationOptions,setLocationOptions] = useState<Array<{name:string;lat:number;lon:number}>>([]);
  const [locationLoading,setLocationLoading] = useState(false);
  const [locationCoords,setLocationCoords] = useState<{lat:number;lon:number}|null>(null);

  const loadFeed = useCallback(async () => {
    if (!db) { setLoading(false); return; }
    try {
      const {data:{user}} = await db.auth.getUser();
      setUserId(user?.id || null);
      if (user) {
        const [{data:profile},{data:artist}] = await Promise.all([
          db.from("member_profiles").select("display_name,username,avatar_url").eq("user_id",user.id).maybeSingle(),
          db.from("artist_profiles").select("id,stage_name").eq("user_id",user.id).eq("status","active").maybeSingle(),
        ]);
        setMyName(artist?.stage_name || profile?.display_name || "District Member");
        setMyAvatar(profile?.avatar_url || null);
        setArtistId(artist?.id || null);
        setCanPublish(Boolean(artist));
        if (artist?.id) {
          const {data:items} = await db.from("artist_stories").select("id,media_url,media_type").eq("artist_id",artist.id).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:true});
          setStoryItems((items||[]) as StoryItem[]);
        } else setStoryItems([]);
      } else {
        setMyName("District Member");setMyAvatar(null);setArtistId(null);setCanPublish(false);setStoryItems([]);
      }
      const {data:rows,error} = await db.from("posts").select("id,author_id,body,media_url,media_type,location_name,status,created_at").in("status",user?.id?["published","hidden"]:["published"]).order("created_at",{ascending:false}).limit(60);
      if (error) throw error;
      const ids=[...new Set((rows||[]).map(row=>row.author_id))];
      const [{data:profiles},{data:artists}] = await Promise.all([
        ids.length ? db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",ids) : Promise.resolve({data:[] as any[]}),
        ids.length ? db.from("artist_profiles").select("user_id,stage_name,status").in("user_id",ids).eq("status","active") : Promise.resolve({data:[] as any[]}),
      ]);
      const [{data:activeStoryRows},{data:likeRows,error:likesError}]=await Promise.all([
        ids.length?db.from("artist_stories").select("user_id").in("user_id",ids).gt("expires_at",new Date().toISOString()):Promise.resolve({data:[] as any[]}),
        (rows||[]).length?db.from("post_likes").select("post_id,user_id").in("post_id",(rows||[]).map((row:any)=>row.id)):Promise.resolve({data:[] as any[],error:null}),
      ]);
      if(likesError)throw likesError;
      const storyAuthors=new Set((activeStoryRows||[]).map((story:any)=>story.user_id));
      const likeCounts=new Map<string,number>();
      const likedPostIds=new Set<string>();
      (likeRows||[]).forEach((like:any)=>{likeCounts.set(like.post_id,(likeCounts.get(like.post_id)||0)+1);if(like.user_id===user?.id)likedPostIds.add(like.post_id);});
      const profileMap=new Map((profiles||[]).map((p:any)=>[p.user_id,p]));
      const artistMap=new Map((artists||[]).map((a:any)=>[a.user_id,a]));
      setPosts((rows||[]).filter((row:any)=>row.status==="published"||row.author_id===user?.id).map((row:any)=>{
        const profile=profileMap.get(row.author_id);
        const artist=artistMap.get(row.author_id);
        return {...row,display_name:artist?.stage_name||profile?.display_name||"District Member",username:profile?.username||"member",avatar_url:profile?.avatar_url||null,verified:Boolean(artist),has_story:storyAuthors.has(row.author_id),like_count:likeCounts.get(row.id)||0,liked:likedPostIds.has(row.id)};
      }));
    } catch {
      setNotice("The District feed couldn't load right now. Pull to refresh or try again.");
    } finally { setLoading(false); }
  },[db]);

  useEffect(()=>{void loadFeed();},[loadFeed]);
  useEffect(()=>{if(!file){setFilePreview(null);return;}const url=URL.createObjectURL(file);setFilePreview(url);return()=>URL.revokeObjectURL(url);},[file]);

  async function publish() {
    if (!db || !userId || !canPublish || publishing) return;
    const text=caption.trim();
    if (!file && !text) { setNotice("Add a photo, video, or caption before sharing."); return; }
    setPublishing(true);setNotice("");
    let path:string|null=null;
    try {
      let mediaUrl:string|null=null;
      let mediaType:"image"|"video"|null=null;
      if (file && destination==="feed") {
        const isVideo=file.type.startsWith("video/");
        if (!file.type.startsWith("image/") && !isVideo) throw new Error("Choose a photo or video.");
        if (file.size>(isVideo?100:15)*1024*1024) throw new Error(isVideo?"Videos must be 100 MB or smaller.":"Photos must be 15 MB or smaller.");
        const ext=file.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
        path=userId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await db.storage.from("tmd-artist-posts").upload(path,file,{upsert:false,contentType:file.type,cacheControl:"31536000"});
        if(uploadError) throw uploadError;
        mediaUrl=db.storage.from("tmd-artist-posts").getPublicUrl(path).data.publicUrl;
        mediaType=isVideo?"video":"image";
      }
      if(destination==="story") {
        if(!file) throw new Error("Choose a photo or video for your story.");
        const storyPath=userId+"/"+crypto.randomUUID()+"."+file.name.split(".").pop()?.toLowerCase();
        const {error:storyUploadError}=await db.storage.from("tmd-stories").upload(storyPath,file,{upsert:false,contentType:file.type,cacheControl:"3600"});
        if(storyUploadError) throw storyUploadError;
        const storyUrl=db.storage.from("tmd-stories").getPublicUrl(storyPath).data.publicUrl;
        const {error:storyError}=await db.from("artist_stories").insert({artist_id:artistId,user_id:userId,media_url:storyUrl,media_type:(file.type.startsWith("video/")?"video":"image"),storage_path:storyPath,expires_at:new Date(Date.now()+86400000).toISOString()});
        if(storyError){await db.storage.from("tmd-stories").remove([storyPath]);throw storyError;}
      } else {
        const {error}=await db.from("posts").insert({author_id:userId,body:text||null,media_url:mediaUrl,media_type:mediaType,status:"published",location_name:locationLabel||null,location_latitude:locationCoords?.lat??null,location_longitude:locationCoords?.lon??null});
        if(error) throw error;
      }
      setCaption("");setFile(null);setComposerOpen(false);
      await loadFeed();
      setNotice("Your post is live in the District feed.");
    } catch(error) {
      if(path) await db.storage.from("tmd-artist-posts").remove([path]);
      setNotice(error instanceof Error?error.message:"Your post couldn't be published. Try again.");
    } finally { setPublishing(false); }
  }

  async function toggleLike(post:FeedPost) {
    if(!db||likeBusy[post.id])return;
    if(!userId){window.location.href="/join?mode=login&next="+encodeURIComponent("/");return;}
    const next=!post.liked;
    setLikeBusy(current=>({...current,[post.id]:true}));
    setPosts(current=>current.map(item=>item.id===post.id?{...item,liked:next,like_count:Math.max(0,item.like_count+(next?1:-1))}:item));
    try {
      const result=next
        ? await db.from("post_likes").insert({post_id:post.id,user_id:userId})
        : await db.from("post_likes").delete().eq("post_id",post.id).eq("user_id",userId);
      if(result.error && !(next&&result.error.code==="23505"))throw result.error;
    } catch(error) {
      setPosts(current=>current.map(item=>item.id===post.id?{...item,liked:!next,like_count:Math.max(0,item.like_count+(next?-1:1))}:item));
      setNotice(error instanceof Error?error.message:"Couldn't update that like. Please try again.");
    } finally {setLikeBusy(current=>({...current,[post.id]:false}));}
  }

  async function locateMe() {
    if(!navigator.geolocation){setNotice("Location services are not available in this browser.");return;}
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(async position=>{
      const lat=position.coords.latitude,lon=position.coords.longitude;
      setLocationCoords({lat,lon});
      try {
        const reverse=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat="+lat+"&lon="+lon);
        const place=await reverse.json();
        const a=place.address||{};
        const area=[a.neighbourhood,a.suburb,a.city_district,a.city,a.town,a.county].filter(Boolean).slice(0,2).join(", ");
        if(area)setLocationLabel(area);
        const search=await fetch("https://photon.komoot.io/api/?limit=8&lat="+lat+"&lon="+lon+"&q="+encodeURIComponent(area||""));
        const data=await search.json();
        setLocationOptions((data.features||[]).map((feature:any)=>({name:[feature.properties.name,feature.properties.street,feature.properties.city].filter(Boolean).join(", "),lat:feature.geometry.coordinates[1],lon:feature.geometry.coordinates[0]})).filter((p:any)=>p.name));
      } catch { setLocationLabel("Current area"); }
      finally {setLocationLoading(false);}
    },()=>{setLocationLoading(false);setNotice("Enable location access to see nearby places.");},{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
  }

  const ownStoryLive=storyItems.length>0;

  return <>
    <div className="mb-5 flex items-center justify-between gap-3">
      <button type="button" onClick={()=>{if(!userId){window.location.href="/join?mode=login&next=/";return;}if(!canPublish){setNotice("Posting is available to approved TMD artists.");return;}setFile(null);setCaption("");setDestination("feed");setLocationLabel("");setComposerOpen(true);}} aria-label="Create a post" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/[.10] px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.22),0_8px_28px_rgba(0,0,0,.25)] backdrop-blur-2xl backdrop-saturate-150 transition hover:bg-white/[.17]">
        <span className="text-2xl font-light leading-none text-red-400">＋</span>
      </button>
      <div className="flex items-center gap-3"><span className="text-[10px] font-black tracking-[.24em] text-zinc-500">THE DISTRICT FEED</span><NotificationSignal /></div>
    </div>

    {ownStoryLive && <div className="mb-5 flex items-center gap-3">
      <button type="button" onClick={()=>setActiveStory(0)} aria-label="View your story" className="flex shrink-0 flex-col items-center gap-1.5">
        <span className="rounded-full bg-gradient-to-tr from-red-500 via-red-400 to-red-700 p-[3px] shadow-[0_0_0_1px_rgba(229,57,69,.22)]"><span className="block h-[62px] w-[62px] overflow-hidden rounded-full border-[3px] border-black bg-zinc-900">{myAvatar?<img src={myAvatar} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-black">{myName.slice(0,1)}</span>}</span></span>
        <span className="text-[10px] text-zinc-300">Your story</span>
      </button>
    </div>}

    {notice && <p role="status" className="mb-4 rounded-xl border border-white/10 bg-white/[.05] px-4 py-3 text-xs text-zinc-300">{notice}</p>}
    <section className="mb-9 overflow-hidden rounded-[24px] border border-white/10 bg-[#0b0b0b]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><h2 className="text-sm font-black">Latest posts</h2><button type="button" onClick={()=>{setLoading(true);void loadFeed();}} className="text-[10px] font-bold text-zinc-400">Refresh</button></div>
      {loading ? <div className="space-y-3 p-4"><div className="h-10 animate-pulse rounded-xl bg-white/[.05]"/><div className="aspect-square animate-pulse rounded-xl bg-white/[.05]"/></div> :
       posts.length ? <div className="divide-y divide-white/10">{posts.map(post=><article key={post.id} className="min-w-0">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className={"h-10 w-10 shrink-0 overflow-hidden rounded-full bg-zinc-800 "+(post.has_story?"ring-2 ring-red-500 ring-offset-2 ring-offset-[#0b0b0b]":"")}>{post.avatar_url?<img src={post.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-black">{post.display_name.slice(0,1)}</span>}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-black">{post.display_name}</p><p className="truncate text-[10px] text-zinc-500">@{post.username} · {new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}{post.location_name?" · "+post.location_name:""}</p></div>
          {post.verified&&<span className="text-[10px] font-black text-red-300">✓</span>}
          {post.author_id===userId&&<div className="relative"><button type="button" aria-label="Post options" onClick={()=>setOpenPostMenu(openPostMenu===post.id?null:post.id)} className="grid h-9 w-9 place-items-center rounded-full text-xl text-zinc-300 hover:bg-white/10">•••</button>
            {openPostMenu===post.id&&<div className="absolute right-0 top-10 z-30 min-w-40 overflow-hidden rounded-xl border border-white/15 bg-[#171717] py-1 shadow-2xl">
              <button type="button" onClick={()=>{setEditingPost(post.id);setEditBody(post.body||"");setOpenPostMenu(null);}} className="block w-full px-4 py-3 text-left text-xs text-white hover:bg-white/10">Edit post</button>
              <button type="button" onClick={async()=>{const nextStatus=post.status==="hidden"?"published":"hidden";const {error}=await db.from("posts").update({status:nextStatus}).eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setOpenPostMenu(null);setNotice(nextStatus==="hidden"?"Post archived.":"Post restored to the feed.");await loadFeed();}}} className="block w-full px-4 py-3 text-left text-xs text-white hover:bg-white/10">{post.status==="hidden"?"Restore to feed":"Archive"}</button>
              <button type="button" onClick={async()=>{if(!window.confirm("Delete this post permanently?"))return;const {error}=await db.from("posts").delete().eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setPosts(items=>items.filter(item=>item.id!==post.id));setOpenPostMenu(null);setNotice("Post deleted.");}}} className="block w-full px-4 py-3 text-left text-xs text-red-300 hover:bg-white/10">Delete</button>
            </div>}
          </div>}
        </div>
        {post.status==="hidden"&&<p className="mx-4 mt-2 text-[10px] font-bold text-amber-300">ARCHIVED · ONLY YOU CAN SEE THIS</p>}{post.media_url && (post.media_type==="video" ? <video src={post.media_url} controls playsInline preload="metadata" className="max-h-[70vh] w-full bg-black object-contain"/> : <img src={post.media_url} alt="District post" className="max-h-[70vh] w-full bg-black object-contain"/>)}
        {editingPost===post.id?<div className="p-4"><textarea value={editBody} onChange={event=>setEditBody(event.target.value)} maxLength={2000} className="min-h-24 w-full rounded-xl border border-white/10 bg-[#111] p-3 text-sm text-white outline-none"/><div className="mt-2 flex justify-end gap-2"><button type="button" onClick={()=>setEditingPost(null)} className="rounded-lg px-3 py-2 text-xs text-zinc-400">Cancel</button><button type="button" onClick={async()=>{const {error}=await db.from("posts").update({body:editBody.trim()||null}).eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setEditingPost(null);setNotice("Changes saved.");await loadFeed();}}} className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black">Save changes</button></div></div>:post.body&&<p className="whitespace-pre-wrap px-4 py-3 text-sm leading-6 text-zinc-200">{post.body}</p>}
        <div className="flex items-center gap-4 border-t border-white/10 px-4 py-3"><button type="button" onClick={()=>void toggleLike(post)} disabled={Boolean(likeBusy[post.id])} aria-label={post.liked?"Unlike post":"Like post"} aria-pressed={post.liked} className={"inline-flex min-h-9 items-center gap-2 rounded-full px-2 text-sm font-bold transition disabled:opacity-60 "+(post.liked?"text-red-300":"text-zinc-300 hover:text-white")}><span className="text-xl leading-none">{post.liked?"♥":"♡"}</span><span>{post.like_count.toLocaleString()} {post.like_count===1?"like":"likes"}</span></button></div>
       </article>)}</div> : <div className="px-5 py-8 text-center"><p className="text-sm font-bold">The feed is ready.</p><p className="mt-1 text-xs text-zinc-500">The first District posts will show up here.</p></div>}
    </section>

    {composerOpen && <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <section role="dialog" aria-modal="true" aria-label="Create a District post" className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#080808]">
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>{setComposerOpen(false);setFile(null);}} className="text-sm text-zinc-300">Cancel</button><h2 className="text-sm font-bold tracking-wide">{destination==="story"?"YOUR STORY":"NEW POST"}</h2><button type="button" onClick={publish} disabled={publishing||(!caption.trim()&&!file)} className="rounded-full border border-white/25 bg-white/[.10] px-4 py-2 text-xs font-black text-white disabled:opacity-40">{publishing?"Posting…":destination==="story"?"Share story":"Share"}</button></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!file && <TMDInstagramCamera file={file} onFileChange={setFile} disabled={publishing} onClose={()=>setComposerOpen(false)}/>}
          {file && <div className="relative flex max-h-[55vh] min-h-[300px] flex-col items-stretch justify-center overflow-hidden bg-black">{file.type.startsWith("video/")?<video src={filePreview||""} controls playsInline className="max-h-[55vh] w-full object-contain"/>:<img src={filePreview||""} alt="Selected post" className="max-h-[55vh] w-full object-contain"/>}<TMDInstagramCamera file={file} onFileChange={setFile} disabled={publishing}/></div>}
          <div className="px-4 pt-4"><div className="mb-3 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setDestination("story")} className={"rounded-xl border px-3 py-3 text-xs font-bold "+(destination==="story"?"border-red-400 bg-red-500/15 text-white":"border-white/10 bg-white/[.04] text-zinc-400")}>Your Story</button><button type="button" onClick={()=>setDestination("feed")} className={"rounded-xl border px-3 py-3 text-xs font-bold "+(destination==="feed"?"border-red-400 bg-red-500/15 text-white":"border-white/10 bg-white/[.04] text-zinc-400")}>Feed Post</button></div></div>
          <div className="p-4"><div className="mb-3 flex items-center gap-3"><span className={"h-10 w-10 overflow-hidden rounded-full bg-zinc-800 "+(ownStoryLive?"ring-2 ring-red-500 ring-offset-2 ring-offset-black":"")}>{myAvatar?<img src={myAvatar} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-black">{myName.slice(0,1)}</span>}</span><div><p className="text-sm font-bold">{myName}</p><p className="text-[11px] text-zinc-500">Sharing with The Members District</p></div></div><textarea value={caption} onChange={event=>setCaption(event.target.value)} maxLength={2000} placeholder="Write a caption…" className="min-h-24 w-full resize-y rounded-xl border border-white/10 bg-[#111] p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>
            {destination==="feed"&&<div className="mt-3 rounded-xl border border-white/10 bg-[#111] p-3"><div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-xs font-bold text-white">Add location</p><p className="mt-1 truncate text-[10px] text-zinc-500">{locationLabel||"Nearby places will appear here"}</p></div><button type="button" onClick={()=>void locateMe()} className="shrink-0 rounded-lg border border-white/15 px-3 py-2 text-[11px] font-bold text-white">{locationLoading?"Locating…":"Find nearby"}</button></div>
              {locationOptions.length>0&&<div className="mt-3 flex flex-wrap gap-2">{locationOptions.map((place,index)=><button key={index} type="button" onClick={()=>{setLocationLabel(place.name);setLocationCoords({lat:place.lat,lon:place.lon});setLocationOptions([]);}} className="rounded-full border border-white/10 bg-white/[.05] px-3 py-2 text-[10px] text-zinc-200">{place.name}</button>)}</div>}
            </div>}
          </div>
        </div>
        <div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={publish} disabled={publishing||(!caption.trim()&&!file)} className="min-h-12 w-full rounded-xl border border-white/25 bg-white/[.10] px-5 py-3 text-sm font-black text-white disabled:opacity-40">{publishing?"Publishing…":destination==="story"?"Share story":"Share post"}</button></div>
      </section>
    </div>}

    {activeStory!==null && storyItems[activeStory] && <div className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/95 p-3" role="dialog" aria-modal="true" aria-label="Your story">
      <div className="relative flex h-[88dvh] w-full max-w-md items-center justify-center overflow-hidden rounded-2xl bg-[#101010]">
        <div className="absolute left-0 right-0 top-0 z-10 flex gap-1 p-3">{storyItems.map((item,index)=><span key={item.id} className="h-1 flex-1 rounded-full bg-white/25"><span className={"block h-full rounded-full "+(index<=activeStory?"bg-red-400":"bg-transparent")}/></span>)}</div>
        <button type="button" onClick={()=>setActiveStory(null)} aria-label="Close story" className="absolute right-4 top-5 z-20 text-2xl text-white">×</button>
        {storyItems[activeStory].media_type==="video"?<video src={storyItems[activeStory].media_url} controls autoPlay playsInline className="max-h-full max-w-full"/>:<img src={storyItems[activeStory].media_url} alt="Your story" className="max-h-full max-w-full object-contain"/>}
        <button type="button" aria-label="Next story" onClick={()=>setActiveStory(index=>index===null||index>=storyItems.length-1?null:index+1)} className="absolute inset-y-16 right-0 w-1/3"/>
      </div>
    </div>}
  </>;
}
