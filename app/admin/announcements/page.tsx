export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

async function publishAnnouncement(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  const action = String(formData.get("action") || "publish");
  if (action === "publish") {
    const title = String(formData.get("title") || "").trim();
    const body = String(formData.get("body") || "").trim();
    if (!title || !body) redirect("/admin/announcements?error=required");
    const { error } = await db.from("announcements").insert({ title, body, published: true });
    if (error) redirect("/admin/announcements?error=publish");
  } else if (action === "toggle") {
    const id = String(formData.get("id") || "");
    const published = String(formData.get("published") || "");
    if (!id || !["true", "false"].includes(published)) redirect("/admin/announcements?error=update");
    const { error } = await db.from("announcements").update({ published: published === "true" }).eq("id", id);
    if (error) redirect("/admin/announcements?error=update");
  } else redirect("/admin/announcements");

  revalidatePath("/admin/announcements");
  revalidatePath("/admin/operations");
  revalidatePath("/district");
  revalidatePath("/explore");
  redirect("/admin/announcements?published=1");
}

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ error?: string; published?: string }> }) {
  await requireTmdAdmin();
  const db = await createClient();
  const params = await searchParams;
  const { data: announcements, error } = await db.from("announcements").select("*").order("created_at", { ascending: false });
  const liveCount = (announcements || []).filter(item => item.published).length;
  return <main className="min-h-screen bg-[#08090d] text-white">
    <div className="grid min-h-screen lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="border-b border-white/10 bg-[#11131b] p-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <Link href="/admin/operations" className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-red-300 text-lg font-black text-black">T</span><span><b className="block text-xs tracking-[.16em]">THE MEMBERS</b><b className="block text-xs tracking-[.16em] text-red-300">DISTRICT · HQ</b></span></Link>
        <p className="mt-9 text-[9px] font-black tracking-[.22em] text-zinc-500">EXECUTIVE OFFICE</p>
        <nav className="mt-3 grid gap-2">{[["Command Center","/admin/operations"],["Announcements","/admin/announcements"],["Events","/admin/events"],["Merchandise","/admin/gear"],["Music Review","/admin/submissions"]].map(([label,href])=><Link key={href} href={href} className={"rounded-xl px-3 py-3 text-xs font-bold "+(href==="/admin/announcements"?"border border-red-300/25 bg-red-300/10 text-red-100":"text-zinc-400 hover:bg-white/5 hover:text-white")}>{label}</Link>)}</nav>
        <div className="mt-8 rounded-2xl border border-white/10 bg-black/30 p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">PUBLISHING</p><p className="mt-2 text-sm font-bold">District Broadcast</p><p className="mt-1 text-[10px] leading-5 text-zinc-500">Official company communications for the community.</p></div>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-8"><div><p className="text-[9px] font-black tracking-[.24em] text-zinc-500">EXECUTIVE OFFICE / COMMUNICATIONS</p><p className="mt-1 text-xs text-zinc-300">Broadcast desk · Official TMD channel</p></div><Link href="/admin/operations" className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-300">← Command Center</Link></header>
        <div className="mx-auto max-w-6xl p-4 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">COMMUNICATIONS DIVISION</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Broadcast desk<span className="text-red-300">.</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">Issue official updates to the District. Publish once and the announcement is available to members in the public experience.</p></div><div className="grid grid-cols-2 gap-2"><div className="rounded-xl border border-white/10 bg-[#111] px-4 py-3"><p className="text-[8px] font-black tracking-wider text-zinc-500">LIVE</p><p className="mt-1 text-2xl font-black">{liveCount}</p></div><div className="rounded-xl border border-white/10 bg-[#111] px-4 py-3"><p className="text-[8px] font-black tracking-wider text-zinc-500">TOTAL</p><p className="mt-1 text-2xl font-black">{announcements?.length || 0}</p></div></div></div>
          {params.published&&<p role="status" className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[.07] p-3 text-sm text-emerald-100">Announcement published to the District.</p>}
          {params.error&&<p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">{params.error==="required"?"Add a headline and message before publishing.":"The announcement could not be saved. Check your access and try again."}</p>}
          <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,.8fr)]">
            <section className="rounded-2xl border border-white/10 bg-[#111216] p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.22em] text-red-300">NEW COMMUNICATION</p><h2 className="mt-1 text-xl font-black">Compose a broadcast</h2></div><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-bold text-zinc-400">PUBLISH IMMEDIATELY</span></div>
              <form action={publishAnnouncement} className="mt-6 grid gap-4"><input type="hidden" name="action" value="publish"/>
                <label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">BROADCAST HEADLINE<input name="title" required maxLength={120} placeholder="Give this update a clear headline" className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm font-medium tracking-normal text-white outline-none focus:border-red-300/50"/></label>
                <label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">MESSAGE<textarea name="body" required rows={8} maxLength={5000} placeholder="Write the official message for TMD members…" className="resize-y rounded-xl border border-white/10 bg-black px-4 py-3 text-sm font-medium leading-6 tracking-normal text-white outline-none focus:border-red-300/50"/></label>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4"><p className="max-w-sm text-[10px] leading-5 text-zinc-500">Publishing makes this update visible in the public District. Check the preview before sending.</p><button className="rounded-full bg-red-300 px-6 py-3 text-xs font-black uppercase tracking-wider text-black transition hover:bg-white">Publish to District ↗</button></div>
              </form>
            </section>
            <aside className="rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_90%_0%,rgba(220,38,38,.12),transparent_45%),#101115] p-5 sm:p-6"><p className="text-[9px] font-black tracking-[.22em] text-red-300">MEMBER VIEW</p><h2 className="mt-1 text-lg font-black">Broadcast appearance</h2><div className="mt-5 rounded-xl border border-white/10 bg-black/50 p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">THE MEMBERS DISTRICT · OFFICIAL</p><p className="mt-4 text-sm font-black">Your headline appears here</p><p className="mt-2 text-xs leading-6 text-zinc-400">Your message will appear here exactly as published, with its publication date and official TMD identity.</p><div className="mt-5 border-t border-white/10 pt-3 text-[9px] font-bold tracking-wider text-zinc-600">OFFICIAL DISTRICT UPDATE</div></div><p className="mt-4 text-[10px] leading-5 text-zinc-500">This is a layout preview. Your actual headline and message are stored and rendered after publication.</p></aside>
          </div>
          <section className="mt-10"><div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.22em] text-zinc-500">COMMUNICATION ARCHIVE</p><h2 className="mt-1 text-2xl font-black">Published & scheduled history</h2></div><span className="text-[10px] text-zinc-500">{announcements?.length||0} records</span></div>
            {error&&<p className="mt-4 text-sm text-red-200">The announcement archive could not be loaded.</p>}
            {!announcements?.length&&!error&&<div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[.02] p-7"><p className="text-sm font-bold">The broadcast archive is clear.</p><p className="mt-2 text-xs leading-5 text-zinc-500">Your published company communications will be tracked here after the first broadcast.</p></div>}
            <div className="mt-4 grid gap-3">{announcements?.map(item=><article key={item.id} className="rounded-2xl border border-white/10 bg-[#111216] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className={"h-2 w-2 rounded-full "+(item.published?"bg-emerald-300":"bg-zinc-500")}/><span className="text-[9px] font-black tracking-[.16em] text-zinc-500">{item.published?"LIVE IN DISTRICT":"UNPUBLISHED"}</span></div><h3 className="mt-2 text-lg font-black">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{item.body}</p><p className="mt-3 text-[9px] text-zinc-600">{new Date(item.created_at).toLocaleString()}</p></div><form action={publishAnnouncement}><input type="hidden" name="action" value="toggle"/><input type="hidden" name="id" value={item.id}/><input type="hidden" name="published" value={String(!item.published)}/><button className="rounded-full border border-white/15 px-4 py-2 text-[10px] font-bold text-zinc-200">{item.published?"Unpublish":"Publish now"}</button></form></div></article>)}</div>
          </section>
        </div>
      </div>
    </div>
  </main>;
}
