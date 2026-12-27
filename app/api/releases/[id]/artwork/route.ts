import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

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
    const { data: release, error } = await db
      .from("tmd_public_music_catalog")
      .select("artwork_path")
      .eq("release_id", id)
      .maybeSingle();

    if (error || !release?.artwork_path) {
      return NextResponse.json({ error: "Cover art not found." }, { status: 404 });
    }

    // Approved catalog releases are public to all listeners. Use the server-only
    // service client to sign their private artwork object, independent of which
    // listener is signed in. The catalog lookup above still limits this to an
    // approved public release.
    const storage = createServiceClient();
    const { data, error: signingError } = await storage.storage
      .from("tmd-artist-submissions")
      .createSignedUrl(release.artwork_path, 60 * 60 * 24);

    if (signingError || !data?.signedUrl) {
      return NextResponse.json({ error: "Cover art is temporarily unavailable." }, { status: 503 });
    }

    return NextResponse.redirect(data.signedUrl, {
      status: 307,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return NextResponse.json({ error: "Cover art is temporarily unavailable." }, { status: 503 });
  }
}
