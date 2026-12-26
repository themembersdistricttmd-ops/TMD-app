"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { createClient } from "@/lib/supabase/client";

type ThoughtCard = {
  id: string;
  artist_id: string;
  user_id: string;
  thought: string;
  created_at: string;
  artist_name: string;
  avatar_url: string | null;
};

function shuffled<T,>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function TMDThoughtDeck() {
  const db = useMemo(() => createClient(), []);
  const [cards, setCards] = useState<ThoughtCard[]>([]);
  const [drawIndex, setDrawIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shuffling, setShuffling] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [notice, setNotice] = useState("");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const shuffleTimers = useRef<number[]>([]);

  const loadThoughts = useCallback(async () => {
    if (!db) {
      setLoading(false);
      return;
    }
    try {
      const { data: thoughts, error } = await db
        .from("artist_thought_cards")
        .select("id,artist_id,user_id,thought,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;

      const artistIds = [...new Set((thoughts || []).map((thought: any) => thought.artist_id))];
      const userIds = [...new Set((thoughts || []).map((thought: any) => thought.user_id))];
      if (!artistIds.length) {
        setCards([]);
        return;
      }

      const [{ data: artists, error: artistError }, { data: profiles, error: profileError }] = await Promise.all([
        db.from("artist_profiles")
          .select("id,user_id,stage_name,photo_url,status")
          .in("id", artistIds)
          .eq("status", "active"),
        userIds.length
          ? db.from("member_profiles").select("user_id,avatar_url").in("user_id", userIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (artistError) throw artistError;
      if (profileError) throw profileError;

      const artistMap = new Map((artists || []).map((artist: any) => [artist.id, artist]));
      const profileMap = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
      const mapped = (thoughts || []).flatMap((thought: any) => {
        const artist: any = artistMap.get(thought.artist_id);
        if (!artist) return [];
        const profile: any = profileMap.get(thought.user_id);
        return [{
          ...thought,
          artist_name: artist.stage_name || "TMD Artist",
          avatar_url: profile?.avatar_url || artist.photo_url || null,
        } as ThoughtCard];
      });
      setCards(shuffled(mapped));
      setDrawIndex(0);
      setFlipped(false);
      setNotice("");
    } catch {
      setNotice("Artist thoughts couldn't load right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    let alive = true;
    void loadThoughts();
    if (!db) return () => { alive = false; };
    const channel = db
      .channel("tmd-artist-thought-cards-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "artist_thought_cards" }, () => {
        if (alive) void loadThoughts();
      })
      .subscribe();
    return () => {
      alive = false;
      shuffleTimers.current.forEach((timer) => window.clearTimeout(timer));
      void db.removeChannel(channel);
    };
  }, [db, loadThoughts]);

  const current = cards[drawIndex] || null;

  function shuffleDeck() {
    if (shuffling || cards.length < 2) return;
    setShuffling(true);
    setFlipped(false);
    setNotice("");
    const next = shuffled(cards);
    if (next[0]?.id === cards[drawIndex]?.id) {
      const swapIndex = next.findIndex((card, index) => index > 0 && card.id !== cards[drawIndex]?.id);
      if (swapIndex > 0) [next[0], next[swapIndex]] = [next[swapIndex], next[0]];
    }
    shuffleTimers.current.forEach((timer) => window.clearTimeout(timer));
    shuffleTimers.current = [
      window.setTimeout(() => {
        setCards(next);
        setDrawIndex(0);
      }, 250),
      window.setTimeout(() => setShuffling(false), 760),
    ];
  }

  function drawNext() {
    if (!cards.length || shuffling) return;
    setFlipped(false);
    setDrawIndex((index) => (index + 1) % cards.length);
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    const start = touchStart.current;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    touchStart.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) shuffleDeck();
  }

  if (loading) {
    return <div className="mx-auto aspect-[3/4] w-full max-w-[390px] animate-pulse rounded-[28px] border border-amber-200/20 bg-[#111]" />;
  }

  if (!current) {
    return (
      <div className="rounded-[24px] border border-white/10 bg-[#0c0c0c] p-6">
        <p className="text-lg font-black">The Thought Deck is waiting for its first card.</p>
        <p className="mt-2 text-sm leading-6 text-zinc-400">New cards appear here only when an approved artist shares a thought. They are separate from regular posts and the Home feed.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <style>{`
        @keyframes tmdThoughtShuffle {
          0% { transform: translate3d(0,0,0) rotate(0deg); }
          14% { transform: translate3d(-22px,-5px,0) rotate(-7deg); }
          30% { transform: translate3d(22px,8px,0) rotate(8deg); }
          48% { transform: translate3d(-15px,-14px,0) rotate(-5deg); }
          66% { transform: translate3d(14px,4px,0) rotate(5deg); }
          84% { transform: translate3d(-5px,-2px,0) rotate(-2deg); }
          100% { transform: translate3d(0,0,0) rotate(0deg); }
        }
        .tmd-thought-shuffling { animation: tmdThoughtShuffle 760ms cubic-bezier(.2,.8,.2,1); }
        .tmd-thought-shuffling-back { animation: tmdThoughtShuffle 760ms cubic-bezier(.2,.8,.2,1) reverse; }
      `}</style>
      <div className="mb-3 flex items-center justify-between text-[9px] font-black tracking-[.24em] text-amber-200/80">
        <span>TMD · ARTIST THOUGHT DECK</span>
        <span>{String(drawIndex + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}</span>
      </div>

      <div
        className="relative mx-auto aspect-[3/4] w-full select-none"
        onTouchStart={(event) => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
        onTouchEnd={handleTouchEnd}
      >
        <div className={"absolute inset-0 rounded-[27px] border-[3px] border-[#70501f] bg-[#4c3518] shadow-xl " + (shuffling ? "tmd-thought-shuffling-back" : "")} style={{ transform: "translate(12px, 12px) rotate(4deg)" }} />
        <div className={"absolute inset-0 rounded-[27px] border-[3px] border-[#b18a43] bg-[#8a672d] shadow-xl " + (shuffling ? "tmd-thought-shuffling-back" : "")} style={{ transform: "translate(6px, 6px) rotate(2deg)" }} />

        <article className={"relative h-full w-full rounded-[27px] border-[3px] border-[#b18a43] bg-[linear-gradient(145deg,#d8bd7b,#6d4c20_18%,#21180f_42%,#9a7538_75%,#2a1c10)] p-[5px] shadow-[0_24px_70px_rgba(0,0,0,.65)] " + (shuffling ? "tmd-thought-shuffling" : "")}>
          <div className="relative h-full w-full overflow-hidden rounded-[20px] border border-[#e5d29a]/70 bg-[linear-gradient(160deg,#f0e1b4,#b99a5d_22%,#e7d5a4_45%,#8c6b36)] p-[7px]" style={{ perspective: "1200px" }}>
            <div className="relative h-full w-full transition-transform duration-700 [transform-style:preserve-3d]" style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
              <div className="absolute inset-0 flex flex-col rounded-[14px] border border-[#3a2a16] bg-[#17120d] p-3 text-[#f4e8c9] [backface-visibility:hidden]">
                <div className="flex min-h-8 items-center justify-between gap-2 border-b border-[#b99a5d]/50 pb-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <VerifiedBadge className="h-5 w-5 shrink-0" label="Verified TMD artist" />
                    <h3 className="truncate text-lg font-black tracking-tight">{current.artist_name}</h3>
                  </div>
                  <span className="shrink-0 rounded-sm border border-[#c9a85d] px-2 py-1 text-[8px] font-black tracking-[.16em] text-[#e8cb83]">TMD RARE</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[8px] font-bold tracking-[.2em] text-[#d8bd7b]">
                  <span>VERIFIED ARTIST</span><span>THOUGHT CARD</span>
                </div>
                <div className="relative mt-2 min-h-0 flex-1 overflow-hidden border-[3px] border-[#b99a5d] bg-[#090909] shadow-inner">
                  {current.avatar_url
                    ? <img src={current.avatar_url} alt={current.artist_name} draggable={false} className="h-full w-full object-cover" />
                    : <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_50%_30%,rgba(180,35,35,.5),transparent_55%),linear-gradient(145deg,#30201a,#080808)]"><span className="text-7xl font-black tracking-tighter text-red-300/80">{current.artist_name.slice(0, 1)}</span></div>}
                  <div className="pointer-events-none absolute inset-0 border border-white/10 shadow-[inset_0_0_35px_rgba(0,0,0,.5)]" />
                </div>
                <div className="mt-2 flex items-center justify-between text-[8px] font-black tracking-[.18em] text-[#d8bd7b]">
                  <span>ARTIST THOUGHT</span>
                  <span>{new Date(current.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                </div>
                <div className="mt-2 min-h-[88px] border border-[#9a7538]/80 bg-[linear-gradient(180deg,#e8d8b1,#cbb98f)] p-3 text-[#21180f] shadow-inner">
                  <p className="text-[8px] font-black tracking-[.2em] text-[#77501e]">TODAY'S THOUGHT</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm font-semibold leading-5">{current.thought}</p>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[#b99a5d]/50 pt-2 text-[8px] font-black tracking-[.16em] text-[#d8bd7b]">
                  <span>THE MEMBERS DISTRICT</span><span>COLLECT THE CULTURE</span>
                </div>
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[14px] border border-[#c9a85d] bg-[radial-gradient(ellipse_at_50%_35%,rgba(220,38,38,.24),transparent_48%),repeating-linear-gradient(45deg,#21170f_0px,#21170f_8px,#2e2114_8px,#2e2114_16px)] p-6 text-center text-[#e8cb83] [backface-visibility:hidden]" style={{ transform: "rotateY(180deg)" }}>
                <div className="grid h-28 w-28 place-items-center rounded-full border-4 border-[#b99a5d] bg-black/50 shadow-[0_0_0_8px_rgba(185,154,93,.12)]">
                  <span className="text-4xl font-black tracking-tighter text-white">TMD</span>
                </div>
                <p className="mt-7 text-[10px] font-black tracking-[.34em]">THE MEMBERS DISTRICT</p>
                <p className="mt-2 text-2xl font-black tracking-tight">THOUGHT CARD</p>
                <div className="mt-6 h-px w-24 bg-[#b99a5d]" />
                <p className="mt-6 text-sm font-bold">{current.artist_name}</p>
                <p className="mt-2 max-w-[220px] text-[10px] leading-5 text-[#d8bd7b]">A voice from inside The Members District.</p>
                <p className="absolute bottom-5 text-[8px] font-black tracking-[.3em]">A KILLA KEN FOLK EXPERIENCE</p>
              </div>
            </div>
          </div>
        </article>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button type="button" onClick={shuffleDeck} disabled={shuffling || cards.length < 2} className="rounded-full border border-[#b18a43]/60 bg-[#17120d] px-3 py-3 text-[10px] font-black tracking-[.12em] text-[#e8cb83] transition hover:bg-[#302314] disabled:opacity-40">SHUFFLE</button>
        <button type="button" onClick={drawNext} disabled={shuffling || cards.length < 2} className="rounded-full bg-red-600 px-3 py-3 text-[10px] font-black tracking-[.12em] text-white transition hover:bg-red-500 disabled:opacity-40">DRAW NEXT</button>
        <button type="button" onClick={() => setFlipped((value) => !value)} disabled={shuffling} className="rounded-full border border-white/15 bg-[#111] px-3 py-3 text-[10px] font-black tracking-[.12em] text-white transition hover:border-red-400/50 disabled:opacity-40">{flipped ? "SHOW FRONT" : "FLIP CARD"}</button>
      </div>
      <p className="mt-3 text-center text-[9px] tracking-[.14em] text-zinc-600">SWIPE LEFT OR RIGHT TO SHUFFLE THE PHYSICAL DECK</p>
      {notice && <p role="status" className="mt-3 text-center text-xs text-red-200">{notice}</p>}
    </div>
  );
}
