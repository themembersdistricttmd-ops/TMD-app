import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const contentType = body?.contentType;
    const contentId = body?.contentId;
    if (!["music", "episode"].includes(contentType) || typeof contentId !== "string" || !UUID.test(contentId)) {
      return NextResponse.json({ error: "Invalid playback target." }, { status: 400 });
    }

    const userDb = await createClient();
    const { data: { user } } = await userDb.auth.getUser();
    // Only authenticated members can generate monetizable playback sessions.
    if (!user) return NextResponse.json({ tracking: false }, { status: 200 });
    const db = createMonetizationAdminClient();
    const { data: settings, error: settingsError } = await db.from("tmd_monetization_settings")
      .select("monetization_status,music_enabled,series_enabled").eq("id", true).single();
    if (settingsError || !settings) return NextResponse.json({ tracking: false }, { status: 200 });
    const enabled = settings.monetization_status === "test" || settings.monetization_status === "live";
    if (!enabled || (contentType === "music" && !settings.music_enabled) || (contentType === "episode" && !settings.series_enabled)) {
      return NextResponse.json({ tracking: false }, { status: 200 });
    }

    let artistId: string | null = null;
    let submissionId: string | null = null;
    if (contentType === "music") {
      const { data: release } = await db.from("tmd_public_music_catalog").select("artist_id,release_id")
        .eq("release_id", contentId).maybeSingle();
      if (!release?.artist_id) return NextResponse.json({ tracking: false }, { status: 200 });
      artistId = release.artist_id;
      submissionId = release.release_id;
    } else {
      const { data: episode } = await db.from("series_episodes").select("id,status")
        .eq("id", contentId).eq("status", "published").maybeSingle();
      if (!episode) return NextResponse.json({ tracking: false }, { status: 200 });
    }

    const { data: rights } = await db.from("tmd_content_rights").select("artist_id,rights_status,master_rights_confirmed,publishing_rights_confirmed,video_license_confirmed,expires_at")
      .eq("content_type", contentType).eq("content_id", contentId).maybeSingle();
    if (!rights || rights.rights_status !== "approved" || !rights.artist_id ||
      (rights.expires_at && new Date(rights.expires_at).getTime() <= Date.now()) ||
      (contentType === "music" && (!rights.master_rights_confirmed || !rights.publishing_rights_confirmed)) ||
      (contentType === "episode" && !rights.video_license_confirmed) ||
      (artistId && artistId !== rights.artist_id)) {
      return NextResponse.json({ tracking: false }, { status: 200 });
    }
    artistId = rights.artist_id;

    const sessionToken = randomBytes(32).toString("hex");
    const sessionTokenHash = createHash("sha256").update(sessionToken).digest("hex");
    const { error } = await db.from("tmd_playback_sessions").insert({
      session_token_hash: sessionTokenHash,
      user_id: user?.id ?? null,
      content_type: contentType,
      content_id: contentId,
      artist_id: artistId,
      status: "active",
    });
    if (error) return NextResponse.json({ tracking: false }, { status: 200 });
    return NextResponse.json({ tracking: true, sessionToken }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // Tracking is best-effort and must never interrupt playback.
    return NextResponse.json({ tracking: false }, { status: 200 });
  }
}
