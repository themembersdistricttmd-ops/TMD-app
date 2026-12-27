"use client";

import { useState } from "react";

type EventRow = { id: string; artist_id: string; event_type: string; event_key: string; quantity: number; creator_earning_cents: number; gross_revenue_cents: number; status: string; occurred_at: string; artist_name?: string };
type RightsRow = { id: string; content_type: string; content_id: string; artist_id: string; rights_status: string; master_rights_confirmed: boolean; publishing_rights_confirmed: boolean; video_license_confirmed: boolean; notes: string };
type RevenueRow = { id: string; source: string; provider_event_id: string; gross_cents: number; net_cents: number; creator_pool_cents: number; platform_revenue_cents: number; status: string; occurred_at: string };
type CampaignRow = { id: string; advertiser_name: string; campaign_name: string; placement: string; status: string; budget_cents: number; spent_cents: number };
type ArtistOption = { id: string; stage_name: string };
type ContentOption = { id: string; title: string; artist_id?: string | null };

type Props = {
  events: EventRow[];
  rights: RightsRow[];
  revenue: RevenueRow[];
  campaigns: CampaignRow[];
  artists: ArtistOption[];
  music: ContentOption[];
  episodes: ContentOption[];
  statements: { id: string; artist_id: string; period_start: string; period_end: string; total_earnings_cents: number; status: string }[];
};

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(cents || 0) / 100);
const today = new Date().toISOString().slice(0, 10);
const monthStart = today.slice(0, 8) + "01";

export default function MonetizationOperations(props: Props) {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [contentType, setContentType] = useState("music");
  const [contentId, setContentId] = useState("");
  const [artistId, setArtistId] = useState("");
  const [master, setMaster] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [video, setVideo] = useState(false);
  const [rightsNotes, setRightsNotes] = useState("");
  const [poolSource, setPoolSource] = useState("music_streaming_pool");
  const [poolReference, setPoolReference] = useState("");
  const [poolEventId, setPoolEventId] = useState("");
  const [gross, setGross] = useState("");
  const [tax, setTax] = useState("0");
  const [fees, setFees] = useState("0");
  const [periodStart, setPeriodStart] = useState(monthStart);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [campaignAdvertiser, setCampaignAdvertiser] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [campaignPlacement, setCampaignPlacement] = useState("feed");
  const [campaignBudget, setCampaignBudget] = useState("");
  const [statementArtist, setStatementArtist] = useState("");

  async function run(action: string, payload: Record<string, unknown> = {}) {
    setBusy(action); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/monetization/operations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The operation failed.");
      setNotice(result.message || "Saved. Refreshing the finance workspace…");
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The operation failed.");
    } finally { setBusy(""); }
  }

  const contentOptions = contentType === "music" ? props.music : props.episodes;
  const selectedContent = contentOptions.find(item => item.id === contentId);

  return (
    <section className="mt-9 space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[9px] font-black tracking-[.25em] text-red-300">CEO OPERATIONS</p><h2 className="mt-1 text-2xl font-black">Monetization workbench</h2></div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-bold tracking-wider text-zinc-400">CEO ACCESS ONLY</span>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[.06] p-3 text-xs text-red-100">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-white/10 p-3 text-xs text-zinc-200">{notice}</p>}

      <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">RIGHTS & CLEARANCE</p><h3 className="mt-1 text-xl font-black">Content rights approvals</h3></div><span className="text-[10px] text-zinc-500">{props.rights.length} records</span></div>
        <p className="mt-2 text-xs leading-5 text-zinc-500">A title cannot earn from qualified plays until its rights record is approved. Music requires master and publishing confirmation; episodes require video-license confirmation.</p>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); void run("update_content_rights", { contentType, contentId, artistId, status: "approved", masterRightsConfirmed: master, publishingRightsConfirmed: publishing, videoLicenseConfirmed: video, documentationReference: rightsNotes }); }}>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Content type<select value={contentType} onChange={e => { setContentType(e.target.value); setContentId(""); }} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="music">Music release</option><option value="episode">Series episode</option></select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Content<select required value={contentId} onChange={e => { const id = e.target.value; setContentId(id); const item = contentOptions.find(x => x.id === id); if (item?.artist_id) setArtistId(item.artist_id); }} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="">Choose content</option>{contentOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Creator / rights holder<select required value={artistId} onChange={e => setArtistId(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="">Choose creator</option>{props.artists.map(item => <option key={item.id} value={item.id}>{item.stage_name}</option>)}</select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Documentation reference<input value={rightsNotes} onChange={e => setRightsNotes(e.target.value)} placeholder="Contract / license reference" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            {contentType === "music" ? <><label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={master} onChange={e => setMaster(e.target.checked)} className="accent-red-500" />Master rights confirmed</label><label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={publishing} onChange={e => setPublishing(e.target.checked)} className="accent-red-500" />Publishing rights confirmed</label></> : <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={video} onChange={e => setVideo(e.target.checked)} className="accent-red-500" />Video license confirmed</label>}
          </div>
          <button disabled={busy !== "" || !contentId || !artistId} className="rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white disabled:opacity-40 sm:col-span-2">{busy === "update_content_rights" ? "Saving…" : "Approve rights & enable qualification"}</button>
        </form>
        {props.rights.length > 0 && <div className="mt-5 space-y-2">{props.rights.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold">{item.content_type.toUpperCase()} · {item.content_id.slice(0, 8)}…</p><p className="mt-1 text-[10px] text-zinc-500">Creator {item.artist_id.slice(0, 8)}… · master {item.master_rights_confirmed ? "yes" : "no"} · publishing {item.publishing_rights_confirmed ? "yes" : "no"} · video {item.video_license_confirmed ? "yes" : "no"}</p></div><span className="text-[10px] capitalize text-zinc-300">{item.rights_status}</span></article>)}</div>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">QUALIFIED ACTIVITY</p><h3 className="mt-1 text-xl font-black">Review creator events</h3></div><span className="text-[10px] text-zinc-500">{props.events.filter(e => e.status === "pending").length} pending</span></div>
        <p className="mt-2 text-xs text-zinc-500">Approving an event confirms the activity passed review; it does not create earnings. A settled revenue pool must be recorded and allocated separately.</p>
        {!props.events.length ? <p className="mt-4 text-sm text-zinc-600">No playback events have been recorded.</p> : <div className="mt-4 space-y-2">{props.events.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div className="min-w-0"><p className="text-xs font-bold capitalize">{item.event_type.replaceAll("_", " ")} · {item.artist_name || item.artist_id.slice(0, 8)}</p><p className="mt-1 text-[10px] text-zinc-500">{item.quantity} event(s) · {new Date(item.occurred_at).toLocaleDateString()} · currently {money(item.creator_earning_cents)}</p></div>{item.status === "pending" ? <div className="flex gap-2"><button disabled={busy !== ""} onClick={() => void run("review_earning_event", { eventId: item.id, status: "approved" })} className="rounded-full bg-white px-3 py-2 text-[10px] font-black text-black disabled:opacity-40">Approve</button><button disabled={busy !== ""} onClick={() => void run("review_earning_event", { eventId: item.id, status: "rejected" })} className="rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold text-zinc-300 disabled:opacity-40">Reject</button></div> : <span className="text-[10px] capitalize text-zinc-500">{item.status}</span>}</article>)}</div>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <p className="text-[9px] font-black tracking-[.2em] text-red-300">REVENUE LEDGER</p><h3 className="mt-1 text-xl font-black">Record a verified streaming pool</h3>
        <p className="mt-2 text-xs leading-5 text-zinc-500">Enter revenue only after it has actually been received and reconciled to a statement. This does not estimate streaming revenue or create money from plays.</p>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); void run("record_streaming_pool", { source: poolSource, reference: poolReference, providerEventId: poolEventId, grossCents: Math.round(Number(gross) * 100), taxCents: Math.round(Number(tax || 0) * 100), feeCents: Math.round(Number(fees || 0) * 100) }); }}>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Pool source<select value={poolSource} onChange={e => setPoolSource(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="music_streaming_pool">Music streaming pool</option><option value="series_streaming_pool">Series streaming pool</option></select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Statement / evidence reference<input required value={poolReference} onChange={e => setPoolReference(e.target.value)} placeholder="Distributor or ad statement ID" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Unique record ID<input required value={poolEventId} onChange={e => setPoolEventId(e.target.value)} placeholder="Unique statement reference" className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Gross received (USD)<input required type="number" min="0.01" step="0.01" value={gross} onChange={e => setGross(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Tax withheld (USD)<input type="number" min="0" step="0.01" value={tax} onChange={e => setTax(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Processing / distributor fees (USD)<input type="number" min="0" step="0.01" value={fees} onChange={e => setFees(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <button disabled={busy !== ""} className="rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white disabled:opacity-40 sm:col-span-2">{busy === "record_streaming_pool" ? "Recording…" : "Record reconciled revenue"}</button>
        </form>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Allocation period start<input type="date" value={periodStart} onChange={e => setPeriodStart(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Allocation period end<input type="date" value={periodEnd} onChange={e => setPeriodEnd(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white" /></label>
        </div>
        {!props.revenue.length ? <p className="mt-4 text-sm text-zinc-600">No platform revenue transactions recorded.</p> : <div className="mt-4 space-y-2">{props.revenue.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold capitalize">{item.source.replaceAll("_", " ")}</p><p className="mt-1 text-[10px] text-zinc-500">Gross {money(item.gross_cents)} · net {money(item.net_cents)} · creator pool {money(item.creator_pool_cents)} · TMD {money(item.platform_revenue_cents)}</p></div>{["music_streaming_pool","series_streaming_pool"].includes(item.source) && item.status === "settled" && Number(item.creator_pool_cents) === 0 ? <button disabled={busy !== ""} onClick={() => void run("allocate_creator_pool", { revenueTransactionId: item.id, periodStart, periodEnd })} className="rounded-full border border-red-400/30 px-3 py-2 text-[10px] font-black text-red-200 disabled:opacity-40">Allocate pool</button> : <span className="text-[10px] capitalize text-zinc-500">{item.status}</span>}</article>)}</div>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <p className="text-[9px] font-black tracking-[.2em] text-red-300">ADVERTISING & SPONSORSHIPS</p><h3 className="mt-1 text-xl font-black">Create an ad campaign</h3>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); void run("create_ad_campaign", { advertiserName: campaignAdvertiser, campaignName, placement: campaignPlacement, budgetCents: Math.round(Number(campaignBudget) * 100) }); }}>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Advertiser<input required value={campaignAdvertiser} onChange={e => setCampaignAdvertiser(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Campaign name<input required value={campaignName} onChange={e => setCampaignName(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Placement<select value={campaignPlacement} onChange={e => setCampaignPlacement(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="feed">Feed</option><option value="music">Music</option><option value="series">Series</option><option value="explore">Explore</option><option value="closet">Closet</option></select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Budget (USD)<input required type="number" min="0.01" step="0.01" value={campaignBudget} onChange={e => setCampaignBudget(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white" /></label>
          <button disabled={busy !== ""} className="rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white disabled:opacity-40 sm:col-span-2">{busy === "create_ad_campaign" ? "Creating…" : "Save campaign as draft"}</button>
        </form>
        {props.campaigns.length > 0 && <div className="mt-5 space-y-2">{props.campaigns.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold">{item.campaign_name} · {item.advertiser_name}</p><p className="mt-1 text-[10px] capitalize text-zinc-500">{item.placement} · budget {money(item.budget_cents)} · spent {money(item.spent_cents)}</p></div><select aria-label={"Campaign status for " + item.campaign_name} value={item.status} onChange={e => void run("update_ad_campaign", { campaignId: item.id, status: e.target.value })} className="rounded-lg border border-white/10 bg-black px-2 py-2 text-xs text-white"><option value="draft">Draft</option><option value="pending_approval">Pending approval</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></article>)}</div>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <p className="text-[9px] font-black tracking-[.2em] text-red-300">CREATOR STATEMENTS</p><h3 className="mt-1 text-xl font-black">Close a reporting period</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Creator<select value={statementArtist} onChange={e => setStatementArtist(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm normal-case text-white"><option value="">Choose creator</option>{props.artists.map(item => <option key={item.id} value={item.id}>{item.stage_name}</option>)}</select></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Period start<input type="date" value={periodStart} onChange={e => setPeriodStart(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white" /></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Period end<input type="date" value={periodEnd} onChange={e => setPeriodEnd(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white" /></label>
        </div>
        <button disabled={busy !== "" || !statementArtist} onClick={() => void run("generate_statement", { artistId: statementArtist, periodStart, periodEnd })} className="mt-3 rounded-full bg-white px-5 py-3 text-xs font-black text-black disabled:opacity-40">{busy === "generate_statement" ? "Generating…" : "Generate draft statement"}</button>
        {props.statements.length > 0 && <div className="mt-5 space-y-2">{props.statements.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold">{props.artists.find(a => a.id === item.artist_id)?.stage_name || item.artist_id.slice(0, 8)}</p><p className="mt-1 text-[10px] text-zinc-500">{item.period_start} – {item.period_end} · {money(item.total_earnings_cents)}</p></div>{item.status === "draft" ? <button disabled={busy !== ""} onClick={() => void run("publish_statement", { statementId: item.id })} className="rounded-full border border-red-400/30 px-3 py-2 text-[10px] font-black text-red-200 disabled:opacity-40">Publish statement</button> : <span className="text-[10px] capitalize text-zinc-500">{item.status}</span>}</article>)}</div>}
        <p className="mt-4 text-[10px] leading-5 text-zinc-600">Statements include only approved, revenue-backed creator earnings. Payout execution stays disabled until a separate creator payout provider and each creator's tax/onboarding checks are verified.</p>
      </section>
    </section>
  );
}
