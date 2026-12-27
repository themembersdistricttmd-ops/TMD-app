"use client";

import { useState } from "react";

type Settings = {
  monetization_enabled: boolean;
  memberships_enabled: boolean;
  merch_checkout_enabled: boolean;
  premium_content_enabled: boolean;
  music_streaming_enabled: boolean;
  series_streaming_enabled: boolean;
  ads_enabled: boolean;
  sponsorships_enabled: boolean;
  creator_share_percent: number;
  platform_share_percent: number;
  minimum_payout_cents: number;
  payout_schedule: string;
  music_qualification_seconds: number;
  series_qualification_percent: number;
  square_connection_status: string;
  square_membership_plan_variation_id?: string | null;
  payout_provider_status: string;
};

const switches: { key: keyof Settings; label: string }[] = [
  { key: "memberships_enabled", label: "District memberships · $4.99/month" },
  { key: "merch_checkout_enabled", label: "TMD Closet checkout" },
  { key: "premium_content_enabled", label: "Premium rentals and purchases" },
  { key: "music_streaming_enabled", label: "Music streaming revenue" },
  { key: "series_streaming_enabled", label: "Series and video revenue" },
  { key: "ads_enabled", label: "Advertising" },
  { key: "sponsorships_enabled", label: "Sponsorships" },
];

export default function MonetizationControls({ initialSettings }: { initialSettings: Settings | null }) {
  const [settings, setSettings] = useState<Settings | null>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (!settings) return;
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/monetization/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(switches.map(({ key }) => [key, settings[key]])),
          creator_share_percent: settings.creator_share_percent,
          minimum_payout_cents: settings.minimum_payout_cents,
          payout_schedule: settings.payout_schedule,
          music_qualification_seconds: settings.music_qualification_seconds,
          series_qualification_percent: settings.series_qualification_percent,
          square_membership_plan_variation_id: settings.square_membership_plan_variation_id || "",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Settings could not be saved.");
      setSettings(result.settings);
      setMessage("CEO monetization settings saved. Payment collection remains disabled.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Settings could not be saved.");
    } finally { setSaving(false); }
  }

  if (!settings) return <section className="mt-7 rounded-2xl border border-white/10 bg-[#101010] p-5"><h2 className="text-xl font-black">Monetization controls</h2><p className="mt-2 text-sm text-zinc-400">The default monetization settings row is unavailable. No payment setting was changed.</p></section>;

  const update = (patch: Partial<Settings>) => setSettings(current => current ? { ...current, ...patch } : current);
  const field = (label: string, key: "creator_share_percent" | "minimum_payout_cents" | "music_qualification_seconds" | "series_qualification_percent", suffix: string) => (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</span>
      <div className="flex items-center rounded-xl border border-white/10 bg-black/30 px-3">
        <input type="number" min="1" step="any" value={settings[key]} onChange={event => update({ [key]: Number(event.target.value) } as Partial<Settings>)} className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none" />
        <span className="text-xs text-zinc-500">{suffix}</span>
      </div>
    </label>
  );

  return (
    <section className="mt-7 rounded-2xl border border-red-500/20 bg-[#101010] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[9px] font-black tracking-[.24em] text-red-300">CEO-ONLY CONFIGURATION</p><h2 className="mt-1 text-2xl font-black">Monetization controls</h2><p className="mt-2 max-w-xl text-xs leading-5 text-zinc-400">Configure revenue sources and creator accounting. These controls do not activate live checkout or send payouts.</p></div>
        <span className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-zinc-300">{settings.monetization_enabled ? "Enabled flag" : "Setup mode"}</span>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {switches.map(({ key, label }) => <label key={key} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-3"><span className="text-sm font-semibold">{label}</span><input type="checkbox" checked={Boolean(settings[key])} onChange={event => update({ [key]: event.target.checked } as Partial<Settings>)} className="h-5 w-5 accent-red-500" /></label>)}
      </div>
      <div className="mt-6"><p className="mb-3 text-[9px] font-black tracking-[.2em] text-red-300">CREATOR EARNINGS & QUALIFICATION</p><div className="grid gap-3 sm:grid-cols-2">
        {field("Creator share", "creator_share_percent", "% of eligible net pool")}
        {field("Minimum payout threshold", "minimum_payout_cents", "cents")}
        {field("Qualified music play", "music_qualification_seconds", "seconds")}
        {field("Qualified series watch", "series_qualification_percent", "% of runtime")}
        <label className="block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Payout schedule</span><select value={settings.payout_schedule} onChange={event => update({ payout_schedule: event.target.value })} className="w-full rounded-xl border border-white/10 bg-[#080808] px-3 py-3 text-sm text-white"><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="manual">Manual CEO review</option></select></label>
      </div></div>
      <label className="mt-4 block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Square $4.99 monthly membership plan variation ID</span><input type="text" value={settings.square_membership_plan_variation_id || ""} onChange={event => update({ square_membership_plan_variation_id: event.target.value } as Partial<Settings>)} placeholder="Square catalog subscription plan variation ID" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-red-400/50" /><span className="mt-1 block text-[10px] text-zinc-600">Checkout verifies this Square plan is monthly and priced at $4.99 before creating a subscription link.</span></label>
      <div className="mt-6 grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-white/10 bg-black/30 p-3"><p className="text-[9px] font-bold tracking-wider text-zinc-500">SQUARE CUSTOMER PAYMENTS</p><p className="mt-2 text-sm font-black capitalize">{settings.square_connection_status.replaceAll("_", " ")}</p><p className="mt-1 text-[10px] text-zinc-500">Square connection and bank settlement remain separate final setup steps.</p></div><div className="rounded-xl border border-white/10 bg-black/30 p-3"><p className="text-[9px] font-bold tracking-wider text-zinc-500">CREATOR PAYOUTS</p><p className="mt-2 text-sm font-black capitalize">{settings.payout_provider_status.replaceAll("_", " ")}</p><p className="mt-1 text-[10px] text-zinc-500">Creator payout processing requires its own verified payment route.</p></div></div>
      {settings.square_connection_status !== "connected" && <a href="/api/monetization/square/connect" className="mt-4 inline-flex rounded-full border border-red-400/30 bg-red-500/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-red-100 hover:bg-red-500/20">Connect Square securely ↗</a>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 p-3 text-xs text-red-100">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-xl border border-white/10 p-3 text-xs text-zinc-200">{message}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-[10px] leading-4 text-zinc-500">All switches remain configuration only until the corresponding payment, rights, reconciliation, and payout paths pass testing.</p><button type="button" disabled={saving} onClick={save} className="rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white disabled:opacity-50">{saving ? "Saving…" : "Save CEO controls"}</button></div>
    </section>
  );
}
