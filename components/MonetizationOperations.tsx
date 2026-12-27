"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type EventRow = { id: string; artist_id: string; event_type: string; creator_earning_cents: number; currency: string; occurred_at: string };
type StatementRow = { id: string; artist_id: string; period_start: string; period_end: string; total_earnings_cents: number; currency: string; status: string };
type PayoutRow = { id: string; amount_cents: number; currency: string; status: string; provider: string | null };
const money = (cents: number, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default function MonetizationOperations({ events, statements, payouts }: { events: EventRow[]; statements: StatementRow[]; payouts: PayoutRow[] }) {
  const router = useRouter();
  const [start, setStart] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10));
  const [end, setEnd] = useState(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0, 10));
  const [method, setMethod] = useState("paper_check");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action + String(extra.eventId || extra.statementId || extra.payoutId || ""));
    setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/monetization/operations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Finance operation failed.");
      setMessage(result.message || "Finance operation completed.");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Finance operation failed."); }
    finally { setBusy(""); }
  }

  return <section className="mt-9 rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6">
    <p className="text-[9px] font-black tracking-[.24em] text-red-300">CEO WORKFLOW</p>
    <h2 className="mt-1 text-2xl font-black">Creator finance operations</h2>
    <p className="mt-2 text-xs leading-5 text-zinc-400">Review activity, close reporting periods, publish statements, and queue creator payments. Paper-check and ACH records remain pending until the payment is actually sent and confirmed.</p>
    {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 p-3 text-xs text-red-100">{error}</p>}
    {message && <p role="status" className="mt-4 rounded-xl border border-white/10 p-3 text-xs text-zinc-200">{message}</p>}
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">01 / QUALITY REVIEW</p><h3 className="mt-1 text-lg font-black">Pending creator earnings</h3></div><span className="text-[10px] text-zinc-500">{events.length} awaiting review</span></div>
      {!events.length ? <p className="mt-3 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No creator earning events are waiting for review.</p> : <div className="mt-3 space-y-2">{events.map(event => <article key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold capitalize">{event.event_type.replaceAll("_", " ")}</p><p className="mt-1 text-[10px] text-zinc-500">Artist {event.artist_id.slice(0, 8)} · {new Date(event.occurred_at).toLocaleDateString()}</p><p className="mt-1 text-xs font-black">{money(Number(event.creator_earning_cents), event.currency)}</p></div><div className="flex gap-2"><button disabled={!!busy} onClick={() => act("review_earning", { eventId: event.id, status: "rejected" })} className="rounded-full border border-white/15 px-3 py-2 text-[9px] font-black uppercase text-zinc-400 disabled:opacity-40">Reject</button><button disabled={!!busy} onClick={() => act("review_earning", { eventId: event.id, status: "approved" })} className="rounded-full bg-red-600 px-3 py-2 text-[9px] font-black uppercase disabled:opacity-40">{busy === "review_earning" + event.id ? "Saving…" : "Approve"}</button></div></article>)}</div>}
    </div>
    <div className="mt-7 border-t border-white/10 pt-6">
      <p className="text-[9px] font-black tracking-[.2em] text-red-300">02 / MONTH-END CLOSE</p><h3 className="mt-1 text-lg font-black">Generate creator statements</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Period start<input type="date" value={start} onChange={e=>setStart(e.target.value)} className="mt-2 block w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 text-xs text-white"/></label><label className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Period end<input type="date" value={end} onChange={e=>setEnd(e.target.value)} className="mt-2 block w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 text-xs text-white"/></label><button disabled={!!busy||!start||!end||end<start} onClick={()=>act("generate_statements",{periodStart:start,periodEnd:end})} className="rounded-full bg-white px-5 py-3 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">{busy==="generate_statements"?"Generating…":"Generate drafts"}</button></div>
      <div className="mt-4 space-y-2">{statements.map(statement=><article key={statement.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><div><p className="text-xs font-bold">{new Date(statement.period_start+"T00:00:00").toLocaleDateString()} – {new Date(statement.period_end+"T00:00:00").toLocaleDateString()}</p><p className="mt-1 text-[10px] capitalize text-zinc-500">{statement.status} · artist {statement.artist_id.slice(0,8)}</p><p className="mt-1 text-xs font-black">{money(Number(statement.total_earnings_cents),statement.currency)}</p></div><div className="flex flex-wrap gap-2">{statement.status==="draft"&&<button disabled={!!busy} onClick={()=>act("publish_statement",{statementId:statement.id})} className="rounded-full border border-white/15 px-3 py-2 text-[9px] font-black uppercase">Publish</button>}{statement.status==="published"&&<><select value={method} onChange={e=>setMethod(e.target.value)} className="rounded-full border border-white/15 bg-black px-3 py-2 text-[9px] text-white"><option value="paper_check">Paper check</option><option value="ach">ACH</option></select><button disabled={!!busy} onClick={()=>act("queue_payout",{statementId:statement.id,method})} className="rounded-full bg-red-600 px-3 py-2 text-[9px] font-black uppercase">Queue payout</button></>}</div></article>)}</div>
    </div>
    <div className="mt-7 border-t border-white/10 pt-6">
      <p className="text-[9px] font-black tracking-[.2em] text-red-300">03 / PAYOUT RECONCILIATION</p><h3 className="mt-1 text-lg font-black">Confirm sent payments</h3>
      <div className="mt-3 space-y-2">{payouts.filter(p=>["pending","processing"].includes(p.status)).map(payout=><article key={payout.id} className="rounded-xl border border-white/10 bg-black/30 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold">{money(Number(payout.amount_cents),payout.currency)}</p><p className="mt-1 text-[10px] capitalize text-zinc-500">{payout.provider||"manual"} · {payout.status}</p></div><span className="text-[9px] text-zinc-600">Payment is not sent by this action</span></div><div className="mt-3 flex gap-2"><input value={references[payout.id]||""} onChange={e=>setReferences(v=>({...v,[payout.id]:e.target.value}))} placeholder="Check number / transfer reference" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-2 text-xs text-white"/><button disabled={!!busy||!(references[payout.id]||"").trim()} onClick={()=>act("mark_payout_paid",{payoutId:payout.id,reference:references[payout.id]})} className="rounded-full border border-white/20 px-3 py-2 text-[9px] font-black uppercase disabled:opacity-40">Confirm paid</button></div></article>)}</div>
      {!payouts.some(p=>["pending","processing"].includes(p.status))&&<p className="mt-3 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No pending creator payouts.</p>}
    </div>
  </section>;
}
