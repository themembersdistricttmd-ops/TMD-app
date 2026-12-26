"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";
import TMDInstagramCamera from "@/components/TMDInstagramCamera";

type Post = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; location_name:string|null; location_address:string|null; location_latitude:number|null; location_longitude:number|null; created_at:string; like_count:number; comment_count:number; liked:boolean };
type PostLocation = { name:string; address:string; latitude:number; longitude:number };
type Comment = { id:string; body:string; created_at:string; display_name:string };
type HighlightItem = { id:string; media_url:string; media_type:"image"|"video"; sort_order:number; created_at:string };
type Highlight = { id:string; title:string; cover_url:string|null; sort_order:number; items:HighlightItem[] };
type LiveStory = { id:string; media_url:string; media_type:"image"|"video"; created_at:string; expires_at:string; storage_path:string };
type Props = { artistId:string; artistUserId:string|null; artistName:string; artistUsername:string; artistBio:string; avatarUrl:string|null; coverUrl?:string|null; posts:Post[]; currentUserId:string|null; isOwnerArtist:boolean; followerCount:number; followingCount:number; postCount:number; initiallyFollowing:boolean; highlights:Highlight[]; onEditProfile?:()=>void };

export default function ArtistSocialProfile({artistId,artistUserId,artistName,artistUsername,artistBio,avatarUrl,coverUrl,posts:initialPosts,currentUserId,isOwnerArtist,followerCount:initialFollowers,followingCount,postCount:initialPostCount,initiallyFollowing,highlights:initialHighlights,onEditProfile}:Props) {
  const db=useMemo(()=>createClient(),[]);
  const [posts,setPosts]=useState(initialPosts);
  const [highlights,setHighlights]=useState(initialHighlights);
  const [stories,setStories]=useState<LiveStory[]>([]);
  const [viewingStory,setViewingStory]=useState(false);
  const [activeLiveStoryIndex,setActiveLiveStoryIndex]=useState(0);
  const [storyPaused,setStoryPaused]=useState(false);
  const [storyMuted,setStoryMuted]=useState(true);
  const [storyVideoProgress,setStoryVideoProgress]=useState(0);
  const storyVideoRef=useRef<HTMLVideoElement|null>(null);
  const storyTouchStart=useRef<{x:number;y:number}|null>(null);
  const storyHoldTimer=useRef<number|null>(null);
  const storyLongPress=useRef(false);
  const [showHighlightCreator,setShowHighlightCreator]=useState(false);
  const [highlightMode,setHighlightMode]=useState<"highlight"|"story">("highlight");
  const [highlightTitle,setHighlightTitle]=useState("");
  const [highlightFiles,setHighlightFiles]=useState<File[]>([]);
  const [savingHighlight,setSavingHighlight]=useState(false);
  const [activeHighlight,setActiveHighlight]=useState<Highlight|null>(null);
  const [activeStoryIndex,setActiveStoryIndex]=useState(0);
  const highlightFileRef=useRef<HTMLInputElement|null>(null);
  const highlightCameraPhotoRef=useRef<HTMLInputElement|null>(null);
  const highlightCameraVideoRef=useRef<HTMLInputElement|null>(null);
  const [followers,setFollowers]=useState(initialFollowers);
  const [postCount,setPostCount]=useState(initialPostCount);
  const [following,setFollowing]=useState(initiallyFollowing);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [body,setBody]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [filePreview,setFilePreview]=useState<string|null>(null);
  const [highlightPreviews,setHighlightPreviews]=useState<string[]>([]);
  const [locationQuery,setLocationQuery]=useState("");
  const [locationResults,setLocationResults]=useState<PostLocation[]>([]);
  const [selectedLocation,setSelectedLocation]=useState<PostLocation|null>(null);
  const [searchingLocations,setSearchingLocations]=useState(false);
  const [publishing,setPublishing]=useState(false);
  const [showPostComposer,setShowPostComposer]=useState(false);
  const [showCreateMenu,setShowCreateMenu]=useState(false);
  const [showProfileMenu,setShowProfileMenu]=useState(false);
  const [thoughtDraft,setThoughtDraft]=useState("");
  const [savingThought,setSavingThought]=useState(false);
  const [showThoughtComposer,setShowThoughtComposer]=useState(false);
  const [activeTab,setActiveTab]=useState<"posts"|"videos">("posts");
  const [activePost,setActivePost]=useState<Post|null>(null);
  const [openComments,setOpenComments]=useState<string|null>(null);
  const [comments,setComments]=useState<Record<string,Comment[]>>({});
  const [commentDraft,setCommentDraft]=useState("");
  const fileRef=useRef<HTMLInputElement|null>(null);
  const postCameraPhotoRef=useRef<HTMLInputElement|null>(null);
  const postCameraVideoRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{if(!file){setFilePreview(null);return;}const url=URL.createObjectURL(file);setFilePreview(url);return ()=>URL.revokeObjectURL(url);},[file]);
  useEffect(()=>{const urls=highlightFiles.map(item=>URL.createObjectURL(item));setHighlightPreviews(urls);return ()=>urls.forEach(url=>URL.revokeObjectURL(url));},[highlightFiles]);
  useEffect(()=>{let active=true;async function loadStories(){if(!db||!artistId)return;const {data}=await db.from("artist_stories").select("id,media_url,media_type,created_at,expires_at,storage_path").eq("artist_id",artistId).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false});if(active)setStories((data||[]) as LiveStory[]);}void loadStories();return()=>{active=false;};},[db,artistId]);
  useEffect(()=>{
    if(!viewingStory||!stories[activeLiveStoryIndex]||storyPaused||stories[activeLiveStoryIndex].media_type==="video")return;
    const timer=window.setTimeout(()=>setActiveLiveStoryIndex(index=>{if(index>=stories.length-1){setViewingStory(false);return index;}return index+1;}),5000);
    return()=>window.clearTimeout(timer);
  },[viewingStory,activeLiveStoryIndex,stories,storyPaused]);
  useEffect(()=>{if(!viewingStory){setStoryPaused(false);setStoryVideoProgress(0);if(storyHoldTimer.current)window.clearTimeout(storyHoldTimer.current);}return;},[viewingStory]);
  useEffect(()=>{const video=storyVideoRef.current;if(!video)return;if(storyPaused)video.pause();else void video.play().catch(()=>{});},[storyPaused,viewingStory,activeLiveStoryIndex]);

  async function searchLocations(){
    const query=locationQuery.trim();
    if(!query||searchingLocations)return;
    setSearchingLocations(true);setNotice("");
    try{
      const response=await fetch("https://photon.komoot.io/api/?q="+encodeURIComponent(query)+"&limit=6");
      if(!response.ok)throw new Error("Location search is temporarily unavailable.");
      const payload=await response.json() as {features?:Array<{properties?:Record<string,unknown>;geometry?:{coordinates?:number[]}} >};
      const results=(payload.features||[]).map(feature=>{
        const p=feature.properties||{};const value=(key:string)=>typeof p[key]==="string"?String(p[key]):"";
        const coordinates=feature.geometry?.coordinates||[];
        const name=value("name")||value("street")||value("city")||value("district")||value("county")||value("state");
        const address=[value("housenumber"),value("street"),value("city")||value("district")||value("county"),value("state"),value("country")].filter((part,index,all)=>Boolean(part)&&all.indexOf(part)===index).join(", ");
        return {name,address,latitude:Number(coordinates[1]),longitude:Number(coordinates[0])};
      }).filter((place):place is PostLocation=>Boolean(place.name)&&Number.isFinite(place.latitude)&&Number.isFinite(place.longitude));
      setLocationResults(results);
      if(!results.length)setNotice("No matching places found. Try a venue, city, or address.");
    }catch(error){setNotice(error instanceof Error?error.message:"Location search failed. Please try again.");}
    finally{setSearchingLocations(false);}
  }

  function appendHighlightFile(file:File){
    if(highlightFiles.length>=20){setNotice("A highlight can contain up to 20 story items.");return;}
    setNotice("");setHighlightFiles([...highlightFiles,file]);
  }

  async function createHighlight(){
    if(!db||!currentUserId||!isOwnerArtist||savingHighlight)return;
    const title=highlightTitle.trim();
    if(!title||title.length>32){setNotice("Give your highlight a name (up to 32 characters).");return;}
    if(!highlightFiles.length){setNotice("Choose at least one photo or video for this highlight.");return;}
    if(highlightFiles.length>20){setNotice("A highlight can contain up to 20 story items.");return;}
    setSavingHighlight(true);setNotice("");
    let highlightId:string|null=null;
    const uploaded:string[]=[];
    try{
      const {data:created,error:createError}=await db.from("artist_story_highlights").insert({artist_id:artistId,user_id:currentUserId,title,sort_order:highlights.length}).select("id,title,cover_url,sort_order").single();
      if(createError)throw createError;
      highlightId=created.id;
      const items=[];
      for(let index=0;index<highlightFiles.length;index++){
        const item=highlightFiles[index];
        const isVideo=item.type.startsWith("video/");
        if(!["image/jpeg","image/png","image/webp","image/gif","image/heic","image/heif","video/mp4","video/quicktime","video/webm"].includes(item.type))throw new Error("Use JPG, PNG, WebP, GIF, MP4, MOV, or WebM files.");
        if(item.size>100*1024*1024)throw new Error("Each highlight item must be 100 MB or smaller.");
        const ext=item.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
        const path=currentUserId+"/"+artistId+"/"+highlightId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await db.storage.from("tmd-artist-highlights").upload(path,item,{upsert:false,contentType:item.type});
        if(uploadError)throw uploadError;
        uploaded.push(path);
        const mediaUrl=db.storage.from("tmd-artist-highlights").getPublicUrl(path).data.publicUrl;
        items.push({highlight_id:highlightId,artist_id:artistId,user_id:currentUserId,media_url:mediaUrl,media_type:isVideo?"video":"image",storage_path:path,sort_order:index});
      }
      const {data:savedItems,error:itemError}=await db.from("artist_story_highlight_items").insert(items).select("id,media_url,media_type,sort_order,created_at");
      if(itemError)throw itemError;
      const coverUrl=items[0].media_url;
      const {error:updateError}=await db.from("artist_story_highlights").update({cover_url:coverUrl}).eq("id",highlightId);
      if(updateError)throw updateError;
      const saved:Highlight={...created,cover_url:coverUrl,items:savedItems||[]};
      setHighlights(current=>[...current,saved]);
      setHighlightTitle("");setHighlightFiles([]);setShowHighlightCreator(false);
      if(highlightFileRef.current)highlightFileRef.current.value="";
      setNotice("Highlight added to your profile.");
    }catch(e){
      if(uploaded.length)await db.storage.from("tmd-artist-highlights").remove(uploaded);
      if(highlightId)await db.from("artist_story_highlights").delete().eq("id",highlightId);
      setNotice(e instanceof Error?e.message:"Your highlight couldn't be saved. Please try again.");
    }finally{setSavingHighlight(false);}
  }

  async function deleteHighlight(highlight:Highlight){
    if(!db||!currentUserId||!isOwnerArtist)return;
    if(!window.confirm("Delete this highlight and all of its stories?"))return;
    const {data:rows}=await db.from("artist_story_highlight_items").select("storage_path").eq("highlight_id",highlight.id);
    const {error}=await db.from("artist_story_highlights").delete().eq("id",highlight.id);
    if(error){setNotice("That highlight couldn't be deleted.");return;}
    const storagePaths=(rows||[]).map(row=>row.storage_path);
    if(storagePaths.length)await db.storage.from("tmd-artist-highlights").remove(storagePaths);
    setHighlights(current=>current.filter(item=>item.id!==highlight.id));
    setActiveHighlight(null);setNotice("Highlight deleted.");
  }

  function openHighlight(highlight:Highlight){setActiveHighlight(highlight);setActiveStoryIndex(0);}
  function moveStory(direction:number){
    if(!activeHighlight)return;
    setActiveStoryIndex(index=>Math.min(activeHighlight.items.length-1,Math.max(0,index+direction)));
  }

  const hasStory = stories.length>0;

  async function publishStory(){
    if(!db||!currentUserId||!isOwnerArtist||savingHighlight)return;
    const storyFile=highlightFiles[0];
    if(!storyFile){setNotice("Capture a photo or video for your story.");return;}
    const isVideo=storyFile.type.startsWith("video/");
    const allowed=["image/jpeg","image/png","image/webp","image/gif","image/heic","image/heif","video/mp4","video/quicktime","video/webm"];
    if(!allowed.includes(storyFile.type)){setNotice("Use a supported photo or video format.");return;}
    if(storyFile.size>100*1024*1024){setNotice("Stories must be 100 MB or smaller.");return;}
    setSavingHighlight(true);setNotice("");
    let path:string|null=null;
    try{
      const ext=storyFile.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
      path=currentUserId+"/"+artistId+"/"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await db.storage.from("tmd-artist-stories").upload(path,storyFile,{upsert:false,contentType:storyFile.type,cacheControl:"86400"});
      if(uploadError)throw uploadError;
      const mediaUrl=db.storage.from("tmd-artist-stories").getPublicUrl(path).data.publicUrl;
      const {data,error}=await db.from("artist_stories").insert({artist_id:artistId,user_id:currentUserId,media_url:mediaUrl,media_type:isVideo?"video":"image",storage_path:path}).select("id,media_url,media_type,created_at,expires_at,storage_path").single();
      if(error)throw error;
      setStories(current=>[data as LiveStory,...current]);
      setHighlightFiles([]);setShowHighlightCreator(false);
      setNotice("Your story is live for the next 24 hours.");
    }catch(error){
      if(path)await db.storage.from("tmd-artist-stories").remove([path]);
      setNotice(error instanceof Error?error.message:"Your story couldn't be shared. Please try again.");
    }finally{setSavingHighlight(false);}
  }

  async function toggleFollow(){
    if(!db||busy||!artistUserId)return;
    if(!currentUserId){window.location.href="/join?mode=login&next="+encodeURIComponent("/artists/"+artistId);return;}
    setBusy(true);setNotice("");
    try{
      const result=following
        ? await db.from("member_follows").delete().eq("follower_id",currentUserId).eq("followed_id",artistUserId)
        : await db.from("member_follows").insert({follower_id:currentUserId,followed_id:artistUserId});
      if(result.error)throw result.error;
      setFollowing(!following);setFollowers(v=>Math.max(0,v+(following?-1:1)));
    }catch(e){setNotice(e instanceof Error?e.message:"Couldn't update your follow. Try again.");}
    finally{setBusy(false);}
  }

  async function publish(){
    if(!db||!currentUserId||!isOwnerArtist||publishing)return;
    if(!body.trim()&&!file){setNotice("Add a caption, photo, or video before publishing.");return;}
    const submittedFile=file;
    const submittedBody=body.trim();
    const previewUrl=submittedFile?URL.createObjectURL(submittedFile):null;
    const pendingId="pending-"+crypto.randomUUID();
    const pendingPost:Post={id:pendingId,author_id:currentUserId,body:submittedBody||null,media_url:previewUrl,media_type:submittedFile?(submittedFile.type.startsWith("video/")?"video":"image"):null,location_name:selectedLocation?.name||null,location_address:selectedLocation?.address||null,location_latitude:selectedLocation?.latitude??null,location_longitude:selectedLocation?.longitude??null,created_at:new Date().toISOString(),like_count:0,comment_count:0,liked:false};
    setPosts(current=>[pendingPost,...current]);
    setPublishing(true);setNotice("Your post is being added to the District…");
    let uploadedPath:string|null=null;
    try{
      let mediaUrl:string|null=null;let mediaType:"image"|"video"|null=null;
      if(submittedFile){
        const isVideo=submittedFile.type.startsWith("video/");
        if(!submittedFile.type.startsWith("image/")&&!isVideo)throw new Error("Choose an image or video.");
        if(submittedFile.size>(isVideo?100:15)*1024*1024)throw new Error(isVideo?"Videos must be 100 MB or smaller.":"Images must be 15 MB or smaller.");
        const ext=submittedFile.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
        uploadedPath=currentUserId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await db.storage.from("tmd-artist-posts").upload(uploadedPath,submittedFile,{upsert:false,contentType:submittedFile.type,cacheControl:"31536000"});
        if(uploadError)throw uploadError;
        mediaUrl=db.storage.from("tmd-artist-posts").getPublicUrl(uploadedPath).data.publicUrl;
        mediaType=isVideo?"video":"image";
      }
      const {data,error}=await db.from("posts").insert({author_id:currentUserId,body:submittedBody||null,media_url:mediaUrl,media_type:mediaType,location_name:selectedLocation?.name||null,location_address:selectedLocation?.address||null,location_latitude:selectedLocation?.latitude??null,location_longitude:selectedLocation?.longitude??null,status:"published"}).select("id,author_id,body,media_url,media_type,location_name,location_address,location_latitude,location_longitude,created_at").single();
      if(error)throw error;
      setPosts(current=>current.map(post=>post.id===pendingId?{...data,like_count:0,comment_count:0,liked:false}:post));
      setPostCount(v=>v+1);setBody("");setFile(null);setLocationQuery("");setLocationResults([]);setSelectedLocation(null);if(fileRef.current)fileRef.current.value="";
      setNotice("Your post is live on your page and in the District feed.");
    }catch(e){
      setPosts(current=>current.filter(post=>post.id!==pendingId));
      if(uploadedPath&&db)await db.storage.from("tmd-artist-posts").remove([uploadedPath]);
      setNotice(e instanceof Error?e.message:"Your post couldn't be published. Please try again.");
    }finally{
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      setPublishing(false);
    }
  }

  async function publishThought(){
    if(!db||!currentUserId||!isOwnerArtist||savingThought)return;
    const thought=thoughtDraft.trim();
    if(!thought){setNotice("Write a thought before sharing.");return;}
    if(thought.length>500){setNotice("Thoughts can be up to 500 characters.");return;}
    setSavingThought(true);setNotice("");
    try{
      const {error}=await db.from("artist_thought_cards").insert({artist_id:artistId,user_id:currentUserId,thought});
      if(error)throw error;
      setThoughtDraft("");
      setShowThoughtComposer(false);
      setNotice("Your thought is in The Members District Thought Deck. It was not published as a feed post.");
    }catch(error){
      setNotice(error instanceof Error?error.message:"Your thought couldn't be shared. Please try again.");
    }finally{
      setSavingThought(false);
    }
  }

  async function toggleLike(post:Post){
    if(!db)return;
    if(!currentUserId){window.location.href="/join?mode=login&next="+encodeURIComponent("/artists/"+artistId);return;}
    const next=!post.liked;
    const updatePost=(p:Post)=>p.id===post.id?{...p,liked:next,like_count:Math.max(0,p.like_count+(next?1:-1))}:p;
    setPosts(current=>current.map(updatePost));
    setActivePost(current=>current?updatePost(current):current);
    const result=next?await db.from("post_likes").insert({post_id:post.id,user_id:currentUserId}):await db.from("post_likes").delete().eq("post_id",post.id).eq("user_id",currentUserId);
    if(result.error){const rollback=(p:Post)=>p.id===post.id?{...p,liked:!next,like_count:Math.max(0,p.like_count+(next?-1:1))}:p;setPosts(current=>current.map(rollback));setActivePost(current=>current?rollback(current):current);setNotice("Couldn't update that like. Please try again.");}
  }

  async function loadComments(postId:string){
    if(!db)return;
    setOpenComments(openComments===postId?null:postId);
    if(comments[postId])return;
    const {data,error}=await db.from("post_comments").select("id,body,created_at,author_id").eq("post_id",postId).order("created_at",{ascending:true});
    if(error){setNotice("Comments couldn't load.");return;}
    const ids=[...new Set((data||[]).map(x=>x.author_id))];
    const {data:profiles}=ids.length?await db.from("member_profiles").select("user_id,display_name").in("user_id",ids):{data:[]};
    const byId=new Map((profiles||[]).map(x=>[x.user_id,x.display_name]));
    setComments(v=>({...v,[postId]:(data||[]).map(x=>({id:x.id,body:x.body,created_at:x.created_at,display_name:byId.get(x.author_id)||"District Member"}))}));
  }

  async function addComment(postId:string){
    if(!db||!currentUserId){window.location.href="/join?mode=login&next="+encodeURIComponent("/artists/"+artistId);return;}
    const text=commentDraft.trim();if(!text)return;
    const {data:{user}}=await db.auth.getUser();
    const {data,error}=await db.from("post_comments").insert({post_id:postId,author_id:user?.id,body:text}).select("id,created_at").single();
    if(error){setNotice("Your comment couldn't be added.");return;}
    setCommentDraft("");
    setPosts(current=>current.map(p=>p.id===postId?{...p,comment_count:p.comment_count+1}:p));
    setComments(v=>({...v,[postId]:[...(v[postId]||[]),{id:data.id,body:text,created_at:data.created_at,display_name:"You"}]}));
  }

  return (
    <section className="mx-auto mt-6 max-w-5xl">
      <header className="overflow-hidden rounded-[30px] border border-white/10 bg-[#0d0d0d] shadow-[0_24px_80px_rgba(0,0,0,.38)]">
        <div className="relative h-48 overflow-hidden bg-[#171717] sm:h-64">
          {coverUrl?<img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover"/>:<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_18%,rgba(220,38,38,.24),transparent_38%),linear-gradient(125deg,#090909,#252525_52%,#080808)]"/>}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-black/15 to-black/30"/>
          <div className="absolute left-5 top-5 flex items-center gap-2 text-[10px] font-black tracking-[.28em] text-white/75"><span className="text-red-400">TMD</span><span className="text-white/30">/</span><span>THE MEMBERS DISTRICT</span></div>

        </div>
        <div className="relative px-5 pb-6 sm:px-8 sm:pb-8">
          <div className="-mt-16 flex flex-wrap items-end justify-between gap-4 sm:-mt-[76px]">
            <div className="relative">
              <button type="button" onClick={()=>{if(hasStory){setActiveLiveStoryIndex(0);setViewingStory(true);}}} aria-label={hasStory?"View artist story":"Profile photo"} className={"block rounded-[26px] p-[3px] shadow-[0_12px_35px_rgba(0,0,0,.5)] "+(hasStory?"bg-gradient-to-br from-red-500 via-red-700 to-red-950":"bg-[#242424]")}>
                <span className="block h-28 w-28 overflow-hidden rounded-[23px] border-2 border-[#0d0d0d] bg-zinc-800 sm:h-36 sm:w-36">{avatarUrl?<img src={avatarUrl} alt={artistName} className="h-full w-full object-cover"/>:<span className="flex h-full w-full items-center justify-center text-4xl font-black">{artistName.slice(0,1)}</span>}</span>
              </button>
              {isOwnerArtist&&<button type="button" onClick={()=>{setHighlightMode("story");setHighlightTitle("Stories");setHighlightFiles([]);setShowHighlightCreator(true);}} aria-label="Add to your story" className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full border-2 border-[#0d0d0d] bg-red-500 text-xl font-semibold text-white shadow-lg">+</button>}
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {isOwnerArtist?<div className="relative"> <button type="button" onClick={()=>setShowProfileMenu(value=>!value)} aria-label="Open profile options" aria-expanded={showProfileMenu} className="grid h-11 w-11 place-items-center rounded-full border border-white/25 bg-white/[.10] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_8px_28px_rgba(0,0,0,.35)] backdrop-blur-2xl backdrop-saturate-150 transition hover:bg-white/[.17]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>{showProfileMenu&&<><button type="button" aria-label="Close profile options" onClick={()=>setShowProfileMenu(false)} className="fixed inset-0 z-40 cursor-default"/><div className="absolute right-0 z-50 mt-3 w-64 overflow-hidden rounded-[26px] border border-white/20 bg-[linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.035)_42%,rgba(8,8,8,.28))] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,.24),0_24px_70px_rgba(0,0,0,.48)] backdrop-blur-[48px] backdrop-saturate-[200%] supports-[backdrop-filter]:bg-[linear-gradient(145deg,rgba(255,255,255,.11),rgba(255,255,255,.025)_45%,rgba(8,8,8,.22))]"><button type="button" onClick={()=>{setShowProfileMenu(false);if(onEditProfile)onEditProfile();else window.location.href="/profile";}} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-semibold text-white transition hover:bg-white/[.13]"><span className="text-red-200">✎</span>Edit profile</button><button type="button" onClick={()=>{setShowProfileMenu(false);setThoughtDraft("");setShowThoughtComposer(true);}} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-semibold text-white transition hover:bg-white/[.13]"><span className="text-red-200">✦</span>New thought</button><a href="/artist/studio" onClick={()=>setShowProfileMenu(false)} className="flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/[.13]"><span className="text-red-200">▣</span>Artist Studio <span className="ml-auto text-white/45">↗</span></a></div></>}</div>:<><button onClick={toggleFollow} disabled={busy||!artistUserId} className={"rounded-xl px-5 py-3 text-xs font-black transition disabled:opacity-50 "+(following?"border border-white/20 bg-white/[.06] text-white":"bg-red-500 text-white hover:bg-red-400")}>{busy?"Saving…":following?"Following":"Connect"}</button><button onClick={()=>{const url=window.location.href;if(navigator.share){navigator.share({title:artistName+" | The Members District",url}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(url).then(()=>setNotice("Profile link copied."));}}} className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-xs font-bold text-white">Share profile</button></>}
            </div>
          </div>
          <div className="mt-5">
            <p className="text-[9px] font-black tracking-[.3em] text-red-400">DISTRICT ARTIST</p>
            <div className="mt-1 flex flex-wrap items-center gap-2"><h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">{artistName}</h1><VerifiedBadge className="h-5 w-5" label="Verified TMD artist"/></div>
            <p className="mt-1 text-sm text-zinc-500">@{artistUsername}</p>
            <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p>
          </div>
          <div className="mt-6 grid grid-cols-3 border-y border-white/10 py-4 text-center">
            <div><strong className="block text-xl font-black tabular-nums text-white">{postCount.toLocaleString()}</strong><span className="text-[10px] font-semibold uppercase tracking-[.16em] text-zinc-500">Releases & posts</span></div>
            <div><strong className="block text-xl font-black tabular-nums text-white">{followers.toLocaleString()}</strong><span className="text-[10px] font-semibold uppercase tracking-[.16em] text-zinc-500">Followers</span></div>
            <div><strong className="block text-xl font-black tabular-nums text-white">{followingCount.toLocaleString()}</strong><span className="text-[10px] font-semibold uppercase tracking-[.16em] text-zinc-500">Following</span></div>
          </div>
        </div>
      </header>

      {notice&&<p role="status" className="mt-4 rounded-lg border border-red-300/20 bg-red-300/5 px-4 py-3 text-xs text-red-100">{notice}</p>}

      {showPostComposer&&isOwnerArtist&&<div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><section role="dialog" aria-modal="true" aria-label="Create a District post" className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#080808]"><div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>setShowPostComposer(false)} className="text-sm text-zinc-300">Cancel</button><h2 className="text-sm font-bold tracking-wide">NEW POST</h2><button type="button" onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-full bg-red-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{publishing?"Posting…":"Share"}</button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"><div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover"/>:<div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<div><p className="text-sm font-bold">{artistName}</p><p className="text-[11px] text-zinc-500">Sharing with The Members District</p></div></div><div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#111]">{filePreview&&<div className="flex aspect-[4/5] max-h-[48vh] items-center justify-center bg-black">{file?.type.startsWith("image/")?<img src={filePreview} alt="Selected post preview" className="h-full w-full object-contain"/>:<video src={filePreview} controls playsInline className="h-full w-full object-contain"/>}</div>}<TMDInstagramCamera file={file} onFileChange={setFile} disabled={publishing}/></div>{file&&<div className="mt-2 flex items-center justify-between rounded-lg bg-white/[.04] px-3 py-2"><p className="min-w-0 truncate text-xs text-zinc-300">{file.name}</p><button type="button" onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="ml-3 text-xs font-semibold text-red-200">Remove</button></div>}<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="Write a caption…" className="mt-4 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-[#111] p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><div className="mt-4 rounded-xl border border-white/10 bg-[#111] p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-zinc-300">⌖ Add location</span>{selectedLocation&&<button type="button" onClick={()=>{setSelectedLocation(null);setLocationQuery("");}} className="text-xs text-red-200">Remove</button>}</div>{selectedLocation?<div className="text-sm text-white"><span className="font-semibold">{selectedLocation.name}</span>{selectedLocation.address&&<p className="mt-1 text-xs text-zinc-500">{selectedLocation.address}</p>}</div>:<><div className="flex gap-2"><input value={locationQuery} onChange={e=>{setLocationQuery(e.target.value);setLocationResults([]);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();searchLocations();}}} placeholder="Search a venue, city, or address" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-2 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><button type="button" onClick={searchLocations} disabled={searchingLocations||!locationQuery.trim()} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{searchingLocations?"Searching…":"Search"}</button></div>{locationResults.length>0&&<div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[#111]">{locationResults.map((place,index)=><button type="button" key={place.name+place.latitude+place.longitude+index} onClick={()=>{setSelectedLocation(place);setLocationQuery(place.name);setLocationResults([]);}} className="block w-full border-b border-white/5 px-3 py-2 text-left last:border-0 hover:bg-white/5"><span className="block text-xs font-semibold text-white">{place.name}</span>{place.address&&<span className="mt-0.5 block text-[10px] text-zinc-500">{place.address}</span>}</button>)}</div>}</>}</div></div><div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="min-h-12 w-full rounded-xl bg-red-400 px-5 py-3 text-sm font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div></section></div>}

      {showThoughtComposer&&isOwnerArtist&&<div className="fixed inset-0 z-[100002] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><section role="dialog" aria-modal="true" aria-label="Create an artist thought" className="flex h-full max-h-[100dvh] w-full max-w-xl flex-col overflow-hidden bg-[#080808]"><div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>setShowThoughtComposer(false)} className="text-sm text-zinc-300">Cancel</button><h2 className="text-sm font-bold tracking-wide">NEW THOUGHT</h2><button type="button" onClick={publishThought} disabled={savingThought||!thoughtDraft.trim()} className="rounded-full bg-red-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{savingThought?"Sharing…":"Share"}</button></div><div className="flex-1 overflow-y-auto p-5"><div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-12 w-12 rounded-full border border-white/15 object-cover"/>:<div className="grid h-12 w-12 place-items-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<div><p className="text-sm font-bold text-white">{artistName}</p><p className="text-[11px] text-zinc-500">Artist Thought Deck</p></div></div><textarea autoFocus value={thoughtDraft} onChange={event=>setThoughtDraft(event.target.value.slice(0,500))} maxLength={500} placeholder="What's on your mind?" className="mt-6 min-h-44 w-full resize-none rounded-2xl border border-white/10 bg-[#111] p-4 text-base leading-7 text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><div className="mt-2 flex items-center justify-between"><p className="text-[11px] text-zinc-500">This appears as a card in the Thought Deck — not as a feed post.</p><span className="shrink-0 text-[10px] tabular-nums text-zinc-500">{thoughtDraft.length}/500</span></div></div><div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={publishThought} disabled={savingThought||!thoughtDraft.trim()} className="min-h-12 w-full rounded-xl bg-red-500 px-5 py-3 text-sm font-black text-white disabled:opacity-40">{savingThought?"Sharing…":"Share thought"}</button></div></section></div>}

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black text-white">Highlights</h2>{isOwnerArtist&&<button type="button" onClick={()=>{setHighlightMode("highlight");setHighlightTitle("");setHighlightFiles([]);setShowHighlightCreator(true);}} aria-label="Add highlight" className="grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-white/[.06] text-xl font-medium text-white transition hover:border-red-400/50 hover:bg-red-500/10">+</button>}</div>
        {highlights.length===0?<div className="h-1"/>:<div className="flex gap-3 overflow-x-auto pb-2">{highlights.map(highlight=><button type="button" key={highlight.id} onClick={()=>openHighlight(highlight)} className="group w-[112px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#111] text-left transition hover:border-red-400/50"><span className="relative block aspect-[4/5] overflow-hidden bg-[#191919]">{highlight.cover_url?<img src={highlight.cover_url} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105"/>:<span className="flex h-full items-center justify-center text-2xl text-red-300">✦</span>}<span className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/80 to-transparent"/><span className="absolute bottom-2 left-2 text-[9px] font-black uppercase tracking-[.12em] text-white">TMD ARCHIVE</span></span><span className="block truncate px-3 py-2.5 text-xs font-bold text-zinc-200">{highlight.title}</span></button>)}</div>}
      </section>

      {showHighlightCreator&&<div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><section role="dialog" aria-modal="true" aria-labelledby="highlight-create-title" className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#080808]"><div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>setShowHighlightCreator(false)} className="text-sm text-zinc-300">Cancel</button><h2 id="highlight-create-title" className="text-sm font-bold tracking-wide">{highlightMode==="story"?"NEW STORY":"NEW HIGHLIGHT"}</h2><button type="button" onClick={highlightMode==="story"?publishStory:createHighlight} disabled={savingHighlight||!highlightFiles.length||(highlightMode==="highlight"&&!highlightTitle.trim())} className="rounded-full bg-red-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{savingHighlight?"Saving…":highlightMode==="story"?"Share":"Save"}</button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"><p className="text-xs text-zinc-400">{highlightMode==="story"?"Your story will be visible to fans for 24 hours.":"Build a highlight from up to 20 photos or videos."}</p>{highlightMode==="highlight"&&<input value={highlightTitle} onChange={e=>setHighlightTitle(e.target.value)} maxLength={32} placeholder="Highlight name" className="mt-4 w-full rounded-xl border border-white/10 bg-[#111] px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>}<div className="mt-4"><TMDInstagramCamera file={highlightFiles[0]||null} onFileChange={(picked)=>setHighlightFiles(picked?[picked]:[])} disabled={savingHighlight}/></div>{highlightFiles.length>0&&<><div className="mt-5 flex items-center justify-between"><p className="text-xs font-semibold text-white">{highlightFiles.length} selected</p><button type="button" onClick={()=>setHighlightFiles([])} className="text-xs text-red-200">Clear all</button></div><div className="mt-3 grid grid-cols-3 gap-2">{highlightFiles.map((item,index)=><div key={index} className="relative aspect-square overflow-hidden rounded-lg border border-white/10 bg-[#111]">{highlightPreviews[index]&&item.type.startsWith("image/")?<img src={highlightPreviews[index]} alt={item.name} className="h-full w-full object-cover"/>:highlightPreviews[index]&&item.type.startsWith("video/")?<video src={highlightPreviews[index]} className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-zinc-400">{item.name}</div>}<button type="button" onClick={()=>setHighlightFiles(current=>current.filter((_,i)=>i!==index))} aria-label={"Remove "+item.name} className="absolute right-1 top-1 rounded-full bg-black/80 px-2 py-1 text-xs text-white">×</button></div>)}</div></>}</div><div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={highlightMode==="story"?publishStory:createHighlight} disabled={savingHighlight||!highlightFiles.length||(highlightMode==="highlight"&&!highlightTitle.trim())} className="min-h-12 w-full rounded-xl bg-red-400 px-5 py-3 text-sm font-black text-black disabled:opacity-40">{savingHighlight?"Saving…":highlightMode==="story"?"Share story":"Create highlight"}</button></div></section></div>}

      {viewingStory&&stories[activeLiveStoryIndex]&&<div className="fixed inset-0 z-[100001] bg-black text-white" role="dialog" aria-modal="true" aria-label={artistName+" story"} onPointerDown={()=>{storyLongPress.current=false;if(storyHoldTimer.current)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=window.setTimeout(()=>{storyLongPress.current=true;setStoryPaused(true);},220);}} onPointerUp={()=>{if(storyHoldTimer.current)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=null;if(storyLongPress.current)setStoryPaused(false);}} onPointerCancel={()=>{if(storyHoldTimer.current)window.clearTimeout(storyHoldTimer.current);storyHoldTimer.current=null;setStoryPaused(false);}} onTouchStart={event=>{storyTouchStart.current={x:event.touches[0].clientX,y:event.touches[0].clientY};}} onTouchEnd={event=>{const start=storyTouchStart.current;if(!start)return;const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;storyTouchStart.current=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)){setActiveLiveStoryIndex(index=>{const next=index+(dx<0?1:-1);if(next>=stories.length){setViewingStory(false);return index;}return Math.max(0,next);});setStoryVideoProgress(0);}else if(dy>90)setViewingStory(false);}}>
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          {stories[activeLiveStoryIndex].media_type==="video"?<video key={stories[activeLiveStoryIndex].id} ref={storyVideoRef} src={stories[activeLiveStoryIndex].media_url} autoPlay playsInline muted={storyMuted} onTimeUpdate={event=>{const video=event.currentTarget;setStoryVideoProgress(video.duration?video.currentTime/video.duration*100:0);}} onEnded={()=>setActiveLiveStoryIndex(index=>{if(index>=stories.length-1){setViewingStory(false);return index;}return index+1;})} controls={false} className="h-full w-full object-contain"/>:<img key={stories[activeLiveStoryIndex].id} src={stories[activeLiveStoryIndex].media_url} alt="" className="h-full w-full object-contain"/>}
        </div>
        <style>{`@keyframes tmdProfileStoryProgress{from{width:0%}to{width:100%}}`}</style>
        <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/70 to-transparent px-3 pb-7 pt-[max(env(safe-area-inset-top),12px)]">
          <div className="mb-3 flex gap-1">{stories.map((story,index)=><span key={story.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"><span className="block h-full rounded-full bg-red-500" style={{width:index<activeLiveStoryIndex?"100%":index===activeLiveStoryIndex?(story.media_type==="video"?storyVideoProgress+"%":"0%"):"0%",animation:index===activeLiveStoryIndex&&story.media_type==="image"?"tmdProfileStoryProgress 5s linear forwards":undefined,animationPlayState:storyPaused?"paused":"running",transition:story.media_type==="video"?"width 100ms linear":undefined}}/></span>)}</div>
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 overflow-hidden rounded-full border border-white/70 bg-zinc-800">{avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-black">{artistName.slice(0,1)}</span>}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{artistName}<VerifiedBadge className="ml-1 inline-block h-3.5 w-3.5" label="Verified TMD artist"/></p><p className="text-[10px] text-white/65">@{artistUsername} · {new Date(stories[activeLiveStoryIndex].created_at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</p></div>
            {stories[activeLiveStoryIndex].media_type==="video"&&<button type="button" onClick={()=>setStoryMuted(value=>!value)} aria-label={storyMuted?"Unmute story":"Mute story"} className="grid h-9 w-9 place-items-center rounded-full text-lg">{storyMuted?"◖":"◗"}</button>}
            <button type="button" onClick={()=>setViewingStory(false)} aria-label="Close story" className="grid h-9 w-9 place-items-center rounded-full text-3xl font-light">×</button>
          </div>
        </div>
        <button type="button" aria-label="Previous story" onClick={()=>{if(storyLongPress.current){storyLongPress.current=false;return;}setActiveLiveStoryIndex(index=>Math.max(0,index-1));setStoryVideoProgress(0);}} className="absolute inset-y-24 left-0 z-10 w-[35%] cursor-pointer bg-transparent"/>
        <button type="button" aria-label="Next story" onClick={()=>{if(storyLongPress.current){storyLongPress.current=false;return;}setActiveLiveStoryIndex(index=>{if(index>=stories.length-1){setViewingStory(false);return index;}return index+1;});setStoryVideoProgress(0);}} className="absolute inset-y-24 right-0 z-10 w-[65%] cursor-pointer bg-transparent"/>
      </div>}
      {activeHighlight&&activeHighlight.items.length>0&&<div className="fixed inset-0 z-[100002] flex items-center justify-center bg-black">
        <section className="relative flex h-[100dvh] w-full max-w-none flex-col overflow-hidden bg-black">
          <div className="absolute left-0 right-0 top-0 z-20 flex gap-1 p-3">{activeHighlight.items.map((item,index)=><span key={item.id} className="h-[2px] flex-1 rounded-full bg-white/30"><span className={"block h-full rounded-full "+(index<=activeStoryIndex?"bg-white":"bg-transparent")}/></span>)}</div>
          <div className="absolute left-0 right-0 top-5 z-20 flex items-center justify-between p-4 pt-3"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black text-xs font-bold">{artistName.slice(0,1)}</span><strong className="text-sm drop-shadow">{activeHighlight.title}</strong></div><div className="flex items-center gap-4"><span className="text-[10px] text-white/70">{activeStoryIndex+1}/{activeHighlight.items.length}</span>{isOwnerArtist&&<button type="button" onClick={()=>deleteHighlight(activeHighlight)} className="text-xs text-white/80">Delete</button>}<button type="button" onClick={()=>setActiveHighlight(null)} className="text-2xl leading-none" aria-label="Close story">×</button></div></div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">{activeHighlight.items[activeStoryIndex].media_type==="video"?<video key={activeHighlight.items[activeStoryIndex].id} src={activeHighlight.items[activeStoryIndex].media_url} controls={false} autoPlay playsInline className="h-full w-full object-contain"/>:<img src={activeHighlight.items[activeStoryIndex].media_url} alt={activeHighlight.title} className="h-full w-full object-contain"/>}
            <button type="button" onClick={()=>moveStory(-1)} disabled={activeStoryIndex===0} className="absolute inset-y-16 left-0 w-1/3 disabled:cursor-default" aria-label="Previous story"/>
            <button type="button" onClick={()=>activeStoryIndex===activeHighlight.items.length-1?setActiveHighlight(null):moveStory(1)} className="absolute inset-y-16 right-0 w-1/3" aria-label="Next story"/>
          </div>
        </section>
      </div>}

      <div className="mt-5 grid grid-cols-2 border-y border-white/10"><button type="button" onClick={()=>setActiveTab("posts")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="posts"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="posts"}>▦ POSTS</button><button type="button" onClick={()=>setActiveTab("videos")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="videos"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="videos"}>▷ VIDEOS</button></div>
      {(()=>{const visiblePosts=activeTab==="videos"?posts.filter(post=>post.media_type==="video"):posts.filter(post=>post.media_type!=="video");return visiblePosts.length===0?<div className="px-6 py-16 text-center"><p className="font-bold">{activeTab==="videos"?"No videos yet":"No posts yet"}</p><p className="mt-2 text-sm text-zinc-500">{activeTab==="videos"?"Artist videos will appear here.":`When ${artistName} shares a moment, it will appear here.`}</p></div>:<div className="mt-3 grid grid-cols-2 gap-3">{visiblePosts.map(post=><article key={post.id} role="button" tabIndex={0} aria-label={"Open post by "+artistName} onClick={()=>setActivePost(post)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setActivePost(post);}}} className="group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-[#111]">{post.media_url?post.media_type==="video"?<video src={post.media_url} playsInline preload="metadata" className="h-full w-full object-cover"/>:<img src={post.media_url} alt={artistName+" post"} className="h-full w-full object-cover"/>:<div className="flex h-full w-full items-center justify-center p-3"><p className="line-clamp-6 whitespace-pre-wrap text-center text-xs text-zinc-200">{post.body||" "}</p></div>}{post.location_name&&<span className="absolute left-2 top-2 max-w-[85%] truncate rounded-md bg-black/75 px-2 py-1 text-[9px] text-white">⌖ {post.location_name}</span>}<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 text-[10px] text-white"><div className="flex items-center justify-center gap-3"><button onClick={event=>{event.stopPropagation();toggleLike(post);}} className={post.liked?"font-bold text-red-300":"font-bold"} aria-label={post.liked?"Unlike post":"Like post"}>{post.liked?"♥":"♡"} {post.like_count}</button><button onClick={event=>{event.stopPropagation();setActivePost(post);loadComments(post.id);}} className="font-bold" aria-label="View comments">◯ {post.comment_count}</button></div></div>{openComments===post.id&&<div onClick={event=>event.stopPropagation()} className="absolute inset-x-0 bottom-0 z-10 max-h-2/3 overflow-y-auto border-t border-white/10 bg-black/95 p-3 text-xs"><div className="mb-2 flex justify-between"><strong>Comments</strong><button onClick={()=>setOpenComments(null)} aria-label="Close comments">✕</button></div>{(comments[post.id]||[]).map(comment=><p key={comment.id} className="mb-2 text-zinc-300"><strong className="mr-2">{comment.display_name}</strong>{comment.body}</p>)}<div className="mt-2 flex gap-2"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#111] px-3 py-2 outline-none"/><button onClick={()=>addComment(post.id)} className="font-bold text-red-200">Post</button></div></div>}</article>)}</div>})()}
      {activePost&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 sm:p-6" onClick={()=>setActivePost(null)}>
        <section role="dialog" aria-modal="true" aria-label="Post details" onClick={event=>event.stopPropagation()} className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#101010] sm:flex-row">
          <button type="button" onClick={()=>setActivePost(null)} aria-label="Close post" className="absolute right-3 top-2 z-20 text-2xl text-white drop-shadow">×</button>
          <div className="flex min-h-[260px] flex-1 items-center justify-center bg-black sm:min-h-0">{activePost.media_url?activePost.media_type==="video"?<video src={activePost.media_url} controls autoPlay playsInline className="max-h-[78vh] w-full object-contain"/>:<img src={activePost.media_url} alt={artistName+" post"} className="max-h-[78vh] w-full object-contain"/>:<div className="max-h-[78vh] overflow-y-auto p-8"><p className="whitespace-pre-wrap text-center text-lg text-white">{activePost.body}</p></div>}</div>
          <div className="flex max-h-[46vh] w-full flex-col border-t border-white/10 sm:max-h-[78vh] sm:w-[340px] sm:border-l sm:border-t-0">
            <div className="flex items-center gap-3 border-b border-white/10 p-4"><div className="h-9 w-9 overflow-hidden rounded-full bg-zinc-800">{avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-bold">{artistName.slice(0,1)}</span>}</div><div className="min-w-0"><div className="flex items-center gap-1"><strong className="truncate text-sm text-white">{artistName}</strong><VerifiedBadge className="h-4 w-4" label="Verified TMD artist" /></div><p className="text-[11px] text-zinc-500">@{artistUsername}</p>{activePost.location_name&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([activePost.location_name,activePost.location_address].filter(Boolean).join(", "))} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white">⌖ {activePost.location_name}</a>}</div></div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="flex items-start gap-2"><strong className="shrink-0 text-sm text-white">{artistName}</strong><VerifiedBadge className="mt-0.5 h-4 w-4" label="Verified TMD artist" /><p className="whitespace-pre-wrap text-sm text-zinc-300">{activePost.body}</p></div><p className="mt-3 text-[10px] uppercase tracking-wide text-zinc-600">{new Date(activePost.created_at).toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"})}</p>
              <div className="mt-4 border-t border-white/10 pt-3">{(comments[activePost.id]||[]).map(comment=><p key={comment.id} className="mb-3 text-sm text-zinc-300"><strong className="mr-2 text-white">{comment.display_name}</strong>{comment.body}</p>)}{!comments[activePost.id]&&<button type="button" onClick={()=>loadComments(activePost.id)} className="text-xs text-zinc-400">View comments</button>}</div>
            </div>
            <div className="border-t border-white/10 p-4"><div className="flex items-center gap-4"><button type="button" onClick={()=>toggleLike(activePost)} className={activePost.liked?"text-xl text-red-300":"text-xl text-white"} aria-label={activePost.liked?"Unlike post":"Like post"}>{activePost.liked?"♥":"♡"}</button><span className="text-xs text-zinc-400">{activePost.like_count.toLocaleString()} likes</span><button type="button" onClick={()=>loadComments(activePost.id)} className="text-xs text-zinc-400">Comments</button></div><div className="mt-3 flex gap-2"><input value={commentDraft} onChange={event=>setCommentDraft(event.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-black px-3 py-2 text-xs text-white outline-none"/><button type="button" onClick={()=>addComment(activePost.id)} className="text-xs font-bold text-red-200">Post</button></div></div>
          </div>
        </section>
      </div>}
      <p className="mt-6 text-center text-[10px] text-zinc-600">Only approved artists can publish posts. District members can follow, like and comment.</p>
    </section>
  );
}
