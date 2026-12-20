"use client";

import Cropper, { type Area } from "react-easy-crop";
import { useCallback, useEffect, useMemo, useState } from "react";

type Props = {
  file: File;
  kind: "cover" | "avatar";
  onCancel: () => void;
  onApply: (file: File) => void;
};

function createCroppedImage(imageSrc: string, crop: Area, kind: Props["kind"]): Promise<File> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const outputWidth = kind === "cover" ? 1600 : 900;
        const outputHeight = kind === "cover" ? 500 : 900;
        const canvas = document.createElement("canvas");
        canvas.width = outputWidth;
        canvas.height = outputHeight;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser couldn't prepare this image. Please try again.");

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(
          image,
          crop.x,
          crop.y,
          crop.width,
          crop.height,
          0,
          0,
          outputWidth,
          outputHeight
        );
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("We couldn't finish cropping this image. Please try again."));
            return;
          }
          resolve(new File([blob], kind === "cover" ? "tmd-cover.jpg" : "tmd-avatar.jpg", {
            type: "image/jpeg",
            lastModified: Date.now(),
          }));
        }, "image/jpeg", 0.92);
      } catch (error) {
        reject(error instanceof Error ? error : new Error("We couldn't crop that image."));
      }
    };
    image.onerror = () => reject(new Error("This image couldn't be opened. Try another photo."));
    image.src = imageSrc;
  });
}

export default function TMDImageCropper({ file, kind, onCancel, onApply }: Props) {
  const imageUrl = useMemo(() => URL.createObjectURL(file), [file]);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => URL.revokeObjectURL(imageUrl), [imageUrl]);

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedArea(areaPixels);
  }, []);

  async function applyCrop() {
    if (!croppedArea || busy) return;
    setBusy(true);
    setError("");
    try {
      const croppedFile = await createCroppedImage(imageUrl, croppedArea, kind);
      onApply(croppedFile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't crop that image. Please try again.");
      setBusy(false);
    }
  }

  const isCover = kind === "cover";

  return (
    <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/90 backdrop-blur-md sm:items-center sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tmd-crop-title"
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#090909] shadow-[0_24px_90px_rgba(0,0,0,.75)] sm:rounded-[28px]"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <p className="text-[9px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT</p>
            <h2 id="tmd-crop-title" className="mt-1 text-lg font-black text-white">
              Position your {isCover ? "cover photo" : "profile photo"}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">Drag the photo to frame it. Pinch or zoom to get it right.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Cancel cropping" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[.04] text-xl text-zinc-300 transition hover:bg-white/[.09] disabled:opacity-40">×</button>
        </header>

        <div className="min-h-0 flex-1 px-3 py-4 sm:px-6">
          <div className={isCover
            ? "relative mx-auto h-[min(42vw,260px)] min-h-[150px] w-full overflow-hidden rounded-xl bg-[#171717]"
            : "relative mx-auto h-[min(72vw,320px)] w-full max-w-[320px] overflow-hidden rounded-full bg-[#171717]"
          }>
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              minZoom={1}
              maxZoom={4}
              aspect={isCover ? 16 / 5 : 1}
              objectFit="cover"
              restrictPosition
              showGrid={false}
              zoomWithScroll={false}
              cropShape={isCover ? "rect" : "round"}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>

          <div className="mx-auto mt-5 flex max-w-md items-center gap-3">
            <span className="text-[9px] font-black tracking-[.18em] text-zinc-500">ZOOM OUT</span>
            <input
              aria-label="Zoom photo"
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-red-500"
            />
            <span className="text-[9px] font-black tracking-[.18em] text-zinc-500">IN</span>
          </div>
          <p className="mt-3 text-center text-[11px] text-zinc-500">Only the area inside the frame will be saved.</p>
          {error && <p role="alert" className="mt-3 text-center text-xs text-red-300">{error}</p>}
        </div>

        <footer className="flex shrink-0 gap-3 border-t border-white/10 bg-[#090909] px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" onClick={onCancel} disabled={busy} className="flex-1 rounded-full border border-white/15 px-5 py-3.5 text-xs font-bold text-zinc-200 transition hover:bg-white/[.06] disabled:opacity-40">Cancel</button>
          <button type="button" onClick={applyCrop} disabled={busy || !croppedArea} className="flex-1 rounded-full bg-[#e53945] px-5 py-3.5 text-xs font-black text-white transition hover:bg-[#f04b56] disabled:opacity-50">{busy ? "Preparing photo…" : "Save crop"}</button>
        </footer>
      </section>
    </div>
  );
}
