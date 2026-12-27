"use client";

import { useState } from "react";

type Settings = {
  monetization_status: "disabled" | "setup" | "test" | "live" | "suspended";
  music_enabled: boolean;
  series_enabled: boolean;
  memberships_enabled: boolean;
  advertising_enabled: boolean;
  sponsorships_enabled: boolean;
  premium_content_enabled: boolean;
  merch_checkout_enabled: boolean;
  membership_monthly_price_cents: number;
  creator_share_percent: number | null;
  music_min_play_seconds: number | null;
  episode_min_watch_seconds: number | null;
  episode_min_watch_percent: number | null;
  minimum_payout_cents: number | null;
  payout_schedule: "monthly" | "quarterly" | "manual" | null;
  square_connection_status: string;
  square_environment: string;
  square_location_id: string | null;
  square_locations: { id: string; name: string; status: string; currency?: string }[];
  square_membership_plan_variation_id: string | null;
  payout_provider_status: string;
};

const numberValue = (value: string) => value.trim() === "" ? null : Number(value);
const money = (cents: number) => "$" + (cents / 100).toFixed(2);

export default function MonetizationControls({ initialSettings }: { initialSettings: Settings | null }) {
  const [settings, setSettings] = useState<Settings | null>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [settingUpPlan, setSettingUpPlan] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  if (!settings) return <section className="mt-7 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-5"><h2 className="font-black">Monetization controls</h2><p className="mt-2 text-sm leading-6 text-zinc-400">The platform monetization migration must be applied before these controls can be used. No monetization is active.</p></section>;
  const currentSettings: Settings = settings;

  const update = (patch: Partial<Settings>) => setSettings(current => current ? { ...current, ...patch } : current);
  const toggle = (key: keyof Settings, label: string) => (
    <label key={String(key)} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-3">
      <span className="text-sm font-semibold">{label}</span>
      <input type="checkbox" checked={Boolean(currentSettings[key])} onChange={event => update({ [key]: event.target.checked } as Partial<Settings>)} className="h-5 w-5 accent-red-500" />
    </label>
  );
  const field = (label: string, value: number | null, onChange: (value: string) => void, suffix = "") => (
    <label className="block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</span><div className="flex items-center rounded-xl border border-white/10 bg-black/30 px-3"><input type="number" min="0" step="any" value={value ?? ""} onChange={event => onChange(event.target.value)} placeholder="Set by CEO" className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none" />{suffix && <span className="text-xs text-zinc-500">{suffix}</span>}</div></label>
  );

  async function setupMembershipPlan() {
    setSettingUpPlan(true); setNotice(""); setError("");
    try {
      const response = await fetch("/api/admin/square/membership-plan", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Membership plan setup failed.");
      update({ square_membership_plan_variation_id: result.variationId });
      setNotice(result.message || "Membership plan connected.");
    } catch (e) { setError(e instanceof Error ? e.message : "Membership plan setup failed."); }
    finally { setSettingUpPlan(false); }
  }

  async function save() {
    setSaving(true); setNotice(""); setError("");
    try {
      const response = await fetch("/api/admin/monetization/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monetization_status: currentSettings.monetization_status,
          music_enabled: currentSettings.music_enabled,
          series_enabled: currentSettings.series_enabled,
          memberships_enabled: currentSettings.memberships_enabled,
          advertising_enabled: currentSettings.advertising_enabled,
          sponsorships_enabled: currentSettings.sponsorships_enabled,
          premium_content_enabled: currentSettings.premium_content_enabled,
          merch_checkout_enabled: currentSettings.merch_checkout_enabled,
          membership_monthly_price_cents: currentSettings.membership_monthly_price_cents,
          creator_share_percent: currentSettings.creator_share_percent,
          music_min_play_seconds: currentSettings.music_min_play_seconds,
          episode_min_watch_seconds: currentSettings.episode_min_watch_seconds,
          episode_min_watch_percent: currentSettings.episode_min_watch_percent,
          minimum_payout_cents: currentSettings.minimum_payout_cents,
          payout_schedule: currentSettings.payout_schedule,
          square_location_id: currentSettings.square_location_id,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save monetization currentSettings.");
      setSettings(result.settings);
      setNotice(result.message || "CEO monetization settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save monetization currentSettings.");
    } finally { setSaving(false); }
  }

  return (
    <section className="mt-7 rounded-2xl border border-red-500/20 bg-[radial-gradient(ellipse_at_100%_0%,rgba(220,38,38,.10),transparent_55%),#101010] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[9px] font-black tracking-[.24em] text-red-300">CEO-ONLY CONFIGURATION</p><h2 className="mt-1 text-2xl font-black">Monetization controls</h2><p className="mt-2 max-w-xl text-xs leading-5 text-zinc-400">You control revenue sources, creator share, qualification rules, and payout requirements. Artists cannot edit these currentSettings.</p></div>
        <span className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-zinc-300">{currentSettings.monetization_status}</span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Platform mode</span><select value={currentSettings.monetization_status} onChange={e => update({ monetization_status: e.target.value as Settings["monetization_status"] })} className="w-full rounded-xl border border-white/10 bg-[#080808] px-3 py-3 text-sm text-white"><option value="disabled">Disabled</option><option value="setup">Setup only</option><option value="test">Test mode</option><option value="live">Live (guarded)</option><option value="suspended">Suspended</option></select></label>
        {field("District membership price", currentSettings.membership_monthly_price_cents / 100, value => update({ membership_monthly_price_cents: Math.round(Number(value) * 100) }), "USD / month")}
      </div>

      <div className="mt-6"><p className="mb-3 text-[9px] font-black tracking-[.2em] text-red-300">REVENUE SOURCES</p><div className="grid gap-2 sm:grid-cols-2">
        {toggle("music_enabled","Music streaming revenue")}
        {toggle("series_enabled","Series & video revenue")}
        {toggle("memberships_enabled","$4.99 District memberships")}
        {toggle("advertising_enabled","Advertising")}
        {toggle("sponsorships_enabled","Sponsorships")}
        {toggle("premium_content_enabled","Premium rentals & purchases")}
        {toggle("merch_checkout_enabled","Merch checkout")}
      </div></div>

      <div className="mt-6"><p className="mb-3 text-[9px] font-black tracking-[.2em] text-red-300">CREATOR EARNINGS & QUALIFICATION</p><div className="grid gap-3 sm:grid-cols-2">
        {field("Creator share (not preselected)", currentSettings.creator_share_percent, value => update({ creator_share_percent: numberValue(value) }), "% of eligible net pool")}
        {field("Minimum qualified music play", currentSettings.music_min_play_seconds, value => update({ music_min_play_seconds: numberValue(value) }), "seconds")}
        {field("Minimum qualified episode watch", currentSettings.episode_min_watch_seconds, value => update({ episode_min_watch_seconds: numberValue(value) }), "seconds")}
        {field("Episode watch threshold", currentSettings.episode_min_watch_percent, value => update({ episode_min_watch_percent: numberValue(value) }), "% of runtime")}
        {field("Minimum payout", currentSettings.minimum_payout_cents === null ? null : currentSettings.minimum_payout_cents / 100, value => update({ minimum_payout_cents: value.trim() === "" ? null : Math.round(Number(value) * 100) }), "USD")}
        <label className="block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Payout schedule</span><select value={currentSettings.payout_schedule || ""} onChange={e => update({ payout_schedule: (e.target.value || null) as Settings["payout_schedule"] })} className="w-full rounded-xl border border-white/10 bg-[#080808] px-3 py-3 text-sm text-white"><option value="">Choose later</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="manual">Manual CEO review</option></select></label>
      </div></div>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/30 p-3"><p className="text-[9px] font-bold tracking-wider text-zinc-500">SQUARE CUSTOMER PAYMENTS</p><p className="mt-2 text-sm font-black capitalize">{currentSettings.square_connection_status.replaceAll("_"," ")} · {currentSettings.square_environment}</p><p className="mt-1 text-[10px] leading-4 text-zinc-500">Square access tokens are stored encrypted. Checkout stays blocked until a merchant location is selected and verified.</p><a href="/api/admin/square/connect" className="mt-3 inline-flex rounded-full border border-red-400/30 px-4 py-2 text-[10px] font-black text-red-200">{currentSettings.square_connection_status === "connected" ? "Reconnect Square" : "Connect Square"}</a>
          {currentSettings.square_locations?.length > 0 && <label className="mt-3 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-wider text-zinc-500">Checkout location</span><select value={currentSettings.square_location_id || ""} onChange={e => update({ square_location_id: e.target.value || null })} className="w-full rounded-xl border border-white/10 bg-[#080808] px-3 py-2.5 text-xs text-white"><option value="">Choose a Square location</option>{currentSettings.square_locations.filter(location => location.status === "ACTIVE").map(location => <option key={location.id} value={location.id}>{location.name}{location.currency ? " · " + location.currency : ""}</option>)}</select></label>}
          {currentSettings.square_connection_status === "connected" && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-[10px] text-zinc-500">{currentSettings.square_membership_plan_variation_id ? "Membership plan linked" : "Membership plan not linked"}</span>{!currentSettings.square_membership_plan_variation_id && <button type="button" disabled={settingUpPlan || !currentSettings.square_location_id} onClick={setupMembershipPlan} className="rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold text-zinc-200 disabled:opacity-40">{settingUpPlan ? "Creating…" : "Create $4.99 membership plan"}</button>}</div>}
        </div>
        <div className="rounded-xl border border-white/10 bg-black/30 p-3"><p className="text-[9px] font-bold tracking-wider text-zinc-500">CREATOR PAYOUT PROVIDER</p><p className="mt-2 text-sm font-black capitalize">{currentSettings.payout_provider_status.replaceAll("_"," ")}</p><p className="mt-1 text-[10px] leading-4 text-zinc-500">Creator payouts require a separate verified payout route and tax onboarding.</p></div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[.06] p-3 text-xs text-red-100">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-white/10 p-3 text-xs text-zinc-200">{notice}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-[10px] leading-4 text-zinc-500">Going live is blocked until the required revenue rules and payment connections are verified. Saving setup values does not collect payments or create earnings.</p><button type="button" disabled={saving} onClick={save} className="rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white disabled:opacity-50">{saving ? "Saving…" : "Save CEO controls"}</button></div>
    </section>
  );
}
