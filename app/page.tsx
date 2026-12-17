"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string | null };
type Post = { id: string; author_id: string; body: string; media_url: string | null; category: string; created_at: string };
const categories = ["Community", "Music", "Fashion", "Sports", "Events", "Business"] as const;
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
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090b14]/85 px-4 py-3 backdrop-blur-2xl sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="text-2xl font-black tracking-[.28em]">TMD<span className="text-violet-300">.</span></Link>
          <div className="flex items-center gap-2"><span className="hidden rounded-full border border-violet-300/30 px-3 py-1 text-[9px] font-bold tracking-[.2em] text-violet-200 sm:inline">PRIVATE BETA</span><Link href="/explore" className="rounded-full border border-white/15 px-3 py-2 text-xs text-zinc-200">Explore</Link><Link href={userId ? "/profile" : "/join"} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950">{userId ? "Profile" : "Join TMD"}</Link></div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-7 px-4 pb-28 pt-6 lg:grid-cols-[minmax(0,1fr)_300px] sm:px-8">
        <section className="min-w-0">
          <div className="mb-5 flex items-end justify-between"><div><p className="text-[10px] font-bold tracking-[.35em] text-violet-200">THE MEMBERS DISTRICT</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Your District.</h1><p className="mt-1 text-sm text-zinc-400">Your artists. Your people. Your culture.</p></div><span className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] tracking-[.2em] text-zinc-400">BETA FEED</span></div>

          <section className="mb-5 rounded-2xl border border-white/10 bg-white/[.035] p-3 sm:p-4">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/50 to-pink-500/40 text-sm font-black">T</div>
              <div><p className="text-sm font-semibold">District Stories</p><p className="text-[11px] text-zinc-500">Short updates that disappear after 24 hours</p></div>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              <div className="w-20 shrink-0 text-center">
                <button onClick={() => userId ? document.getElementById("story-composer")?.focus() : window.location.assign("/join")} className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-violet-300/60 bg-violet-400/10 text-2xl text-violet-200">+</button>
                <p className="mt-2 truncate text-[10px] text-zinc-400">Add story</p>
              </div>
              {storyMembers.map(group => <div key={group.id} className="w-20 shrink-0 text-center"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-fuchsia-400 p-1"><div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-800 text-sm font-bold">{group.member?.avatar_url ? <img src={group.member.avatar_url} alt="" className="h-full w-full object-cover"/> : (group.member?.display_name || "M").slice(0,1).toUpperCase()}</div></div><p className="mt-2 truncate text-[10px] text-zinc-300">{group.member?.display_name || "Member"}</p><p className="truncate text-[9px] text-zinc-500">{group.stories[group.stories.length-1]?.body}</p></div>)}
            </div>
            {userId && <div className="mt-2 flex gap-2"><input id="story-composer" value={storyDraft} onChange={e=>setStoryDraft(e.target.value)} maxLength={280} placeholder="Share a quick District update…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs outline-none focus:border-violet-300/50"/><button onClick={publishStory} className="rounded-xl bg-violet-400/20 px-4 py-2 text-xs font-semibold text-violet-100">Post</button></div>}
          </section>

          <section id="create-post" className="mb-5 rounded-2xl border border-white/10 bg-white/[.035] p-4">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400/50 to-pink-400/40 font-black">T</div><div><p className="text-sm font-semibold">{userId ? "What's happening?" : "Join the conversation"}</p><p className="text-[11px] text-zinc-500">{userId ? "Share something with the District." : "Sign in to post, react and comment."}</p></div></div>
            <textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={3} placeholder={userId ? "What's on your mind?" : "Your voice belongs here…"} disabled={!userId} onFocus={()=>{if(!userId) window.location.assign("/join");}} className="mt-4 w-full resize-none rounded-xl border border-white/10 bg-black/25 p-3 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-300/50 disabled:cursor-pointer disabled:opacity-70"/>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Choose a post category">
              {categories.map(item => <button key={item} type="button" onClick={() => setCategory(item)} className={category === item ? "rounded-full border border-violet-300/50 bg-violet-400/15 px-3 py-1.5 text-[10px] font-semibold text-violet-100" : "rounded-full border border-white/10 px-3 py-1.5 text-[10px] text-zinc-400"}>{item}</button>)}
            </div>
            <div className="mt-3 flex items-center justify-between"><span className="text-[10px] text-zinc-500">{draft.length}/2000</span><button onClick={publishPost} disabled={!userId || !draft.trim() || posting} className="rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 px-5 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-40">{posting ? "Posting…" : "Share with the District"}</button></div>
          </section>

          <div className="mb-4 flex gap-2 border-b border-white/10 pb-3"><button onClick={()=>setActiveTab("for-you")} className={activeTab==="for-you"?"rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950":"rounded-full border border-white/10 px-4 py-2 text-xs text-zinc-300"}>For You</button><button onClick={()=>setActiveTab("following")} className={activeTab==="following"?"rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950":"rounded-full border border-white/10 px-4 py-2 text-xs text-zinc-300"}>Following</button></div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {["All", ...categories].map(item => <button key={item} onClick={() => setCategoryFilter(item)} className={categoryFilter === item ? "shrink-0 rounded-full bg-violet-300/20 px-3 py-2 text-[10px] font-semibold text-violet-100" : "shrink-0 rounded-full border border-white/10 px-3 py-2 text-[10px] text-zinc-400"}>{item}</button>)}
          </div>

          {message && <p role="status" className="mb-4 rounded-xl border border-violet-300/20 bg-violet-400/10 p-3 text-xs text-violet-100">{message}</p>}
          {loading ? <div className="rounded-2xl border border-white/10 p-10 text-center text-sm text-zinc-500">Loading the District feed…</div> : visiblePosts.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center"><p className="text-lg font-bold">The District is just getting started.</p><p className="mt-2 text-sm text-zinc-500">Be one of the first members to share something here. No fake activity—just real people and real updates.</p></div> : <div className="space-y-4">{visiblePosts.map(post=><article key={post.id} className="rounded-2xl border border-white/10 bg-[#101321]/85 p-4 shadow-xl shadow-black/10 sm:p-5">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-violet-500/50 to-pink-500/40 text-sm font-bold">{post.member?.avatar_url ? <img src={post.member.avatar_url} alt="" className="h-full w-full object-cover"/> : (post.member?.display_name || "M").slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{post.member?.display_name || "District Member"}</p><p className="text-[10px] text-zinc-500">@{post.member?.username || "member"} · {new Date(post.created_at).toLocaleString()}</p></div>{userId && userId !== post.author_id && <button onClick={()=>toggleFollow(post.author_id)} className="rounded-full border border-violet-300/30 px-3 py-1.5 text-[10px] text-violet-100">{followingIds.includes(post.author_id) ? "Following" : "Follow"}</button>}</div>
            <div className="mt-4"><span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-2.5 py-1 text-[9px] font-semibold text-violet-100">{post.category || "Community"}</span></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-200">{post.body}</p>
            <div className="mt-4 flex items-center gap-4 border-t border-white/10 pt-3"><button onClick={()=>toggleLike(post)} className={post.liked?"text-pink-300":"text-zinc-400"}>♥ {post.liked?"Liked":"Like"} · {post.likes}</button><button onClick={()=>setCommentOpen(commentOpen===post.id?null:post.id)} className="text-zinc-400">Comment · {post.comments.length}</button></div>
            {commentOpen===post.id && <div className="mt-3 space-y-3">{post.comments.map(c=><div key={c.id} className="rounded-xl bg-black/25 p-3"><p className="text-[10px] font-semibold text-violet-200">{(c as Comment & {member?:Member}).member?.display_name || "Member"}</p><p className="mt-1 text-xs text-zinc-300">{c.body}</p></div>)}<div className="flex gap-2"><input value={commentDrafts[post.id]||""} onChange={e=>setCommentDrafts(s=>({...s,[post.id]:e.target.value}))} maxLength={1000} placeholder="Add to the conversation…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs"/><button onClick={()=>addComment(post.id)} className="rounded-xl bg-white/10 px-4 py-2 text-xs">Send</button></div></div>}
          </article>)}</div>}
        </section>

        <aside className="hidden space-y-5 lg:block">
          <section className="overflow-hidden rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-950/50 via-[#121426] to-[#090b14] p-5">
            <p className="text-[9px] font-bold tracking-[.3em] text-violet-200">FIRST OFFICIAL TMD ARTIST</p><h2 className="mt-3 text-2xl font-black">WAYNE35</h2><p className="mt-2 text-xs leading-5 text-zinc-400">Kansas City roots. Long Beach connection. Artist and founder of The Members District.</p><Link href="/wayne35" className="mt-4 inline-flex rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950">Visit artist page ↗</Link>
          </section>
          <section className="overflow-hidden rounded-2xl border border-fuchsia-300/20 bg-gradient-to-br from-fuchsia-950/30 to-[#101321] p-5"><p className="text-[9px] font-bold tracking-[.3em] text-fuchsia-200">FEATURED PROJECT</p><h2 className="mt-3 text-2xl font-black">BigSHITTY🌍</h2><p className="mt-2 text-xs leading-5 text-zinc-400">Wayne35's upcoming album project. Follow the journey as it develops.</p><span className="mt-4 inline-flex rounded-full border border-fuchsia-300/30 px-3 py-1.5 text-[9px] font-bold tracking-[.2em] text-fuchsia-100">IN DEVELOPMENT</span><Link href="/wayne35" className="mt-4 block text-xs text-fuchsia-200">Explore the project →</Link></section>
          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><p className="text-[9px] font-bold tracking-[.3em] text-zinc-400">DISTRICT DESTINATIONS</p><div className="mt-4 space-y-3 text-sm"><Link href="/explore" className="block text-zinc-300 hover:text-white">⌕ Explore artists & culture</Link><Link href="/founder" className="block text-zinc-300 hover:text-white">✦ Meet the founder</Link><Link href="/apply" className="block text-zinc-300 hover:text-white">＋ Artist applications</Link></div></section>
        </aside>
      </div>


    </main>
  );
}
