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

  // One root wrapper contains the posts column and artist sidebar.
  return <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
    <section className="min-w-0">
      <div className="mb-5 flex items-center justify-between"><div><p className="text-[10px] font-black tracking-[.3em] text-red-300">FROM THE ARTIST</p><h2 className="mt-1 text-2xl font-black">Posts</h2></div><span className="text-xs text-zinc-500">{postCount.toLocaleString()} posts</span></div>
      {isOwnerArtist&&<section className="mb-6 rounded-2xl border border-red-300/20 bg-[#101010] p-4">
        <div className="flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover"/>:<div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<div><p className="text-sm font-bold">{artistName}</p><p className="text-[10px] text-zinc-500">Share something with the District</p></div></div>
        <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder="How are you feeling? What's happening?" className="mt-4 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-black p-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-300/50"/>
        {file&&<p className="mt-2 text-xs text-zinc-400">{file.name} <button onClick={()=>{setFile(null);if(fileRef.current)fileRef.current.value="";}} className="ml-2 text-red-200">Remove</button></p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><label className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-xs text-zinc-200">＋ Add photo/video<input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><button onClick={publish} disabled={publishing||(!body.trim()&&!file)} className="rounded-full bg-red-400 px-5 py-2.5 text-xs font-black text-black disabled:opacity-40">{publishing?"Publishing…":"Share post"}</button></div>
      </section>}
      {posts.length===0?<div className="rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center"><p className="font-bold">The first post is waiting.</p><p className="mt-2 text-sm text-zinc-500">When {artistName} shares a moment, it will show up here.</p></div>:<div className="space-y-6">{posts.map(post=><article key={post.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c0c]">
        <div className="flex items-center gap-3 p-4">{avatarUrl?<img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover"/>:<div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 font-black">{artistName.slice(0,1)}</div>}<div className="min-w-0 flex-1"><p className="text-sm font-bold">{artistName}</p><p className="text-[10px] text-zinc-500">{new Date(post.created_at).toLocaleString()}</p></div><span className="text-[10px] tracking-[.2em] text-red-300">TMD ARTIST</span></div>
        {post.media_url&&(post.media_type==="video"?<video src={post.media_url} controls playsInline preload="metadata" className="max-h-[680px] w-full bg-black object-contain"/>:<img src={post.media_url} alt={artistName+" post"} className="max-h-[680px] w-full bg-black object-contain"/>)}
        <div className="p-4"><div className="flex items-center gap-5"><button onClick={()=>toggleLike(post)} className={post.liked?"text-red-400":"text-white"} aria-label={post.liked?"Unlike post":"Like post"}><span className="text-2xl">{post.liked?"♥":"♡"}</span></button><button onClick={()=>loadComments(post.id)} className="text-2xl text-white" aria-label="View comments">○</button><span className="ml-auto text-[10px] text-zinc-500">{post.like_count.toLocaleString()} likes · {post.comment_count.toLocaleString()} comments</span></div>
          {post.like_count>0&&<p className="mt-2 text-xs font-bold">{post.like_count.toLocaleString()} likes</p>}{post.body&&<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-200"><strong className="mr-2">{artistName}</strong>{post.body}</p>}
          {openComments===post.id&&<div className="mt-4 border-t border-white/10 pt-3"><div className="space-y-3">{(comments[post.id]||[]).map(comment=><p key={comment.id} className="text-xs text-zinc-300"><strong className="mr-2">{comment.display_name}</strong>{comment.body}</p>)}</div><div className="mt-3 flex gap-2"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-black px-4 py-2 text-xs outline-none focus:border-red-300/40"/><button onClick={()=>addComment(post.id)} className="text-xs font-bold text-red-200">Post</button></div></div>}
        </div>
      </article>)}</div>}
    </section>
    <aside className="h-fit rounded-2xl border border-white/10 bg-[#101010] p-5 lg:sticky lg:top-6">
      <p className="text-[10px] font-black tracking-[.28em] text-red-300">ARTIST PROFILE</p><div className="mt-4 flex items-center gap-3">{avatarUrl?<img src={avatarUrl} alt="" className="h-14 w-14 rounded-full object-cover"/>:<div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-xl font-black">{artistName.slice(0,1)}</div>}<div><h3 className="font-black">{artistName}</h3><p className="text-[10px] text-zinc-500">TMD verified artist</p></div></div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{artistBio||"An artist on The Members District, sharing the story behind the music."}</p>
      <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-4 text-center"><div><p className="text-lg font-black">{followingCount.toLocaleString()}</p><p className="text-[10px] text-zinc-500">Following</p></div><div><p className="text-lg font-black">{followers.toLocaleString()}</p><p className="text-[10px] text-zinc-500">Followers</p></div><div><p className="text-lg font-black">{postCount.toLocaleString()}</p><p className="text-[10px] text-zinc-500">Posts</p></div></div>
      {currentUserId!==artistUserId&&artistUserId&&<button onClick={toggleFollow} disabled={busy} className="mt-4 w-full rounded-full bg-red-400 px-5 py-3 text-xs font-black text-black disabled:opacity-50">{busy?"Saving…":following?"Following":"Follow artist"}</button>}
      <p className="mt-3 text-[10px] leading-5 text-zinc-600">Only approved artists can publish posts. District members can follow, like and comment.</p>
    </aside>
  </div>;
}
