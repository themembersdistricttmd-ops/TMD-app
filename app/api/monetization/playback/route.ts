import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to support TMD creators." }, { status: 401 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid playback activity." }, { status: 400 }); }
  let db;
  try { db = createServiceClient(); } catch { return NextResponse.json({ error: "Playback qualification is not configured." }, { status: 503 }); }
  if (body.action === "start") {
    const releaseId = String(body.releaseId || "");
    const { data: release } = await db.from("tmd_public_music_catalog").select("release_id,artist_id,title").eq("release_id", releaseId).maybeSingle();
    if (!release) return NextResponse.json({ error: "This release is not available for qualified playback." }, { status: 404 });
    const { data: rights } = await db.from("tmd_content_rights").select("id").eq("submission_id", release.release_id).eq("artist_id", release.artist_id).eq("content_type", "music").eq("rights_confirmed", true).eq("status", "approved").maybeSingle();
    if (!rights) return NextResponse.json({ error: "This release has not completed TMD rights clearance." }, { status: 403 });
    const { data: playback, error } = await db.from("tmd_playback_sessions").insert({ user_id: user.id, submission_id: release.release_id, artist_id: release.artist_id, content_type: "music", status: "active", watched_seconds: 0 }).select("id").single();
    if (error || !playback) return NextResponse.json({ error: "Could not start playback tracking." }, { status: 500 });
    return NextResponse.json({ sessionId: playback.id });
  }
  if (body.action === "heartbeat") {
    const sessionId = String(body.sessionId || "");
    const { data: playback } = await db.from("tmd_playback_sessions").select("*").eq("id", sessionId).eq("user_id", user.id).eq("status", "active").maybeSingle();
    if (!playback) return NextResponse.json({ error: "Playback session is no longer active." }, { status: 404 });
    const now = new Date();
    const elapsed = Math.floor((now.getTime() - new Date(playback.last_heartbeat_at).getTime()) / 1000);
    if (elapsed < 0 || elapsed > 90) {
      await db.from("tmd_playback_sessions").update({ status: "expired", updated_at: now.toISOString() }).eq("id", sessionId);
      return NextResponse.json({ error: "Playback session expired. Start playback again." }, { status: 409 });
    }
    const watched = Number(playback.watched_seconds || 0) + Math.min(30, elapsed);
    const { data: settings } = await db.from("tmd_monetization_settings").select("music_qualification_seconds,music_streaming_enabled,monetization_enabled").eq("id", "default").single();
    const threshold = Math.max(1, Number(settings?.music_qualification_seconds || 30));
    const qualified = Boolean(settings?.monetization_enabled && settings?.music_streaming_enabled && watched >= threshold);
    const { error: updateError } = await db.from("tmd_playback_sessions").update({ watched_seconds: watched, last_heartbeat_at: now.toISOString(), status: qualified ? "qualified" : "active", updated_at: now.toISOString() }).eq("id", sessionId).eq("status", "active");
    if (updateError) return NextResponse.json({ error: "Could not update playback progress." }, { status: 500 });
    if (qualified) {
      const month = now.toISOString().slice(0, 7);
      const eventKey = "music_stream:" + user.id + ":" + playback.submission_id + ":" + month;
      const { error: earningError } = await db.from("creator_earning_events").insert({ artist_id: playback.artist_id, submission_id: playback.submission_id, event_type: "music_stream", event_key: eventKey, quantity: 1, qualified_watch_seconds: watched, gross_revenue_cents: 0, creator_earning_cents: 0, currency: "USD", status: "pending", source: "verified_playback_session" });
      if (earningError && earningError.code !== "23505") return NextResponse.json({ error: "Qualified play recorded, but creator activity could not be queued for review." }, { status: 500 });
      return NextResponse.json({ qualified: true, watchedSeconds: watched });
    }
    return NextResponse.json({ qualified: false, watchedSeconds: watched });
  }
  if (body.action === "stop") {
    const sessionId = String(body.sessionId || "");
    await db.from("tmd_playback_sessions").update({ status: "completed", updated_at: new Date().toISOString() }).eq("id", sessionId).eq("user_id", user.id).eq("status", "active");
    return NextResponse.json({ stopped: true });
  }
  return NextResponse.json({ error: "Unsupported playback action." }, { status: 400 });
}
