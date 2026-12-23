"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TMDPostActions from "@/components/TMDPostActions";
import VerifiedBadge from "@/components/VerifiedBadge";
import { createClient } from "@/lib/supabase/client";
import NotificationSignal from "@/components/NotificationSignal";
import TMDInstagramCamera from "@/components/TMDInstagramCamera";

type FeedPost = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; location_name?:string|null; status:string; created_at:string; display_name:string; username:string; avatar_url:string|null; verified:boolean; has_story:boolean; like_count:number; liked:boolean; comment_count:number };
type StoryItem = { id:string; media_url:string; media_type:"image"|"video"; created_at:string; shared_post_id?:string|null };
type StoryGroup = { user_id:string; display_name:string; username:string; avatar_url:string|null; verified:boolean; items:StoryItem[] };
type PostComment = { id:string; author_id:string; body:string; created_at:string; display_name:string; username:string; avatar_url:string|null; verified:boolean };

export default function TMDHomeSocialFeed({showPosts=true}:{showPosts?:boolean}={}) {
  const db = useMemo(() => createClient(), []);
  const [userId,setUserId] = useState<string|null>(null);
  const [followingIds,setFollowingIds] = useState<string[]>([]);
  const [feedMode,setFeedMode] = useState<"for-you"|"following">("for-you");
  const [artistId,setArtistId] = useState<string|null>(null);
  const [canPublish,setCanPublish] = useState(false);
  const [myName,setMyName] = useState("District Member");
  const [myAvatar,setMyAvatar] = useState<string|null>(null);
  const [posts,setPosts] = useState<FeedPost[]>([]);
  const [storyGroups,setStoryGroups] = useState<StoryGroup[]>([]);
  const [activeStory,setActiveStory] = useState<{group:number;item:number}|null>(null);
  const [storyMuted,setStoryMuted] = useState(true);
  const [storyVideoProgress,setStoryVideoProgress] = useState(0);
  const [storyPaused,setStoryPaused] = useState(false);
  const storyHoldTimer = useRef<number|null>(null);
  const storyLongPress = useRef(false);
  const [selectedPostId,setSelectedPostId] = useState<string|null>(null);
  const [postComments,setPostComments] = useState<PostComment[]>([]);
  const [commentDraft,setCommentDraft] = useState("");
  const [commentsLoading,setCommentsLoading] = useState(false);
  const [commentSending,setCommentSending] = useState(false);
  const [commentCounts,setCommentCounts] = useState<Record<string,number>>({});
  const storyVideoRef = useRef<HTMLVideoElement|null>(null);
  const storyTouchStart = useRef<{x:number;y:number}|null>(null);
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
        const [{data:profile},{data:artist},{data:follows}] = await Promise.all([
          db.from("member_profiles").select("display_name,username,avatar_url").eq("user_id",user.id).maybeSingle(),
          db.from("artist_profiles").select("id,stage_name").eq("user_id",user.id).eq("status","active").maybeSingle(),
          db.from("member_follows").select("followed_id").eq("follower_id",user.id),
        ]);
        setFollowingIds((follows||[]).map((row:any)=>row.followed_id));
        setMyName(artist?.stage_name || profile?.display_name || "District Member");
        setMyAvatar(profile?.avatar_url || null);
        setArtistId(artist?.id || null);
        setCanPublish(Boolean(artist));

      } else {
        setMyName("District Member");setMyAvatar(null);setArtistId(null);setCanPublish(false);setFollowingIds([]);
      }
      const {data:rows,error} = await db.from("posts").select("id,author_id,body,media_url,media_type,location_name,status,created_at").in("status",user?.id?["published","hidden"]:["published"]).order("created_at",{ascending:false}).limit(60);
      if (error) throw error;
      const ids=[...new Set((rows||[]).map(row=>row.author_id))];
      const [{data:profiles},{data:artists}] = await Promise.all([
        ids.length ? db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",ids) : Promise.resolve({data:[] as any[]}),
        ids.length ? db.from("artist_profiles").select("user_id,stage_name,status").in("user_id",ids).eq("status","active") : Promise.resolve({data:[] as any[]}),
      ]);
      const [{data:storyRows},{data:likeRows,error:likesError},{data:commentRows,error:commentsError}]=await Promise.all([
        db.from("artist_stories").select("id,user_id,artist_id,media_url,media_type,created_at,shared_post_id").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:true}),
        (rows||[]).length?db.from("post_likes").select("post_id,user_id").in("post_id",(rows||[]).map((row:any)=>row.id)):Promise.resolve({data:[] as any[],error:null}),
        (rows||[]).length?db.from("post_comments").select("post_id").in("post_id",(rows||[]).map((row:any)=>row.id)):Promise.resolve({data:[] as any[],error:null}),
      ]);
      if(likesError)throw likesError;
      if(commentsError)throw commentsError;
      const storyUserIds=[...new Set((storyRows||[]).map((story:any)=>story.user_id))];
      const [{data:storyProfiles},{data:storyArtists}]=await Promise.all([
        storyUserIds.length?db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",storyUserIds):Promise.resolve({data:[] as any[]}),
        storyUserIds.length?db.from("artist_profiles").select("user_id,stage_name,status").in("user_id",storyUserIds).eq("status","active"):Promise.resolve({data:[] as any[]}),
      ]);
      const storyProfileMap=new Map((storyProfiles||[]).map((p:any)=>[p.user_id,p]));
      const storyArtistMap=new Map((storyArtists||[]).map((a:any)=>[a.user_id,a]));
      const groupedStories=new Map<string,StoryGroup>();
      (storyRows||[]).forEach((story:any)=>{
        const profile=storyProfileMap.get(story.user_id);
        const artist=storyArtistMap.get(story.user_id);
        if(!groupedStories.has(story.user_id))groupedStories.set(story.user_id,{user_id:story.user_id,display_name:artist?.stage_name||profile?.display_name||"District Member",username:profile?.username||"member",avatar_url:profile?.avatar_url||null,verified:Boolean(artist),items:[]});
        groupedStories.get(story.user_id)!.items.push({id:story.id,media_url:story.media_url,media_type:story.media_type,created_at:story.created_at,shared_post_id:story.shared_post_id||null});
      });
      const nextStoryGroups=[...groupedStories.values()].sort((a,b)=>a.user_id===user?.id?-1:b.user_id===user?.id?1:new Date(b.items[b.items.length-1].created_at).getTime()-new Date(a.items[a.items.length-1].created_at).getTime());
      setStoryGroups(nextStoryGroups);
      const storyAuthors=new Set(storyUserIds);
      const likeCounts=new Map<string,number>();
      const likedPostIds=new Set<string>();
      const nextCommentCounts:Record<string,number>={};
      (likeRows||[]).forEach((like:any)=>{likeCounts.set(like.post_id,(likeCounts.get(like.post_id)||0)+1);if(like.user_id===user?.id)likedPostIds.add(like.post_id);});
      (commentRows||[]).forEach((comment:any)=>{nextCommentCounts[comment.post_id]=(nextCommentCounts[comment.post_id]||0)+1;});
      setCommentCounts(nextCommentCounts);
      const profileMap=new Map((profiles||[]).map((p:any)=>[p.user_id,p]));
      const artistMap=new Map((artists||[]).map((a:any)=>[a.user_id,a]));
      setPosts((rows||[]).filter((row:any)=>row.status==="published"||row.author_id===user?.id).map((row:any)=>{
        const profile=profileMap.get(row.author_id);
        const artist=artistMap.get(row.author_id);
        return {...row,display_name:artist?.stage_name||profile?.display_name||"District Member",username:profile?.username||"member",avatar_url:profile?.avatar_url||null,verified:Boolean(artist),has_story:storyAuthors.has(row.author_id),like_count:likeCounts.get(row.id)||0,liked:likedPostIds.has(row.id),comment_count:nextCommentCounts[row.id]||0};
      }));
    } catch {
      setNotice("The District feed couldn't load right now. Pull to refresh or try again.");
    } finally { setLoading(false); }
  },[db]);

  useEffect(()=>{void loadFeed();},[loadFeed]);
  useEffect(()=>{if(!file){setFilePreview(null);return;}const url=URL.createObjectURL(file);setFilePreview(url);return()=>URL.revokeObjectURL(url);},[file]);
  useEffect(()=>{setStoryVideoProgress(0);setStoryPaused(false);},[activeStory?.group,activeStory?.item]);
  useEffect(()=>{if(!activeStory||storyPaused)return;const group=storyGroups[activeStory.group];const item=group?.items[activeStory.item];if(!item||item.media_type==="video")return;const timer=window.setTimeout(()=>advanceStory(1),5000);return()=>window.clearTimeout(timer);},[activeStory,storyGroups,storyPaused]);
  useEffect(()=>{const video=storyVideoRef.current;if(!video)return;if(storyPaused)video.pause();else void video.play().catch(()=>{});},[storyPaused,activeStory]);
  useEffect(()=>{if(!activeStory)return;const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setActiveStory(null);if(event.key==="ArrowRight")advanceStory(1);if(event.key==="ArrowLeft")advanceStory(-1);};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[activeStory,storyGroups]);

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

  async function loadPostComments(postId:string) {
    if(!db)return;
    setCommentsLoading(true);
    const {data,error}=await db.from("post_comments").select("id,author_id,body,created_at").eq("post_id",postId).order("created_at",{ascending:true});
    if(error){setNotice("Comments couldn't load. Please try again.");setCommentsLoading(false);return;}
    const authorIds=[...new Set((data||[]).map((item:any)=>item.author_id))];
    const [{data:profiles},{data:artists}]=await Promise.all([
      authorIds.length?db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",authorIds):Promise.resolve({data:[] as any[]}),
      authorIds.length?db.from("artist_profiles").select("user_id,stage_name,status").in("user_id",authorIds).eq("status","active"):Promise.resolve({data:[] as any[]}),
    ]);
    const profileMap=new Map((profiles||[]).map((p:any)=>[p.user_id,p]));
    const artistMap=new Map((artists||[]).map((a:any)=>[a.user_id,a]));
    const mapped=(data||[]).map((item:any)=>{
      const profile=profileMap.get(item.author_id),artist=artistMap.get(item.author_id);
      return {...item,display_name:artist?.stage_name||profile?.display_name||"District Member",username:profile?.username||"member",avatar_url:profile?.avatar_url||null,verified:Boolean(artist)};
    });
    setPostComments(mapped);
    setCommentCounts(current=>({...current,[postId]:mapped.length}));
    setPosts(current=>current.map(post=>post.id===postId?{...post,comment_count:mapped.length}:post));
    setCommentsLoading(false);
  }

  async function openPost(postId:string) {
    setSelectedPostId(postId);
    setCommentDraft("");
    await loadPostComments(postId);
  }

  async function submitComment() {
    const body=commentDraft.trim();
    if(!db||!userId||!selectedPostId||!body||commentSending)return;
    if(body.length>1000){setNotice("Comments must be 1,000 characters or fewer.");return;}
    setCommentSending(true);
    const {error}=await db.from("post_comments").insert({post_id:selectedPostId,author_id:userId,body});
    if(error){setNotice("Your comment couldn't be posted. Please try again.");setCommentSending(false);return;}
    setCommentDraft("");
    await loadPostComments(selectedPostId);
    setCommentSending(false);
  }

  function advanceStory(direction:1|-1) {
    if(!activeStory)return;
    const group=storyGroups[activeStory.group];
    if(!group)return;
    const nextItem=activeStory.item+direction;
    if(nextItem>=0&&nextItem<group.items.length){setActiveStory({...activeStory,item:nextItem});return;}
    const nextGroup=activeStory.group+direction;
    if(nextGroup>=0&&nextGroup<storyGroups.length){
      const next=storyGroups[nextGroup];
      setActiveStory({group:nextGroup,item:direction>0?0:next.items.length-1});
      return;
    }
    if(direction>0)setActiveStory(null);
    else setActiveStory({group:0,item:0});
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

  const ownStoryIndex=storyGroups.findIndex(group=>group.user_id===userId);
  const ownStoryLive=ownStoryIndex>=0;
  const selectedPost=posts.find(post=>post.id===selectedPostId)||null;
  const visiblePosts=feedMode==="following"?posts.filter(post=>post.author_id===userId||followingIds.includes(post.author_id)):posts;
  const activeStoryGroup=activeStory?storyGroups[activeStory.group]:null;
  const activeStoryItem=activeStoryGroup?.items[activeStory?.item||0]||null;

  return <>
    <div className="mb-5 flex items-center justify-between gap-3">
      <button type="button" onClick={()=>{if(!userId){window.location.href="/join?mode=login&next=/";return;}if(!canPublish){setNotice("Posting is available to approved TMD artists.");return;}setFile(null);setCaption("");setDestination("feed");setLocationLabel("");setComposerOpen(true);}} aria-label="Create a post" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/[.10] px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.22),0_8px_28px_rgba(0,0,0,.25)] backdrop-blur-2xl backdrop-saturate-150 transition hover:bg-white/[.17]">
        <span className="text-2xl font-light leading-none text-red-400">＋</span>
      </button>
      <div className="flex items-center gap-3"><span className="text-[10px] font-black tracking-[.24em] text-zinc-500">{showPosts?"THE DISTRICT FEED":"THE SIGNAL"}</span><NotificationSignal /></div>
    </div>

    {storyGroups.length>0 && <div className="mb-5 -mx-1 flex gap-4 overflow-x-auto px-1 pb-2 scrollbar-none">
      {storyGroups.map((group,index)=><button key={group.user_id} type="button" onClick={()=>{setStoryMuted(true);setActiveStory({group:index,item:0});}} aria-label={"View "+(group.user_id===userId?"your story":group.display_name)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5">
        <span className="rounded-full bg-[conic-gradient(from_20deg,#ef4444,#b91c1c,#ef4444,#7f1d1d,#ef4444)] p-[3px] shadow-[0_0_14px_rgba(239,68,68,0.18)]"><span className="block h-[66px] w-[66px] overflow-hidden rounded-full bg-zinc-900">{group.avatar_url?<img src={group.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-lg font-black">{group.display_name.slice(0,1)}</span>}</span></span>
        <span className="max-w-full truncate text-[10px] text-zinc-300">{group.user_id===userId?"Your story":group.display_name}</span>
      </button>)}
    </div>}

    {notice && <p role="status" className="mb-4 rounded-xl border border-white/10 bg-white/[.05] px-4 py-3 text-xs text-zinc-300">{notice}</p>}
    {showPosts && <>    <section className="mb-9 overflow-hidden rounded-[24px] border border-white/10 bg-[#0b0b0b]">
      <button type="button" onClick={()=>{if(!userId){window.location.href="/join?mode=login&next=/";return;}if(!canPublish){setNotice("Posting is available to approved TMD artists.");return;}setFile(null);setCaption("");setDestination("feed");setLocationLabel("");setComposerOpen(true);}} className="flex w-full items-center gap-3 border-b border-white/10 bg-[#101010] px-4 py-4 text-left transition hover:bg-[#151010]">
        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-red-500/35 bg-red-500/10 text-xl font-light text-red-300">{myAvatar?<img src={myAvatar} alt="" className="h-full w-full object-cover"/>:"＋"}</span>
        <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-white">What’s happening in your District?</span><span className="mt-1 block text-[10px] text-zinc-500">{canPublish?"Share a photo, video or moment":"Follow artists, react and join the conversation"}</span></span>
        <span className="rounded-full bg-red-600 px-3 py-2 text-[10px] font-black text-white">CREATE</span>
      </button>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div className="flex items-center gap-1 rounded-full border border-white/10 bg-black p-1" aria-label="Feed filter">
        <button type="button" onClick={()=>setFeedMode("for-you")} aria-pressed={feedMode==="for-you"} className={"rounded-full px-4 py-2 text-[10px] font-black transition "+(feedMode==="for-you"?"bg-red-600 text-white":"text-zinc-400 hover:text-white")}>For You</button>
        <button type="button" onClick={()=>setFeedMode("following")} aria-pressed={feedMode==="following"} className={"rounded-full px-4 py-2 text-[10px] font-black transition "+(feedMode==="following"?"bg-red-600 text-white":"text-zinc-400 hover:text-white")}>Following</button>
      </div><button type="button" onClick={()=>{setLoading(true);void loadFeed();}} className="text-[10px] font-bold text-zinc-400">Refresh</button></div>
      {loading ? <div className="space-y-3 p-4"><div className="h-10 animate-pulse rounded-xl bg-white/[.05]"/><div className="aspect-square animate-pulse rounded-xl bg-white/[.05]"/></div> :
       visiblePosts.length ? <div className="divide-y divide-white/10">{visiblePosts.map(post=><article key={post.id} id={"post-"+post.id} className="min-w-0 scroll-mt-24">
        <div className="flex items-center gap-3 px-4 py-3">
          <button type="button" disabled={!post.has_story} onClick={()=>{const index=storyGroups.findIndex(group=>group.user_id===post.author_id);if(index>=0){setStoryMuted(true);setActiveStory({group:index,item:0});}}} aria-label={post.has_story?"View "+post.display_name+"'s story":post.display_name} className={"h-10 w-10 shrink-0 rounded-full p-[2px] "+(post.has_story?"bg-[conic-gradient(from_20deg,#ef4444,#b91c1c,#ef4444,#7f1d1d,#ef4444)] shadow-[0_0_10px_rgba(239,68,68,0.16)]":"bg-zinc-800")}>
            <span className="block h-full w-full overflow-hidden rounded-full bg-zinc-900">{post.avatar_url?<img src={post.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-black">{post.display_name.slice(0,1)}</span>}</span>
          </button>
          <div className="min-w-0 flex-1"><p className="flex min-w-0 items-center text-xs font-black"><span className="truncate">{post.display_name}</span>{post.verified&&<VerifiedBadge className="ml-1 h-4 w-4" label="TMD verified artist"/>}</p><p className="truncate text-[10px] text-zinc-500">@{post.username} · {new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}{post.location_name?" · "+post.location_name:""}</p></div>
          {post.author_id===userId&&<div className="relative"><button type="button" aria-label="Post options" onClick={()=>setOpenPostMenu(openPostMenu===post.id?null:post.id)} className="grid h-9 w-9 place-items-center rounded-full text-xl text-zinc-300 hover:bg-white/10">•••</button>
            {openPostMenu===post.id&&<div className="absolute right-0 top-10 z-30 min-w-40 overflow-hidden rounded-xl border border-white/15 bg-[#171717] py-1 shadow-2xl">
              <button type="button" onClick={()=>{setEditingPost(post.id);setEditBody(post.body||"");setOpenPostMenu(null);}} className="block w-full px-4 py-3 text-left text-xs text-white hover:bg-white/10">Edit post</button>
              <button type="button" onClick={async()=>{const nextStatus=post.status==="hidden"?"published":"hidden";const {error}=await db.from("posts").update({status:nextStatus}).eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setOpenPostMenu(null);setNotice(nextStatus==="hidden"?"Post archived.":"Post restored to the feed.");await loadFeed();}}} className="block w-full px-4 py-3 text-left text-xs text-white hover:bg-white/10">{post.status==="hidden"?"Restore to feed":"Archive"}</button>
              <button type="button" onClick={async()=>{if(!window.confirm("Delete this post permanently?"))return;const {error}=await db.from("posts").delete().eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setPosts(items=>items.filter(item=>item.id!==post.id));setOpenPostMenu(null);setNotice("Post deleted.");}}} className="block w-full px-4 py-3 text-left text-xs text-red-300 hover:bg-white/10">Delete</button>
            </div>}
          </div>}
        </div>
        {post.status==="hidden"&&<p className="mx-4 mt-2 text-[10px] font-bold text-amber-300">ARCHIVED · ONLY YOU CAN SEE THIS</p>}
        {post.media_url && <button type="button" onClick={()=>void openPost(post.id)} aria-label="Open post" className="block w-full bg-black text-left">{post.media_type==="video" ? <video src={post.media_url} playsInline muted preload="metadata" className="max-h-[70vh] w-full object-contain"/> : <img src={post.media_url} alt="District post" loading="lazy" className="max-h-[70vh] w-full object-contain"/>}</button>}
        {editingPost===post.id?<div className="p-4"><textarea value={editBody} onChange={event=>setEditBody(event.target.value)} maxLength={2000} className="min-h-24 w-full rounded-xl border border-white/10 bg-[#111] p-3 text-sm text-white outline-none"/><div className="mt-2 flex justify-end gap-2"><button type="button" onClick={()=>setEditingPost(null)} className="rounded-lg px-3 py-2 text-xs text-zinc-400">Cancel</button><button type="button" onClick={async()=>{const {error}=await db.from("posts").update({body:editBody.trim()||null}).eq("id",post.id).eq("author_id",userId);if(error)setNotice(error.message);else{setEditingPost(null);setNotice("Changes saved.");await loadFeed();}}} className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black">Save changes</button></div></div>:post.body&&<button type="button" onClick={()=>void openPost(post.id)} className="block w-full px-4 py-3 text-left whitespace-pre-wrap text-sm leading-6 text-zinc-200">{post.body}</button>}
        <TMDPostActions postId={post.id} initialLikeCount={post.like_count} initiallyLiked={post.liked} currentUserId={userId} onLike={toggleLike} post={post} />
       </article>)}</div> : <div className="px-5 py-8 text-center"><p className="text-sm font-bold">{feedMode==="following"?"Your Following feed is warming up.":"The feed is ready."}</p><p className="mt-1 text-xs text-zinc-500">{feedMode==="following"?"Follow artists in Explore to build a feed around your people.":"The first District posts will show up here."}</p></div>}
    </section>

    </>}

    {selectedPost&&<div className="fixed inset-0 z-[100002] flex items-center justify-center bg-black/90 p-0 sm:p-5" role="dialog" aria-modal="true" aria-label="Post details" onClick={()=>setSelectedPostId(null)}>
      <section className="flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-[#090909] sm:h-[min(88dvh,850px)] sm:flex-row sm:rounded-2xl sm:border sm:border-white/10" onClick={event=>event.stopPropagation()}>
        <div className="relative flex min-h-[35vh] flex-1 items-center justify-center overflow-hidden bg-black sm:min-h-0">
          {selectedPost.media_url?(selectedPost.media_type==="video"?<video src={selectedPost.media_url} controls playsInline className="max-h-full max-w-full object-contain"/>:<img src={selectedPost.media_url} alt="Post media" className="h-full w-full object-contain"/>):<div className="max-h-full overflow-y-auto p-8 text-lg leading-8 text-white">{selectedPost.body}</div>}
          <button type="button" onClick={()=>setSelectedPostId(null)} aria-label="Close post" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-2xl text-white sm:hidden">×</button>
        </div>
        <div className="flex min-h-0 w-full flex-1 flex-col border-t border-white/10 sm:max-w-[390px] sm:border-l sm:border-t-0">
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3"><span className="h-9 w-9 overflow-hidden rounded-full bg-zinc-800">{selectedPost.avatar_url?<img src={selectedPost.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-black">{selectedPost.display_name.slice(0,1)}</span>}</span><div className="min-w-0 flex-1"><p className="flex min-w-0 items-center text-sm font-bold"><span className="truncate">{selectedPost.display_name}</span>{selectedPost.verified&&<VerifiedBadge className="ml-1 h-4 w-4" label="TMD verified artist"/>}</p><p className="text-[10px] text-zinc-500">@{selectedPost.username}</p></div><button type="button" onClick={()=>setSelectedPostId(null)} aria-label="Close post" className="hidden text-2xl text-zinc-400 sm:block">×</button></div>
          {selectedPost.body&&selectedPost.media_url&&<p className="border-b border-white/10 px-4 py-3 text-sm leading-6 text-zinc-200">{selectedPost.body}</p>}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <h3 className="mb-3 text-[10px] font-black tracking-[.2em] text-zinc-500">COMMENTS</h3>
            {commentsLoading?<p className="py-6 text-center text-xs text-zinc-500">Loading comments…</p>:postComments.length?postComments.map(comment=><div key={comment.id} className="mb-4 flex gap-3"><span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-zinc-800">{comment.avatar_url?<img src={comment.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xs font-bold">{comment.display_name.slice(0,1)}</span>}</span><div className="min-w-0 flex-1"><p className="text-xs font-bold text-white">{comment.display_name}{comment.verified&&<VerifiedBadge className="ml-1 h-3.5 w-3.5" label="TMD verified artist"/>}<span className="ml-2 font-normal text-zinc-600">@{comment.username}</span></p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-zinc-300">{comment.body}</p><p className="mt-1 text-[10px] text-zinc-600">{new Date(comment.created_at).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</p></div></div>):<p className="py-8 text-center text-xs text-zinc-500">No comments yet. Start the conversation.</p>}
          </div>
          <div className="border-t border-white/10 px-4 py-3">
            <div className="mb-3 flex items-center gap-4"><button type="button" onClick={()=>void toggleLike(selectedPost)} disabled={Boolean(likeBusy[selectedPost.id])} className={"text-sm font-bold "+(selectedPost.liked?"text-red-300":"text-zinc-300")}>{selectedPost.liked?"♥":"♡"} {selectedPost.like_count} likes</button><span className="text-xs text-zinc-500">{postComments.length} comments</span></div>
            {userId?<form onSubmit={event=>{event.preventDefault();void submitComment();}} className="flex items-center gap-2"><input value={commentDraft} onChange={event=>setCommentDraft(event.target.value)} maxLength={1000} placeholder="Add a comment…" className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#151515] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-white/30"/><button type="submit" disabled={!commentDraft.trim()||commentSending} className="rounded-full bg-white px-4 py-3 text-xs font-black text-black disabled:opacity-40">{commentSending?"Posting…":"Post"}</button></form>:<button type="button" onClick={()=>{window.location.href="/join?mode=login&next="+encodeURIComponent("/");}} className="w-full rounded-full border border-white/15 px-4 py-3 text-xs font-bold text-white">Log in to comment</button>}
          </div>
        </div>
      </section>
    </div>}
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

    {activeStory&&activeStoryGroup&&activeStoryItem&&<div className="fixed inset-0 z-[100001] bg-black text-white" role="dialog" aria-modal="true" aria-label={activeStoryGroup.display_name+"'s story"} onPointerDown={()=>{storyLongPress.current=false;if(storyHoldTimer.current!==null)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=window.setTimeout(()=>{storyLongPress.current=true;setStoryPaused(true);},220);}} onPointerUp={()=>{if(storyHoldTimer.current!==null)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=null;if(storyLongPress.current)setStoryPaused(false);}} onPointerCancel={()=>{if(storyHoldTimer.current!==null)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=null;setStoryPaused(false);}} onTouchStart={event=>{storyTouchStart.current={x:event.touches[0].clientX,y:event.touches[0].clientY};}} onTouchEnd={event=>{const start=storyTouchStart.current;if(!start)return;const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;storyTouchStart.current=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy))advanceStory(dx<0?1:-1);else if(dy>90)setActiveStory(null);}}>
      <div className="absolute inset-0 flex items-center justify-center bg-black">
        {activeStoryItem.media_type==="video"?<video key={activeStoryItem.id} ref={storyVideoRef} src={activeStoryItem.media_url} autoPlay playsInline muted={storyMuted} onTimeUpdate={event=>{const video=event.currentTarget;setStoryVideoProgress(video.duration?video.currentTime/video.duration*100:0);}} onEnded={()=>advanceStory(1)} controls={false} className="h-full w-full object-contain"/>:<img key={activeStoryItem.id} src={activeStoryItem.media_url} alt="" fetchPriority="high" className="h-full w-full object-contain"/>}
      </div>
      <style>{`@keyframes tmdStoryProgress{from{width:0%}to{width:100%}}`}</style>
      <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/70 to-transparent px-3 pb-7 pt-[max(env(safe-area-inset-top),12px)]">
        <div className="mb-3 flex gap-1">{activeStoryGroup.items.map((item,index)=><span key={item.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"><span className="block h-full rounded-full bg-white" style={{width:index<activeStory.item?"100%":index===activeStory.item?(activeStoryItem.media_type==="video"?storyVideoProgress+"%":"0%"):"0%",animation:index===activeStory.item&&activeStoryItem.media_type==="image"?"tmdStoryProgress 5s linear forwards":undefined,animationPlayState:storyPaused?"paused":"running",transition:activeStoryItem.media_type==="video"?"width 100ms linear":undefined}}/></span>)}</div>
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 overflow-hidden rounded-full border border-white/70 bg-zinc-800">{activeStoryGroup.avatar_url?<img src={activeStoryGroup.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-black">{activeStoryGroup.display_name.slice(0,1)}</span>}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{activeStoryGroup.display_name}{activeStoryGroup.verified&&<VerifiedBadge className="ml-1 h-3.5 w-3.5" label="TMD verified artist"/>}</p><p className="text-[10px] text-white/65">@{activeStoryGroup.username} · {new Date(activeStoryItem.created_at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</p></div>
          {activeStoryItem.media_type==="video"&&<button type="button" onClick={()=>setStoryMuted(value=>!value)} aria-label={storyMuted?"Unmute story":"Mute story"} className="grid h-9 w-9 place-items-center rounded-full text-lg">{storyMuted?"◖":"◗"}</button>}
          <button type="button" onClick={()=>setActiveStory(null)} aria-label="Close story" className="grid h-9 w-9 place-items-center rounded-full text-3xl font-light">×</button>
        </div>
      </div>
      {activeStoryItem.shared_post_id&&<button type="button" onClick={()=>{const postId=activeStoryItem.shared_post_id;setActiveStory(null);window.setTimeout(()=>document.getElementById("post-"+postId)?.scrollIntoView({behavior:"smooth",block:"center"}),80);}} className="absolute bottom-10 right-4 z-30 rounded-full border border-white/25 bg-black/70 px-4 py-3 text-xs font-black text-white backdrop-blur">View original post ↗</button>}
      <button type="button" aria-label="Previous story" onClick={()=>{if(storyLongPress.current){storyLongPress.current=false;return;}advanceStory(-1);}} className="absolute inset-y-24 left-0 z-10 w-[35%] cursor-pointer bg-transparent"/>
      <button type="button" aria-label="Next story" onClick={()=>{if(storyLongPress.current){storyLongPress.current=false;return;}advanceStory(1);}} className="absolute inset-y-24 right-0 z-10 w-[65%] cursor-pointer bg-transparent"/>
    </div>}
  </>;
}
