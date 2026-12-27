import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import MonetizationControls from "./monetization-controls";
import MonetizationOperations from "@/components/MonetizationOperations";

export const dynamic = "force-dynamic";
const money = (cents: number, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default async function FinanceOperationsPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const [events, payouts, statements, sponsorships, beats, gear, monetization] = await Promise.all([
    db.from("creator_earning_events").select("id,artist_id,event_type,event_key,quantity,creator_earning_cents,gross_revenue_cents,currency,status,occurred_at").order("occurred_at", { ascending: false }).limit(200),
    db.from("creator_payouts").select("id,artist_id,statement_id,amount_cents,currency,status,provider,created_at,paid_at").order("created_at", { ascending: false }).limit(100),
    db.from("creator_monthly_statements").select("id,artist_id,period_start,period_end,total_earnings_cents,currency,status,published_at").order("period_start", { ascending: false }).limit(100),
    db.from("creator_sponsorships").select("id,artist_id,title,sponsor_name,gross_fee_cents,creator_share_cents,currency,status,starts_at,ends_at").order("created_at", { ascending: false }).limit(100),
    db.from("producer_beats").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("merch_items").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("tmd_monetization_settings").select("*").eq("id", "default").maybeSingle(),
  ]);
  const errors = [events.error, payouts.error, statements.error, sponsorships.error].filter(Boolean);
  const rows = events.data || [], pay = payouts.data || [], reports = statements.data || [], brands = sponsorships.data || [];
  const sum = (items: any[], field: string) => items.reduce((n, x) => n + Number(x[field] || 0), 0);
  const approved = rows.filter(x => x.status === "approved"), pending = rows.filter(x => x.status === "pending");
  const paid = pay.filter(x => x.status === "paid"), queued = pay.filter(x => ["pending", "processing"].includes(x.status));
  const currencies = [...new Set([...approved, ...paid].map(x => x.currency || "USD"))];
  const oneCurrency = currencies.length === 1 ? currencies[0] : "USD";
  const formatTotal = (items: any[], field: string) => currencies.length <= 1 ? money(sum(items, field), oneCurrency) : items.length + " records · multiple currencies";
  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs text-zinc-500 hover:text-white">← CEO Desk</Link>
    <p className="mt-7 text-[9px] font-black tracking-[.3em] text-red-300">TMD BUSINESS OPERATIONS</p>
    <h1 className="mt-2 text-4xl font-black">Revenue & Creator Finance<span className="text-red-400">.</span></h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Read-only oversight of recorded creator earnings, monthly statements, sponsorship agreements and payout records. No sales or payment activity is assumed.</p>
    {errors.length > 0 && <p className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-3 text-xs text-amber-100">Some finance tables could not be read. Affected sections are incomplete; no missing data is treated as zero.</p>}
    <MonetizationControls initialSettings={monetization.data ?? null} />
    <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[["APPROVED EARNINGS", formatTotal(approved, "creator_earning_cents")], ["PENDING REVIEW", formatTotal(pending, "creator_earning_cents")], ["PAID PAYOUTS", formatTotal(paid, "amount_cents")], ["PAYOUT QUEUE", queued.length]].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.16em] text-zinc-500">{label}</p><p className="mt-3 text-xl font-black tabular-nums sm:text-2xl">{value}</p></div>)}
    </section>
    <MonetizationOperations events={pending} statements={reports} payouts={pay} />
    <section className="mt-9"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">CREATOR ACTIVITY</p><h2 className="mt-1 text-2xl font-black">Earning events</h2></div><span className="text-[10px] text-zinc-500">Latest {rows.length} records</span></div>
      {!rows.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No creator earning events recorded. Streams and views do not create earnings automatically.</p> : <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-white/[.04] text-[9px] tracking-wider text-zinc-500"><tr>{["TYPE", "STATUS", "QUANTITY", "CREATOR SHARE", "DATE", "EVENT KEY"].map(x => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{rows.map(x => <tr key={x.id} className="border-t border-white/[.07]"><td className="px-4 py-3 font-bold capitalize">{x.event_type.replaceAll("_", " ")}</td><td className="px-4 py-3 capitalize text-zinc-400">{x.status}</td><td className="px-4 py-3 tabular-nums">{x.quantity}</td><td className="px-4 py-3 font-bold">{money(Number(x.creator_earning_cents), x.currency)}</td><td className="px-4 py-3 text-zinc-500">{new Date(x.occurred_at).toLocaleDateString()}</td><td className="max-w-44 truncate px-4 py-3 font-mono text-[10px] text-zinc-600">{x.event_key}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="mt-9 grid gap-5 lg:grid-cols-2">
      <div><p className="text-[9px] font-black tracking-[.2em] text-red-300">PAYOUT OPERATIONS</p><h2 className="mt-1 text-xl font-black">Payout queue & history</h2>{!pay.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No payout records exist. Payment provider setup is not represented as active.</p> : <div className="mt-4 space-y-2">{pay.map(x => <article key={x.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101010] p-4"><div><p className="font-bold">{money(Number(x.amount_cents), x.currency)}</p><p className="mt-1 text-[10px] text-zinc-500">{x.provider || "No provider"} · {new Date(x.created_at).toLocaleDateString()}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[10px] capitalize text-zinc-300">{x.status}</span></article>)}</div>}</div>
      <div><p className="text-[9px] font-black tracking-[.2em] text-red-300">MONTH-END CLOSE</p><h2 className="mt-1 text-xl font-black">Creator statements</h2>{!reports.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No creator statements have been generated or published yet.</p> : <div className="mt-4 space-y-2">{reports.map(x => <article key={x.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101010] p-4"><div><p className="font-bold">{new Date(x.period_start + "T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p><p className="mt-1 text-[10px] capitalize text-zinc-500">{x.status}</p></div><strong>{money(Number(x.total_earnings_cents), x.currency)}</strong></article>)}</div>}</div>
    </section>
    <section className="mt-9"><p className="text-[9px] font-black tracking-[.2em] text-red-300">BRAND PARTNERSHIPS</p><h2 className="mt-1 text-xl font-black">Sponsorship agreements</h2>{!brands.length ? <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No sponsorship agreements recorded.</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">{brands.map(x => <article key={x.id} className="rounded-xl border border-white/10 bg-[#101010] p-4"><p className="text-[9px] font-bold tracking-wider text-red-300">{x.sponsor_name}</p><h3 className="mt-2 font-black">{x.title}</h3><p className="mt-2 text-xs capitalize text-zinc-500">{x.status}</p><div className="mt-3 flex justify-between text-xs"><span className="text-zinc-500">Gross fee</span><b>{money(Number(x.gross_fee_cents), x.currency)}</b></div><div className="mt-1 flex justify-between text-xs"><span className="text-zinc-500">Creator share</span><b>{money(Number(x.creator_share_cents), x.currency)}</b></div></article>)}</div>}</section>
    <section className="mt-9 rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">CATALOG SNAPSHOT</p><div className="mt-3 flex flex-wrap gap-6 text-sm"><span>Published beats <b className="ml-2">{beats.count ?? "—"}</b></span><span>Published gear <b className="ml-2">{gear.count ?? "—"}</b></span></div><p className="mt-3 text-[10px] text-zinc-600">Catalog counts are not sales figures. No ecommerce order ledger or payment processor is connected by this workspace.</p></section>
  </div></main>;
}
