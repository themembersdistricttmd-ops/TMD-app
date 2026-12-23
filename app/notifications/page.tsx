"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type NotificationRow = { id: string; actor_id: string | null; type: string; post_id: string | null; read_at: string | null; created_at: string };
type Actor = { user_id: string; username: string | null; display_name: string; avatar_url: string | null };

function timeAgo(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationsPage() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [actors, setActors] = useState<Record<string, Actor>>({});
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setSignedIn(false); setLoading(false); return; }
    setSignedIn(true);
    const { data, error: queryError } = await db.from("member_notifications")
      .select("id,actor_id,type,post_id,read_at,created_at")
      .eq("recipient_id", user.id)
      .order("created_at", { ascending: false }).limit(100);
    if (queryError) { setError("Notifications couldn't load. Please refresh and try again."); setLoading(false); return; }
    const list = (data || []) as NotificationRow[];
    setRows(list);
    const actorIds = [...new Set(list.map(row => row.actor_id).filter((id): id is string => Boolean(id)))];
    if (actorIds.length) {
      const { data: profiles } = await db.from("member_profiles")
        .select("user_id,username,display_name,avatar_url").in("user_id", actorIds);
      const map: Record<string, Actor> = {};
      (profiles || []).forEach((profile: Actor) => { map[profile.user_id] = profile; });
      setActors(map);
    } else setActors({});
    const unreadIds = list.filter(row => !row.read_at).map(row => row.id);
    if (unreadIds.length) {
      const readAt = new Date().toISOString();
      const { error: updateError } = await db.from("member_notifications")
        .update({ read_at: readAt }).in("id", unreadIds).eq("recipient_id", user.id);
      if (!updateError) setRows(current => current.map(row => unreadIds.includes(row.id) ? { ...row, read_at: readAt } : row));
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-7 text-white">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div>
            <p className="text-[10px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT</p>
            <h1 className="mt-2 text-3xl font-black">THE SIGNAL</h1>
            <p className="mt-2 text-sm text-zinc-400">Everything happening across The Members District.</p>
          </div>
          <Link href="/" aria-label="Back home" className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-zinc-300">Home</Link>
        </div>

        {loading ? <p className="py-16 text-center text-sm text-zinc-500">Loading your notifications…</p>
        : !signedIn ? <section className="mt-7 py-10 text-center"><h2 className="text-lg font-black">Sign in to see your activity.</h2><Link href="/join?mode=login&next=/notifications" className="mt-5 inline-flex rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white">Sign in</Link></section>
        : error ? <p role="alert" className="mt-7 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{error}</p>
        : rows.length === 0 ? <section className="mt-10 py-12 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center text-red-300"><svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21V9M8 21l4-12 4 12M7 15h10M9 9l3-6 3 6M3.5 8.5a12 12 0 0 1 0 7M20.5 8.5a12 12 0 0 0 0 7"/></svg></div><h2 className="mt-4 text-lg font-black">You're all caught up.</h2><p className="mt-2 text-sm text-zinc-400">When members connect with you, you’ll see it here.</p></section>
        : <section className="mt-6" aria-label="Recent activity">
            <h2 className="mb-3 text-xs font-black uppercase tracking-[.22em] text-zinc-400">Recent</h2>
            <div>
              {rows.map((row) => {
                const actor = row.actor_id ? actors[row.actor_id] : undefined;
                const profileHref = actor?.username ? `/member/${encodeURIComponent(actor.username)}` : null;
                const activityText = row.type === "new_follower" ? "started following you."
                  : row.type === "post_like" ? "liked your post."
                  : row.type === "post_comment" ? "commented on your post."
                  : row.type === "post_repost" ? "reposted your post."
                  : row.type === "post_share" ? "shared your post."
                  : row.type === "content_report" ? "submitted a post report for moderation."
                  : "has activity for you in the District.";
                const activityHref = row.type === "content_report" ? "/ceo" : row.post_id ? "/#post-" + encodeURIComponent(row.post_id) : profileHref;
                return (
                  <div key={row.id} className={`flex items-center gap-3 py-3 ${row.read_at ? "" : "bg-red-400/[.045]"}`}>
                    {profileHref ? (
                      <Link href={profileHref} aria-label={`View ${actor?.display_name || "member"} profile`} className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#1b1b1b] text-sm font-black text-red-200">
                        {actor?.avatar_url ? <img src={actor.avatar_url} alt="" className="h-full w-full object-cover"/> : (actor?.display_name || "T").slice(0,1).toUpperCase()}
                      </Link>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#1b1b1b] text-sm font-black text-red-200">
                        {(actor?.display_name || "T").slice(0,1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-5 text-zinc-200">
                        <strong className="font-bold text-white">{actor?.display_name || "A District member"}</strong>{" "}
                        {activityText}
                        <span className="ml-1 whitespace-nowrap text-xs text-zinc-500">{timeAgo(row.created_at)}</span>
                      </p>
                    </div>
                    {activityHref && <Link href={activityHref} className="shrink-0 rounded-md border border-white/15 px-3 py-2 text-xs font-bold text-white transition hover:border-red-400/60">{row.type === "content_report" ? "Review" : row.post_id ? "View post" : "View"}</Link>}
                    {!row.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-[#e53945]" aria-label="Unread"/>}
                  </div>
                );
              })}
            </div>
          </section>}
      </div>
    </main>
  );
}
