"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as tus from "tus-js-client";
import { createClient } from "@/lib/supabase/client";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

const MAX_BYTES = 500 * 1024 * 1024;
const RESUMABLE_THRESHOLD = 6 * 1024 * 1024;
const AUDIO_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  m4b: "audio/mp4",
  wav: "audio/wav",
  aac: "audio/aac",
  flac: "audio/flac",
  aiff: "audio/x-aiff",
  aif: "audio/x-aiff",
  ogg: "audio/ogg",
  opus: "audio/opus",
};
const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  m4v: "video/x-m4v",
};
const ACCEPTED_AUDIO = Object.values(AUDIO_TYPES);
const ACCEPTED_VIDEO = Object.values(VIDEO_TYPES);

function extensionOf(file: File) {
  return file.name.split(".").pop()?.toLowerCase() || "";
}

function resolveContentType(file: File, kind: "song" | "video") {
  const extension = extensionOf(file);
  const mapped = (kind === "song" ? AUDIO_TYPES : VIDEO_TYPES)[extension];
  if (mapped) return mapped;
  const accepted = kind === "song" ? ACCEPTED_AUDIO : ACCEPTED_VIDEO;
  return accepted.includes(file.type) ? file.type : null;
}

function uploadResumably({
  file,
  path,
  contentType,
  accessToken,
  onProgress,
}: {
  file: File;
  path: string;
  contentType: string;
  accessToken: string;
  onProgress: (percentage: number) => void;
}) {
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;

  return new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_PUBLISHABLE_KEY,
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: RESUMABLE_THRESHOLD,
      metadata: {
        bucketName: "tmd-artist-submissions",
        objectName: path,
        contentType,
        cacheControl: "3600",
      },
      onError(error) {
        reject(error);
      },
      onProgress(bytesUploaded, bytesTotal) {
        onProgress(Math.min(100, Math.round((bytesUploaded / bytesTotal) * 100)));
      },
      onSuccess() {
        onProgress(100);
        resolve();
      },
    });

    upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0]);
      upload.start();
    }).catch(reject);
  });
}

export default function ArtistSubmissionForm({ artistId }: { artistId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"song" | "video">("song");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [licensed, setLicensed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseFile(next: File | null) {
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return next && (next.type.startsWith("video/") || next.type.startsWith("audio/"))
        ? URL.createObjectURL(next)
        : null;
    });
    setFile(next);
    setProgress(0);
    setMessage("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setMessage("");

    if (!title.trim()) {
      setMessage("Add a title for this submission.");
      return;
    }
    if (!file) {
      setMessage("Choose an audio or video file first.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage("This file is larger than TMD's 500 MB upload limit.");
      return;
    }
    if (file.size === 0) {
      setMessage("This file is empty. Choose a different file.");
      return;
    }

    const contentType = resolveContentType(file, kind);
    if (!contentType) {
      setMessage(kind === "song"
        ? "Choose an MP3, M4A, WAV, AAC, FLAC, AIFF, OGG, or OPUS audio file."
        : "Choose an MP4, MOV, M4V, or WebM video file.");
      return;
    }
    if (kind === "song" && !licensed) {
      setMessage("Confirm that you have the rights or proper clearance for the beat and recording.");
      return;
    }

    const db = createClient();
    setBusy(true);
    setProgress(0);
    let uploadedPath: string | null = null;

    try {
      const [{ data: { user }, error: authError }, { data: { session }, error: sessionError }] = await Promise.all([
        db.auth.getUser(),
        db.auth.getSession(),
      ]);
      if (authError || sessionError || !user || !session?.access_token) {
        throw new Error("Your sign-in session expired. Sign in again, then resubmit your work.");
      }

      const extension = extensionOf(file).replace(/[^a-z0-9]/g, "") || (kind === "song" ? "audio" : "video");
      uploadedPath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      setMessage(file.size > RESUMABLE_THRESHOLD
        ? "Uploading securely in resumable chunks…"
        : "Uploading your file…");

      if (file.size > RESUMABLE_THRESHOLD) {
        await uploadResumably({
          file,
          path: uploadedPath,
          contentType,
          accessToken: session.access_token,
          onProgress: setProgress,
        });
      } else {
        const { error: uploadError } = await db.storage
          .from("tmd-artist-submissions")
          .upload(uploadedPath, file, {
            contentType,
            upsert: false,
            cacheControl: "3600",
          });
        if (uploadError) throw new Error(`File upload failed: ${uploadError.message}`);
        setProgress(100);
      }

      setMessage("File uploaded. Saving your submission to the TMD review queue…");
      const { error: insertError } = await db.from("submissions").insert({
        artist_id: artistId,
        title: title.trim(),
        submission_type: kind,
        file_url: uploadedPath,
        beat_license_confirmed: kind === "song" ? licensed : true,
        status: "pending",
      });

      if (insertError) {
        throw new Error(`Your file uploaded, but TMD could not save the submission record: ${insertError.message}`);
      }

      setTitle("");
      chooseFile(null);
      setLicensed(false);
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Submission received. It is now in TMD's review queue.");
      router.refresh();
    } catch (error) {
      if (uploadedPath) {
        const { error: cleanupError } = await db.storage
          .from("tmd-artist-submissions")
          .remove([uploadedPath]);
        if (cleanupError) {
          console.error("TMD submission cleanup failed:", cleanupError.message);
        }
      }
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  const acceptedFiles = kind === "song"
    ? ".mp3,.m4a,.wav,.aac,.flac,.aiff,.aif,.ogg,.opus,audio/*"
    : ".mp4,.mov,.m4v,.webm,video/*";

  return (
    <form onSubmit={submit} className="mt-7 rounded-2xl border border-white/10 bg-white/[.03] p-5 sm:p-7">
      <p className="text-[10px] font-bold tracking-[.25em] text-red-300">NEW SUBMISSION</p>
      <h2 className="mt-2 text-xl font-bold">Send work to TMD</h2>
      <p className="mt-2 text-xs leading-5 text-zinc-500">Upload finished music or video directly from your phone or computer. Large files upload in resumable chunks so a dropped connection does not force you to start over.</p>

      <label className="mt-5 block text-xs font-semibold text-zinc-300">
        Title
        <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)}
          placeholder="Track or video title"
          className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-red-300/50" />
      </label>

      <div className="mt-4">
        <span className="text-xs font-semibold text-zinc-300">Submission type</span>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={busy} onClick={() => {
            setKind("song"); chooseFile(null); if (inputRef.current) inputRef.current.value = "";
          }} className={`rounded-full px-4 py-2 text-xs font-bold ${kind === "song" ? "bg-red-300 text-black" : "border border-white/15 text-zinc-300"}`}>Music</button>
          <button type="button" disabled={busy} onClick={() => {
            setKind("video"); chooseFile(null); if (inputRef.current) inputRef.current.value = "";
          }} className={`rounded-full px-4 py-2 text-xs font-bold ${kind === "video" ? "bg-red-300 text-black" : "border border-white/15 text-zinc-300"}`}>Video</button>
        </div>
      </div>

      <label className="mt-4 block text-xs font-semibold text-zinc-300">
        Choose file (up to 500 MB)
        <input ref={inputRef} id="artist-upload-file" required type="file" accept={acceptedFiles}
          disabled={busy} onChange={(event) => chooseFile(event.target.files?.[0] || null)}
          className="mt-2 block w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-red-300 file:px-3 file:py-2 file:text-xs file:font-bold file:text-black" />
      </label>

      {file && <div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-3">
        <p className="truncate text-xs text-zinc-300">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>
        {previewUrl && kind === "video" && <video src={previewUrl} controls playsInline preload="metadata" className="mt-3 max-h-64 w-full rounded-lg bg-black" />}
        {previewUrl && kind === "song" && <audio src={previewUrl} controls preload="metadata" className="mt-3 w-full" />}
      </div>}

      {kind === "song" && <label className="mt-4 flex items-start gap-3 text-xs leading-5 text-zinc-300">
        <input type="checkbox" checked={licensed} disabled={busy} onChange={(event) => setLicensed(event.target.checked)} className="mt-1 accent-red-300" />
        I confirm I have the rights, permissions, and/or beat license required to submit this recording to TMD.
      </label>}

      <p className="mt-4 text-xs leading-5 text-zinc-500">Submissions are private and visible to TMD reviewers and your authorized artist account. Uploading does not publish content. Approved music is added to the public TMD Music catalog.</p>

      {busy && <div className="mt-4">
        <div className="mb-2 flex justify-between text-[10px] font-bold text-zinc-400"><span>UPLOAD PROGRESS</span><span>{progress}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-red-300 transition-[width]" style={{ width: `${progress}%` }} /></div>
      </div>}

      {message && <p role="status" aria-live="polite" className="mt-4 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs leading-5 text-red-100">{message}</p>}

      <button disabled={busy} className="mt-5 w-full rounded-xl bg-red-300 px-5 py-3 text-sm font-black text-black disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? "Submitting…" : "Submit for TMD review"}
      </button>
    </form>
  );
}
