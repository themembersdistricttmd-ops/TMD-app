"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export default function MemberConnectionsPage() {
  const params = useParams<{ username: string; type: string }>();
  const username = decodeURIComponent(params.username || "").replace(/^@/, "");
  const type = params.type === "following" ? "following" : "followers";
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = useCallback(() => {
    if (!dbRef.current) dbRef.current = createClient();
    return dbRef.current;
  }, []);
  const [owner, setOwner] = useState<Member | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setNotice("");
    try {
      const db = getDb();
      const { data: profile, error: profileError } = await db
        .from("member_profiles")
        .select("user_id,username,display_name,avatar_url")
        .eq("username", username)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) {
        setOwner(null);
        setMembers([]);
        setCounts({ followers: 0, following: 0 });
        return;
      }
      setOwner(profile as Member);
      const [followersResult, followingResult] = await Promise.all([
        db.from("member_follows").select("follower_id", { count: "exact" }).eq("followed_id", profile.user_id),
        db.from("member_follows").select("followed_id", { count: "exact" }).eq("follower_id", profile.user_id),
      ]);
      if (followersResult.error) throw followersResult.error;
      if (followingResult.error) throw followingResult.error;
      setCounts({
        followers: followersResult.count || 0,
        following: followingResult.count || 0,
      });
      const ids = type === "followers"
        ? (followersResult.data || []).map((row: { follower_id: string }) => row.follower_id)
        : (followingResult.data || []).map((row: { followed_id: string }) => row.followed_id);
      if (!ids.length) {
        setMembers([]);
        return;
      }
      const { data: profiles, error: membersError } = await db
        .from("member_profiles")
        .select("user_id,username,display_name,avatar_url")
        .in("user_id", ids);
      if (membersError) throw membersError;
      const byId = new Map<string, Member>((profiles || []).map((member: Member) => [member.user_id, member] as const));
      setMembers(ids.map((id: string) => byId.get(id)).filter(Boolean) as Member[]);
    } catch (error) {
      console.error("TMD connections page failed:", error);
      setNotice("We couldn't load this District connection list. Refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, [getDb, username, type]);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return members;
    return members.filter((member) =>
      (member.display_name || "").toLowerCase().includes(query) ||
      (member.username || "").toLowerCase().includes(query)
    );
  }, [members, search]);

  const title = type === "followers" ? "Followers" : "Following";
  const backHref = owner?.username ? `/member/${encodeURIComponent(owner.username)}` : "/explore";

  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-6 text-white">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 transition hover:text-white">
            <span className="text-lg">‹</span> Profile
          </Link>
          <span className="text-[10px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT</span>
        </div>

        {loading ? (
          <div className="mt-8 space-y-4">
            <div className="h-8 w-40 animate-pulse rounded-lg bg-white/[.07]" />
            <div className="h-14 animate-pulse rounded-2xl bg-white/[.05]" />
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-[76px] animate-pulse rounded-2xl bg-white/[.045]" />)}
          </div>
        ) : !owner ? (
          <div className="mt-10 rounded-[28px] border border-white/10 bg-[#101010] p-8 text-center">
            <h1 className="text-2xl font-black">Member not found</h1>
            <p className="mt-2 text-sm text-zinc-500">This District profile may have changed its handle.</p>
          </div>
        ) : (
          <>
            <header className="mt-8">
              <p className="text-[10px] font-black tracking-[.3em] text-red-300">DISTRICT CONNECTIONS</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight">{owner.display_name || "Member"}<span className="text-red-300">.</span></h1>
              <p className="mt-1 text-sm text-zinc-500">@{owner.username}</p>
            </header>

            <div className="mt-6 grid grid-cols-2 rounded-2xl border border-white/10 bg-[#101010] p-1">
              <Link href={`/member/${encodeURIComponent(username)}/connections/followers`} className={`rounded-xl px-3 py-3 text-center text-sm font-bold transition ${type === "followers" ? "bg-[#242424] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.07)]" : "text-zinc-500 hover:text-white"}`}>
                Followers <span className={type === "followers" ? "ml-1 text-red-300" : "ml-1 text-zinc-600"}>{counts.followers}</span>
              </Link>
              <Link href={`/member/${encodeURIComponent(username)}/connections/following`} className={`rounded-xl px-3 py-3 text-center text-sm font-bold transition ${type === "following" ? "bg-[#242424] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.07)]" : "text-zinc-500 hover:text-white"}`}>
                Following <span className={type === "following" ? "ml-1 text-red-300" : "ml-1 text-zinc-600"}>{counts.following}</span>
              </Link>
            </div>

            <div className="mt-5">
              <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111] px-4 py-3.5 transition focus-within:border-red-300/40">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5 shrink-0 text-zinc-500"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}…`} className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" />
              </label>
            </div>

            <section className="mt-4 overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0d0d0d]">
              <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
                <div>
                  <h2 className="text-sm font-black">{title}</h2>
                  <p className="mt-0.5 text-[11px] text-zinc-600">{filtered.length} {filtered.length === 1 ? "member" : "members"}</p>
                </div>
                <span className="rounded-full border border-red-300/20 bg-red-300/[.06] px-3 py-1 text-[9px] font-black tracking-[.18em] text-red-200">TMD</span>
              </div>
              {filtered.length ? (
                <div className="divide-y divide-white/[.06]">
                  {filtered.map((member) => (
                    <Link key={member.user_id} href={member.username ? `/member/${encodeURIComponent(member.username)}` : "#"} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/[.035]">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-gradient-to-br from-[#303030] to-[#111] text-base font-black text-zinc-200">
                        {member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" /> : (member.display_name || "M").slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-white transition group-hover:text-red-200">{member.display_name || "District Member"}</p>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">@{member.username || "member"}</p>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[.08] text-zinc-500 transition group-hover:border-red-300/30 group-hover:text-red-200">›</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-300/20 bg-red-300/[.06] text-xl text-red-200">✳</div>
                  <h3 className="mt-4 text-base font-black">{search ? "No members found" : type === "followers" ? "Your circle starts here." : "No follows yet."}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">{search ? "Try another name or handle." : type === "followers" ? "When members follow this profile, they’ll show up here." : "Members this profile follows will appear here."}</p>
                  {!search && <Link href="/explore" className="mt-5 inline-flex rounded-full bg-red-500 px-5 py-2.5 text-xs font-black text-white transition hover:bg-red-400">Discover members</Link>}
                </div>
              )}
            </section>
          </>
        )}
        {notice && <p role="status" className="mt-4 rounded-xl border border-red-300/20 bg-red-400/10 p-3 text-xs text-red-100">{notice}</p>}
      </div>
    </main>
  );
}
