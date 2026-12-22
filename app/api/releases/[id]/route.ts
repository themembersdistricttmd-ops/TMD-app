import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Release not found." }, { status: 404 });
  }

  try {
    const db = await createClient();

    // This public catalog contains only metadata and paths for approved songs.
    // Private submission rows remain inaccessible to public app clients.
    const { data: release, error } = await db
      .from("tmd_public_music_catalog")
      .select("file_path")
      .eq("release_id", id)
      .maybeSingle();

    if (error || !release?.file_path) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    const { data, error: signingError } = await db.storage
      .from("tmd-artist-submissions")
      .createSignedUrl(release.file_path, 60 * 60);

    if (signingError || !data?.signedUrl) {
      return NextResponse.json({ error: "Media is temporarily unavailable." }, { status: 503 });
    }

    return NextResponse.redirect(data.signedUrl, {
      status: 307,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return NextResponse.json({ error: "Media is temporarily unavailable." }, { status: 503 });
  }
}
