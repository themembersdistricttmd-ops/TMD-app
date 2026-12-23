"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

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
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMembers, setShareMembers] = useState<any[]>([]);
  const [shareSearch, setShareSearch] = useState("");
  const [shareLoading, setShareLoading] = useState(false);
  const [shareSending, setShareSending] = useState<string | null>(null);
  const [storyPreviewOpen, setStoryPreviewOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("spam");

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

  const postUrl = () => window.location.origin + "/#post-" + encodeURIComponent(postId);

  async function openShare() {
    if (!currentUserId) { window.location.href = "/join?mode=login&next=" + encodeURIComponent("/"); return; }
    setShareOpen(true); setShareSearch(""); setShareLoading(true);
    const { data, error } = await db.from("member_profiles")
      .select("user_id,display_name,username,avatar_url")
      .neq("user_id", currentUserId).order("display_name").limit(40);
    if (error) setNotice("TMD members couldn't load. Please try again.");
    else setShareMembers(data || []);
    setShareLoading(false);
  }

  async function shareToMember(member: any) {
    if (!db || !currentUserId || shareSending) return;
    setShareSending(member.user_id); setNotice("");
    try {
      const { error } = await db.rpc("tmd_start_direct_message", {
        p_other_user: member.user_id,
        p_initial_message: "Shared a post with you on The Members District: " + postUrl(),
      });
      if (error) throw error;
      const { error: notifyError } = await db.rpc("tmd_record_post_share", { p_post_id: postId });
      if (notifyError) throw notifyError;
      setShareOpen(false);
      setNotice("Post shared in your TMD conversation with " + member.display_name + ".");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't share this post in a DM.");
    } finally { setShareSending(null); }
  }

  async function shareToStory() {
    if (!db || !currentUserId || !post.media_url || shareSending) return;
    setShareSending("story");
    setNotice("");
    try {
      const { data: artist, error: artistError } = await db.from("artist_profiles")
        .select("id").eq("user_id", currentUserId).eq("status", "active").maybeSingle();
      if (artistError) throw artistError;
      if (!artist) throw new Error("Sharing posts to Stories is available to approved TMD artists.");

      // Stories own their media object so expiry/deletion never points at another post's file.
      const mediaResponse = await fetch(post.media_url);
      if (!mediaResponse.ok) throw new Error("The original post media couldn't be loaded for your Story.");
      const mediaBlob = await mediaResponse.blob();
      const isVideo = post.media_type === "video";
      const mime = mediaBlob.type || (isVideo ? "video/mp4" : "image/jpeg");
      const extension = mime.includes("quicktime") ? "mov" : mime.includes("webm") ? "webm" : mime.includes("png") ? "png" : mime.includes("gif") ? "gif" : isVideo ? "mp4" : "jpg";
      const storagePath = currentUserId + "/" + crypto.randomUUID() + "." + extension;
      const { error: uploadError } = await db.storage.from("tmd-stories").upload(storagePath, mediaBlob, {
        upsert: false, contentType: mime, cacheControl: "3600",
      });
      if (uploadError) throw uploadError;
      const storyUrl = db.storage.from("tmd-stories").getPublicUrl(storagePath).data.publicUrl;
      const { error: insertError } = await db.from("artist_stories").insert({
        artist_id: artist.id,
        user_id: currentUserId,
        media_url: storyUrl,
        media_type: isVideo ? "video" : "image",
        storage_path: storagePath,
        shared_post_id: postId,
        expires_at: new Date(Date.now() + 86400000).toISOString(),
      });
      if (insertError) {
        await db.storage.from("tmd-stories").remove([storagePath]);
        throw insertError;
      }

      const { error: notifyError } = await db.rpc("tmd_record_post_share", { p_post_id: postId });
      setShareOpen(false);
      setStoryPreviewOpen(false);
      setNotice(notifyError
        ? "Your post is now on your Story for 24 hours. The share notification couldn't be recorded."
        : "Post added to your TMD Story for 24 hours.");
      window.dispatchEvent(new CustomEvent("tmd:stories-updated"));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't share this post to your Story.");
    } finally {
      setShareSending(null);
    }
  }

  async function recordPostShare() {
    if (!db || !currentUserId) return;
    const { error } = await db.rpc("tmd_record_post_share", { p_post_id: postId });
    if (error) setNotice("The post was shared, but its activity notification couldn't be recorded.");
  }

  async function copyPostLink() {
    try {
      await navigator.clipboard.writeText(postUrl());
      await recordPostShare();
      setShareOpen(false); setNotice("Post link copied.");
    } catch { setNotice("Couldn't copy the link on this device."); }
  }

  async function shareOutsideTMD() {
    const url = postUrl();
    const shareData = { title: post.display_name + " on The Members District", text: post.body || "Check out this post on TMD.", url };
    try {
      if (navigator.share) { await navigator.share(shareData); await recordPostShare(); }
      else { await navigator.clipboard.writeText(url); await recordPostShare(); setNotice("Post link copied."); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setNotice("External sharing was cancelled. You can still copy the post link.");
    }
  }

  async function reportPost() {
    if (!db || !currentUserId) return;
    const { error } = await db.from("content_reports").insert({ reporter_id: currentUserId, post_id: postId, reason: reportReason });
    if (error) { setNotice("Your report couldn't be submitted. Please try again."); return; }
    setReportOpen(false); setShareOpen(false); setNotice("Thanks. Your report was sent to the TMD moderation team.");
  }


  return (
    <div className="border-t border-white/[.08] bg-[#090909]">
    {storyPreviewOpen && <div className="fixed inset-0 z-[100030] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Preview Story share">
      <section className="w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[#101010]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div><p className="text-[10px] font-black tracking-[.2em] text-red-300">YOUR STORY</p><h3 className="mt-1 text-sm font-bold text-white">Preview before sharing</h3></div><button type="button" onClick={()=>setStoryPreviewOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-xl text-zinc-300" aria-label="Close preview">×</button></div>
        <div className="flex max-h-[58dvh] min-h-64 items-center justify-center bg-black">{post.media_type==="video"?<video src={post.media_url} controls playsInline className="max-h-[58dvh] w-full object-contain"/>:<img src={post.media_url} alt="Original post preview" className="max-h-[58dvh] w-full object-contain"/>}</div>
        <p className="px-4 py-3 text-xs text-zinc-400">This creates a separate 24-hour Story and keeps a link to the original post.</p>
        {notice && <p role="status" className="mx-4 mb-3 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-zinc-100">{notice}</p>}
        <div className="flex gap-2 border-t border-white/10 p-4"><button type="button" onClick={()=>setStoryPreviewOpen(false)} className="flex-1 rounded-xl border border-white/15 py-3 text-xs font-bold text-white">Cancel</button><button type="button" onClick={()=>void shareToStory()} disabled={Boolean(shareSending)} className="flex-1 rounded-xl bg-red-600 py-3 text-xs font-black text-white disabled:opacity-50">{shareSending==="story"?"Sharing…":"Share to Story"}</button></div>
      </section>
    </div>}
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
        <button type="button" onClick={() => void openShare()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-bold text-zinc-300 transition hover:bg-white/[.06] hover:text-white">
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>
          <span>Share</span>
        </button>
      </div>
      {notice && <p role="status" className="mx-4 mb-3 rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-[11px] text-zinc-300">{notice}</p>}
      {shareOpen && <div className="fixed inset-0 z-[100020] flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label="Share post" onClick={() => setShareOpen(false)}>
        <section className="max-h-[88dvh] w-full max-w-lg overflow-hidden rounded-t-3xl border border-white/10 bg-[#101010] shadow-2xl sm:rounded-3xl" onClick={event => event.stopPropagation()}>
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><p className="text-[10px] font-black tracking-[.2em] text-red-300">THE MEMBERS DISTRICT</p><h3 className="mt-1 text-lg font-black text-white">Share post</h3></div><button type="button" onClick={() => setShareOpen(false)} aria-label="Close share sheet" className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-xl text-zinc-300">×</button></div>
          <div className="grid grid-cols-3 gap-2 p-4">
            <button type="button" onClick={() => { setNotice(""); setStoryPreviewOpen(true); }} disabled={!post.media_url || Boolean(shareSending)} className="rounded-2xl border border-white/10 bg-white/[.04] px-2 py-4 text-center text-xs font-bold text-white disabled:opacity-40"><span className="mb-2 block text-xl text-red-300">◉</span>Story</button>
            <button type="button" onClick={() => void copyPostLink()} className="rounded-2xl border border-white/10 bg-white/[.04] px-2 py-4 text-center text-xs font-bold text-white"><span className="mb-2 block text-xl">↗</span>Copy link</button>
            <button type="button" onClick={() => void shareOutsideTMD()} className="rounded-2xl border border-white/10 bg-white/[.04] px-2 py-4 text-center text-xs font-bold text-white"><span className="mb-2 block text-xl">•••</span>Other apps</button>
          </div>
          <div className="border-t border-white/10 px-4 pb-4 pt-3"><div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-black tracking-[.16em] text-zinc-300">SEND TO A MEMBER</h4><span className="text-[10px] text-zinc-600">TMD DMs</span></div>
            <input value={shareSearch} onChange={event => setShareSearch(event.target.value)} placeholder="Search members…" className="mb-3 h-11 w-full rounded-xl border border-white/10 bg-black px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-red-400/50"/>
            <div className="max-h-[32vh] space-y-1 overflow-y-auto">{shareLoading ? <p className="py-6 text-center text-xs text-zinc-500">Loading members…</p> : shareMembers.filter(member => (member.display_name + " " + (member.username || "")).toLowerCase().includes(shareSearch.toLowerCase())).map(member => <div key={member.user_id} className="flex items-center gap-3 rounded-xl px-2 py-2"><span className="h-10 w-10 overflow-hidden rounded-full bg-zinc-800">{member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover"/> : <span className="flex h-full items-center justify-center text-sm font-bold">{member.display_name.slice(0,1)}</span>}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{member.display_name}</p><p className="text-[10px] text-zinc-500">@{member.username || "member"}</p></div><button type="button" onClick={() => void shareToMember(member)} disabled={Boolean(shareSending)} className="rounded-full bg-white px-4 py-2 text-[11px] font-black text-black disabled:opacity-40">{shareSending === member.user_id ? "Sending…" : "Send"}</button></div>)}</div>
          </div>
          {shareSending === "story" && <p className="px-5 pb-3 text-xs text-zinc-400">Adding to your Story…</p>}
          {notice && <p role="status" className="mx-4 mb-3 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-zinc-100">{notice}</p>}
          <div className="border-t border-white/10 px-5 py-3"><button type="button" onClick={() => {setShareOpen(false);setReportOpen(true);}} className="text-xs font-bold text-red-300">Report this post</button></div>
        </section>
      </div>}
      {reportOpen && <div className="fixed inset-0 z-[100021] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Report post"><section className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111] p-5"><h3 className="text-lg font-black text-white">Report post</h3><p className="mt-1 text-xs text-zinc-400">Reports go to the TMD moderation team.</p><select value={reportReason} onChange={event => setReportReason(event.target.value)} className="mt-4 h-11 w-full rounded-xl border border-white/10 bg-black px-3 text-sm text-white"><option value="spam">Spam</option><option value="harassment">Harassment or bullying</option><option value="hate">Hate or harmful content</option><option value="violence">Violence or threats</option><option value="copyright">Copyright concern</option><option value="other">Something else</option></select><div className="mt-5 flex gap-2"><button type="button" onClick={() => setReportOpen(false)} className="flex-1 rounded-xl border border-white/15 py-3 text-xs font-bold text-white">Cancel</button><button type="button" onClick={() => void reportPost()} className="flex-1 rounded-xl bg-red-600 py-3 text-xs font-black text-white">Submit report</button></div></section></div>}
      {commentsOpen && <section className="border-t border-white/10 bg-[#0d0d0d] px-4 py-4">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-black tracking-[.16em] text-white">CONVERSATION</h3><button type="button" onClick={() => setCommentsOpen(false)} aria-label="Close comments" className="rounded-full px-2 py-1 text-lg text-zinc-500 hover:bg-white/10">×</button></div>
        {loadingComments ? <p className="py-5 text-center text-xs text-zinc-500">Loading conversation…</p> : comments.length ? <div className="max-h-64 space-y-4 overflow-y-auto pr-1">{comments.map(comment => <article key={comment.id} className="flex gap-3"><div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-zinc-800">{comment.avatar_url ? <img src={comment.avatar_url} alt="" className="h-full w-full object-cover"/> : <span className="flex h-full items-center justify-center text-xs font-bold">{comment.display_name.slice(0,1)}</span>}</div><div className="min-w-0 flex-1 rounded-2xl bg-white/[.045] px-3 py-2"><p className="text-[11px] font-black text-white">{comment.display_name}</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-zinc-300">{comment.body}</p></div></article>)}</div> : <p className="py-5 text-center text-xs text-zinc-500">Start the conversation.</p>}
        <div className="mt-4 flex items-end gap-2"><textarea value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000} rows={1} placeholder={currentUserId ? "Write a comment…" : "Sign in to join the conversation"} disabled={!currentUserId} className="min-h-11 max-h-28 min-w-0 flex-1 resize-y rounded-2xl border border-white/10 bg-black px-4 py-3 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-400/50"/><button type="button" onClick={() => void addComment()} disabled={!currentUserId || !draft.trim() || sending} className="h-11 shrink-0 rounded-full bg-white px-4 text-xs font-black text-black disabled:opacity-40">{sending ? "…" : "Send"}</button></div>
      </section>}
    </div>
  );
}
