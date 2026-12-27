"use client";

import { useEffect, useState } from "react";

type Ad = {
  id: string;
  advertiserName: string;
  campaignName: string;
  placement: string;
  creativeReference: string | null;
  destinationUrl: string | null;
  impressionEventKey: string;
  clickEventKey: string;
};

export default function TMDAdSlot({ placement }: { placement: "feed" | "music" | "series" | "explore" | "closet" }) {
  const [ad, setAd] = useState<Ad | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/ads?placement=" + encodeURIComponent(placement), { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(result => {
        if (!active || !result?.campaign || !result.impressionEventKey || !result.clickEventKey) return;
        const next: Ad = { ...result.campaign, impressionEventKey: result.impressionEventKey, clickEventKey: result.clickEventKey };
        setAd(next);
        void fetch("/api/ads", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaignId: next.id, eventType: "impression", eventKey: next.impressionEventKey }),
        }).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [placement]);

  if (!ad) return null;
  const destination = ad.destinationUrl && /^https?:\/\//i.test(ad.destinationUrl) ? ad.destinationUrl : undefined;
  const creative = ad.creativeReference;
  const content = (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">
      {creative && <img src={creative} alt="" loading="lazy" className="max-h-56 w-full object-cover" />}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0"><p className="text-[9px] font-black tracking-[.2em] text-zinc-500">SPONSORED · {ad.advertiserName}</p><p className="mt-1 truncate text-sm font-black text-white">{ad.campaignName}</p></div>
        <span className="rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold text-zinc-300">Learn more ↗</span>
      </div>
    </div>
  );

  if (!destination) return <aside aria-label="Sponsored content" className="my-6">{content}</aside>;
  return <aside aria-label="Sponsored content" className="my-6"><a href={destination} target="_blank" rel="noreferrer" onClick={() => {
    void fetch("/api/ads", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId: ad.id, eventType: "click", eventKey: ad.clickEventKey }),
    }).catch(() => undefined);
  }}>{content}</a></aside>;
}
