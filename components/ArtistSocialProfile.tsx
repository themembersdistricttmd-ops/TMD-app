"use client";
import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Post = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; created_at:string; like_count:number; comment_count:number; liked:boolean };
type Comment = { id:string; body:string; created_at:string; display_name:string };
type Props = { artistId:string; artistUserId:string|null; artistName:string; artistBio:string; avatarUrl:string|null; posts:Post[]; currentUserId:string|null; isOwnerArtist:boolean; followerCount:number; followingCount:number; postCount:number; initiallyFollowing:boolean };

export default function ArtistSocialProfile({artistId,artistUserId,artistName,artistBio,avatarUrl,posts:initialPosts,currentUserId,isOwnerArtist,followerCount:initialFollowers,followingCount,postCount:initialPostCount,initiallyFollowing}:Props) {
  const db=useMemo(()=>createClient(),[]);
  const [posts,setPosts]=useState(initialPosts);
  const [followers,setFollowers]=useState(initialFollowers);
  const [postCount,setPostCount]=useState(initialPostCount);
  const [following,setFollowing]=useState(initiallyFollowing);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [body,setBody]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [publishing,setPublishing]=useState(false);
  const [openComments,setOpenComments]=useState<string|null>(null);
  const [comments,setComments]=useState<Record<string,Comment[]>>({});
  const [commentDraft,setCommentDraft]=useState("");
  const fileRef=useRef<HTMLInputElement|null>(null);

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
      const {data,error}=await db.from("posts").insert({author_id:currentUserId,body:body.trim()||null,media_url:mediaUrl,media_type:mediaType,status:"published"}).select("id,author_id,body,media_url,media_type,created_at").single();
      if(error)throw error;
      setPosts(current=>[{...data,like_count:0,comment_count:0,liked:false},...current]);
      setPostCount(v=>v+1);setBody("");setFile(null);if(fileRef.current)fileRef.current.value="";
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
    setPosts(current=>current.map(p=>p.id===post.id?{...p,liked:next,like_count:Math.max(0,p.like_count+(next?1:-1))}:p));
    const result=next?await db.from("post_likes").insert({post_id:post.id,user_id:currentUserId}):await db.from("post_likes").delete().eq("post_id",post.id).eq("user_id",currentUserId);
    if(result.error){setPosts(current=>current.map(p=>p.id===post.id?{...p,liked:!next,like_count:Math.max(0,p.like_count+(next?-1:1))}:p));setNotice("Couldn't update that like. Please try again.");}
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
      <header className="flex flex-col gap-6 border-b border-white/10 pb-7 sm:flex-row sm:items-center sm:gap-12">
        <div className="flex justify-center sm:w-1/3">
          {avatarUrl
            ? <img src={avatarUrl} alt={artistName} className="h-28 w-28 rounded-full border border-white/15 object-cover sm:h-36 sm:w-36"/>
            : <div className="flex h-28 w-28 items-center justify-center rounded-full border border-white/15 bg-zinc-800 text-4xl font-black sm:h-36 sm:w-36">{artistName.slice(0,1)}</div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-normal">{artistName}</h1>
            <span className="rounded-full border border-red-300/30 px-2.5 py-1 text-[9px] font-black tracking-[.18em] text-red-200">TMD VERIFIED</span>
            {currentUserId!==artistUserId&&artistUserId&&<button onClick={toggleFollow} disabled={busy} className="rounded-lg bg-red-400 px-5 py-2 text-xs font-black text-black disabled:opacity-50">{busy?"Saving…":following?"Following":"Follow"}</button>}
          </div>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <p><strong>{postCount.toLocaleString()}</strong> posts</p>
            <p><strong>{followers.toLocaleString()}</strong> followers</p>
            <p><strong>{followingCount.toLocaleString()}</strong> following</p>
          </div>
          <div className="mt-5">
            <p className="text-sm font-bold">{artistName}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p>
          </div>
        </div>
      </header>

      {notice&&<p role="status" className="mt-4 rounded-lg border border-red-300/20 bg-red-300/5 px-4 py-3 text-xs text-red-100">{notice}</p>}

      {isOwnerArtist&&<section className="mt-6 rounded-xl border border-white/10 bg-[#101010] p-4">
        <div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover"/>:<div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<p className="text-sm font-bold">Share with the District</p></div>
        <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="How are you feeling? What's happening?" className="mt-4 min-h-20 w-full resize-y rounded-lg border border-white/10 bg-black p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>
        {file&&<p className="mt-2 text-xs text-zinc-400">{file.name} <button onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="ml-2 text-red-200">Remove</button></p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><label className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-zinc-200">＋ Add photo/video<input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><button onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-lg bg-red-400 px-5 py-2.5 text-xs font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div>
      </section>}

      <div className="mt-8 flex items-center justify-center gap-12 border-y border-white/10 py-4 text-[10px] font-black tracking-[.24em] text-zinc-300">
        <span className="border-b-2 border-red-300 py-4 -my-4 text-white">▦ POSTS</span>
        <span className="text-zinc-500">THE ARTIST</span>
      </div>

      {posts.length===0
        ? <div className="px-6 py-16 text-center"><p className="font-bold">No posts yet</p><p className="mt-2 text-sm text-zinc-500">When ${artistName} shares a moment, it will appear here.</p></div>
        : <div className="mt-1 grid grid-cols-3 gap-1 sm:gap-3">{posts.map(post=><article key={post.id} className="group relative aspect-square overflow-hidden bg-[#111]">
            {post.media_url
              ? post.media_type==="video"
                ? <video src={post.media_url} controls playsInline preload="metadata" className="h-full w-full object-cover"/>
                : <img src={post.media_url} alt={artistName+" post"} className="h-full w-full object-cover"/>
              : <div className="flex h-full w-full items-center justify-center p-3 sm:p-6"><p className="line-clamp-6 whitespace-pre-wrap text-center text-xs leading-5 text-zinc-200 sm:text-sm">{post.body||" "}</p></div>}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-[10px] text-white sm:p-3 sm:pt-10">
              <div className="flex items-center justify-center gap-3 sm:gap-5">
                <button onClick={()=>toggleLike(post)} className={post.liked?"font-bold text-red-300":"font-bold"} aria-label={post.liked?"Unlike post":"Like post"}>{post.liked?"♥":"♡"} {post.like_count}</button>
                <button onClick={()=>loadComments(post.id)} className="font-bold" aria-label="View comments">◯ {post.comment_count}</button>
              </div>
              {post.body&&post.media_url&&<p className="mt-2 hidden line-clamp-2 text-center sm:block">{post.body}</p>}
            </div>
            {openComments===post.id&&<div className="absolute inset-x-0 bottom-0 z-10 max-h-2/3 overflow-y-auto border-t border-white/10 bg-black/95 p-3 text-xs">
              <div className="mb-2 flex justify-between"><strong>Comments</strong><button onClick={()=>setOpenComments(null)} aria-label="Close comments">✕</button></div>
              {(comments[post.id]||[]).map(comment=><p key={comment.id} className="mb-2 text-zinc-300"><strong className="mr-2">{comment.display_name}</strong>{comment.body}</p>)}
              <div className="mt-2 flex gap-2"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#111] px-3 py-2 outline-none"/><button onClick={()=>addComment(post.id)} className="font-bold text-red-200">Post</button></div>
            </div>}
          </article>)}</div>}
      <p className="mt-6 text-center text-[10px] text-zinc-600">Only approved artists can publish posts. District members can follow, like and comment.</p>
    </section>
  );
}
