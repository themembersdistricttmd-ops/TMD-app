"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import TMDMentionTextarea from "./TMDMentionTextarea";

type Post = { id: string; body: string | null; display_name: string };
type Comment = { id: string; author_id: string; body: string; created_at: string; display_name: string; avatar_url: string | null };

export default function TMDPostActions({ postId, initialLikeCount, initiallyLiked, currentUserId, onLike, post }: {
  postId: string;
  initialLikeCount: number;
  initiallyLiked: boolean;
  currentUserId: string | null;
  onLike: (post: any) => void;
  post: any;
}) {
  const db = useMemo(() => createClient(), []);
  const [commentCount, setCommentCount] = useState(0);
  const [repostCount, setRepostCount] = useState(0);
  const [reposted, setReposted] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [sending, setSending] = useState(false);
  const [repostBusy, setRepostBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    async function loadCounts() {
      if (!db) return;
      const [commentsResult, repostsResult, mineResult] = await Promise.all([
        db.from("post_comments").select("id", { count: "exact", head: true }).eq("post_id", postId),
        db.from("post_reposts").select("post_id", { count: "exact", head: true }).eq("post_id", postId),
        currentUserId ? db.from("post_reposts").select("post_id").eq("post_id", postId).eq("user_id", currentUserId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (!alive) return;
      if (!commentsResult.error) setCommentCount(commentsResult.count || 0);
      if (!repostsResult.error) setRepostCount(repostsResult.count || 0);
      if (!mineResult.error) setReposted(Boolean(mineResult.data));
    }
    void loadCounts();
    return () => { alive = false; };
  }, [db, postId, currentUserId]);

  const loadComments = useCallback(async () => {
    if (!db) return;
    setLoadingComments(true);
    try {
      const { data, error } = await db.from("post_comments").select("id,author_id,body,created_at").eq("post_id", postId).order("created_at", { ascending: true }).limit(100);
      if (error) throw error;
      const rows = data || [];
      const ids = [...new Set(rows.map(row => row.author_id))];
      const { data: profiles } = ids.length
        ? await db.from("member_profiles").select("user_id,display_name,avatar_url").in("user_id", ids)
        : { data: [] as any[] };
      const profileMap = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
      setComments(rows.map(row => {
        const profile = profileMap.get(row.author_id);
        return { ...row, display_name: profile?.display_name || "District Member", avatar_url: profile?.avatar_url || null };
      }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Comments couldn't load.");
    } finally {
      setLoadingComments(false);
    }
  }, [db, postId]);

  useEffect(() => { if (commentsOpen) void loadComments(); }, [commentsOpen, loadComments]);

  async function addComment() {
    if (!db || !currentUserId || !draft.trim() || sending) return;
    setSending(true); setNotice("");
    try {
      const { error } = await db.from("post_comments").insert({ post_id: postId, author_id: currentUserId, body: draft.trim() });
      if (error) throw error;
      setDraft("");
      setCommentCount(value => value + 1);
      await loadComments();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Your comment couldn't be posted.");
    } finally { setSending(false); }
  }

  async function toggleRepost() {
    if (!db || repostBusy) return;
    if (!currentUserId) { window.location.href = "/join?mode=login&next=" + encodeURIComponent("/"); return; }
    const next = !reposted;
    setRepostBusy(true); setReposted(next); setRepostCount(value => Math.max(0, value + (next ? 1 : -1)));
    try {
      const result = next
        ? await db.from("post_reposts").insert({ post_id: postId, user_id: currentUserId })
        : await db.from("post_reposts").delete().eq("post_id", postId).eq("user_id", currentUserId);
      if (result.error && !(next && result.error.code === "23505")) throw result.error;
    } catch (error) {
      setReposted(!next); setRepostCount(value => Math.max(0, value + (next ? -1 : 1)));
      setNotice(error instanceof Error ? error.message : "Couldn't update repost.");
    } finally { setRepostBusy(false); }
  }

  async function sharePost() {
    const url = window.location.origin + "/#post-" + encodeURIComponent(postId);
    const shareData = { title: post.display_name + " on The Members District", text: post.body || "Check out this post on TMD.", url };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setNotice("Post link copied."); }
      else setNotice("Sharing isn't available in this browser.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); setNotice("Post link copied."); }
      catch { setNotice("Couldn't open sharing. Copy the page link from your browser."); }
    }
  }

  return (
    <div className="border-t border-white/[.08] bg-[#090909]">
      <div className="grid grid-cols-4 gap-1 px-3 py-2">
        <button type="button" onClick={() => onLike(post)} aria-label={initiallyLiked ? "Unlike post" : "Like post"} className={"group flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold transition hover:bg-white/[.06] " + (initiallyLiked ? "text-red-300" : "text-zinc-300 hover:text-white")}>
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill={initiallyLiked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z"/></svg>
          <span>Like</span><span className="tabular-nums text-zinc-500">{initialLikeCount}</span>
        </button>
        <button type="button" onClick={() => setCommentsOpen(value => !value)} aria-expanded={commentsOpen} className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold text-zinc-300 transition hover:bg-white/[.06] hover:text-white">
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></svg>
          <span>Comment</span><span className="tabular-nums text-zinc-500">{commentCount}</span>
        </button>
        <button type="button" onClick={() => void toggleRepost()} disabled={repostBusy} aria-pressed={reposted} className={"flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold transition hover:bg-white/[.06] disabled:opacity-50 " + (reposted ? "text-red-200" : "text-zinc-300 hover:text-white")}>
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>
          <span>Repost</span><span className="tabular-nums text-zinc-500">{repostCount}</span>
        </button>
        <button type="button" onClick={() => void sharePost()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold text-zinc-300 transition hover:bg-white/[.06] hover:text-white">
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>
          <span>Share</span>
        </button>
      </div>
      {notice && <p role="status" className="mx-4 mb-3 rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-[11px] text-zinc-300">{notice}</p>}
      {commentsOpen && <section className="border-t border-white/10 bg-[#0d0d0d] px-4 py-4">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-black tracking-[.16em] text-white">CONVERSATION</h3><button type="button" onClick={() => setCommentsOpen(false)} aria-label="Close comments" className="rounded-full px-2 py-1 text-lg text-zinc-500 hover:bg-white/10">×</button></div>
        {loadingComments ? <p className="py-5 text-center text-xs text-zinc-500">Loading conversation…</p> : comments.length ? <div className="max-h-64 space-y-4 overflow-y-auto pr-1">{comments.map(comment => <article key={comment.id} className="flex gap-3"><div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-zinc-800">{comment.avatar_url ? <img src={comment.avatar_url} alt="" className="h-full w-full object-cover"/> : <span className="flex h-full items-center justify-center text-xs font-bold">{comment.display_name.slice(0,1)}</span>}</div><div className="min-w-0 flex-1 rounded-2xl bg-white/[.045] px-3 py-2"><p className="text-[11px] font-black text-white">{comment.display_name}</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-zinc-300">{comment.body.split(/(@[A-Za-z0-9_]{3,24})/g).map((part,index)=>part.startsWith("@")?<Link key={index} href={"/member/"+encodeURIComponent(part.slice(1))} className="font-bold text-red-300 underline decoration-red-300/40 underline-offset-2">{part}</Link>:part)}</p></div></article>)}</div> : <p className="py-5 text-center text-xs text-zinc-500">Start the conversation.</p>}
        <div className="mt-4 flex items-end gap-2"><TMDMentionTextarea value={draft} onChange={setDraft} maxLength={1000} rows={1} placeholder={currentUserId ? "Write a comment… Type @ to mention a TMD member." : "Sign in to join the conversation"} disabled={!currentUserId} className="min-h-11 max-h-28 min-w-0 flex-1 resize-y rounded-2xl border border-white/10 bg-black px-4 py-3 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-400/50"/><button type="button" onClick={() => void addComment()} disabled={!currentUserId || !draft.trim() || sending} className="h-11 shrink-0 rounded-full bg-white px-4 text-xs font-black text-black disabled:opacity-40">{sending ? "…" : "Send"}</button></div>
      </section>}
    </div>
  );
}
