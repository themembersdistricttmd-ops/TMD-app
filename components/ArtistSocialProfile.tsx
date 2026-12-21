"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";

type Post = { id:string; status?:"published"|"archived"; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; location_name:string|null; location_address:string|null; location_latitude:number|null; location_longitude:number|null; created_at:string; like_count:number; comment_count:number; liked:boolean };
type PostLocation = { name:string; address:string; latitude:number; longitude:number };
type Comment = { id:string; body:string; created_at:string; display_name:string };
type HighlightItem = { id:string; media_url:string; media_type:"image"|"video"; sort_order:number; created_at:string };
type Highlight = { id:string; title:string; cover_url:string|null; sort_order:number; items:HighlightItem[] };
type StoryItem = HighlightItem & { expires_at:string; storage_path:string };
type Props = { artistId:string; artistUserId:string|null; artistName:string; artistUsername:string; artistBio:string; avatarUrl:string|null; posts:Post[]; currentUserId:string|null; isOwnerArtist:boolean; followerCount:number; followingCount:number; postCount:number; initiallyFollowing:boolean; highlights:Highlight[]; stories:StoryItem[]; onEditProfile?:()=>void };

export default function ArtistSocialProfile({artistId,artistUserId,artistName,artistUsername,artistBio,avatarUrl,posts:initialPosts,currentUserId,isOwnerArtist,followerCount:initialFollowers,followingCount,postCount:initialPostCount,initiallyFollowing,highlights:initialHighlights,stories:initialStories,onEditProfile}:Props) {
  const db=useMemo(()=>createClient(),[]);
  const [posts,setPosts]=useState(initialPosts);
  const [highlights,setHighlights]=useState(initialHighlights);
  const [activeStories,setActiveStories]=useState(initialStories);
  const [showHighlightCreator,setShowHighlightCreator]=useState(false);
  const [highlightMode,setHighlightMode]=useState<"highlight"|"story">("highlight");
  const [highlightTitle,setHighlightTitle]=useState("");
  const [highlightFiles,setHighlightFiles]=useState<File[]>([]);
  const [savingHighlight,setSavingHighlight]=useState(false);
  const [activeHighlight,setActiveHighlight]=useState<Highlight|null>(null);
  const [activeStoryIndex,setActiveStoryIndex]=useState(0);
  const highlightFileRef=useRef<HTMLInputElement|null>(null);
  const storyPickerRef=useRef<HTMLInputElement|null>(null);
  const highlightCameraPhotoRef=useRef<HTMLInputElement|null>(null);
  const highlightCameraVideoRef=useRef<HTMLInputElement|null>(null);
  const [followers,setFollowers]=useState(initialFollowers);
  const [postCount,setPostCount]=useState(initialPostCount);
  const [following,setFollowing]=useState(initiallyFollowing);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [videoLoadErrors,setVideoLoadErrors]=useState<Record<string,boolean>>({});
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
  const [activeTab,setActiveTab]=useState<"posts"|"videos"|"archived">("posts");
  const [activePost,setActivePost]=useState<Post|null>(null);
  const [postOptionsOpen,setPostOptionsOpen]=useState(false);
  const [openComments,setOpenComments]=useState<string|null>(null);
  const [comments,setComments]=useState<Record<string,Comment[]>>({});
  const [commentDraft,setCommentDraft]=useState("");
  const fileRef=useRef<HTMLInputElement|null>(null);
  const postCameraPhotoRef=useRef<HTMLInputElement|null>(null);
  const postCameraVideoRef=useRef<HTMLInputElement|null>(null);
  const cameraVideoRef=useRef<HTMLVideoElement|null>(null);
  const mediaRecorderRef=useRef<MediaRecorder|null>(null);
  const recordedChunksRef=useRef<Blob[]>([]);
  const [cameraOpen,setCameraOpen]=useState(false);
  const [cameraStream,setCameraStream]=useState<MediaStream|null>(null);
  const [cameraFacing,setCameraFacing]=useState<"environment"|"user">("environment");
  const [cameraTarget,setCameraTarget]=useState<"post"|"highlight">("post");
  const [cameraMode,setCameraMode]=useState<"photo"|"video">("photo");
  const [isRecording,setIsRecording]=useState(false);
  const [cameraError,setCameraError]=useState("");

  useEffect(()=>{if(!file){setFilePreview(null);return;}const url=URL.createObjectURL(file);setFilePreview(url);return ()=>URL.revokeObjectURL(url);},[file]);
  useEffect(()=>{const urls=highlightFiles.map(item=>URL.createObjectURL(item));setHighlightPreviews(urls);return ()=>urls.forEach(url=>URL.revokeObjectURL(url));},[highlightFiles]);
  useEffect(()=>{const timer=window.setInterval(()=>setActiveStories(current=>current.filter(story=>new Date(story.expires_at).getTime()>Date.now())),30000);return ()=>window.clearInterval(timer);},[]);
  useEffect(()=>{if(!activeHighlight||activeHighlight.id!=="active-stories")return;const item=activeHighlight.items[activeStoryIndex];if(!item||item.media_type==="video")return;const timer=window.setTimeout(()=>{if(activeStoryIndex>=activeHighlight.items.length-1)setActiveHighlight(null);else setActiveStoryIndex(index=>index+1);},5000);return ()=>window.clearTimeout(timer);},[activeHighlight,activeStoryIndex]);

  useEffect(()=>{
    if(typeof IntersectionObserver==="undefined")return;
    const videos=Array.from(document.querySelectorAll<HTMLVideoElement>("[data-tmd-autoplay-video]"));
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        const video=entry.target as HTMLVideoElement;
        if(entry.isIntersecting&&entry.intersectionRatio>=0.6){
          video.muted=true;
          video.play().catch(()=>{});
        }else{
          video.pause();
        }
      });
    },{threshold:[0,0.6,1]});
    videos.forEach(video=>observer.observe(video));
    return ()=>observer.disconnect();
  },[posts,activeTab]);


  useEffect(()=>{
    if(cameraStream&&cameraVideoRef.current){
      cameraVideoRef.current.srcObject=cameraStream;
      cameraVideoRef.current.play().catch(()=>{});
    }
    return ()=>{cameraStream?.getTracks().forEach(track=>track.stop());};
  },[cameraStream]);

  async function openCamera(facing: "environment"|"user"=cameraFacing,target: "post"|"highlight"=cameraTarget,mode: "photo"|"video"=cameraMode){
    setCameraError("");
    setCameraTarget(target);setCameraMode(mode);
    if(!navigator.mediaDevices?.getUserMedia){setCameraOpen(true);setCameraError("Live camera access isn't available in this browser. Use Gallery instead.");return;}
    try{
      cameraStream?.getTracks().forEach(track=>track.stop());
      setCameraStream(null);
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing}},audio:true});
      setCameraFacing(facing);
      setCameraStream(stream);
      setCameraOpen(true);
    }catch(error){
      setCameraOpen(true);
      setCameraError(error instanceof Error?error.message:"Camera permission was denied or the camera is unavailable.");
    }
  }

  function closeCamera(){
    if(mediaRecorderRef.current?.state==="recording"){
      mediaRecorderRef.current.onstop=null;
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setCameraOpen(false);
    setCameraStream(null);
  }

  function capturePhoto(){
    const video=cameraVideoRef.current;
    if(!video||!video.videoWidth||!video.videoHeight){setCameraError("The camera is still starting. Try again in a moment.");return;}
    const canvas=document.createElement("canvas");
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const context=canvas.getContext("2d");
    if(!context){setCameraError("This device couldn't capture the photo.");return;}
    if(cameraFacing==="user"){context.translate(canvas.width,0);context.scale(-1,1);}
    context.drawImage(video,0,0,canvas.width,canvas.height);
    canvas.toBlob(blob=>{
      if(!blob){setCameraError("The photo couldn't be captured. Try again.");return;}
      const captured=new File([blob],"tmd-camera-"+Date.now()+".jpg",{type:"image/jpeg"});
      if(cameraTarget==="highlight")appendHighlightFile(captured);else setFile(captured);
      closeCamera();
    },"image/jpeg",0.94);
  }

  function toggleRecording(){
    if(isRecording){
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if(!cameraStream||typeof MediaRecorder==="undefined"){setCameraError("Video recording isn't supported in this browser. Choose a video from Gallery.");return;}
    try{
      recordedChunksRef.current=[];
      const recorder=new MediaRecorder(cameraStream);
      mediaRecorderRef.current=recorder;
      recorder.ondataavailable=event=>{if(event.data.size)recordedChunksRef.current.push(event.data);};
      recorder.onstop=()=>{
        const blob=new Blob(recordedChunksRef.current,{type:recorder.mimeType||"video/webm"});
        if(blob.size){
          const extension=blob.type.includes("mp4")?"mp4":"webm";
          const captured=new File([blob],"tmd-camera-"+Date.now()+"."+extension,{type:blob.type});
          if(cameraTarget==="highlight")appendHighlightFile(captured);else setFile(captured);
          closeCamera();
        }
      };
      recorder.start();
      setIsRecording(true);
    }catch(error){setCameraError(error instanceof Error?error.message:"Video recording couldn't start.");}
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

  async function addActiveStoryToHighlight(story:StoryItem){
    try{
      const response=await fetch(story.media_url);
      if(!response.ok)throw new Error("That story media couldn't be loaded.");
      const blob=await response.blob();
      const ext=story.media_type==="video"?"mp4":"jpg";
      const mediaFile=new File([blob],"saved-story-"+story.id+"."+ext,{type:blob.type||(story.media_type==="video"?"video/mp4":"image/jpeg")});
      setHighlightFiles(current=>current.length>=20?current:[...current,mediaFile]);
      setNotice("Story added to your Highlight draft.");
    }catch(error){setNotice(error instanceof Error?error.message:"Couldn't add that story to the Highlight.");}
  }

  async function createStory(){
    if(!db||!currentUserId||!isOwnerArtist||savingHighlight)return;
    if(!highlightFiles.length){setNotice("Choose at least one photo or video for your story.");return;}
    if(highlightFiles.length>20){setNotice("A story can contain up to 20 media items.");return;}
    setSavingHighlight(true);setNotice("");
    const uploaded:string[]=[];
    try{
      const rows=[];
      for(const item of highlightFiles){
        const isVideo=item.type.startsWith("video/");
        if(!["image/jpeg","image/png","image/webp","image/gif","image/heic","image/heif","video/mp4","video/quicktime","video/webm"].includes(item.type))throw new Error("Use JPG, PNG, WebP, GIF, MP4, MOV, or WebM files.");
        if(item.size>100*1024*1024)throw new Error("Each story item must be 100 MB or smaller.");
        const ext=item.name.split(".").pop()?.toLowerCase()||(isVideo?"mp4":"jpg");
        const storyId=crypto.randomUUID();
        const path=currentUserId+"/"+artistId+"/"+storyId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await db.storage.from("tmd-artist-stories").upload(path,item,{upsert:false,contentType:item.type});
        if(uploadError)throw uploadError;
        uploaded.push(path);
        const mediaUrl=db.storage.from("tmd-artist-stories").getPublicUrl(path).data.publicUrl;
        rows.push({id:storyId,artist_id:artistId,user_id:currentUserId,media_url:mediaUrl,media_type:isVideo?"video":"image",storage_path:path});
      }
      const {data:saved,error}=await db.from("artist_stories").insert(rows).select("id,media_url,media_type,storage_path,created_at,expires_at");
      if(error)throw error;
      setActiveStories(current=>[...current,...(saved||[]).map((item,index)=>({...item,sort_order:index}))]);
      setHighlightFiles([]);setHighlightTitle("");setShowHighlightCreator(false);
      if(highlightFileRef.current)highlightFileRef.current.value="";
      setNotice("Your story is live for 24 hours.");
    }catch(error){
      if(uploaded.length)await db.storage.from("tmd-artist-stories").remove(uploaded);
      setNotice(error instanceof Error?error.message:"Your story couldn't be shared. Please try again.");
    }finally{setSavingHighlight(false);}
  }

  async function createHighlight(){
    if(highlightMode==="story"){await createStory();return;}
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

  async function deleteStory(story:StoryItem){
    if(!db||!currentUserId||!isOwnerArtist)return;
    if(!window.confirm("Delete this Story?"))return;
    const {error}=await db.from("artist_stories").delete().eq("id",story.id).eq("user_id",currentUserId);
    if(error){setNotice("That Story couldn't be deleted.");return;}
    if(story.storage_path)await db.storage.from("tmd-artist-stories").remove([story.storage_path]);
    const remaining=activeStories.filter(item=>item.id!==story.id);
    setActiveStories(remaining);
    if(remaining.length)setActiveHighlight({id:"active-stories",title:artistName,cover_url:null,sort_order:0,items:remaining});
    else setActiveHighlight(null);
    setActiveStoryIndex(0);
    setNotice("Story deleted.");
  }

  async function renameHighlight(highlight:Highlight){
    if(!db||!isOwnerArtist)return;
    const title=window.prompt("Name this Highlight",highlight.title)?.trim();
    if(!title||title===highlight.title)return;
    if(title.length>32){setNotice("Highlight names can be up to 32 characters.");return;}
    const {error}=await db.from("artist_story_highlights").update({title}).eq("id",highlight.id).eq("user_id",currentUserId);
    if(error){setNotice("That Highlight couldn't be renamed.");return;}
    const updated={...highlight,title};
    setHighlights(current=>current.map(item=>item.id===highlight.id?updated:item));
    setActiveHighlight(updated);
    setNotice("Highlight renamed.");
  }

  async function moveHighlight(highlight:Highlight,direction:number){
    if(!db||!isOwnerArtist)return;
    const ordered=[...highlights].sort((a,b)=>a.sort_order-b.sort_order);
    const index=ordered.findIndex(item=>item.id===highlight.id),next=index+direction;
    if(index<0||next<0||next>=ordered.length)return;
    [ordered[index],ordered[next]]=[ordered[next],ordered[index]];
    const updates=ordered.map((item,sort_order)=>db.from("artist_story_highlights").update({sort_order}).eq("id",item.id).eq("user_id",currentUserId));
    const results=await Promise.all(updates);
    if(results.some(result=>result.error)){setNotice("Highlight order couldn't be saved.");return;}
    const sorted=ordered.map((item,sort_order)=>({...item,sort_order}));
    setHighlights(sorted);
    setActiveHighlight(sorted.find(item=>item.id===highlight.id)||null);
    setNotice("Highlight order updated.");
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
        const ext=submittedFile.name.split(".").pop()?.toLowerCase()||"";
        const inferredVideoType=ext==="mov"?"video/quicktime":ext==="webm"?"video/webm":ext==="mp4"||ext==="m4v"?"video/mp4":"";
        const inferredImageType=ext==="png"?"image/png":ext==="webp"?"image/webp":ext==="gif"?"image/gif":ext==="jpeg"||ext==="jpg"?"image/jpeg":"";
        const contentType=submittedFile.type.startsWith("video/")||submittedFile.type.startsWith("image/")?submittedFile.type:(inferredVideoType||inferredImageType);
        const isVideo=contentType.startsWith("video/");
        if(!contentType)throw new Error("This file format isn't supported. Choose an MP4, MOV, WebM, JPG, PNG, WebP, or GIF.");
        if(submittedFile.size>(isVideo?100:15)*1024*1024)throw new Error(isVideo?"Videos must be 100 MB or smaller.":"Images must be 15 MB or smaller.");
        const fileExtension=ext||(isVideo?"mp4":"jpg");
        uploadedPath=currentUserId+"/"+crypto.randomUUID()+"."+fileExtension;
        const {data:uploadedFile,error:uploadError}=await db.storage.from("tmd-artist-posts").upload(uploadedPath,submittedFile,{upsert:false,contentType,cacheControl:"31536000"});
        if(uploadError)throw uploadError;
        if(!uploadedFile?.path)throw new Error("The video upload couldn't be confirmed. Please try again.");
        mediaUrl=db.storage.from("tmd-artist-posts").getPublicUrl(uploadedPath).data.publicUrl;
        if(!mediaUrl)throw new Error("The uploaded media URL couldn't be created.");
        mediaType=isVideo?"video":"image";
      }
      const {data,error}=await db.from("posts").insert({author_id:currentUserId,body:submittedBody||null,media_url:mediaUrl,media_type:mediaType,location_name:selectedLocation?.name||null,location_address:selectedLocation?.address||null,location_latitude:selectedLocation?.latitude??null,location_longitude:selectedLocation?.longitude??null,status:"published"}).select("id,author_id,body,media_url,media_type,location_name,location_address,location_latitude,location_longitude,created_at").single();
      if(error)throw error;
      setPosts(current=>current.map(post=>post.id===pendingId?{...data,like_count:0,comment_count:0,liked:false}:post));
      setPostCount(v=>v+1);setBody("");setFile(null);setLocationQuery("");setLocationResults([]);setSelectedLocation(null);if(fileRef.current)fileRef.current.value="";
      setNotice("Your post is live on your page and in the District feed.");
    }catch(e){
      setPosts(current=>current.filter(post=>post.id!==pendingId));
      // Keep the uploaded object when the post request has an ambiguous outcome.
      // The database may have committed the post even if the client lost its response;
      // deleting the media here can leave a published post pointing to a missing file.
      if(uploadedPath){
        setNotice("We couldn't confirm whether your post finished publishing. Your uploaded media was kept safe. Refresh your profile before trying again so you don't create a duplicate post.");
      }else{
        setNotice(e instanceof Error?e.message:"Your post couldn't be published. Please try again.");
      }
    }finally{
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      setPublishing(false);
    }
  }

  async function updatePostStatus(post:Post,status:"published"|"archived"){
    if(!db||!isOwnerArtist||post.author_id!==currentUserId||post.id.startsWith("pending-"))return;
    const {error}=await db.from("posts").update({status}).eq("id",post.id).eq("author_id",currentUserId);
    if(error){setNotice(status==="archived"?"That post couldn't be archived.":"That post couldn't be restored.");return;}
    setPosts(current=>current.map(item=>item.id===post.id?{...item,status}:item));
    setActivePost(current=>current?.id===post.id?{...current,status}:current);
    setNotice(status==="archived"?"Post archived. Find it in Archived on your profile.":"Post restored to your page.");
  }

  async function deletePost(post:Post){
    if(!db||!isOwnerArtist||post.author_id!==currentUserId||post.id.startsWith("pending-"))return;
    if(!window.confirm("Permanently delete this post? This cannot be undone."))return;
    const {error}=await db.from("posts").delete().eq("id",post.id).eq("author_id",currentUserId);
    if(error){setNotice("That post couldn't be deleted.");return;}
    if(post.media_url){
      try{
        const path=decodeURIComponent(new URL(post.media_url).pathname.split("/object/public/tmd-artist-posts/")[1]||"");
        if(path)await db.storage.from("tmd-artist-posts").remove([path]);
      }catch{/* The post deletion remains successful if media cleanup needs attention. */}
    }
    setPosts(current=>current.filter(item=>item.id!==post.id));
    if(post.status!=="archived")setPostCount(value=>Math.max(0,value-1));
    setActivePost(current=>current?.id===post.id?null:current);
    setNotice("Post permanently deleted.");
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
        <div className="flex items-center gap-4 sm:gap-12"><div className="flex w-[30%] shrink-0 justify-center sm:w-1/3"><button type="button" onClick={()=>{if(activeStories.length){setActiveStoryIndex(0);setActiveHighlight({id:"active-stories",title:artistName,cover_url:null,sort_order:0,items:activeStories});}}} aria-label={activeStories.length?"Watch "+artistName+" story":"No active story"} className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"><span className={"block rounded-full p-[3px] "+(activeStories.length?"bg-gradient-to-tr from-red-600 via-red-500 to-red-300":"bg-transparent")}>{avatarUrl?<img src={avatarUrl} alt={artistName} className="h-24 w-24 rounded-full border-2 border-[#080808] object-cover sm:h-36 sm:w-36"/>:<span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#080808] bg-zinc-800 text-3xl font-black sm:h-36 sm:w-36 sm:text-4xl">{artistName.slice(0,1)}</span>}</span></button></div>
          <div className="min-w-0 flex-1"><div className="min-w-0"><div className="flex min-w-0 items-center gap-2"><h1 className="truncate text-lg font-normal leading-tight sm:text-2xl">{artistName}</h1><VerifiedBadge className="h-5 w-5" label="Verified TMD artist" /></div><p className="mt-1 truncate text-xs text-zinc-400">@{artistUsername}</p></div>
            <div className="mt-4 grid grid-cols-3 gap-1 text-center text-xs sm:mt-6 sm:text-sm"><p><strong className="block text-sm sm:text-base">{postCount.toLocaleString()}</strong><span className="text-zinc-400">posts</span></p><p><strong className="block text-sm sm:text-base">{followers.toLocaleString()}</strong><span className="text-zinc-400">followers</span></p><p><strong className="block text-sm sm:text-base">{followingCount.toLocaleString()}</strong><span className="text-zinc-400">following</span></p></div>
          </div></div>
        <div className="mt-4"><p className="text-sm font-semibold text-white">{artistName}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p></div>
        <div className="mt-4 grid grid-cols-2 gap-2">{isOwnerArtist?<>{onEditProfile?<button type="button" onClick={onEditProfile} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</button>:<a href="/profile" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Edit profile</a>}<a href="/artist/studio" className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-center text-xs font-bold text-white">Artist Studio</a></>:<><button onClick={toggleFollow} disabled={busy||!artistUserId} className={"rounded-lg px-3 py-2.5 text-xs font-bold "+(following?"border border-white/20 bg-white/[0.06] text-white":"bg-red-400 text-black")}>{busy?"Saving…":following?"Following":"Follow"}</button><button onClick={()=>{const url=window.location.href;if(navigator.share){navigator.share({title:artistName+" | The Members District",url}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(url).then(()=>setNotice("Profile link copied."));}}} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-bold text-white">Share profile</button></>}</div>
        {isOwnerArtist&&<div className="absolute right-0 top-0 z-30"><button type="button" onClick={()=>{setHighlightMode("story");setHighlightTitle("");setHighlightFiles([]);storyPickerRef.current?.click();}} aria-label="Add story" className="flex h-10 w-10 items-center justify-center rounded-full border border-red-300/40 bg-[#151515] text-2xl font-light leading-none text-white shadow-lg hover:bg-red-400/10">+</button></div>}
      </header>

      <input ref={storyPickerRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={event=>{const picked=Array.from(event.target.files||[]).slice(0,20);if(picked.length){setHighlightFiles(picked);setShowHighlightCreator(true);}event.currentTarget.value="";}}/>

      {notice&&<p role="status" className="mt-4 rounded-lg border border-red-300/20 bg-red-300/5 px-4 py-3 text-xs text-red-100">{notice}</p>}

      {cameraOpen&&<div className="fixed inset-0 z-[100010] flex h-[100dvh] flex-col overflow-hidden bg-black text-white" role="dialog" aria-modal="true" aria-label="TMD camera">
        <div className="absolute inset-0">
          <video ref={cameraVideoRef} autoPlay muted playsInline className={"h-full w-full object-cover "+(cameraFacing==="user"?"scale-x-[-1]":"")}/>
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/75 to-transparent"/>
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/40 to-transparent"/>
        </div>
        <div className="relative z-10 flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+14px)]">
          <button type="button" onClick={closeCamera} aria-label="Close camera" className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-3xl font-light">×</button>
          <span className="text-xs font-black tracking-[.28em]">TMD CAMERA</span>
          <button type="button" onClick={()=>openCamera(cameraFacing==="environment"?"user":"environment")} aria-label="Flip camera" className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-xl">↻</button>
        </div>
        <div className="relative z-10 ml-auto mt-8 flex flex-col gap-5 pr-5">
          <span className="rounded-full bg-black/35 px-3 py-2 text-[10px] font-bold tracking-wider">LIVE</span>
        </div>
        {cameraError&&<div className="absolute left-5 right-5 top-1/2 z-20 -translate-y-1/2 rounded-xl border border-white/15 bg-black/85 p-4 text-center text-sm text-white">{cameraError}<button type="button" onClick={()=>{setCameraError("");openCamera(cameraFacing);}} className="mt-3 block w-full rounded-lg bg-white/10 py-2 text-xs font-bold">Try again</button></div>}
        <div className="relative z-10 mt-auto pb-[calc(env(safe-area-inset-bottom)+24px)]">
          <div className="mb-7 flex items-center justify-center gap-8 text-xs font-bold tracking-[.18em]">
            <button type="button" onClick={()=>setCameraMode("photo")} className={cameraMode==="photo"?"text-red-300":"text-white/60"}>PHOTO</button>
            <button type="button" onClick={()=>setCameraMode("video")} className={cameraMode==="video"?"text-red-300":"text-white/60"}>VIDEO</button>
          </div>
          <div className="flex items-center justify-around px-8">
            <button type="button" onClick={()=>{closeCamera();(cameraTarget==="highlight"?highlightFileRef.current:fileRef.current)?.click();}} className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-white/70 bg-black/40 text-xl" aria-label="Open gallery">▧</button>
            <button type="button" onClick={cameraMode==="photo"?capturePhoto:toggleRecording} aria-label={cameraMode==="photo"?"Take photo":isRecording?"Stop recording":"Start recording"} className={"flex h-[76px] w-[76px] items-center justify-center rounded-full border-[5px] border-white bg-transparent shadow-[0_0_0_3px_rgba(0,0,0,.35)]"}>
              <span className={"block rounded-full "+(cameraMode==="video"&&isRecording?"h-7 w-7 rounded-md bg-red-500":"h-[58px] w-[58px] bg-white")}/>
            </button>
            <button type="button" onClick={()=>openCamera(cameraFacing==="environment"?"user":"environment")} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/40 text-xl" aria-label="Switch camera">⟳</button>
          </div>
          <p className="mt-5 text-center text-[10px] font-semibold tracking-wider text-white/70">{isRecording?"RECORDING · TAP TO STOP":cameraMode==="photo"?"TAP TO CAPTURE":"TAP TO RECORD"}</p>
        </div>
      </div>}
      {showPostComposer&&isOwnerArtist&&<div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><section role="dialog" aria-modal="true" aria-label="Create a District post" className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#080808]"><div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>setShowPostComposer(false)} className="text-sm text-zinc-300">Cancel</button><h2 className="text-sm font-bold tracking-wide">NEW POST</h2><button type="button" onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-full bg-red-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{publishing?"Posting…":"Share"}</button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"><div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover"/>:<div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<div><p className="text-sm font-bold">{artistName}</p><p className="text-[11px] text-zinc-500">Sharing with The Members District</p></div></div><div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#111]"><div className="flex aspect-[4/5] max-h-[48vh] items-center justify-center bg-black">{filePreview&&file?.type.startsWith("image/")?<img src={filePreview} alt="Selected post preview" className="h-full w-full object-contain"/>:filePreview&&file?.type.startsWith("video/")?<video src={filePreview} controls playsInline className="h-full w-full object-contain"/>:<div className="px-8 text-center"><div className="text-4xl text-zinc-600">＋</div><p className="mt-3 text-sm font-semibold text-zinc-300">Add a photo or video</p><p className="mt-1 text-xs text-zinc-600">Choose from your gallery or open your camera</p></div>}</div><div className="grid grid-cols-2 border-t border-white/10"><button type="button" onClick={()=>openCamera("environment")} className="flex items-center justify-center gap-2 border-r border-white/10 py-4 text-xs font-semibold text-white">◎ Camera</button><button type="button" onClick={()=>fileRef.current?.click()} className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-white">▧ Gallery</button></div><input ref={postCameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/><input ref={postCameraVideoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/><input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value="";}}/></div>{file&&<div className="mt-2 flex items-center justify-between rounded-lg bg-white/[.04] px-3 py-2"><p className="min-w-0 truncate text-xs text-zinc-300">{file.name}</p><button type="button" onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="ml-3 text-xs font-semibold text-red-200">Remove</button></div>}<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="Write a caption…" className="mt-4 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-[#111] p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><div className="mt-4 rounded-xl border border-white/10 bg-[#111] p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-zinc-300">⌖ Add location</span>{selectedLocation&&<button type="button" onClick={()=>{setSelectedLocation(null);setLocationQuery("");}} className="text-xs text-red-200">Remove</button>}</div>{selectedLocation?<div className="text-sm text-white"><span className="font-semibold">{selectedLocation.name}</span>{selectedLocation.address&&<p className="mt-1 text-xs text-zinc-500">{selectedLocation.address}</p>}</div>:<><div className="flex gap-2"><input value={locationQuery} onChange={e=>{setLocationQuery(e.target.value);setLocationResults([]);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();searchLocations();}}} placeholder="Search a venue, city, or address" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-2 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/><button type="button" onClick={searchLocations} disabled={searchingLocations||!locationQuery.trim()} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{searchingLocations?"Searching…":"Search"}</button></div>{locationResults.length>0&&<div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[#111]">{locationResults.map((place,index)=><button type="button" key={place.name+place.latitude+place.longitude+index} onClick={()=>{setSelectedLocation(place);setLocationQuery(place.name);setLocationResults([]);}} className="block w-full border-b border-white/5 px-3 py-2 text-left last:border-0 hover:bg-white/5"><span className="block text-xs font-semibold text-white">{place.name}</span>{place.address&&<span className="mt-0.5 block text-[10px] text-zinc-500">{place.address}</span>}</button>)}</div>}</>}</div></div><div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="min-h-12 w-full rounded-xl bg-red-400 px-5 py-3 text-sm font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div></section></div>}

      <section className="mt-7 border-b border-white/10 pb-7">
        <div className="flex items-start gap-5 overflow-x-auto pb-2">

          {isOwnerArtist&&<button type="button" onClick={()=>{setHighlightMode("highlight");setHighlightTitle("");setHighlightFiles([]);setShowHighlightCreator(true);}} className="flex w-[76px] shrink-0 flex-col items-center gap-2 text-[11px] text-zinc-300"><span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-white/30 text-2xl text-white">+</span><span>New</span></button>}
          {highlights.map(highlight=><button type="button" key={highlight.id} onClick={()=>openHighlight(highlight)} className="flex w-[76px] shrink-0 flex-col items-center gap-2 text-[11px] text-zinc-300">
            <span className="h-[68px] w-[68px] overflow-hidden rounded-full border-2 border-red-300/80 p-[3px]"><span className="block h-full w-full overflow-hidden rounded-full bg-[#171717]">{highlight.cover_url?<img src={highlight.cover_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xl">✦</span>}</span></span>
            <span className="max-w-full truncate">{highlight.title}</span>
          </button>)}
        </div>
      </section>

      {showHighlightCreator&&<div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><section role="dialog" aria-modal="true" aria-labelledby="highlight-create-title" className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#080808]"><div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4"><button type="button" onClick={()=>setShowHighlightCreator(false)} className="text-sm text-zinc-300">Cancel</button><h2 id="highlight-create-title" className="text-sm font-bold tracking-wide">{highlightMode==="story"?"NEW STORY":"NEW HIGHLIGHT"}</h2><button type="button" onClick={createHighlight} disabled={savingHighlight||!highlightFiles.length||(highlightMode==="highlight"&&!highlightTitle.trim())} className="rounded-full bg-red-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">{savingHighlight?"Saving…":highlightMode==="story"?"Share":"Save"}</button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"><p className="text-xs text-zinc-400">{highlightMode==="story"?"Choose photos or videos for your story. Your story appears on your profile for 24 hours. Save lasting moments as Highlights.":"Build a highlight from up to 20 photos or videos."}</p>{highlightMode==="highlight"&&<input value={highlightTitle} onChange={e=>setHighlightTitle(e.target.value)} maxLength={32} placeholder="Highlight name" className="mt-4 w-full rounded-xl border border-white/10 bg-[#111] px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>}<div className="mt-4 grid grid-cols-3 gap-2"><button type="button" onClick={()=>highlightFileRef.current?.click()} className="rounded-xl border border-red-300/30 bg-red-400/10 px-2 py-4 text-xs font-semibold text-white">▧ Recents / Gallery</button><button type="button" onClick={()=>openCamera("environment","highlight","photo")} className="rounded-xl border border-white/15 bg-[#111] px-2 py-4 text-xs font-semibold text-white">◎ Camera</button><button type="button" onClick={()=>openCamera("environment","highlight","video")} className="rounded-xl border border-white/15 bg-[#111] px-2 py-4 text-xs font-semibold text-white">◉ Video</button></div><input ref={highlightCameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const picked=e.target.files?.[0];if(picked)appendHighlightFile(picked);e.currentTarget.value="";}}/><input ref={highlightCameraVideoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={e=>{const picked=e.target.files?.[0];if(picked)appendHighlightFile(picked);e.currentTarget.value="";}}/><div>{highlightMode==="highlight"&&activeStories.length>0&&<div className="mt-5"><p className="mb-2 text-xs font-semibold text-white">Add from your active Stories</p><div className="flex gap-2 overflow-x-auto pb-2">{activeStories.map(story=><button key={story.id} type="button" onClick={()=>addActiveStoryToHighlight(story)} className="w-20 shrink-0 rounded-lg border border-white/10 bg-[#111] p-2 text-[10px] text-zinc-200"><span className="block truncate">{story.media_type==="video"?"Video":"Photo"}</span><span className="mt-1 block text-red-200">+ Add</span></button>)}</div></div>}</div><input ref={highlightFileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm" multiple onChange={e=>{const picked=Array.from(e.target.files||[]);setHighlightFiles(current=>[...current,...picked].slice(0,20));setNotice(picked.length+highlightFiles.length>20?"A highlight can contain up to 20 story items.":"");e.currentTarget.value="";}} className="hidden"/>{highlightFiles.length>0&&<><div className="mt-5 flex items-center justify-between"><p className="text-xs font-semibold text-white">{highlightFiles.length} selected</p><button type="button" onClick={()=>setHighlightFiles([])} className="text-xs text-red-200">Clear all</button></div><div className="mt-3 grid grid-cols-3 gap-2">{highlightFiles.map((item,index)=><div key={index} className="relative aspect-square overflow-hidden rounded-lg border border-white/10 bg-[#111]">{highlightPreviews[index]&&item.type.startsWith("image/")?<img src={highlightPreviews[index]} alt={item.name} className="h-full w-full object-cover"/>:highlightPreviews[index]&&item.type.startsWith("video/")?<video src={highlightPreviews[index]} className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-zinc-400">{item.name}</div>}<button type="button" onClick={()=>setHighlightFiles(current=>current.filter((_,i)=>i!==index))} aria-label={"Remove "+item.name} className="absolute right-1 top-1 rounded-full bg-black/80 px-2 py-1 text-xs text-white">×</button></div>)}</div></>}</div><div className="shrink-0 border-t border-white/10 bg-[#080808] p-4"><button type="button" onClick={createHighlight} disabled={savingHighlight||!highlightFiles.length||(highlightMode==="highlight"&&!highlightTitle.trim())} className="min-h-12 w-full rounded-xl bg-red-400 px-5 py-3 text-sm font-black text-black disabled:opacity-40">{savingHighlight?"Saving…":highlightMode==="story"?"Share story":"Create highlight"}</button></div></section></div>}

      {activeHighlight&&activeHighlight.items.length>0&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-3 sm:p-6">
        <section className="relative flex h-[min(82vh,760px)] w-full max-w-md flex-col overflow-hidden rounded-xl bg-[#101010]">
          <div className="absolute left-0 right-0 top-0 z-20 flex gap-1 p-3">{activeHighlight.items.map((item,index)=><span key={item.id} className="h-[2px] flex-1 rounded-full bg-white/30"><span className={"block h-full rounded-full "+(index<=activeStoryIndex?"bg-white":"bg-transparent")}/></span>)}</div>
          <div className="absolute left-0 right-0 top-5 z-20 flex items-center justify-between p-4 pt-3"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black text-xs font-bold">{artistName.slice(0,1)}</span><strong className="text-sm drop-shadow">{activeHighlight.title}</strong></div><div className="flex items-center gap-4"><span className="text-[10px] text-white/70">{activeStoryIndex+1}/{activeHighlight.items.length}</span>{isOwnerArtist&&activeHighlight.id==="active-stories"&&<button type="button" onClick={()=>deleteStory(activeHighlight.items[activeStoryIndex] as StoryItem)} className="text-xs text-red-200">Delete</button>}{isOwnerArtist&&activeHighlight.id!=="active-stories"&&<><button type="button" onClick={()=>renameHighlight(activeHighlight)} className="text-xs text-white/80">Rename</button><button type="button" onClick={()=>moveHighlight(activeHighlight,-1)} className="text-xs text-white/80">←</button><button type="button" onClick={()=>moveHighlight(activeHighlight,1)} className="text-xs text-white/80">→</button><button type="button" onClick={()=>deleteHighlight(activeHighlight)} className="text-xs text-white/80">Delete</button></>}<button type="button" onClick={()=>setActiveHighlight(null)} className="text-2xl leading-none" aria-label="Close story">×</button></div></div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">{activeHighlight.items[activeStoryIndex].media_type==="video"?<video key={activeHighlight.items[activeStoryIndex].id} src={activeHighlight.items[activeStoryIndex].media_url} controls autoPlay playsInline onEnded={()=>activeStoryIndex===activeHighlight.items.length-1?setActiveHighlight(null):moveStory(1)} className="h-full w-full object-contain"/>:<img src={activeHighlight.items[activeStoryIndex].media_url} alt={activeHighlight.title} className="h-full w-full object-contain"/>}
            <button type="button" onClick={()=>moveStory(-1)} disabled={activeStoryIndex===0} className="absolute inset-y-16 left-0 w-1/3 disabled:cursor-default" aria-label="Previous story"/>
            <button type="button" onClick={()=>activeStoryIndex===activeHighlight.items.length-1?setActiveHighlight(null):moveStory(1)} className="absolute inset-y-16 right-0 w-1/3" aria-label="Next story"/>
          </div>
        </section>
      </div>}

      <div className={"mt-5 grid border-y border-white/10 "+(isOwnerArtist?"grid-cols-3":"grid-cols-2")}><button type="button" onClick={()=>setActiveTab("posts")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="posts"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="posts"}>▦ POSTS</button><button type="button" onClick={()=>setActiveTab("videos")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="videos"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="videos"}>▷ VIDEOS</button>{isOwnerArtist&&<button type="button" onClick={()=>setActiveTab("archived")} className={"flex items-center justify-center gap-2 border-t-2 py-3 text-[10px] font-black tracking-[.18em] "+(activeTab==="archived"?"border-red-300 text-white":"border-transparent text-zinc-500")} aria-pressed={activeTab==="archived"}>▣ ARCHIVED</button>}</div>
      {(()=>{const visiblePosts=activeTab==="archived"?posts.filter(post=>post.status==="archived"):activeTab==="videos"?posts.filter(post=>post.status!=="archived"&&post.media_type==="video"):posts.filter(post=>post.status!=="archived"&&post.media_type!=="video");return visiblePosts.length===0?<div className="px-6 py-16 text-center"><p className="font-bold">{activeTab==="archived"?"No archived posts":activeTab==="videos"?"No videos yet":"No posts yet"}</p><p className="mt-2 text-sm text-zinc-500">{activeTab==="archived"?"Archived posts stay private here until you restore or delete them.":activeTab==="videos"?"Artist videos will appear here.":`When ${artistName} shares a moment, it will appear here.`}</p></div>:<div className="mt-1 grid grid-cols-3 gap-1">{visiblePosts.map(post=><article key={post.id} role="button" tabIndex={0} aria-label={"Open post by "+artistName} onClick={()=>setActivePost(post)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setActivePost(post);}}} className="group relative aspect-square cursor-pointer overflow-hidden bg-[#111]">{post.media_url?post.media_type==="video"?<video src={post.media_url} muted loop autoPlay playsInline preload="metadata" data-tmd-autoplay-video onError={()=>setVideoLoadErrors(current=>({...current,[post.id]:true}))} className="h-full w-full object-cover"/>:<img src={post.media_url} alt={artistName+" post"} className="h-full w-full object-cover"/>:<div className="flex h-full w-full items-center justify-center p-3"><p className="line-clamp-6 whitespace-pre-wrap text-center text-xs text-zinc-200">{post.body||" "}</p></div>}{videoLoadErrors[post.id]&&<span className="absolute inset-0 flex items-center justify-center bg-[#101010] px-3 text-center text-[10px] font-semibold text-zinc-300">Video file unavailable</span>}{post.location_name&&<span className="absolute left-2 top-2 max-w-[85%] truncate rounded-md bg-black/75 px-2 py-1 text-[9px] text-white">⌖ {post.location_name}</span>}<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 text-[10px] text-white"><div className="flex items-center justify-center gap-3"><button onClick={event=>{event.stopPropagation();toggleLike(post);}} className={post.liked?"font-bold text-red-300":"font-bold"} aria-label={post.liked?"Unlike post":"Like post"}>{post.liked?"♥":"♡"} {post.like_count}</button><button onClick={event=>{event.stopPropagation();setActivePost(post);loadComments(post.id);}} className="font-bold" aria-label="View comments">◯ {post.comment_count}</button></div></div>{openComments===post.id&&<div onClick={event=>event.stopPropagation()} className="absolute inset-x-0 bottom-0 z-10 max-h-2/3 overflow-y-auto border-t border-white/10 bg-black/95 p-3 text-xs"><div className="mb-2 flex justify-between"><strong>Comments</strong><button onClick={()=>setOpenComments(null)} aria-label="Close comments">✕</button></div>{(comments[post.id]||[]).map(comment=><p key={comment.id} className="mb-2 text-zinc-300"><strong className="mr-2">{comment.display_name}</strong>{comment.body}</p>)}<div className="mt-2 flex gap-2"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#111] px-3 py-2 outline-none"/><button onClick={()=>addComment(post.id)} className="font-bold text-red-200">Post</button></div></div>}</article>)}</div>})()}
      {activePost&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 sm:p-6" onClick={()=>setActivePost(null)}>
        <section role="dialog" aria-modal="true" aria-label="Post details" onClick={event=>event.stopPropagation()} className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#101010] sm:flex-row">
          <button type="button" onClick={()=>{setPostOptionsOpen(false);setActivePost(null);}} aria-label="Close post" className="absolute right-3 top-2 z-20 flex h-9 w-9 items-center justify-center text-2xl text-white drop-shadow">×</button>
          <div className="flex min-h-[260px] flex-1 items-center justify-center bg-black sm:min-h-0">{activePost.media_url?activePost.media_type==="video"?<video src={activePost.media_url} controls autoPlay muted playsInline preload="auto" onError={()=>setVideoLoadErrors(current=>({...current,[activePost.id]:true}))} className="max-h-[78vh] w-full object-contain"/>:<img src={activePost.media_url} alt={artistName+" post"} className="max-h-[78vh] w-full object-contain"/>:<div className="max-h-[78vh] overflow-y-auto p-8"><p className="whitespace-pre-wrap text-center text-lg text-white">{activePost.body}</p></div>}</div>
          {videoLoadErrors[activePost.id]&&<div className="absolute bottom-4 left-4 right-4 z-10 rounded-xl border border-white/10 bg-black/90 p-3 text-center text-xs text-zinc-200">This video file is missing or can’t be played. The artist will need to upload the original video again.</div>}
          <div className="flex max-h-[46vh] w-full flex-col border-t border-white/10 sm:max-h-[78vh] sm:w-[340px] sm:border-l sm:border-t-0">
            <div className="relative flex items-center gap-3 border-b border-white/10 p-4 pr-16"><div className="h-9 w-9 overflow-hidden rounded-full bg-zinc-800">{avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-sm font-bold">{artistName.slice(0,1)}</span>}</div><div className="min-w-0"><div className="flex items-center gap-1"><strong className="truncate text-sm text-white">{artistName}</strong><VerifiedBadge className="h-4 w-4" label="Verified TMD artist" /></div><p className="text-[11px] text-zinc-500">@{artistUsername}</p>{activePost.location_name&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([activePost.location_name,activePost.location_address].filter(Boolean).join(", "))} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white">⌖ {activePost.location_name}</a>}</div>{isOwnerArtist&&<button type="button" onClick={()=>setPostOptionsOpen(value=>!value)} aria-label="Post options" aria-expanded={postOptionsOpen} className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-black text-white hover:bg-white/10">···</button>}{isOwnerArtist&&postOptionsOpen&&<div className="absolute right-3 top-14 z-40 w-52 overflow-hidden rounded-2xl border border-white/10 bg-[#181818] shadow-2xl"><button type="button" onClick={()=>{setPostOptionsOpen(false);updatePostStatus(activePost,activePost.status==="archived"?"published":"archived");}} className="block w-full border-b border-white/10 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/5">{activePost.status==="archived"?"Show on profile":"Archive"}</button><button type="button" onClick={()=>{setPostOptionsOpen(false);const url=window.location.href;if(navigator.share)navigator.share({title:artistName+" | The Members District",url}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>setNotice("Post link copied."));}} className="block w-full border-b border-white/10 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/5">Share</button><button type="button" onClick={()=>{setPostOptionsOpen(false);const url=window.location.href;if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>setNotice("Post link copied."));else setNotice("Copy link isn't available in this browser.");}} className="block w-full border-b border-white/10 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/5">Copy link</button><button type="button" onClick={()=>{setPostOptionsOpen(false);deletePost(activePost);}} className="block w-full border-b border-white/10 px-4 py-3.5 text-left text-sm font-semibold text-red-300 hover:bg-red-400/10">Delete</button><button type="button" onClick={()=>setPostOptionsOpen(false)} className="block w-full px-4 py-3.5 text-center text-sm font-semibold text-zinc-400 hover:bg-white/5">Cancel</button></div>}</div>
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
