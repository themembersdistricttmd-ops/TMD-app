"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string | null };
type Post = { id: string; author_id: string; body: string; media_url: string | null; category: string; created_at: string };
const categories = ["All", "Music", "Art", "Sports", "Fashion", "Crafts", "Gaming", "Business", "Events", "Community"] as const;
type Story = { id: string; author_id: string; body: string; created_at: string; expires_at: string };
type Comment = { id: string; post_id: string; author_id: string; body: string; created_at: string };
type FeedPost = Post & { member?: Member; likes: number; liked: boolean; comments: Comment[] };

export default function Home() {
  // Initialize Supabase only in the browser, not during server prerender.
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = useCallback(() => {
    if (!dbRef.current) dbRef.current = createClient();
    return dbRef.current;
  }, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [draft, setDraft] = useState("");
  const [storyDraft, setStoryDraft] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentOpen, setCommentOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"for-you" | "following">("for-you");
  const [category, setCategory] = useState<string>("Community");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  const loadFeed = useCallback(async () => {
    const db = getDb();
    if (!db) { setMessage("The TMD feed is ready to display, but Supabase still needs to be connected in the deployment settings."); setLoading(false); return; }
    setLoading(true);
    const [{ data: auth }, { data: postRows, error: postError }, { data: storyRows }] = await Promise.all([
      db.auth.getUser(),
      db.from("posts").select("id,author_id,body,media_url,category,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(40),
      db.from("story_items").select("id,author_id,body,created_at,expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(24),
    ]);
    const currentUser = auth.user?.id || null;
    setUserId(currentUser);
    if (postError) {
      setMessage(postError.message.includes("does not exist") ? "The social feed database update still needs to be applied in Supabase." : "The feed could not load. Check the Supabase connection and social-feed migration.");
      setLoading(false);
      return;
    }
    const postIds = (postRows || []).map(p => p.id);
    const [{ data: likesRows }, { data: commentRows }, { data: followsRows }] = await Promise.all([
      postIds.length ? db.from("post_likes").select("post_id,user_id").in("post_id", postIds) : Promise.resolve({ data: [] as {post_id:string;user_id:string}[] }),
      postIds.length ? db.from("post_comments").select("id,post_id,author_id,body,created_at").in("post_id", postIds).order("created_at", { ascending: true }) : Promise.resolve({ data: [] as Comment[] }),
      currentUser ? db.from("member_follows").select("followed_id").eq("follower_id", currentUser) : Promise.resolve({ data: [] as {followed_id:string}[] }),
    ]);
    const authorIds = Array.from(new Set([...(postRows || []).map(p => p.author_id), ...(storyRows || []).map(s => s.author_id), ...(commentRows || []).map(c => c.author_id)]));
    const { data: profileRows } = authorIds.length
      ? await db.from("member_profiles").select("user_id,username,display_name,avatar_url,bio").in("user_id", authorIds)
      : { data: [] as Member[] };
    const profileMap: Record<string, Member> = {};
    (profileRows || []).forEach(m => { profileMap[m.user_id] = m; });
    setMembers(profileMap);
    const followed = new Set((followsRows || []).map(f => f.followed_id));
    setFollowingIds(Array.from(followed));
    const likes = likesRows || [];
    const comments = commentRows || [];
    setPosts((postRows || []).map(p => ({
      ...p,
      member: profileMap[p.author_id],
      likes: likes.filter(l => l.post_id === p.id).length,
      liked: likes.some(l => l.post_id === p.id && l.user_id === currentUser),
      comments: comments.filter(c => c.post_id === p.id).map(c => ({...c, member: profileMap[c.author_id]} as Comment)),
    })).filter(p => activeTab === "for-you" || (currentUser && (p.author_id === currentUser || followed.has(p.author_id)))));
    setStories(storyRows || []);
    setLoading(false);
  }, [getDb, activeTab]);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  async function publishPost() {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = draft.trim();
    if (!body || posting) return;
    setPosting(true); setMessage("");
    const { error } = await db.from("posts").insert({ author_id: userId, body, status: "published", category });
    if (error) setMessage("Your post wasn't published. " + error.message);
    else { setDraft(""); await loadFeed(); }
    setPosting(false);
  }

  async function publishStory() {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = storyDraft.trim();
    if (!body) return;
    const { error } = await db.from("story_items").insert({ author_id: userId, body });
    if (error) setMessage("Story couldn't be added. Apply the TMD social migration if it hasn't been run.");
    else { setStoryDraft(""); await loadFeed(); }
  }

  async function toggleLike(post: FeedPost) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const action = post.liked
      ? db.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : db.from("post_likes").insert({ post_id: post.id, user_id: userId });
    const { error } = await action;
    if (error) setMessage("Couldn't update your reaction. Please try again.");
    else await loadFeed();
  }

  async function addComment(postId: string) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const body = (commentDrafts[postId] || "").trim();
    if (!body) return;
    const { error } = await db.from("post_comments").insert({ post_id: postId, author_id: userId, body });
    if (error) setMessage("Couldn't add your comment. Please try again.");
    else { setCommentDrafts(s => ({...s, [postId]: ""})); await loadFeed(); }
  }

  async function toggleFollow(authorId: string) {
    const db = getDb();
    if (!db) { setMessage("Connect Supabase in the deployment settings before using member features."); return; }
    if (!userId) { window.location.href = "/join"; return; }
    const { data: existing } = await db.from("member_follows").select("follower_id").eq("follower_id", userId).eq("followed_id", authorId).maybeSingle();
    const result = existing
      ? await db.from("member_follows").delete().eq("follower_id", userId).eq("followed_id", authorId)
      : await db.from("member_follows").insert({ follower_id: userId, followed_id: authorId });
    if (result.error) setMessage("Couldn't update follow. Please try again.");
    else await loadFeed();
  }

  const storyMembers = useMemo(() => Array.from(new Set(stories.map(s => s.author_id))).map(id => ({ id, member: members[id], stories: stories.filter(s => s.author_id === id) })), [stories, members]);
  const visiblePosts = useMemo(() => posts.filter(post => categoryFilter === "All" || post.category === categoryFilter), [posts, categoryFilter]);

  return (
    <main className="tmd-app-shell min-h-screen text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050a13]/90 px-4 py-4 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div><p className="text-[10px] font-black tracking-[.32em] text-sky-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-2xl font-black tracking-tight">For You</h1></div>
          <Link href="/create" className="rounded-full border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-200">How you feeling?</Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-3 pb-32 pt-4 sm:px-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div className="flex gap-2">
          <button onClick={()=>setActiveTab("for-you")} className={activeTab==="for-you"?"rounded-full bg-sky-400 px-4 py-2 text-xs font-black text-slate-950":"rounded-full border border-white/10 px-4 py-2 text-xs text-zinc-300"}>For You</button>
          <button onClick={()=>setActiveTab("following")} className={activeTab==="following"?"rounded-full bg-sky-400 px-4 py-2 text-xs font-black text-slate-950":"rounded-full border border-white/10 px-4 py-2 text-xs text-zinc-300"}>Following</button>
        </div><span className="text-[10px] font-semibold tracking-widest text-zinc-500">COMMUNITY FEED</span></div>
        <div className="mb-5 flex gap-2 overflow-x-auto pb-2">{categories.map(item=><button key={item} onClick={()=>setCategoryFilter(item)} className={categoryFilter===item?"shrink-0 rounded-full border border-sky-300/50 bg-sky-400/15 px-3 py-2 text-[11px] font-bold text-sky-200":"shrink-0 rounded-full border border-white/10 bg-white/[.03] px-3 py-2 text-[11px] text-zinc-400"}>{item}</button>)}</div>
        {message&&<p role="status" className="mb-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{message}</p>}
        {loading?<div className="rounded-2xl border border-white/10 p-12 text-center text-sm text-zinc-500">Loading your feed…</div>:visiblePosts.length===0?<div className="rounded-2xl border border-dashed border-sky-400/25 bg-sky-400/[.035] p-10 text-center"><p className="text-lg font-black">Your feed is warming up.</p><p className="mt-2 text-sm leading-6 text-zinc-400">Follow artists and members, explore different interests, and the District will fill with real posts from the community.</p><Link href="/explore" className="mt-5 inline-flex rounded-full bg-sky-500 px-5 py-2.5 text-xs font-black text-white">Find your people</Link></div>:
        <div className="space-y-4">{visiblePosts.map(post=><article key={post.id} className="overflow-hidden rounded-2xl border border-sky-400/15 bg-[#091321]/90 shadow-[0_10px_40px_rgba(0,0,0,.28)]">
          <div className="flex items-center gap-3 px-4 pt-4"><div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-sky-400/30 bg-sky-500/15 text-sm font-black text-sky-200">{post.member?.avatar_url?<img src={post.member.avatar_url} alt="" className="h-full w-full object-cover"/>:(post.member?.display_name||"M").slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><Link href={post.member?.username?`/member/${encodeURIComponent(post.member.username)}`:"/profile"} className="truncate text-sm font-bold hover:text-sky-300">{post.member?.display_name||"District Member"}</Link><p className="truncate text-[10px] text-zinc-500">@{post.member?.username||"member"} · {new Date(post.created_at).toLocaleString()}</p></div><span className="rounded-full border border-sky-400/20 bg-sky-400/10 px-2.5 py-1 text-[9px] font-bold text-sky-200">{post.category||"Community"}</span>{userId&&userId!==post.author_id&&<button onClick={()=>toggleFollow(post.author_id)} className="rounded-full border border-sky-300/35 px-3 py-1.5 text-[10px] font-bold text-sky-200">{followingIds.includes(post.author_id)?"Following":"Follow"}</button>}</div>
          <p className="whitespace-pre-wrap break-words px-4 py-4 text-[15px] leading-7 text-zinc-100">{post.body}</p>
          {post.media_url&&<div className="border-y border-white/5 bg-black/30">{/\.(mp4|webm|mov)(\?|$)/i.test(post.media_url)?<video src={post.media_url} controls playsInline className="max-h-[620px] w-full object-contain"/>:<img src={post.media_url} alt="Post media" className="max-h-[620px] w-full object-contain"/>}</div>}
          <div className="flex items-center gap-6 border-t border-sky-400/10 px-4 py-3"><button onClick={()=>toggleLike(post)} className={post.liked?"font-bold text-sky-300":"text-zinc-400"}>♥ {post.liked?"Liked":"Like"} · {post.likes}</button><button onClick={()=>setCommentOpen(commentOpen===post.id?null:post.id)} className="text-zinc-400">◯ Comment · {post.comments.length}</button><button onClick={()=>{if(navigator.share) navigator.share({text:post.body}).catch(()=>{}); else navigator.clipboard?.writeText(post.body);}} className="ml-auto text-zinc-500">Share</button></div>
          {commentOpen===post.id&&<div className="space-y-3 border-t border-white/5 bg-black/20 p-4">{post.comments.map(comment=><div key={comment.id} className="rounded-xl bg-white/[.04] p-3"><p className="text-[10px] font-bold text-sky-200">{(comment as Comment & {member?:Member}).member?.display_name||"Member"}</p><p className="mt-1 text-sm text-zinc-300">{comment.body}</p></div>)}<div className="flex gap-2"><input value={commentDrafts[post.id]||""} onChange={e=>setCommentDrafts(s=>({...s,[post.id]:e.target.value}))} maxLength={1000} placeholder="Add a comment…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#030912] px-3 py-2.5 text-sm"/><button onClick={()=>addComment(post.id)} className="rounded-xl bg-sky-500 px-4 text-xs font-black text-white">Send</button></div></div>}
        </article>)}</div>}
      </div>
    </main>
  );
}
