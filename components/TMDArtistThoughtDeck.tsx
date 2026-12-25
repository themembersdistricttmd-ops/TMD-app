"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

function shuffle<T,>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function cardDetails(id: string) {
  const seed = [...id].reduce((total, char) => total + char.charCodeAt(0), 0);
  const attributes = ["DARK", "FIRE", "WIND", "LIGHT", "EARTH", "WATER"];
  return {
    attribute: attributes[seed % attributes.length],
    attack: 1600 + (seed % 15) * 100,
    defense: 1000 + ((seed * 7) % 15) * 100,
    stars: 4 + (seed % 5),
  };
}

export default function TMDArtistThoughtDeck() {
  const db = useMemo(() => createClient(), []);
  const [deck, setDeck] = useState<ThoughtCard[]>([]);
  const [index, setIndex] = useState(0);
  const [artistId, setArtistId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [dragX, setDragX] = useState(0);
  const [exitDirection, setExitDirection] = useState<1 | -1 | 0>(0);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const swipeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCards = useCallback(async () => {
    if (!db) return;
    const [{ data: auth }, { data: rows, error }] = await Promise.all([
      db.auth.getUser(),
      db.from("artist_thought_cards")
        .select("id,artist_id,user_id,thought,created_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const user = auth.user;
    const { data: ownArtist } = user
      ? await db.from("artist_profiles").select("id").eq("user_id", user.id).eq("status", "active").maybeSingle()
      : { data: null };
    setArtistId(ownArtist?.id || null);

    if (error) {
      setDeck([]);
      setNotice("The Thought Deck is waiting for its first artist thoughts.");
      return;
    }

    const artistIds = [...new Set((rows || []).map((row: any) => row.artist_id))];
    const userIds = [...new Set((rows || []).map((row: any) => row.user_id))];
    const [{ data: artists }, { data: profiles }] = await Promise.all([
      artistIds.length
        ? db.from("artist_profiles").select("id,stage_name,photo_url,user_id").in("id", artistIds).eq("status", "active")
        : Promise.resolve({ data: [] as any[] }),
      userIds.length
        ? db.from("member_profiles").select("user_id,avatar_url").in("user_id", userIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const artistMap = new Map((artists || []).map((artist: any) => [artist.id, artist]));
    const profileMap = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
    const mapped = (rows || []).flatMap((row: any) => {
      const artist: any = artistMap.get(row.artist_id);
      if (!artist) return [];
      const profile: any = profileMap.get(row.user_id);
      return [{
        ...row,
        artist_name: artist.stage_name || "TMD Artist",
        avatar_url: profile?.avatar_url || artist.photo_url || null,
      } as ThoughtCard];
    });

    setDeck((current) => {
      if (!current.length) return mapped;
      const currentIds = new Set(current.map((card) => card.id));
      const added = mapped.filter((card) => !currentIds.has(card.id));
      return [...added, ...current.filter((card) => mapped.some((fresh) => fresh.id === card.id))];
    });
    setIndex((current) => Math.min(current, Math.max(mapped.length - 1, 0)));
    setNotice("");
  }, [db]);

  useEffect(() => {
    void loadCards();
    return () => {
      if (swipeTimer.current) clearTimeout(swipeTimer.current);
    };
  }, [loadCards]);

  useEffect(() => {
    if (!db) return;
    const channel = db
      .channel("district-artist-thought-cards")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "artist_thought_cards",
      }, () => {
        void loadCards();
      })
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [db, loadCards]);

  const current = deck[index] || null;
  const details = current ? cardDetails(current.id) : null;

  function move(direction: 1 | -1) {
    if (!deck.length || exitDirection !== 0) return;
    setDragX(0);
    setExitDirection(direction);
    swipeTimer.current = setTimeout(() => {
      setIndex((value) => (value + direction + deck.length) % deck.length);
      setExitDirection(0);
    }, 240);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLElement>) {
    if (exitDirection !== 0) return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (!pointerStart.current || exitDirection !== 0) return;
    const dx = event.clientX - pointerStart.current.x;
    const dy = event.clientY - pointerStart.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 5) setDragX(dx);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLElement>) {
    if (!pointerStart.current) return;
    const dx = event.clientX - pointerStart.current.x;
    pointerStart.current = null;
    if (Math.abs(dx) > 55) move(dx < 0 ? 1 : -1);
    else setDragX(0);
  }

  async function createThought() {
    const thought = draft.trim();
    if (!db || !artistId || !thought || saving) return;
    setSaving(true);
    setNotice("");
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) {
      setNotice("Sign in with your approved artist account to share a daily thought.");
      setSaving(false);
      return;
    }
    const { error } = await db.from("artist_thought_cards").insert({
      artist_id: artistId,
      user_id: auth.user.id,
      thought,
    });
    if (error) {
      setNotice("Your thought couldn't be added to the deck. Please try again.");
      setSaving(false);
      return;
    }
    setDraft("");
    setComposerOpen(false);
    setSaving(false);
    await loadCards();
    setIndex(0);
  }

  function shuffleDeck() {
    if (deck.length < 2 || exitDirection !== 0) return;
    setDeck((value) => shuffle(value));
    setIndex(0);
    setDragX(0);
  }

  return (
    <section className="relative">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[9px] font-black tracking-[.28em] text-red-300">ARTIST DAILY THOUGHTS</p>
          <h3 className="mt-1 text-xl font-black tracking-tight">The Thought Deck</h3>
        </div>
        <div className="flex items-center gap-2">
          {artistId && <button type="button" onClick={() => setComposerOpen(true)} className="rounded-full bg-red-600 px-4 py-2.5 text-[10px] font-black text-white hover:bg-red-500">＋ New thought</button>}
        </div>
      </div>

      {current && details ? (
        <div className="mx-auto w-full max-w-[350px]">
          <div className="mb-3 flex items-center justify-between text-[9px] font-black tracking-[.2em] text-amber-200/75">
            <span>THE MEMBERS DISTRICT · CARD COLLECTION</span>
            <span className="tabular-nums">{index + 1}/{deck.length}</span>
          </div>

          <div className="relative">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-[4deg] rounded-[18px] border border-amber-300/30 bg-[#261b10]" />
            <div className="absolute inset-0 -translate-x-2 translate-y-1 -rotate-[3deg] rounded-[18px] border border-amber-100/20 bg-[#18130e]" />

            <article
              aria-label={current.artist_name + " daily thought card"}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => { pointerStart.current = null; setDragX(0); }}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") move(-1);
                if (event.key === "ArrowRight") move(1);
              }}
              tabIndex={0}
              className="relative select-none rounded-[17px] border-[4px] border-[#9c793f] bg-[linear-gradient(145deg,#f2dfaa_0%,#a9874d_13%,#e4ce98_27%,#8b6937_100%)] p-[5px] shadow-[0_24px_65px_rgba(0,0,0,.7)] outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              style={{
                transform: exitDirection === 1
                  ? "translateX(115%) rotate(18deg)"
                  : exitDirection === -1
                    ? "translateX(-115%) rotate(-18deg)"
                    : `translateX(${dragX}px) rotate(${dragX * 0.045}deg)`,
                transition: exitDirection !== 0 || dragX === 0 ? "transform 240ms cubic-bezier(.2,.8,.2,1)" : "none",
                opacity: exitDirection !== 0 ? 0 : 1,
                touchAction: "pan-y",
              }}
            >
              <div className="rounded-[10px] border border-[#5a4526] bg-[linear-gradient(160deg,#f1e3bf,#b99a60_45%,#e8d6a8)] p-2.5 text-[#20170d]">
                <div className="flex min-w-0 items-center gap-2">
                  <VerifiedBadge className="h-[18px] w-[18px] shrink-0" label="TMD approved artist" />
                  <h4 className="min-w-0 flex-1 whitespace-normal break-words text-[17px] font-black leading-tight tracking-tight text-[#20170d]">{current.artist_name}</h4>
                  <span className="shrink-0 rounded-sm border border-[#73582f] px-1.5 py-1 text-[7px] font-black tracking-[.12em]">ARTIST</span>
                </div>

                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[7px] font-bold tracking-[.16em]">EFFECT · DAILY THOUGHT</span>
                  <span className="flex items-center gap-[1px] text-[13px] leading-none text-[#a66d12]" aria-label={details.stars + " stars"}>
                    {Array.from({ length: details.stars }, (_, star) => <span key={star}>★</span>)}
                  </span>
                </div>

                <div className="relative mt-2 aspect-square overflow-hidden border-[3px] border-[#76562c] bg-[#130f0a] shadow-[inset_0_0_22px_rgba(0,0,0,.6)]">
                  {current.avatar_url ? (
                    <img src={current.avatar_url} alt={current.artist_name + " profile picture"} draggable={false} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#651d1d,#100d0b_72%)] text-7xl font-black text-amber-100">{current.artist_name.slice(0, 1)}</div>
                  )}
                  <div className="pointer-events-none absolute inset-0 border border-white/20 shadow-[inset_0_0_35px_rgba(0,0,0,.35)]" />
                </div>

                <div className="mt-2 flex items-center justify-between text-[8px] font-black tracking-[.13em]">
                  <span className="rounded-sm border border-[#73582f] bg-[#d5bd85] px-2 py-1">{details.attribute} ATTRIBUTE</span>
                  <span>✦ TMD ORIGINAL ✦</span>
                </div>

                <div className="mt-2 min-h-[116px] border border-[#8c713f] bg-[linear-gradient(180deg,#eee3c7,#d8c69e)] p-2.5 shadow-inner">
                  <p className="text-[7px] font-black tracking-[.18em] text-[#6d5127]">CARD DESCRIPTION / TODAY'S THOUGHT</p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-[1.55] text-[#21190f]">{current.thought}</p>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-[#806137] pt-2 text-[9px] font-black tracking-[.12em]">
                  <span>ATK / {details.attack}</span>
                  <span>DEF / {details.defense}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[7px] font-bold tracking-[.14em] text-[#604923]">
                  <span>THE MEMBERS DISTRICT</span>
                  <span>{new Date(current.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                </div>
              </div>
            </article>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button type="button" onClick={() => move(-1)} disabled={deck.length < 2 || exitDirection !== 0} className="rounded-full border border-white/15 bg-[#111] px-4 py-3 text-xs font-black text-white disabled:opacity-35">← Previous</button>
            <button type="button" onClick={shuffleDeck} disabled={deck.length < 2 || exitDirection !== 0} className="rounded-full border border-amber-300/30 bg-[#17120d] px-4 py-3 text-[10px] font-black text-amber-100 disabled:opacity-35">✦ Shuffle</button>
            <button type="button" onClick={() => move(1)} disabled={deck.length < 2 || exitDirection !== 0} className="rounded-full border border-white/15 bg-[#111] px-4 py-3 text-xs font-black text-white disabled:opacity-35">Next →</button>
          </div>
          <p className="mt-3 text-center text-[9px] font-black tracking-[.18em] text-zinc-600">DRAG LEFT OR RIGHT TO FLIP THROUGH THE DECK</p>
        </div>
      ) : (
        <div className="mx-auto max-w-[430px] rounded-[22px] border border-white/10 bg-[#0c0c0c] px-5 py-8 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-xl border border-amber-300/30 bg-[#1a140b] text-2xl text-amber-200">✦</div>
          <h4 className="text-base font-black">The deck is waiting for its first thought.</h4>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-400">No daily thoughts have been shared yet. When an approved artist posts a thought, their profile picture becomes the artwork on a brand-new card here.</p>
          {artistId && <button type="button" onClick={() => setComposerOpen(true)} className="mt-5 rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white">Create the first thought</button>}
        </div>
      )}

      {notice && <p role="status" className="mt-3 text-center text-[10px] text-zinc-500">{notice}</p>}

      {composerOpen && (
        <div className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Create a daily artist thought">
          <div className="w-full max-w-md rounded-2xl border border-amber-200/20 bg-[#11100e] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div><p className="text-[9px] font-black tracking-[.2em] text-red-300">NEW CARD</p><h4 className="mt-1 text-base font-black">Today's thought</h4></div>
              <button type="button" onClick={() => setComposerOpen(false)} className="text-2xl text-zinc-400" aria-label="Close">×</button>
            </div>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Your profile picture will be the artwork. Your words become the card description.</p>
            <textarea autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} placeholder="What's on your mind today?" className="mt-4 min-h-36 w-full resize-y rounded-xl border border-white/10 bg-black p-3 text-sm leading-6 text-white outline-none placeholder:text-zinc-600 focus:border-red-400/60" />
            <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500"><span>Up to 500 characters</span><span>{draft.length}/500</span></div>
            <button type="button" onClick={() => void createThought()} disabled={!draft.trim() || saving} className="mt-4 w-full rounded-xl bg-red-600 px-4 py-3 text-xs font-black text-white disabled:opacity-40">{saving ? "Creating card…" : "Add thought to the deck"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
