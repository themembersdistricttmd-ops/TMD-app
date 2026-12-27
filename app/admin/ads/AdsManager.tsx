"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Metrics = { impressions: number; clicks: number; views: number; conversions: number; revenueCents: number };
type Campaign = {
  id: string; title: string; sponsor_name: string; description: string; creative_url: string | null;
  destination_url: string | null; placement: string; status: string; budget_cents: number;
  spent_cents: number; starts_at: string | null; ends_at: string | null;
  metadata: { format?: string; ad_breaks?: number[]; approval_status?: string; approved_at?: string | null } | null; metrics: Metrics;
};
const placements = [{ value: "series", label: "Series" }, { value: "music", label: "Music" }, { value: "feed", label: "Feed" }, { value: "story", label: "Stories" }, { value: "explore", label: "Explore" }, { value: "all", label: "All placements" }];
const formats = [{ value: "pre_roll", label: "Pre-roll · before trailer / track" }, { value: "mid_roll", label: "Mid-roll · episode commercial break" }, { value: "audio_interstitial", label: "Audio commercial · between songs" }, { value: "display", label: "Display / sponsored card" }];
const money = (cents: number) => (Number(cents || 0) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString() : "Not scheduled";

const emptyForm = { title: "", sponsor_name: "", description: "", creative_url: "", destination_url: "", placement: "series", format: "pre_roll", budget: "0", starts_at: "", ends_at: "", ad_breaks: "15, 30" };

export default function AdsManager() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [creativeFile, setCreativeFile] = useState<File | null>(null);
  const [creativePreview, setCreativePreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [metricsWarning, setMetricsWarning] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/ads", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ads could not be loaded.");
      setCampaigns(data.campaigns || []); setMetricsWarning(data.metricsWarning || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Ads could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!creativeFile) { setCreativePreview(""); return; }
    const url = URL.createObjectURL(creativeFile);
    setCreativePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [creativeFile]);

  const totals = useMemo(() => campaigns.reduce((a, c) => ({
    campaigns: a.campaigns + 1, active: a.active + (c.status === "active" ? 1 : 0),
    impressions: a.impressions + c.metrics.impressions, clicks: a.clicks + c.metrics.clicks,
    spend: a.spend + Number(c.spent_cents || 0),
  }), { campaigns: 0, active: 0, impressions: 0, clicks: 0, spend: 0 }), [campaigns]);

  async function createCampaign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const budget = Math.round(Number(form.budget || 0) * 100);
    const breaks = form.ad_breaks.split(",").map(x => Number(x.trim())).filter(Number.isFinite);
    if (!creativeFile) { setError("Upload the actual ad creative before publishing."); setSaving(false); return; }
    try {
      setUploading(true);
      const uploadForm = new FormData();
      uploadForm.append("file", creativeFile);
      uploadForm.append("format", form.format);
      const uploadResponse = await fetch("/api/admin/ads/upload", { method: "POST", body: uploadForm });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadData.error || "Ad creative upload failed.");
      const response = await fetch("/api/admin/ads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        title: form.title, sponsor_name: form.sponsor_name, description: form.description,
        creative_url: uploadData.url, destination_url: form.destination_url, placement: form.placement,
        format: form.format, budget_cents: budget, publish: true,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null, ad_breaks: breaks,
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Campaign could not be saved.");
      setNotice(data.campaign?.status === "scheduled" ? "Campaign published and scheduled. It will become eligible at its start time." : "Campaign published and approved in Ads Manager.");
      setForm(emptyForm); setCreativeFile(null); setShowForm(false); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Campaign could not be saved."); }
    finally { setSaving(false); setUploading(false); }
  }

  async function approveCampaign(campaign: Campaign) {
    setBusyId(campaign.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/ads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: campaign.id, approval_status: "approved" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Campaign approval could not be saved.");
      setNotice("Campaign approved. You can activate it once its dates and budget are ready.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Campaign approval could not be saved."); }
    finally { setBusyId(""); }
  }

  async function changeStatus(campaign: Campaign, status: string) {
    setBusyId(campaign.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/ads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: campaign.id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Campaign could not be updated.");
      setNotice(status === "active" ? "Campaign marked active in the Ads Manager. This does not guarantee an ad is being served until playback inventory is connected." : "Campaign status updated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Campaign could not be updated."); }
    finally { setBusyId(""); }
  }

  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin/insights" className="text-xs text-zinc-500 hover:text-white">← CEO Dashboard</Link>
    <div className="mt-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · CEO WORKSPACE</p><h1 className="mt-2 text-4xl font-black">Ads Manager<span className="text-red-400">.</span></h1><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Create sponsor campaigns, select where they belong, schedule commercial formats, and control campaign status from one place.</p></div><button onClick={() => setShowForm(v => !v)} className="rounded-xl bg-red-600 px-5 py-3 text-xs font-black text-white hover:bg-red-500">{showForm ? "Close campaign form" : "+ Create campaign"}</button></div>

    <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[["CAMPAIGNS", totals.campaigns], ["ACTIVE CAMPAIGNS", totals.active], ["IMPRESSIONS", totals.impressions], ["CLICKS", totals.clicks]].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.16em] text-zinc-500">{label}</p><p className="mt-3 text-2xl font-black tabular-nums">{Number(value).toLocaleString()}</p></div>)}
    </section>
    <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-500"><span>Recorded campaign spend: <b className="text-white">{money(totals.spend)}</b></span><span>CTR: <b className="text-white">{totals.impressions ? (totals.clicks / totals.impressions * 100).toFixed(2) + "%" : "—"}</b></span></div>

    {error && <p role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-100">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-xl border border-white/10 bg-white/[.04] p-3 text-xs text-zinc-200">{notice}</p>}
    {metricsWarning && <p className="mt-4 text-xs text-amber-200">{metricsWarning}</p>}

    {showForm && <form onSubmit={createCampaign} className="mt-6 rounded-2xl border border-red-500/25 bg-[#111] p-4 sm:p-6">
      <p className="text-[9px] font-black tracking-[.2em] text-red-300">NEW SPONSOR CAMPAIGN</p><h2 className="mt-1 text-2xl font-black">Build an ad</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-bold text-zinc-400">Campaign title<input required maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Example: Local business spotlight" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white outline-none focus:border-red-400/60"/></label>
        <label className="text-xs font-bold text-zinc-400">Sponsor / business name<input required maxLength={120} value={form.sponsor_name} onChange={e => setForm({ ...form, sponsor_name: e.target.value })} placeholder="Business name" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white outline-none focus:border-red-400/60"/></label>
        <label className="text-xs font-bold text-zinc-400 sm:col-span-2">Ad copy<textarea rows={3} maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the offer or business" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white outline-none focus:border-red-400/60"/></label>
        <div className="sm:col-span-2"><label className="text-xs font-bold text-zinc-400">Upload ad creative
          <input required type="file" accept={form.format === "display" ? "image/jpeg,image/png,image/webp,image/gif" : form.format === "audio_interstitial" ? "audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/flac,audio/aiff,audio/x-m4a" : "video/mp4,video/quicktime,video/webm"} onChange={e => setCreativeFile(e.target.files?.[0] || null)} className="mt-2 block w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white file:mr-3 file:rounded-lg file:border-0 file:bg-red-600 file:px-3 file:py-2 file:text-xs file:font-black"/>
        </label><p className="mt-2 text-[10px] text-zinc-500">{form.format === "display" ? "Image creative · JPG, PNG, WebP or GIF" : form.format === "audio_interstitial" ? "Audio creative · MP3, WAV, M4A, AAC, OGG, FLAC or AIFF" : "Video creative · MP4, MOV or WebM"} · Up to 500 MB</p>
        {creativeFile && <div className="mt-3 rounded-xl border border-white/10 bg-black/50 p-3"><p className="text-xs font-bold text-white">{creativeFile.name}</p><p className="mt-1 text-[10px] text-zinc-500">{(creativeFile.size / 1024 / 1024).toFixed(1)} MB · {creativeFile.type}</p>{creativePreview && creativeFile.type.startsWith("image/") && <img src={creativePreview} alt="Ad creative preview" className="mt-3 max-h-56 rounded-lg object-contain"/>}{creativePreview && creativeFile.type.startsWith("video/") && <video src={creativePreview} controls playsInline className="mt-3 max-h-56 w-full rounded-lg"/>}{creativePreview && creativeFile.type.startsWith("audio/") && <audio src={creativePreview} controls className="mt-3 w-full"/>}</div>}</div>
        <label className="text-xs font-bold text-zinc-400">Destination URL<input type="url" value={form.destination_url} onChange={e => setForm({ ...form, destination_url: e.target.value })} placeholder="https://… business website" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white outline-none focus:border-red-400/60"/></label>
        <label className="text-xs font-bold text-zinc-400">Placement<select value={form.placement} onChange={e => setForm({ ...form, placement: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white">{placements.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
        <label className="text-xs font-bold text-zinc-400">Ad format<select value={form.format} onChange={e => setForm({ ...form, format: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white">{formats.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select></label>
        <label className="text-xs font-bold text-zinc-400">Campaign budget (USD)<input type="number" min="0" step="0.01" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white outline-none"/></label>
        <label className="text-xs font-bold text-zinc-400">Start date / time<input type="datetime-local" value={form.starts_at} onChange={e => setForm({ ...form, starts_at: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white"/></label>
        <label className="text-xs font-bold text-zinc-400">End date / time<input type="datetime-local" value={form.ends_at} onChange={e => setForm({ ...form, ends_at: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white"/></label>
        {(form.format === "mid_roll") && <label className="text-xs font-bold text-zinc-400 sm:col-span-2">Episode break points (minutes, comma separated)<input value={form.ad_breaks} onChange={e => setForm({ ...form, ad_breaks: e.target.value })} placeholder="15, 30" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white"/><span className="mt-1 block text-[10px] text-zinc-600">Stored with the campaign for the playback integration; the current player must be wired to these slots before ads can play.</span></label>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-lg text-[10px] leading-4 text-zinc-500">New campaigns are saved as drafts. Upload the asset to an approved host and paste its URL here. Saving does not start delivery or charge the sponsor.</p><button disabled={saving} className="rounded-xl bg-red-600 px-6 py-3 text-xs font-black disabled:opacity-50">{saving ? "Saving…" : "Save campaign draft"}</button></div>
    </form>}

    <section className="mt-8"><div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">CAMPAIGN CONTROL</p><h2 className="mt-1 text-2xl font-black">Your campaigns</h2></div><button onClick={() => void load()} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-300 hover:bg-white/5">Refresh</button></div>
      {loading ? <p className="mt-4 text-sm text-zinc-500">Loading campaign records…</p> : campaigns.length === 0 ? <div className="mt-4 rounded-2xl border border-dashed border-white/10 p-8 text-center"><p className="font-bold">No campaigns yet</p><p className="mt-2 text-xs text-zinc-500">Create your first sponsor campaign when you're ready.</p></div> : <div className="mt-4 space-y-3">{campaigns.map(c => <article key={c.id} className="rounded-2xl border border-white/10 bg-[#101010] p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-[9px] font-black tracking-wider text-red-300">{c.sponsor_name}</p><h3 className="mt-1 text-lg font-black">{c.title}</h3><p className="mt-1 text-xs text-zinc-500">{c.placement.toUpperCase()} · {(c.metadata?.format || "display").replaceAll("_", " ").toUpperCase()}</p></div><div className="flex flex-wrap gap-2"><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-zinc-300">{c.status}</span><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-zinc-400">{c.metadata?.approval_status || "pending approval"}</span></div></div>
        {c.description && <p className="mt-3 text-xs leading-5 text-zinc-400">{c.description}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{[["BUDGET", money(c.budget_cents)], ["SPENT", money(c.spent_cents)], ["IMPRESSIONS", c.metrics.impressions.toLocaleString()], ["CLICKS", c.metrics.clicks.toLocaleString()], ["CTR", c.metrics.impressions ? (c.metrics.clicks / c.metrics.impressions * 100).toFixed(2) + "%" : "—"]].map(([label,value]) => <div key={label} className="rounded-lg bg-white/[.035] p-3"><p className="text-[8px] font-black tracking-wider text-zinc-600">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>)}</div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] text-zinc-600">Starts: {dateLabel(c.starts_at)} · Ends: {dateLabel(c.ends_at)}</p><div className="flex flex-wrap gap-2">{c.metadata?.approval_status !== "approved" && <button disabled={busyId === c.id} onClick={() => void approveCampaign(c)} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] font-black disabled:opacity-50">{busyId === c.id ? "Saving…" : "Approve campaign"}</button>}{c.status !== "active" && <button disabled={busyId === c.id} onClick={() => void changeStatus(c, "active")} className="rounded-lg bg-red-600 px-3 py-2 text-[10px] font-black disabled:opacity-50">Activate</button>}{c.status === "active" && <button disabled={busyId === c.id} onClick={() => void changeStatus(c, "paused")} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] font-black disabled:opacity-50">Pause</button>}{!["completed","cancelled"].includes(c.status) && <button disabled={busyId === c.id} onClick={() => void changeStatus(c, "cancelled")} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-400 disabled:opacity-50">Stop</button>}</div></div>
      </article>)}</div>}
    </section>
    <p className="mt-8 rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-4 text-[10px] leading-5 text-amber-100/70">Publishing makes the campaign approved and active or scheduled in the manager. Serving ads inside the Series and Music players, sponsor billing, and verified delivery analytics still require their playback and payment integrations.</p>
  </div></main>;
}
