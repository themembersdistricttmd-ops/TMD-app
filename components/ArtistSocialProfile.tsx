"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Post = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; location_name:string|null; location_address:string|null; location_latitude:number|null; location_longitude:number|null; created_at:string; like_count:number; comment_count:number; liked:boolean };
type PostLocation = { name:string; address:string; latitude:number; longitude:number };
type Comment = { id:string; body:string; created_at:string; display_name:string };
type HighlightItem = { id:string; media_url:string; media_type:"image"|"video"; sort_order:number; created_at:string };
type Highlight = { id:string; title:string; cover_url:string|null; sort_order:number; items:HighlightItem[] };
type Props = { artistId:string; artistUserId:string|null; artistName:string; artistUsername:string; artistBio:string; avatarUrl:string|null; posts:Post[]; currentUserId:string|null; isOwnerArtist:boolean; followerCount:number; followingCount:number; postCount:number; initiallyFollowing:boolean; highlights:Highlight[]; onEditProfile?:()=>void };

export default function ArtistSocialProfile({artistId,artistUserId,artistName,artistUsername,artistBio,avatarUrl,posts:initialPosts,currentUserId,isOwnerArtist,followerCount:initialFollowers,followingCount,postCount:initialPostCount,initiallyFollowing,highlights:initialHighlights,onEditProfile}:Props) {
  const db=useMemo(()=>createClient(),[]);
  const [posts,setPosts]=useState(initialPosts);
  const [highlights,setHighlights]=useState(initialHighlights);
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
  const [locationQuery,setLocationQuery]=useState("");
  const [locationResults,setLocationResults]=useState<PostLocation[]>([]);
  const [selectedLocation,setSelectedLocation]=useState<PostLocation|null>(null);
  const [searchingLocations,setSearchingLocations]=useState(false);
  const [publishing,setPublishing]=useState(false);
  const [showPostComposer,setShowPostComposer]=useState(false);
  const [showCreateMenu,setShowCreateMenu]=useState(false);
  const [activeTab,setActiveTab]=useState<"posts"|"videos">("posts");
  const [activePost,setActivePost]=useState<Post|null>(null);
  const [openComments,setOpenComments]=useState<string|null>(null);
  const [comments,setComments]=useState<Record<string,Comment[]>>({});
  const [commentDraft,setCommentDraft]=useState("");
  const fileRef=useRef<HTMLInputElement|null>(null);
  const postCameraPhotoRef=useRef<HTMLInputElement|null>(null);
  const postCameraVideoRef=useRef<HTMLInputElement|null>(null);

  const fallbackPhotoRef=useRef<HTMLInputElement|null>(null);
  const fallbackVideoRef=useRef<HTMLInputElement|null>(null);
  const cameraVideoRef=useRef<HTMLVideoElement|null>(null);
  const cameraStreamRef=useRef<MediaStream|null>(null);
  const recorderRef=useRef<MediaRecorder|null>(null);
  const recordingChunksRef=useRef<Blob[]>([]);
  const cameraTargetRef=useRef<"post"|"story"|"highlight">("story");
  const [cameraOpen,setCameraOpen]=useState(false);
  const [cameraMode,setCameraMode]=useState<"photo"|"video">("photo");
  const [cameraTarget,setCameraTarget]=useState<"post"|"story"|"highlight">("story");
  const [cameraStream,setCameraStream]=useState<MediaStream|null>(null);
  const [cameraRecording,setCameraRecording]=useState(false);
  const [cameraError,setCameraError]=useState("");

  useEffect(()=>{
    if(cameraVideoRef.current&&cameraStream){
      cameraVideoRef.current.srcObject=cameraStream;
      void cameraVideoRef.current.play().catch(()=>setCameraError("Allow camera access in your browser to continue."));
    }
  },[cameraStream,cameraOpen]);
  useEffect(()=>()=>{cameraStreamRef.current?.getTracks().forEach(track=>track.stop());},[]);

  function stopCamera(){
    if(recorderRef.current&&recorderRef.current.state!=="inactive"){recorderRef.current.onstop=null;recorderRef.current.stop();}
    cameraStreamRef.current?.getTracks().forEach(track=>track.stop());
    cameraStreamRef.current=null;setCameraStream(null);setCameraRecording(false);setCameraOpen(false);
  }

  async function openCamera(target:"post"|"story"|"highlight"){
    cameraTargetRef.current=target;setCameraTarget(target);setCameraMode("photo");setCameraError("");setCameraOpen(true);
    if(!navigator.mediaDevices?.getUserMedia){setCameraError("Live camera isn't supported here. Use the device camera buttons below.");return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:true});
      cameraStreamRef.current=stream;setCameraStream(stream);
    }catch(error){setCameraError(error instanceof Error?error.message:"Camera access was blocked. Allow camera and microphone access, or use the device camera option.");}
  }

  function useCapturedMedia(captured:File){
    const target=cameraTargetRef.current;stopCamera();setCameraError("");
    if(target==="post"){setFile(captured);setShowPostComposer(true);return;}
    setHighlightMode(target==="story"?"story":"highlight");
    setHighlightTitle(target==="story"?"Stories":"");
    setHighlightFiles([captured]);setShowHighlightCreator(true);
  }

  function capturePhoto(){
    const video=cameraVideoRef.current;
    if(!video||!video.videoWidth||!video.videoHeight){setCameraError("The camera is still starting. Try again in a moment.");return;}
    const canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const context=canvas.getContext("2d");if(!context){setCameraError("Couldn't capture this photo. Please try again.");return;}
    context.drawImage(video,0,0,canvas.width,canvas.height);
    canvas.toBlob(blob=>{if(blob)useCapturedMedia(new File([blob],"tmd-photo-"+Date.now()+".jpg",{type:"image/jpeg"}));else setCameraError("Couldn't create the photo. Please try again.");},"image/jpeg",0.92);
  }

  function toggleVideoRecording(){
    if(cameraRecording){recorderRef.current?.stop();return;}
    const stream=cameraStreamRef.current;
    if(!stream){setCameraError("Camera access is required to record video.");return;}
    if(typeof MediaRecorder==="undefined"){setCameraError("Video recording isn't supported by this browser. Use the device video camera option.");return;}
    try{
      const mimeType=MediaRecorder.isTypeSupported("video/mp4")?"video/mp4":MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")?"video/webm;codecs=vp8,opus":"";
      const recorder=new MediaRecorder(stream,mimeType?{mimeType}:undefined);
      recordingChunksRef.current=[];recorderRef.current=recorder;
      recorder.ondataavailable=event=>{if(event.data.size)recordingChunksRef.current.push(event.data);};
      recorder.onstop=()=>{
        const type=recorder.mimeType||"video/webm";const blob=new Blob(recordingChunksRef.current,{type});
        const extension=type.includes("mp4")?"mp4":"webm";
        if(blob.size)useCapturedMedia(new File([blob],"tmd-video-"+Date.now()+"."+extension,{type}));
        else setCameraError("The video was empty. Please record again.");
      };
      recorder.start();setCameraRecording(true);setCameraError("");
    }catch(error){setCameraError(error instanceof Error?error.message:"Couldn't start video recording.");}
  }

  function chooseDeviceCamera(kind:"photo"|"video"){
    (kind==="photo"?fallbackPhotoRef.current:fallbackVideoRef.current)?.click();
  }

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
    setPublishing(true);setNotice("");
    let uploadedPath:string|null=null;
    try{
      let mediaUrl:string|null=null;let mediaType:"image"|"video"|null=null;
      if(file){
        const isVideo=file.type.startsWith("video/");
        if(!file.type.startsWith("image/")&&!isVideo)throw new Error("Choose an image or video.");
        if(file.size>(isVideo?100:15)*1024*1024)throw new Error(isVideo?"Videos must be 100 MB or smaller.":"Images must be 15 MB or smaller.");
        const ext=file.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
        uploadedPath=currentUserId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await db.storage.from("tmd-artist-posts").upload(uploadedPath,file,{upsert:false,contentType:file.type});
        if(uploadError)throw uploadError;
        mediaUrl=db.storage.from("tmd-artist-posts").getPublicUrl(uploadedPath).data.publicUrl;
        mediaType=isVideo?"video":"image";
      }
      const {data,error}=await db.from("posts").insert({author_id:currentUserId,body:body.trim()||null,media_url:mediaUrl,media_type:mediaType,location_name:selectedLocation?.name||null,location_address:selectedLocation?.address||null,location_latitude:selectedLocation?.latitude??null,location_longitude:selectedLocation?.longitude??null,status:"published"}).select("id,author_id,body,media_url,media_type,location_name,location_address,location_latitude,location_longitude,created_at").single();
      if(error)throw error;
      setPosts(current=>[{...data,like_count:0,comment_count:0,liked:false},...current]);
      setPostCount(v=>v+1);setBody("");setFile(null);setLocationQuery("");setLocationResults([]);setSelectedLocation(null);if(fileRef.current)fileRef.current.value="";
      setNotice("Your post is live in the District.");
    }catch(e){
      if(uploadedPath&&db)await db.storage.from("tmd-artist-posts").remove([uploadedPath]);
      setNotice(e instanceof Error?e.message:"Your post couldn't be published. Please try again.");
    }finally{setPublishing(false);}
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
    <section className="mx-auto mt-8 max-w-4xl">
      <header className="relative border-b border-white/10 pb-5 pt-10">
        <div className="flex items-center gap-4 sm:gap-12"><div className="flex w-[30%] shrink-0 justify-center sm:w-1/3">{avatarUrl?<img src={avatarUrl} alt={artistName} className="h-20 w-20 rounded-full border-2 border-red-300/60 p-[2px] object-cover sm:h-36 sm:w-36"/>:<div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-red-300/60 bg-zinc-800 text-3xl font-black sm:h-36 sm:w-36 sm:text-4xl">{artistName.slice(0,1)}</div>}</div>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><div className="min-w-0"><h1 className="truncate text-lg font-normal sm:text-2xl">{artistName}</h1><p className="mt-1 truncate text-xs text-zinc-400">@{artistUsername}</p></div><span aria-label="Verified TMD artist" title="Verified TMD artist" className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full bg-[#3897f0] text-[11px] font-black leading-none text-white">✓</span></div>
            <div className="mt-4 grid grid-cols-3 gap-1 text-center text-xs sm:mt-6 sm:text-sm"><p><strong className="block text-sm sm:text-base">{postCount.toLocaleString()}</strong><span className="text-zinc-400">posts</span></p><p><strong className="block text-sm sm:text-base">{followers.toLocaleString()}</strong><span className="text-zinc-400">followers</span></p><p><strong className="block text-sm sm:text-base">{followingCount.toLocaleString()}</strong><span className="text-zinc-400">following</span></p></div>
          </div></div>
        <div className="mt-4"><p className="text-sm font-semibold text-white">{artistName}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p></div>
        <div className="mt-4 grid grid-cols-2 gap-2">{isOwnerArtist?<>{onEditProfile?<button type="button" onClick={onEditProfile} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</button>:<a href="/profile" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</a>}<a href="/artist/studio" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Artist Studio</a></>:<><button onClick={toggleFollow} disabled={busy||!artistUserId} className={"rounded-lg px-3 py-2.5 text-xs font-bold "+(following?"border border-white/20 bg-white/[0.06] text-white":"bg-red-400 text-black")}>{busy?"Saving…":following?"Following":"Follow"}</button><button onClick={()=>{const url=window.location.href;if(navigator.share){navigator.share({title:artistName+" | The Members District",url}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(url).then(()=>setNotice("Profile link copied."));}}} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-bold text-white">Share profile</button></>}</div>
        {isOwnerArtist&&<div className="absolute right-0 top-0 z-30">
          <button type="button" onClick={()=>{setShowCreateMenu(false);void openCamera("story");}} aria-label="Open camera" aria-expanded={showCreateMenu} className="flex h-10 w-10 items-center justify-center rounded-full border border-red-300/40 bg-[#151515] text-2xl font-light leading-none text-white shadow-lg hover:bg-red-400/10">+</button>
          {showCreateMenu&&<div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-white/10 bg-[#111] p-1 shadow-2xl">
            <button type="button" onClick={()=>{setShowCreateMenu(false);void openCamera("post");}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Create post</button>
            <button type="button" onClick={()=>{setShowCreateMenu(false);void openCamera("story");}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Add story</button>
            <button type="button" onClick={()=>{setShowCreateMenu(false);void openCamera("highlight");}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Create highlight</button>
          </div>}
        </div>}
      </header>

      {notice&&<p role="status" className="mt-4 rounded-lg border border-red-300/20 bg-red-300/5 px-4 py-3 text-xs text-red-100">{notice}</p>}


      <input ref={fallbackPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={event=>{const picked=event.target.files?.[0];if(picked)useCapturedMedia(picked);event.currentTarget.value="";}}/>
      <input ref={fallbackVideoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={event=>{const picked=event.target.files?.[0];if(picked)useCapturedMedia(picked);event.currentTarget.value="";}}/>
      {cameraOpen&&<div className="fixed inset-0 z-[90] isolate flex h-[100dvh] flex-col overflow-hidden bg-black text-white" role="dialog" aria-modal="true" aria-label="TMD camera">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-36 bg-gradient-to-b from-black/70 to-transparent"/>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[22rem] bg-gradient-to-t from-black via-black/85 to-transparent"/>
        <video ref={cameraVideoRef} autoPlay muted playsInline className="absolute inset-0 h-full w-full object-cover"/>
        {!cameraStream&&<div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-5 bg-[#080808] px-7 text-center"><div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-2xl">◉</div><div><p className="text-sm font-semibold text-white">{cameraError||"Opening camera…"}</p><p className="mt-2 max-w-xs text-xs leading-5 text-zinc-500">Allow camera access or open your device camera to add a moment to the District.</p></div><div className="flex gap-3"><button type="button" onClick={()=>chooseDeviceCamera("photo")} className="rounded-full border border-white/20 bg-white/5 px-5 py-3 text-xs font-bold text-white backdrop-blur-xl">Take photo</button><button type="button" onClick={()=>chooseDeviceCamera("video")} className="rounded-full bg-red-400 px-5 py-3 text-xs font-black text-black">Record video</button></div></div>}
        <header className="relative z-30 flex items-center justify-between px-5 pb-3 pt-[calc( max(1rem, env(safe-area-inset-top)))]">
          <button type="button" onClick={stopCamera} aria-label="Close camera" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-2xl font-light backdrop-blur-xl transition hover:bg-black/60">×</button>
          <span className="text-[10px] font-black tracking-[.28em] text-white/90 drop-shadow">TMD CAMERA</span>
          <button type="button" onClick={()=>chooseDeviceCamera("photo")} aria-label="Open photo library" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-lg backdrop-blur-xl">▧</button>
        </header>
        {cameraError&&cameraStream&&<p role="alert" className="absolute left-5 right-5 top-20 z-30 rounded-xl border border-red-300/20 bg-black/65 px-4 py-3 text-center text-xs text-red-100 backdrop-blur-xl">{cameraError}</p>}
        <div className="relative z-30 mt-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto mb-7 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-black/45 p-1.5 shadow-2xl backdrop-blur-2xl">
            {(["post","story","highlight"] as const).map(target=><button key={target} type="button" onClick={()=>{cameraTargetRef.current=target;setCameraTarget(target);}} aria-pressed={cameraTarget===target} className={"min-w-[76px] rounded-full px-4 py-2.5 text-[10px] font-black uppercase tracking-[.13em] transition-all "+(cameraTarget===target?"bg-white text-black shadow-lg":"text-white/65 hover:text-white")}>{target==="post"?"Post":target==="story"?"Story":"Highlight"}</button>)}
          </div>
          <div className="mb-7 flex items-center justify-center gap-6">
            <button type="button" onClick={()=>setCameraMode("photo")} aria-pressed={cameraMode==="photo"} className={"text-[11px] font-black uppercase tracking-[.22em] transition "+(cameraMode==="photo"?"text-white":"text-white/45")}>Photo</button>
            <span className="h-1 w-1 rounded-full bg-white/35"/>
            <button type="button" onClick={()=>setCameraMode("video")} aria-pressed={cameraMode==="video"} className={"text-[11px] font-black uppercase tracking-[.22em] transition "+(cameraMode==="video"?"text-white":"text-white/45")}>Video</button>
          </div>
          <div className="mx-auto grid max-w-sm grid-cols-[1fr_auto_1fr] items-center">
            <button type="button" onClick={()=>chooseDeviceCamera("photo")} className="justify-self-start text-[11px] font-semibold text-white/75 transition hover:text-white">Gallery</button>
            <button type="button" disabled={!cameraStream} onClick={()=>cameraMode==="photo"?capturePhoto():toggleVideoRecording()} aria-label={cameraMode==="photo"?"Take photo":cameraRecording?"Stop recording":"Start video recording"} className="relative flex h-[82px] w-[82px] items-center justify-center rounded-full border-[3px] border-white/95 bg-white/10 shadow-[0_0_0_7px_rgba(255,255,255,.12)] backdrop-blur-sm transition active:scale-95 disabled:opacity-40">
              <span className={"block rounded-full transition-all "+(cameraRecording?"h-8 w-8 rounded-lg bg-red-500":cameraMode==="photo"?"h-[62px] w-[62px] bg-white":"h-[54px] w-[54px] bg-red-500")}/>
            </button>
            <button type="button" onClick={()=>chooseDeviceCamera("video")} className="justify-self-end text-[11px] font-semibold text-white/75 transition hover:text-white">Use camera</button>
          </div>
          <p className="mt-6 text-center text-[10px] font-medium tracking-wide text-white/55">{cameraRecording?"Recording · tap the button to finish":cameraMode==="photo"?"Tap to capture":"Tap to start recording"}</p>
        </div>
      </div>}
      {showPostComposer&&isOwnerArtist&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 sm:items-center"><section role="dialog" aria-modal="true" aria-label="Create a District post" className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111] p-4 shadow-2xl"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Create a District post</h2><button type="button" onClick={()=>setShowPostComposer(false)} aria-label="Close" className="text-2xl text-zinc-400">×</button></div><section className="border-0 bg-transparent p-0">
        <div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover"/>:<div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<p className="text-sm font-bold">Share with the District</p></div>
        <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="How are you feeling? What's happening?" className="mt-4 min-h-20 w-full resize-y rounded-lg border border-white/10 bg-black p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>
        {file&&<p className="mt-2 text-xs text-zinc-400">{file.name} <button onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="ml-2 text-red-200">Remove</button></p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>postCameraPhotoRef.current?.click()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">▣ Take photo</button><button type="button" onClick={()=>postCameraVideoRef.current?.click()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">◉ Record video</button><button type="button" onClick={()=>fileRef.current?.click()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">↑ Upload</button><input ref={postCameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/><input ref={postCameraVideoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/><input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/></div><button onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-lg bg-red-400 px-5 py-2.5 text-xs font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div>
        <div className="mt-4 rounded-lg border border-white/10 bg-black/40 p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-zinc-300">⌖ Add location</span>{selectedLocation&&<button type="button" onClick={()=>{setSelectedLocation(null);setLocationQuery("");}} className="text-xs text-red-200">Remove</button>}</div>{selectedLocation?<div className="text-sm text-white"><span className="font-semibold">{selectedLocation.name}</span>{selectedLocation.address&&<p className="mt-1 text-xs text-zinc-500">{selectedLocation.address}</p>}</div>:<><div className="flex gap-2"><input value={locationQuery} onChange={e=>{setLocationQuery(e.target.value);setLocationResults([]);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();searchLocations();}}} placeholder="Search a venue, city, or address" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><button type="button" onClick={searchLocations} disabled={searchingLocations||!locationQuery.trim()} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{searchingLocations?"Searching…":"Search"}</button></div>{locationResults.length>0&&<div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[#111]">{locationResults.map((place,index)=><button type="button" key={place.name+place.latitude+place.longitude+index} onClick={()=>{setSelectedLocation(place);setLocationQuery(place.name);setLocationResults([]);}} className="block w-full border-b border-white/5 px-3 py-2 text-left last:border-0 hover:bg-white/5"><span className="block text-xs font-semibold text-white">{place.name}</span>{place.address&&<span className="mt-0.5 block text-[10px] text-zinc-500">{place.address}</span>}</button>)}</div>}</>}</div>
      </section></section></div>}

      <section className="mt-7 border-b border-white/10 pb-7">
        <div className="flex items-start gap-5 overflow-x-auto pb-2">

          {highlights.map(highlight=><button type="button" key={highlight.id} onClick={()=>openHighlight(highlight)} className="flex w-[76px] shrink-0 flex-col items-center gap-2 text-[11px] text-zinc-300">
            <span className="h-[68px] w-[68px] overflow-hidden rounded-full border-2 border-red-300/80 p-[3px]"><span className="block h-full w-full overflow-hidden rounded-full bg-[#171717]">{highlight.cover_url?<img src={highlight.cover_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xl">✦</span>}</span></span>
            <span className="max-w-full truncate">{highlight.title}</span>
          </button>)}
        </div>
      </section>

      {showHighlightCreator&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 sm:items-center">
        <section role="dialog" aria-modal="true" aria-labelledby="highlight-create-title" className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111] p-5 shadow-2xl">
          <div className="flex items-center justify-between"><h2 id="highlight-create-title" className="text-lg font-bold">{highlightMode==="story"?"Add story":"New highlight"}</h2><button type="button" onClick={()=>setShowHighlightCreator(false)} className="text-xl text-zinc-400" aria-label="Close">×</button></div>
          {highlightMode==="story"?<p className="mt-4 text-xs leading-5 text-zinc-400">Your story will be saved in a Stories highlight on your profile.</p>:<><label className="mt-5 block text-xs font-semibold text-zinc-400">Name</label>
          <input value={highlightTitle} onChange={e=>setHighlightTitle(e.target.value)} maxLength={32} placeholder="Behind the scenes" className="mt-2 w-full rounded-lg border border-white/10 bg-black px-3 py-3 text-sm outline-none focus:border-red-300/50"/></>}
          <label className="mt-4 block text-xs font-semibold text-zinc-400">Add photos or videos (up to 20)</label>
          <div className="mt-3 grid grid-cols-3 gap-2"><button type="button" onClick={()=>highlightCameraPhotoRef.current?.click()} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">▣ Camera</button><button type="button" onClick={()=>highlightCameraVideoRef.current?.click()} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">◉ Video</button><button type="button" onClick={()=>highlightFileRef.current?.click()} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">↑ Upload</button></div><input ref={highlightCameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const picked=e.target.files?.[0];if(picked)appendHighlightFile(picked);e.currentTarget.value="";}}/><input ref={highlightCameraVideoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={e=>{const picked=e.target.files?.[0];if(picked)appendHighlightFile(picked);e.currentTarget.value="";}}/><input ref={highlightFileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm" multiple onChange={e=>{const picked=Array.from(e.target.files||[]);setHighlightFiles(current=>[...current,...picked].slice(0,20));setNotice(picked.length+highlightFiles.length>20?"A highlight can contain up to 20 story items.":"");e.currentTarget.value="";}} className="hidden"/>
          {highlightFiles.length>0&&<div className="mt-3 flex flex-wrap items-center gap-2"><p className="text-xs text-zinc-400">{highlightFiles.length} item(s) selected</p><button type="button" onClick={()=>setHighlightFiles([])} className="text-xs text-red-200">Clear selection</button></div>}
          <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={()=>setShowHighlightCreator(false)} className="rounded-full px-4 py-2 text-xs text-zinc-400">Cancel</button><button type="button" onClick={createHighlight} disabled={savingHighlight||!highlightTitle.trim()||!highlightFiles.length} className="rounded-full bg-red-400 px-5 py-2.5 text-xs font-black text-black disabled:opacity-40">{savingHighlight?"Saving…":"Add highlight"}</button></div>
        </section>
      </div>}

      {activeHighlight&&activeHighlight.items.length>0&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-3 sm:p-6">
        <section className="relative flex h-[min(82vh,760px)] w-full max-w-md flex-col overflow-hidden rounded-xl bg-[#101010]">
          <div className="absolute left-0 right-0 top-0 z-20 flex gap-1 p-3">{activeHighlight.items.map((item,index)=><span key={item.id} className="h-[2px] flex-1 rounded-full bg-white/30"><span className={"block h-full rounded-full "+(index<=activeStoryIndex?"bg-white":"bg-transparent")}/></span>)}</div>
          <div className="absolute left-0 right-0 top-5 z-20 flex items-center justify-between p-4 pt-3"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black text-xs font-bold">{artistName.slice(0,1)}</span><strong className="text-sm drop-shadow">{activeHighlight.title}</strong></div><div className="flex items-center gap-4"><span className="text-[10px] text-white/70">{activeStoryIndex+1}/{activeHighlight.items.length}</span>{isOwnerArtist&&<button type="button" onClick={()=>deleteHighlight(activeHighlight)} className="text-xs text-white/80">Delete</button>}<button type="button" onClick={()=>setActiveHighlight(null)} className="text-2xl leading-none" aria-label="Close story">×</button></div></div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">{activeHighlight.items[activeStoryIndex].media_type==="video"?<video key={activeHighlight.items[activeStoryIndex].id} src={activeHighlight.items[activeStoryIndex].media_url} controls autoPlay playsInline className="h-full w-full object-contain"/>:<img src={activeHighlight.items[activeStoryIndex].media_url} alt={activeHighlight.title} className="h-full w-full object-contain"/>}
            <button type="button" onClick={()=>moveStory(-1)} disabled={activeStoryIndex===0} className="absolute inset-y-16 left-0 w-1/3 disabled:cursor-default" aria-label="Previous story"/>
            <button type="button" onClick={()=>activeStoryIndex===activeHighlight.items.length-1?setActiveHighlight(null):moveStory(1)} className="absolute inset-y-16 right-0 w-1/3" aria-label="Next story"/>
          </div>
        </section>
      </div>}

      <div className="mt-5 grid grid-cols-2 border-y border-white/10"><button type="button" onClick={()=>setActiveTab("posts")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="posts"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="posts"}>▦ POSTS</button><button type="button" onClick={()=>setActiveTab("videos")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="videos"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="videos"}>▷ VIDEOS</button></div>
      {(()=>{const visiblePosts=activeTab==="videos"?posts.filter(post=>post.media_type==="video"):posts.filter(post=>post.media_type!=="video");return visiblePosts.length===0?<div className="px-6 py-16 text-center"><p className="font-bold">{activeTab==="videos"?"No videos yet":"No posts yet"}</p><p className="mt-2 text-sm text-zinc-500">{activeTab==="videos"?"Artist videos will appear here.":`When ${artistName} shares a moment, it will appear here.`}</p></div>:<div className="mt-1 grid grid-cols-3 gap-1">{visiblePosts.map(post=><article key={post.id} role="button" tabIndex={0} aria-label={"Open post by "+artistName} onClick={()=>setActivePost(post)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setActivePost(post);}}} className="group relative aspect-square cursor-pointer overflow-hidden bg-[#111]">{post.media_url?post.media_type==="video"?<video src={post.media_url} playsInline preload="metadata" className="h-full w-full object-cover"/>:<img src={post.media_url} alt={artistName+" post"} className="h-full w-full object-cover"/>:<div className="flex h-full w-full items-center justify-center p-3"><p className="line-clamp-6 whitespace-pre-wrap text-center text-xs text-zinc-200">{post.body||" "}</p></div>}{post.location_name&&<span className="absolute left-2 top-2 max-w-[85%] truncate rounded-md bg-black/75 px-2 py-1 text-[9px] text-white">⌖ {post.location_name}</span>}<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 text-[10px] text-white"><div className="flex items-center justify-center gap-3"><button onClick={event=>{event.stopPropagation();toggleLike(post);}} className={post.liked?"font-bold text-red-300":"font-bold"} aria-label={post.liked?"Unlike post":"Like post"}>{post.liked?"♥":"♡"} {post.like_count}</button><button onClick={event=>{event.stopPropagation();setActivePost(post);loadComments(post.id);}} className="font-bold" aria-label="View comments">◯ {post.comment_count}</button></div></div>{openComments===post.id&&<div onClick={event=>event.stopPropagation()} className="absolute inset-x-0 bottom-0 z-10 max-h-2/3 overflow-y-auto border-t border-white/10 bg-black/95 p-3 text-xs"><div className="mb-2 flex justify-between"><strong>Comments</strong><button onClick={()=>setOpenComments(null)} aria-label="Close comments">✕</button></div>{(comments[post.id]||[]).map(comment=><p key={comment.id} className="mb-2 text-zinc-300"><strong className="mr-2">{comment.display_name}</strong>{comment.body}</p>)}<div className="mt-2 flex gap-2"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#111] px-3 py-2 outline-none"/><button onClick={()=>addComment(post.id)} className="font-bold text-red-200">Post</button></div></div>}</article>)}</div>})()}
      {activePost&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 sm:p-6" onClick={()=>setActivePost(null)}>
        <section role="dialog" aria-modal="true" aria-label="Post details" onClick={event=>event.stopPropagation()} className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#101010] sm:flex-row">
          <button type="button" onClick={()=>setActivePost(null)} aria-label="Close post" className="absolute right-3 top-2 z-20 text-2xl text-white drop-shadow">×</button>
          <div className="flex min-h-[260px] flex-1 items-center justify-center bg-black sm:min-h-0">{activePost.media_url?activePost.media_type==="video"?<video src={activePost.media_url} controls autoPlay playsInline className="max-h-[78vh] w-full object-contain"/>:<img src={activePost.media_url} alt={artistName+" post"} className="max-h-[78vh] w-full object-contain"/>:<div className="max-h-[78vh] overflow-y-auto p-8"><p className="whitespace-pre-wrap text-center text-lg text-white">{activePost.body}</p></div>}</div>
          <div className="flex max-h-[46vh] w-full flex-col border-t border-white/10 sm:max-h-[78vh] sm:w-[340px] sm:border-l sm:border-t-0">
            <div className="flex items-center gap-3 border-b border-white/10 p-4"><div className="h-9 w-9 overflow-hidden rounded-full bg-zinc-800">{avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-bold">{artistName.slice(0,1)}</span>}</div><div className="min-w-0"><div className="flex items-center gap-1"><strong className="truncate text-sm text-white">{artistName}</strong><span aria-label="Verified TMD artist" title="Verified TMD artist" className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#3897f0] text-[10px] font-black leading-none text-white">✓</span></div><p className="text-[11px] text-zinc-500">@{artistUsername}</p>{activePost.location_name&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([activePost.location_name,activePost.location_address].filter(Boolean).join(", "))} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white">⌖ {activePost.location_name}</a>}</div></div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="flex items-start gap-2"><strong className="shrink-0 text-sm text-white">{artistName}</strong><span aria-label="Verified TMD artist" className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#3897f0] text-[10px] font-black text-white">✓</span><p className="whitespace-pre-wrap text-sm text-zinc-300">{activePost.body}</p></div><p className="mt-3 text-[10px] uppercase tracking-wide text-zinc-600">{new Date(activePost.created_at).toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"})}</p>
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
