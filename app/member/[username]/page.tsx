"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";

type Profile = {
  user_id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
};

export default function PublicMemberPage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username || "").replace(/^@/, "");
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = useCallback(() => {
    if (!dbRef.current) dbRef.current = createClient();
    return dbRef.current;
  }, []);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [artistVerified, setArtistVerified] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const db = getDb();
      const [{ data: { user } }, { data: member, error }] = await Promise.all([
        db.auth.getUser(),
        db.from("member_profiles")
          .select("user_id,username,display_name,avatar_url,cover_url,bio")
          .eq("username", username)
          .maybeSingle(),
      ]);
      setUserId(user?.id || null);
      if (error) throw error;
      if (!member) { setProfile(null); setFollowerCount(0); setFollowingCount(0); return; }
      setProfile(member as Profile);
      const { data: artistRow, error: artistError } = await db.from("artist_profiles").select("id").eq("user_id", member.user_id).eq("status", "active").maybeSingle();
      if (artistError) throw artistError;
      setArtistVerified(Boolean(artistRow));

      const [{ count, error: countError }, { count: followingTotal, error: followingCountError }, { data: followRow, error: followError }] = await Promise.all([
        db.from("member_follows")
          .select("follower_id", { count: "exact", head: true })
          .eq("followed_id", member.user_id),
        db.from("member_follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", member.user_id),
        user && user.id !== member.user_id
          ? db.from("member_follows").select("follower_id")
              .eq("follower_id", user.id).eq("followed_id", member.user_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (countError) throw countError;
      if (followingCountError) throw followingCountError;
      if (followError) throw followError;
      setFollowerCount(count || 0);
      setFollowingCount(followingTotal || 0);
      setFollowing(Boolean(followRow));
      setNotice("");
    } catch (error) {
      console.error("TMD member profile load failed:", error);
      setNotice("This member page couldn't load. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, [getDb, username]);

  useEffect(() => { void load(); }, [load]);

  async function toggleFollow() {
    const db = getDb();
    if (!profile || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        window.location.href = `/join?mode=login&next=/member/${encodeURIComponent(username)}`;
        return;
      }
      if (user.id === profile.user_id) return;
      const result = following
        ? await db.from("member_follows").delete()
            .eq("follower_id", user.id).eq("followed_id", profile.user_id)
        : await db.from("member_follows").insert({
            follower_id: user.id,
            followed_id: profile.user_id,
          });
      if (result.error) {
        if (!following || result.error.code !== "PGRST116") throw result.error;
      }
      await load();
    } catch (error) {
      console.error("TMD follow update failed:", error);
      setNotice("TMD couldn't save that follow. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tmd-app-shell min-h-screen px-4 py-8 pb-32 text-white">
      <div className="mx-auto max-w-2xl">
        <Link href="/explore" className="text-sm text-zinc-400">← Back to Explore</Link>
        {loading ? (
          <p className="py-16 text-center text-sm text-zinc-500">Loading member page…</p>
        ) : !profile ? (
          <div className="mt-8 rounded-2xl border border-white/10 p-8 text-center">
            <h1 className="text-2xl font-black">Member not found</h1>
            <p className="mt-2 text-sm text-zinc-400">That District profile may not exist or may have changed its username.</p>
          </div>
        ) : (
          <section className="mt-6 overflow-hidden rounded-3xl border border-red-400/20 bg-[#111111]/95">
            <div className="h-36 bg-[#171717] bg-cover bg-center" style={profile.cover_url ? { backgroundImage: "linear-gradient(180deg,rgba(0,0,0,.06),rgba(0,0,0,.28)),url(" + JSON.stringify(profile.cover_url) + ")" } : { backgroundImage: "linear-gradient(120deg,#090909,#242424 55%,#080808)" }} />
            <div className="px-6 pb-7">
              <div className="-mt-11 flex h-22 w-22 items-center justify-center overflow-hidden rounded-full border-4 border-[#111111] bg-red-400 text-2xl font-black text-white">
                {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : profile.display_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h1 className="text-3xl font-black">{profile.display_name}</h1>{artistVerified && <VerifiedBadge className="h-6 w-6" label="Verified TMD artist" />}</div>
                  <p className="mt-1 text-sm text-zinc-400">@{profile.username}</p>
                  <div className="mt-3 flex items-center gap-5 text-xs font-semibold text-zinc-300"><Link href={`/member/${encodeURIComponent(username)}/connections/followers`} className="group rounded-lg py-1 transition hover:text-white"><span className="text-white group-hover:text-red-300">{followerCount.toLocaleString()}</span> <span className="text-zinc-400 group-hover:text-white">Followers</span></Link><Link href={`/member/${encodeURIComponent(username)}/connections/following`} className="group rounded-lg py-1 transition hover:text-white"><span className="text-white group-hover:text-red-300">{followingCount.toLocaleString()}</span> <span className="text-zinc-400 group-hover:text-white">Following</span></Link></div>
                </div>
                {userId !== profile.user_id && (
                  <button onClick={toggleFollow} disabled={busy} className="rounded-full bg-red-500 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50">
                    {busy ? "Saving…" : following ? "Following" : "Follow"}
                  </button>
                )}
              </div>
              {profile.bio && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{profile.bio}</p>}
              <div className="mt-7 border-t border-white/10 pt-5">
                <p className="text-[10px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT</p>
                <p className="mt-2 text-sm text-zinc-400">Connect through TMD's artists, member experiences, and exclusive District access.</p>
                <Link href="/explore" className="mt-4 inline-flex rounded-full border border-red-300/30 px-5 py-2.5 text-xs font-bold text-red-100">Explore TMD</Link>
              </div>
            </div>
          </section>
        )}
        {notice && <p role="status" className="mt-4 rounded-xl border border-red-300/20 bg-red-400/10 p-3 text-xs text-red-100">{notice}</p>}
      </div>
    </main>
  );
}
