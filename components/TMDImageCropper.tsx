"use client";

import Cropper, { type Area } from "react-easy-crop";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";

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
        const width = kind === "cover" ? 1600 : 900;
        const height = kind === "cover" ? 500 : 900;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser couldn't prepare this image. Please try again.");
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("We couldn't finish cropping this image. Please try again."));
            return;
          }
          resolve(new File([blob], kind === "cover" ? "tmd-cover.jpg" : "tmd-avatar.jpg", {
            type: "image/jpeg",
            lastModified: Date.now(),
          }));
        }, "image/jpeg", 0.94);
      } catch (error) {
        reject(error instanceof Error ? error : new Error("We couldn't crop this image."));
      }
    };
    image.onerror = () => reject(new Error("This image couldn't be opened. Try another photo."));
    image.src = imageSrc;
  });
}

export default function TMDImageCropper({ file, kind, onCancel, onApply }: Props) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isCover = kind === "cover";

  useEffect(() => {
    setMounted(true);
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedArea(areaPixels);
  }, []);

  async function saveCrop() {
    if (!imageUrl || !croppedArea || busy) return;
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

  if (!mounted || !imageUrl) return null;

  return createPortal(
    <div data-tmd-cropper-overlay="true" className="fixed inset-0 z-[2147483000] h-[100dvh] w-screen overflow-hidden overscroll-none bg-black" style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: 0, width: "100vw", height: "100dvh", zIndex: 2147483000 }}>
      <section role="dialog" aria-modal="true" aria-labelledby="tmd-crop-title"
        className="flex h-full w-full flex-col bg-[#070707] text-white">
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="min-w-0">
            <p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT</p>
            <h2 id="tmd-crop-title" className="mt-1 text-xl font-black tracking-tight">
              {isCover ? "Edit cover photo" : "Edit profile photo"}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">Move the photo with one finger. Pinch to zoom.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Cancel editing"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151515] text-2xl text-white disabled:opacity-40">×</button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-0 py-6">
          <div className="w-full shrink-0 px-0">
            <div className={isCover
              ? "relative mx-auto aspect-[16/5] w-full overflow-hidden bg-[#171717] ring-1 ring-white/15"
              : "relative mx-auto aspect-square w-[min(78vw,390px)] overflow-hidden rounded-full bg-[#171717] ring-1 ring-white/15"
            }>
              <Cropper
                image={imageUrl}
                crop={crop}
                zoom={zoom}
                minZoom={1}
                maxZoom={5}
                aspect={isCover ? 16 / 5 : 1}
                objectFit="cover"
                restrictPosition
                showGrid={false}
                zoomWithScroll={false}
                cropShape={isCover ? "rect" : "round"}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
                style={{
                  containerStyle: { background: "#080808", touchAction: "none" },
                  mediaStyle: { touchAction: "none" },
                  cropAreaStyle: { border: isCover ? "1px solid rgba(255,255,255,.72)" : "2px solid rgba(255,255,255,.82)" },
                }}
              />
            </div>
          </div>
          <div className="px-6 text-center">
            <p className="text-sm font-semibold text-white">Make it yours.</p>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              {isCover ? "Your photo will fill the cover frame. Drag and pinch until it looks right." : "Drag and pinch to frame your profile picture."}
            </p>
            {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
          </div>
        </main>

        <footer className="flex shrink-0 gap-3 border-t border-white/10 bg-[#080808] px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onCancel} disabled={busy}
            className="min-h-14 flex-1 rounded-full border border-white/15 px-5 py-4 text-sm font-bold text-zinc-200 disabled:opacity-40">Cancel</button>
          <button type="button" onClick={saveCrop} disabled={busy || !croppedArea}
            className="min-h-14 flex-1 rounded-full bg-[#e53945] px-5 py-4 text-sm font-black text-white disabled:opacity-50">
            {busy ? "Saving crop…" : "Save Crop"}
          </button>
        </footer>
      </section>
    </div>,
    document.body
  );
}
