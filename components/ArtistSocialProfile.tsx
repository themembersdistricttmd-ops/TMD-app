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
  const [cameraOpen,setCameraOpen]=useState(false);
  const [cameraTarget,setCameraTarget]=useState<"post"|"highlight">("post");
  const [cameraMode,setCameraMode]=useState<"photo"|"video">("photo");
  const [cameraFacing,setCameraFacing]=useState<"user"|"environment">("environment");
  const [cameraError,setCameraError]=useState("");
  const [cameraReady,setCameraReady]=useState(false);
  const [recording,setRecording]=useState(false);
  const [cameraReviewFile,setCameraReviewFile]=useState<File|null>(null);
  const [cameraReviewUrl,setCameraReviewUrl]=useState("");
  const [postPreviewUrl,setPostPreviewUrl]=useState("");
  const [highlightPreviewUrls,setHighlightPreviewUrls]=useState<string[]>([]);
  const [savingHighlight,setSavingHighlight]=useState(false);
  const [activeHighlight,setActiveHighlight]=useState<Highlight|null>(null);
  const [activeStoryIndex,setActiveStoryIndex]=useState(0);
  const highlightFileRef=useRef<HTMLInputElement|null>(null);
  const cameraVideoRef=useRef<HTMLVideoElement|null>(null);
  const cameraStreamRef=useRef<MediaStream|null>(null);
  const mediaRecorderRef=useRef<MediaRecorder|null>(null);
  const mediaChunksRef=useRef<Blob[]>([]);
  const discardRecordingRef=useRef(false);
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


  function openCamera(target:"post"|"highlight",mode:"photo"|"video"){
    setCameraTarget(target);setCameraMode(mode);setCameraError("");setCameraReady(false);setRecording(false);setCameraOpen(true);
  }

  function stopCamera(){
    discardRecordingRef.current=true;
    if(mediaRecorderRef.current&&mediaRecorderRef.current.state!=="inactive")mediaRecorderRef.current.stop();
    cameraStreamRef.current?.getTracks().forEach(track=>track.stop());cameraStreamRef.current=null;
    setCameraOpen(false);setCameraReady(false);setRecording(false);
  }

  useEffect(()=>{
    if(!cameraOpen)return;
    let cancelled=false;
    setCameraReady(false);setCameraError("");
    if(!navigator.mediaDevices?.getUserMedia){setCameraError("This browser can't open the in-app camera. Please use Upload instead.");return;}
    navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:cameraFacing},width:{ideal:1080},height:{ideal:1920},aspectRatio:{ideal:9/16}},audio:cameraMode==="video"})
      .then(stream=>{
        if(cancelled){stream.getTracks().forEach(track=>track.stop());return;}
        cameraStreamRef.current=stream;
        if(cameraVideoRef.current){cameraVideoRef.current.srcObject=stream;cameraVideoRef.current.play().then(()=>setCameraReady(true)).catch(()=>setCameraError("Camera preview couldn't start. Check your browser permissions and try again."));}
      })
      .catch(error=>{if(!cancelled)setCameraError(error instanceof Error&&error.name==="NotAllowedError"?"Camera access was blocked. Allow camera access in your browser settings, or choose Upload.":"We couldn't open the camera. Check camera permissions and try again.");});
    return ()=>{cancelled=true;cameraStreamRef.current?.getTracks().forEach(track=>track.stop());cameraStreamRef.current=null;};
  },[cameraOpen,cameraFacing,cameraMode]);

  useEffect(()=>{
    if(!cameraReviewFile){setCameraReviewUrl("");return;}
    const url=URL.createObjectURL(cameraReviewFile);setCameraReviewUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[cameraReviewFile]);

  useEffect(()=>{
    if(!file){setPostPreviewUrl("");return;}
    const url=URL.createObjectURL(file);setPostPreviewUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);

  useEffect(()=>{
    const urls=highlightFiles.map(item=>URL.createObjectURL(item));setHighlightPreviewUrls(urls);
    return ()=>urls.forEach(url=>URL.revokeObjectURL(url));
  },[highlightFiles]);

  async function capturePhoto(){
    const video=cameraVideoRef.current;
    if(!video||!video.videoWidth||!video.videoHeight){setCameraError("The camera is still focusing. Try again in a moment.");return;}
    const canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const context=canvas.getContext("2d");if(!context){setCameraError("Your photo couldn't be captured. Please try again.");return;}
    context.drawImage(video,0,0,canvas.width,canvas.height);
    canvas.toBlob(blob=>{if(!blob){setCameraError("Your photo couldn't be saved. Please try again.");return;}const photo=new File([blob],"tmd-photo-"+Date.now()+".jpg",{type:"image/jpeg"});stopCamera();setCameraReviewFile(photo);}, "image/jpeg",0.94);
  }

  function startVideoRecording(){
    const stream=cameraStreamRef.current;
    if(!stream||typeof MediaRecorder==="undefined"){setCameraError("Video recording isn't supported by this browser. Switch to Upload or Photo.");return;}
    try{
      const types=["video/mp4;codecs=h264,aac","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
      const mimeType=types.find(type=>MediaRecorder.isTypeSupported(type));
      const recorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);
      mediaChunksRef.current=[];discardRecordingRef.current=false;mediaRecorderRef.current=recorder;
      recorder.ondataavailable=event=>{if(event.data.size)mediaChunksRef.current.push(event.data);};
      recorder.onerror=()=>{setRecording(false);setCameraError("The video recording stopped unexpectedly. Please try again.");};
      recorder.onstop=()=>{
        if(discardRecordingRef.current){mediaChunksRef.current=[];setRecording(false);return;}
        const type=recorder.mimeType||"video/webm";const extension=type.includes("mp4")?"mp4":"webm";
        const videoFile=new File(mediaChunksRef.current,"tmd-video-"+Date.now()+"."+extension,{type});
        mediaChunksRef.current=[];setRecording(false);
        if(videoFile.size){setCameraOpen(false);setCameraReviewFile(videoFile);}else setCameraError("No video was captured. Please try again.");
      };
      recorder.start(250);setRecording(true);setCameraError("");
    }catch{setCameraError("We couldn't start video recording. Please try again.");}
  }

  function finishVideoRecording(){if(mediaRecorderRef.current&&mediaRecorderRef.current.state!=="inactive")mediaRecorderRef.current.stop();}

  function useCameraCapture(){
    if(!cameraReviewFile)return;
    if(cameraTarget==="post")setFile(cameraReviewFile);else appendHighlightFile(cameraReviewFile);
    setCameraReviewFile(null);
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
          <div className="min-w-0 flex-1"><div className="min-w-0"><h1 className="inline-flex max-w-full items-center gap-1.5 text-lg font-normal sm:text-2xl"><span className="min-w-0 truncate">{artistName}</span><span aria-label="Verified TMD artist" title="Verified TMD artist" className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full bg-[#3897f0] text-[11px] font-black leading-none text-white">✓</span></h1><p className="mt-1 truncate text-xs text-zinc-400">@{artistUsername}</p></div>
            <div className="mt-4 grid grid-cols-3 gap-1 text-center text-xs sm:mt-6 sm:text-sm"><p><strong className="block text-sm sm:text-base">{postCount.toLocaleString()}</strong><span className="text-zinc-400">posts</span></p><p><strong className="block text-sm sm:text-base">{followers.toLocaleString()}</strong><span className="text-zinc-400">followers</span></p><p><strong className="block text-sm sm:text-base">{followingCount.toLocaleString()}</strong><span className="text-zinc-400">following</span></p></div>
          </div></div>
        <div className="mt-4"><p className="text-sm font-semibold text-white">{artistName}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p></div>
        <div className="mt-4 grid grid-cols-2 gap-2">{isOwnerArtist?<>{onEditProfile?<button type="button" onClick={onEditProfile} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</button>:<a href="/profile" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</a>}<a href="/artist/studio" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Artist Studio</a></>:<><button onClick={toggleFollow} disabled={busy||!artistUserId} className={"rounded-lg px-3 py-2.5 text-xs font-bold "+(following?"border border-white/20 bg-white/[0.06] text-white":"bg-red-400 text-black")}>{busy?"Saving…":following?"Following":"Follow"}</button><button onClick={()=>{const url=window.location.href;if(navigator.share){navigator.share({title:artistName+" | The Members District",url}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(url).then(()=>setNotice("Profile link copied."));}}} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-bold text-white">Share profile</button></>}</div>
        {isOwnerArtist&&<div className="absolute right-0 top-0 z-30">
          <button type="button" onClick={()=>setShowCreateMenu(value=>!value)} aria-label="Create" aria-expanded={showCreateMenu} className="flex h-10 w-10 items-center justify-center rounded-full border border-red-300/40 bg-[#151515] text-2xl font-light leading-none text-white shadow-lg hover:bg-red-400/10">+</button>
          {showCreateMenu&&<div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-white/10 bg-[#111] p-1 shadow-2xl">
            <button type="button" onClick={()=>{setShowCreateMenu(false);setShowPostComposer(true);}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Create post</button>
            <button type="button" onClick={()=>{setShowCreateMenu(false);setHighlightMode("story");setHighlightTitle("Stories");setShowHighlightCreator(true);}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Add story</button>
            <button type="button" onClick={()=>{setShowCreateMenu(false);setHighlightMode("highlight");setHighlightTitle("");setShowHighlightCreator(true);}} className="block w-full rounded-lg px-4 py-3 text-left text-sm text-white hover:bg-red-400/10">Create highlight</button>
          </div>}
        </div>}
      </header>

      {notice&&<p role="status" className="mt-4 rounded-lg border border-red-300/20 bg-red-300/5 px-4 py-3 text-xs text-red-100">{notice}</p>}

      {cameraOpen&&<div className="fixed inset-0 z-[120] flex h-[100dvh] flex-col bg-[#050505] text-white" role="dialog" aria-modal="true" aria-label="TMD camera"><div className="flex shrink-0 items-center justify-between px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]"><button type="button" onClick={stopCamera} aria-label="Close camera" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-2xl">×</button><div className="text-center"><p className="text-[10px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT</p><p className="mt-1 text-sm font-semibold">{cameraTarget==="post"?"Create post":"Add to "+(highlightMode==="story"?"story":"highlight")}</p></div></div><div className="relative min-h-0 flex-1 overflow-hidden bg-[#111] sm:mx-auto sm:my-2 sm:aspect-[3/4] sm:w-full sm:max-w-md sm:rounded-[28px]">{cameraError?<div className="flex h-full flex-col items-center justify-center px-8 text-center"><span className="text-4xl">⌁</span><p className="mt-4 text-base font-bold">Camera unavailable</p><p className="mt-2 text-sm leading-6 text-zinc-400">{cameraError}</p><button type="button" onClick={stopCamera} className="mt-6 rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Back to post</button></div>:<><video ref={cameraVideoRef} autoPlay muted playsInline className={"h-full w-full object-cover "+(cameraFacing==="user"?"-scale-x-100":"")}/><div className="pointer-events-none absolute inset-0"><div className="absolute inset-x-0 top-1/3 border-t border-white/20"/><div className="absolute inset-x-0 top-2/3 border-t border-white/20"/><div className="absolute inset-y-0 left-1/3 border-l border-white/20"/><div className="absolute inset-y-0 left-2/3 border-l border-white/20"/><div className="absolute left-5 top-5 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-[10px] font-bold tracking-wider backdrop-blur-md">{recording?<span className="text-red-300">● REC</span>:cameraReady?"LIVE CAMERA":"CONNECTING…"}</div><div className="absolute right-4 top-4 rounded-full bg-black/40 px-3 py-1.5 text-[10px] text-white/80 backdrop-blur-md">HD · TMD CAMERA</div></div></>}</div><div className="mx-auto flex w-full max-w-md shrink-0 flex-col items-center gap-5 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5"><div className="flex items-center gap-8 rounded-full border border-white/10 bg-white/[.06] px-6 py-2"><button type="button" onClick={()=>setCameraMode("photo")} disabled={recording} className={"text-xs font-black tracking-[.18em] "+(cameraMode==="photo"?"text-white":"text-zinc-500")}>PHOTO</button><button type="button" onClick={()=>setCameraMode("video")} disabled={recording} className={"text-xs font-black tracking-[.18em] "+(cameraMode==="video"?"text-white":"text-zinc-500")}>VIDEO</button></div><div className="flex w-full items-center justify-between"><button type="button" onClick={stopCamera} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-lg" aria-label="Cancel camera">×</button><button type="button" onClick={cameraMode==="photo"?capturePhoto:recording?finishVideoRecording:startVideoRecording} disabled={!cameraReady} aria-label={cameraMode==="photo"?"Take photo":recording?"Stop recording":"Start recording"} className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-[5px] border-white/90 disabled:opacity-40"><span className={"block rounded-full transition-all "+(cameraMode==="video"?(recording?"h-7 w-7 rounded-md bg-red-500":"h-14 w-14 bg-red-500"):"h-14 w-14 bg-white")}/></button><button type="button" onClick={()=>setCameraFacing(value=>value==="environment"?"user":"environment")} disabled={!cameraReady||recording} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-xl disabled:opacity-40" aria-label="Flip camera">⟳</button></div><p className="text-[10px] text-zinc-500">{recording?"Tap the red button to finish your video":cameraMode==="photo"?"Tap to capture a high-resolution photo":"Tap to start and stop video recording"}</p></div></div>}

      {cameraReviewFile&&<div className="fixed inset-0 z-[125] flex h-[100dvh] flex-col bg-[#050505] text-white" role="dialog" aria-modal="true" aria-label="Review your capture"><div className="flex items-center justify-between px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]"><button type="button" onClick={()=>setCameraReviewFile(null)} className="rounded-full bg-white/10 px-4 py-2 text-sm text-white">Discard</button><p className="text-sm font-bold">Review capture</p><button type="button" onClick={()=>{setCameraReviewFile(null);setCameraOpen(true);}} className="rounded-full bg-white/10 px-4 py-2 text-sm text-white">Retake</button></div><div className="flex min-h-0 flex-1 items-center justify-center bg-black px-3">{cameraReviewUrl&&(cameraReviewFile.type.startsWith("video/")?<video src={cameraReviewUrl} controls playsInline className="max-h-full max-w-full rounded-xl"/>:<img src={cameraReviewUrl} alt="Captured preview" className="max-h-full max-w-full rounded-xl object-contain"/>)}</div><div className="mx-auto w-full max-w-md px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5"><button type="button" onClick={useCameraCapture} className="w-full rounded-full bg-red-400 py-4 text-sm font-black text-black shadow-[0_8px_30px_rgba(248,113,113,.2)]">Use {cameraReviewFile.type.startsWith("video/")?"video":"photo"}</button></div></div>}

      {showPostComposer&&isOwnerArtist&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 sm:items-center"><section role="dialog" aria-modal="true" aria-label="Create a District post" className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111] p-4 shadow-2xl"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Create a District post</h2><button type="button" onClick={()=>setShowPostComposer(false)} aria-label="Close" className="text-2xl text-zinc-400">×</button></div><section className="border-0 bg-transparent p-0">
        <div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover"/>:<div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<p className="text-sm font-bold">Share with the District</p></div>
        <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="How are you feeling? What's happening?" className="mt-4 min-h-20 w-full resize-y rounded-lg border border-white/10 bg-black p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>
        {file&&<div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-black/50 p-2">{postPreviewUrl&&(file.type.startsWith("video/")?<video src={postPreviewUrl} muted playsInline className="h-16 w-16 rounded-lg bg-black object-cover"/>:<img src={postPreviewUrl} alt="Post preview" className="h-16 w-16 rounded-lg object-cover"/>)}<div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{file.name}</p><p className="mt-1 text-[10px] text-zinc-500">{file.type.startsWith("video/")?"Video ready to share":"Photo ready to share"}</p></div><button type="button" onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="rounded-full bg-white/10 px-3 py-2 text-[10px] font-bold text-zinc-200">Remove</button></div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>openCamera("post","photo")} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">▣ Camera</button><button type="button" onClick={()=>openCamera("post","video")} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">◉ Video</button><button type="button" onClick={()=>fileRef.current?.click()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200">↑ Upload</button><input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/></div><button onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-lg bg-red-400 px-5 py-2.5 text-xs font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div>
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
          <div className="mt-3 grid grid-cols-3 gap-2"><button type="button" onClick={()=>openCamera("highlight","photo")} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">▣ Camera</button><button type="button" onClick={()=>openCamera("highlight","video")} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">◉ Video</button><button type="button" onClick={()=>highlightFileRef.current?.click()} className="rounded-xl border border-white/15 bg-white/[.04] px-2 py-3 text-xs font-semibold text-white hover:border-red-300/40">↑ Upload</button></div><input ref={highlightFileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm" multiple onChange={e=>{const picked=Array.from(e.target.files||[]);setHighlightFiles(current=>[...current,...picked].slice(0,20));setNotice(picked.length+highlightFiles.length>20?"A highlight can contain up to 20 story items.":"");e.currentTarget.value="";}} className="hidden"/>
          {highlightFiles.length>0&&<div className="mt-3"><div className="mb-2 flex items-center justify-between"><p className="text-xs text-zinc-400">{highlightFiles.length} item(s) selected</p><button type="button" onClick={()=>setHighlightFiles([])} className="text-xs text-red-200">Clear selection</button></div><div className="flex gap-2 overflow-x-auto pb-1">{highlightFiles.map((item,index)=><div key={item.name+item.size+index} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black">{item.type.startsWith("video/")?<video src={highlightPreviewUrls[index]} muted playsInline className="h-full w-full object-cover"/>:<img src={highlightPreviewUrls[index]} alt="" className="h-full w-full object-cover"/>}<span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[8px] text-white">{item.type.startsWith("video/")?"VIDEO":"PHOTO"}</span></div>)}</div></div>}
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
