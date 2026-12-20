export const dynamic = "force-dynamic";

import Link from "next/link";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";

type MemberRow = {
  user_id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  membership_status: "Free" | "VIP";
};

export default async function AdminMembersPage() {
  await requireTmdAdmin();
  const db = await createClient();
  const { data, error } = await db.rpc("tmd_admin_member_analytics");
  const report = (data ?? {}) as { members?: MemberRow[]; total_accounts?: number; active_accounts?: number; free_members?: number; active_vip_members?: number; joined_today?: number; joined_this_week?: number; joined_this_month?: number };
  const members = report.members ?? [];
  const fmt = (value: number | undefined) => (value ?? 0).toLocaleString("en-US");
  const date = (value: string | null) => value ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Not yet signed in";

  return <main className="min-h-screen bg-[#070707] px-4 pb-12 pt-6 text-white sm:px-6 md:px-9">
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className="text-xs font-semibold text-zinc-400 hover:text-white">← Back to CEO Desk</Link>
      <header className="mb-7 mt-7"><p className="text-[9px] font-black tracking-[.24em] text-red-400">THE MEMBERS DISTRICT / COMMUNITY</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Member Accounts<span className="text-red-500">.</span></h1><p className="mt-2 text-sm text-zinc-400">Every registered account, membership status and signup activity.</p></header>
      {error && <p role="alert" className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">Member analytics could not load. The reporting database function may not have been installed yet.</p>}
      <section className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["TOTAL ACCOUNTS", report.total_accounts, "Registered accounts"],
          ["ACTIVE ACCOUNTS", report.active_accounts, "Non-deleted accounts"],
          ["FREE MEMBERS", report.free_members, "No active VIP access"],
          ["ACTIVE VIP", report.active_vip_members, "VIP access matched to account"],
        ].map(([label,value,note]) => <article key={String(label)} className="rounded-2xl border border-white/10 bg-[#101010] p-4"><p className="text-[9px] font-extrabold tracking-[.16em] text-zinc-500">{label}</p><p className="mt-4 text-3xl font-black">{fmt(value as number | undefined)}</p><p className="mt-1 text-[10px] text-zinc-600">{note}</p></article>)}
      </section>
      <section className="mb-6 grid grid-cols-3 gap-3">
        {[["TODAY",report.joined_today],["THIS WEEK",report.joined_this_week],["THIS MONTH",report.joined_this_month]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-white/[.08] bg-[#101010] p-4"><p className="text-[9px] font-bold tracking-[.14em] text-zinc-500">NEW · {label}</p><p className="mt-2 text-2xl font-black">{fmt(value as number | undefined)}</p></div>)}
      </section>
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">
        <div className="border-b border-white/[.08] p-5"><h2 className="text-sm font-extrabold">All registered members</h2><p className="mt-1 text-[10px] text-zinc-500">Newest registrations appear first.</p></div>
        {!members.length && !error ? <p className="p-6 text-sm text-zinc-500">No member accounts found.</p> : <div className="divide-y divide-white/[.06]">{members.map((member) => <article key={member.user_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-bold text-white">{member.email || "Email unavailable"}</p><p className="mt-1 text-[10px] text-zinc-500">Joined {date(member.created_at)} · Last login: {date(member.last_sign_in_at)}</p><p className="mt-1 break-all font-mono text-[9px] text-zinc-700">{member.user_id}</p></div><span className={`w-fit rounded-full border px-3 py-1 text-[9px] font-extrabold tracking-[.12em] ${member.membership_status === "VIP" ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-white/10 bg-white/[.04] text-zinc-300"}`}>{member.membership_status}</span></article>)}</div>}
      </section>
    </div>
  </main>;
}
