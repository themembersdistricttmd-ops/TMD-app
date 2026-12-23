import * as tus from "tus-js-client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

const RESUMABLE_THRESHOLD = 6 * 1024 * 1024;
const CHUNK_SIZE = 6 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string,string> = { mp3:"audio/mpeg", m4a:"audio/mp4", wav:"audio/wav", aac:"audio/aac", flac:"audio/flac", ogg:"audio/ogg", opus:"audio/opus", aiff:"audio/aiff", aif:"audio/aiff", mp4:"video/mp4", mov:"video/quicktime", webm:"video/webm", m4v:"video/x-m4v", jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp", gif:"image/gif" };
const contentType = (file: File) => file.type || MIME_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() || ""] || "application/octet-stream";

export async function uploadTMDMedia(db: SupabaseClient, bucket: string, path: string, file: File, onProgress?: (percent: number) => void): Promise<void> {
  if (file.size <= RESUMABLE_THRESHOLD) {
    const { error } = await db.storage.from(bucket).upload(path, file, { upsert: false, contentType: contentType(file), cacheControl: "3600" });
    if (error) throw error;
    onProgress?.(100);
    return;
  }
  const { data: { session }, error: sessionError } = await db.auth.getSession();
  if (sessionError || !session?.access_token) throw new Error("Your session expired. Sign in again before uploading.");
  const origin = new URL(SUPABASE_URL);
  origin.hostname = origin.hostname.replace(/\.supabase\.co$/i, ".storage.supabase.co");
  await new Promise<void>((resolve, reject) => {
    const task = new tus.Upload(file, {
      endpoint: origin.origin + "/storage/v1/upload/resumable",
      retryDelays: [0, 1000, 3000, 5000, 10000, 20000],
      chunkSize: CHUNK_SIZE,
      headers: { authorization: "Bearer " + session.access_token, apikey: SUPABASE_PUBLISHABLE_KEY },
      metadata: { bucketName: bucket, objectName: path, contentType: contentType(file), cacheControl: "3600" },
      onError: reject,
      onProgress: (uploaded, total) => onProgress?.(Math.min(99, Math.round(uploaded / total * 100))),
      onSuccess: () => { onProgress?.(100); resolve(); },
    });
    void task.findPreviousUploads().then(previous => { if (previous.length) task.resumeFromPreviousUpload(previous[0]); task.start(); }).catch(reject);
  });
}
