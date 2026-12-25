"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";

type ThoughtCard = {
  id: string;
  artist_id: string;
  user_id: string;
  thought: string;
  created_at: string;
  artist_name: string;
  avatar_url: string | null;
};

function shuffled<T,>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function TMDArtistThoughtDeck() {
  const db = useMemo(() => createClient(), []);
  const [cards, setCards] = useState<ThoughtCard[]>([]);
  const [deck, setDeck] = useState<ThoughtCard[]>([]);
  const [index, setIndex] = useState(0);
  const [artistId, setArtistId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [notice, setNotice] = useState("");

  const loadCards = useCallback(async () => {
    if (!db) return;
    const [{ data: auth }, { data: rows, error }] = await Promise.all([
      db.auth.getUser(),
      db.from("artist_thought_cards").select("id,artist_id,user_id,thought,created_at").order("created_at", { ascending: false }).limit(100),
    ]);
    if (error) {
      setNotice("Thought cards will appear here as artists share them.");
      return;
    }
    const user = auth.user;
    const { data: ownArtist } = user
      ? await db.from("artist_profiles").select("id").eq("user_id", user.id).eq("status", "active").maybeSingle()
      : { data: null };
    setArtistId(ownArtist?.id || null);
    const artistIds = [...new Set((rows || []).map((row: any) => row.artist_id))];
    const userIds = [...new Set((rows || []).map((row: any) => row.user_id))];
    const [{ data: artists }, { data: profiles }] = await Promise.all([
      artistIds.length ? db.from("artist_profiles").select("id,stage_name,photo_url,user_id").in("id", artistIds) : Promise.resolve({ data: [] as any[] }),
      userIds.length ? db.from("member_profiles").select("user_id,avatar_url").in("user_id", userIds) : Promise.resolve({ data: [] as any[] }),
    ]);
    const artistMap = new Map((artists || []).map((artist: any) => [artist.id, artist]));
    const profileMap = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
    const mapped = (rows || []).map((row: any) => {
      const artist: any = artistMap.get(row.artist_id);
      const profile: any = profileMap.get(row.user_id);
      return {
        ...row,
        artist_name: artist?.stage_name || "TMD Artist",
        avatar_url: profile?.avatar_url || artist?.photo_url || null,
      } as ThoughtCard;
    });
    setCards(mapped);
    setDeck(mapped);
    setIndex(0);
  }, [db]);

  useEffect(() => { void loadCards(); }, [loadCards]);

  const current = deck[index] || null;

  async function createThought() {
    const thought = draft.trim();
    if (!db || !artistId || !thought || saving) return;
    setSaving(true);
    setNotice("");
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) {
      setNotice("Please sign in with your artist account.");
      setSaving(false);
      return;
    }
    const { error } = await db.from("artist_thought_cards").insert({
      artist_id: artistId,
      user_id: auth.user.id,
      thought,
    });
    if (error) {
      setNotice("Your thought couldn't be shared. Please try again.");
      setSaving(false);
      return;
    }
    setDraft("");
    setComposerOpen(false);
    setSaving(false);
    await loadCards();
  }

  function shuffleDeck() {
    if (deck.length < 2 || shuffling) return;
    setShuffling(true);
    window.setTimeout(() => {
      setDeck((currentDeck) => shuffled(currentDeck));
      setIndex(0);
      setShuffling(false);
    }, 650);
  }

  if (!cards.length && !artistId) return null;

  return (
    <section className="mb-8 overflow-hidden rounded-[24px] border border-white/10 bg-[#0b0b0b]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div><p className="text-[9px] font-black tracking-[.25em] text-red-300">ARTIST THOUGHTS</p><h2 className="mt-1 text-sm font-black">The Thought Deck</h2></div>
        {artistId && <button type="button" onClick={() => setComposerOpen(true)} className="rounded-full border border-white/20 px-3 py-2 text-[10px] font-bold text-white">＋ New thought</button>}
      </div>

      {current ? (
        <div className="p-4 sm:p-5">
          <div className="relative mx-auto w-full max-w-[340px]">
            <div className={"absolute inset-0 translate-x-3 translate-y-3 rotate-[4deg] rounded-[18px] border border-red-500/30 bg-[#190909] transition-transform duration-500 " + (shuffling ? "-translate-x-5 rotate-[-10deg]" : "")} />
            <div className={"absolute inset-0 -translate-x-2 translate-y-1 -rotate-[3deg] rounded-[18px] border border-white/15 bg-[#171717] transition-transform duration-500 " + (shuffling ? "translate-x-5 rotate-[9deg]" : "")} />
            <article
              key={current.id}
              className={"relative overflow-hidden rounded-[17px] border-[3px] border-[#756044] bg-[#100e0c] p-[5px] shadow-[0_18px_55px_rgba(0,0,0,.65)] transition-transform duration-500 " + (shuffling ? "translate-y-2 rotate-2 scale-[.96]" : "")}
            >
              <div className="rounded-[10px] border border-[#b39a70]/70 bg-[linear-gradient(145deg,#29221a,#0c0b0a_58%,#21140f)] p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="min-w-0 truncate text-[13px] font-black tracking-tight text-[#f3e6cb]">{current.artist_name}</h3>
                  <VerifiedBadge className="h-4 w-4 shrink-0" label="TMD verified artist" />
                </div>

                <div className="relative overflow-hidden border-[3px] border-[#8d744d] bg-black shadow-[inset_0_0_18px_rgba(0,0,0,.8)]">
                  <div className="aspect-[1/1] w-full">
                    {current.avatar_url ? (
                      <img src={current.avatar_url} alt={current.artist_name + " profile"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#4a1717,#100d0d_70%)] text-6xl font-black text-red-100">{current.artist_name.slice(0, 1)}</div>
                    )}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-2 pb-2 pt-8">
                    <p className="text-right text-[8px] font-black tracking-[.22em] text-white/80">THE MEMBERS DISTRICT</p>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between border-y border-[#8d744d]/70 py-1.5">
                  <span className="text-[8px] font-black tracking-[.2em] text-[#d6c4a2]">ARTIST THOUGHT</span>
                  <span className="text-[8px] font-bold tabular-nums text-[#d6c4a2]">{index + 1} / {deck.length}</span>
                </div>

                <div className="mt-2 min-h-[112px] rounded-[5px] border border-[#8d744d]/55 bg-[linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.025))] p-3">
                  <p className="whitespace-pre-wrap break-words text-[12px] leading-[1.65] text-[#f0e7d7]">{current.thought}</p>
                </div>

                <div className="mt-2 flex items-center justify-between px-0.5">
                  <span className="text-[7px] font-bold tracking-[.16em] text-[#9c8a6d]">TMD ORIGINAL</span>
                  <span className="text-[7px] font-bold tracking-[.16em] text-red-300">THOUGHT CARD</span>
                </div>
              </div>
            </article>
          </div>

          <div className="mt-5 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setIndex((value) => (value - 1 + deck.length) % deck.length)} className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white">Previous</button>
            <button type="button" onClick={shuffleDeck} disabled={deck.length < 2 || shuffling} className="rounded-full bg-red-600 px-5 py-2.5 text-xs font-black text-white disabled:opacity-40">{shuffling ? "Shuffling…" : "↻ Shuffle deck"}</button>
            <button type="button" onClick={() => setIndex((value) => (value + 1) % deck.length)} className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white">Next</button>
          </div>
        </div>
      ) : (
        <p className="px-5 py-7 text-center text-xs text-zinc-500">No artist thoughts yet. New cards appear when an artist shares a thought.</p>
      )}

      {notice && <p role="status" className="px-4 pb-3 text-xs text-zinc-400">{notice}</p>}
      {composerOpen && <div className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Create an artist thought">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101010] p-5 shadow-2xl">
          <div className="flex items-center justify-between"><h3 className="text-sm font-black">New artist thought</h3><button type="button" onClick={() => setComposerOpen(false)} className="text-2xl text-zinc-400" aria-label="Close">×</button></div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Share a thought in your own words. It becomes a new card in the deck.</p>
          <textarea autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} placeholder="What's on your mind?" className="mt-4 min-h-36 w-full resize-y rounded-xl border border-white/10 bg-black p-3 text-sm leading-6 text-white outline-none placeholder:text-zinc-600 focus:border-red-400/60" />
          <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500"><span>Up to 500 characters</span><span>{draft.length}/500</span></div>
          <button type="button" onClick={() => void createThought()} disabled={!draft.trim() || saving} className="mt-4 w-full rounded-xl bg-red-600 px-4 py-3 text-xs font-black text-white disabled:opacity-40">{saving ? "Sharing…" : "Share thought"}</button>
        </div>
      </div>}
    </section>
  );
}
