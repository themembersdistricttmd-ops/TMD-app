import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 500 * 1024 * 1024;
const allowedTypes = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "video/mp4", "video/quicktime", "video/webm",
  "audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/x-wav",
  "audio/ogg", "audio/flac", "audio/aiff", "audio/x-aiff", "audio/x-m4a",
]);

export async function POST(request: Request) {
  const user = await requireTmdAdmin();
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an ad image, video, or audio file." }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "That file type is not supported. Use JPG, PNG, WebP, GIF, MP4, MOV, WebM, MP3, WAV, M4A, AAC, OGG, FLAC, or AIFF." }, { status: 415 });
  const format = String(form.get("format") || "");
  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  const isAudio = file.type.startsWith("audio/");
  if ((format === "display" && !isImage) || (["pre_roll", "mid_roll"].includes(format) && !isVideo) || (format === "audio_interstitial" && !isAudio)) {
    return NextResponse.json({ error: format === "display" ? "Display ads need an image file." : format === "audio_interstitial" ? "Between-song commercials need an audio file." : "Pre-roll and mid-roll commercials need a video file." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "Ad creative must be smaller than 500 MB." }, { status: 413 });

  const db = await createClient();
  const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "bin";
  const path = `${user.id}/${randomUUID()}.${extension}`;
  const { error } = await db.storage.from("tmd-ad-creatives").upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: "The ad creative could not be uploaded. Please try again." }, { status: 500 });
  const { data } = db.storage.from("tmd-ad-creatives").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, path, contentType: file.type, size: file.size }, { status: 201 });
}
