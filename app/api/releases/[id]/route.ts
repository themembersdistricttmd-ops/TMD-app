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

    // This narrowly scoped SECURITY DEFINER RPC returns only the storage path
    // for a release whose status is approved; it does not expose submission rows.
    const { data: releaseData, error } = await db
      .rpc("tmd_get_approved_release", { p_release_id: id })
      .maybeSingle();

    // The generated Supabase client has no database type for this RPC yet.
    // Narrow its response explicitly to the single row returned by maybeSingle().
    const release = releaseData as { file_url: string } | null;

    if (error || !release?.file_url) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    const { data, error: signingError } = await db.storage
      .from("tmd-artist-submissions")
      .createSignedUrl(release.file_url, 60 * 60);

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
