"use client";

import Cropper, { type Area } from "react-easy-crop";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";

type Props = {
  file: File;
  kind: "cover" | "avatar";
  onCancel: () => void;
  onApply: (file: File) => void | Promise<void>;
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
      await onApply(croppedFile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't crop that image. Please try again.");
      setBusy(false);
    }
  }

  if (!mounted || !imageUrl) return null;

  return createPortal(
    <div className="fixed inset-0 z-[2147483000] h-[100dvh] w-screen overflow-hidden overscroll-none bg-black" style={{ height: "100dvh", width: "100vw", touchAction: "none" }}>
      <section role="dialog" aria-modal="true" aria-labelledby="tmd-crop-title"
        className="relative flex h-full w-full flex-col overflow-hidden bg-[#070707] text-white">
        <header className="relative z-10 flex shrink-0 items-center justify-between border-b border-white/10 bg-[#080808] px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="min-w-0">
            <p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT</p>
            <h2 id="tmd-crop-title" className="mt-1 text-xl font-black tracking-tight">
              {isCover ? "Crop your cover photo" : "Crop your profile photo"}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">Drag to reposition. Pinch with two fingers to zoom.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Cancel editing"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#151515] text-2xl text-white disabled:opacity-40">×</button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-0 pb-4 pt-4">
          <div className="w-full shrink-0 px-0">
            <div className={isCover
              ? "relative mx-auto aspect-[16/5] w-full overflow-hidden bg-[#171717] ring-1 ring-white/20"
              : "relative mx-auto aspect-square w-[min(78vw,390px)] overflow-hidden rounded-full bg-[#171717] ring-1 ring-white/20"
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
                  cropAreaStyle: { border: isCover ? "2px solid rgba(255,255,255,.9)" : "2px solid rgba(255,255,255,.9)" },
                }}
              />
            </div>
          </div>
          <div className="px-6 text-center">
            <p className="text-sm font-bold text-white">Preview your crop</p>
            <p className="mt-1 text-xs leading-5 text-zinc-400">
              {isCover ? "Frame your photo inside the wide cover area. Your full crop will appear on your District profile." : "Center your photo inside the circle."}
            </p>
            {error && <p role="alert" className="mt-3 text-xs font-semibold text-red-300">{error}</p>}
          </div>
        </main>

        <footer className="relative z-30 flex shrink-0 flex-col gap-3 border-t border-white/15 bg-[#080808] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_32px_rgba(0,0,0,.8)]">
          <button type="button" onClick={saveCrop} disabled={busy || !croppedArea}
            aria-label={isCover ? "Save cover photo crop" : "Save profile photo crop"}
            className="flex min-h-[58px] w-full items-center justify-center rounded-full border border-red-400 bg-[#e53945] px-6 py-4 text-base font-black uppercase tracking-[.12em] text-white shadow-[0_8px_28px_rgba(229,57,69,.3)] disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? "Preparing your photo…" : "Save Crop"}
          </button>
          <button type="button" onClick={onCancel} disabled={busy}
            className="min-h-11 w-full rounded-full border border-white/15 bg-[#141414] px-5 py-3 text-sm font-bold text-zinc-300 disabled:opacity-40">Cancel and choose another photo</button>
        </footer>
      </section>
    </div>,
    document.body
  );
}
