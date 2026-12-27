import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = body?.sessionToken;
    const mediaPosition = Number(body?.mediaPositionSeconds);
    if (typeof token !== "string" || token.length !== 64 || !Number.isFinite(mediaPosition) || mediaPosition < 0) {
      return NextResponse.json({ error: "Invalid playback heartbeat." }, { status: 400 });
    }

    const userDb = await createClient();
    const { data: { user } } = await userDb.auth.getUser();
    const db = createMonetizationAdminClient();
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const { data: session } = await db.from("tmd_playback_sessions").select("*")
      .eq("session_token_hash", tokenHash).eq("status", "active").maybeSingle();
    if (!session) return NextResponse.json({ qualified: false }, { status: 200 });
    if (!user || !session.user_id || session.user_id !== user.id) return NextResponse.json({ error: "Playback session not found." }, { status: 404 });
    // A playback token cannot remain valid indefinitely after the original session.
    if (Date.now() - new Date(session.started_at).getTime() > 6 * 60 * 60 * 1000) {
      await db.from("tmd_playback_sessions").update({ status: "expired" }).eq("id", session.id);
      return NextResponse.json({ qualified: false }, { status: 200 });
    }

    const now = new Date();
    const elapsed = Math.floor((now.getTime() - new Date(session.last_heartbeat_at).getTime()) / 1000);
    const mediaDelta = mediaPosition - Number(session.last_media_position_seconds || 0);
    // Count only plausible forward playback over a short server-timed interval.
    const acceptedSeconds = elapsed >= 5 && elapsed <= 30 && mediaDelta >= Math.max(2, elapsed * 0.5) && mediaDelta <= elapsed * 1.5
      ? Math.min(elapsed, Math.floor(mediaDelta)) : 0;
    const watchSeconds = Number(session.qualified_watch_seconds || 0) + acceptedSeconds;

    const { data: settings } = await db.from("tmd_monetization_settings").select("music_min_play_seconds,episode_min_watch_seconds,episode_min_watch_percent")
      .eq("id", true).single();
    let qualified = false;
    if (session.content_type === "music" && settings?.music_min_play_seconds) {
      qualified = watchSeconds >= settings.music_min_play_seconds;
    } else if (session.content_type === "episode" && settings?.episode_min_watch_seconds) {
      qualified = watchSeconds >= settings.episode_min_watch_seconds;
      if (qualified && settings.episode_min_watch_percent) {
        const { data: episode } = await db.from("series_episodes").select("runtime_seconds").eq("id", session.content_id).maybeSingle();
        qualified = Boolean(episode?.runtime_seconds) && watchSeconds / Number(episode?.runtime_seconds) * 100 >= settings.episode_min_watch_percent;
      }
    }

    const update: Record<string, unknown> = {
      last_heartbeat_at: now.toISOString(),
      last_media_position_seconds: mediaPosition,
      qualified_watch_seconds: watchSeconds,
      heartbeat_count: Number(session.heartbeat_count || 0) + 1,
      status: qualified ? "qualified" : "active",
      qualified_at: qualified ? now.toISOString() : null,
    };
    let earningEventId = session.earning_event_id as string | null;
    if (qualified && !earningEventId) {
      const eventKey = "playback:" + session.id;
      const { data: earning, error: earningError } = await db.from("creator_earning_events").insert({
        artist_id: session.artist_id,
        submission_id: session.content_type === "music" ? session.content_id : null,
        event_type: session.content_type === "music" ? "music_stream" : "episode_view",
        event_key: eventKey,
        quantity: 1,
        qualified_watch_seconds: watchSeconds,
        gross_revenue_cents: 0,
        creator_earning_cents: 0,
        currency: "USD",
        status: "pending",
        source: "tmd_server_verified_playback",
        occurred_at: session.started_at,
        playback_session_id: session.id,
      }).select("id").single();
      if (!earningError && earning?.id) earningEventId = earning.id;
      else if (earningError) {
        const { data: existing } = await db.from("creator_earning_events").select("id").eq("event_key", eventKey).maybeSingle();
        earningEventId = existing?.id ?? null;
      }
    }
    if (earningEventId) update.earning_event_id = earningEventId;
    await db.from("tmd_playback_sessions").update(update).eq("id", session.id);
    return NextResponse.json({ qualified, qualifiedWatchSeconds: watchSeconds }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ qualified: false }, { status: 200 });
  }
}
