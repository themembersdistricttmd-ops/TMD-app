export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

const field = "w-full rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white placeholder:text-zinc-600 outline-none focus:border-red-300/50";

async function saveEvent(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  const action = String(formData.get("action") || "");
  if (action === "publish" || action === "draft") {
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const location = String(formData.get("location") || "").trim();
    const dateValue = String(formData.get("event_date") || "");
    const artwork = formData.get("artwork");
    const publishNow = action === "publish";
    if (!title || (publishNow && (!description || !(artwork instanceof File) || artwork.size === 0))) {
      redirect("/admin/events?error=required");
    }
    let imageUrl: string | null = null;
    let uploadedPath: string | null = null;
    if (artwork instanceof File && artwork.size > 0) {
      if (!["image/jpeg","image/png","image/webp"].includes(artwork.type) || artwork.size > 10 * 1024 * 1024) {
        redirect("/admin/events?error=artwork");
      }
      const extension = artwork.type === "image/png" ? "png" : artwork.type === "image/webp" ? "webp" : "jpg";
      uploadedPath = `events/${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await db.storage.from("tmd-merch").upload(uploadedPath, artwork, { contentType: artwork.type, upsert: false, cacheControl: "3600" });
      if (uploadError) redirect("/admin/events?error=upload");
      imageUrl = db.storage.from("tmd-merch").getPublicUrl(uploadedPath).data.publicUrl;
    }
    const { error } = await db.from("events").insert({
      title, description, location, event_date: dateValue ? new Date(dateValue).toISOString() : null,
      image_url: imageUrl, status: publishNow ? "published" : "draft",
    });
    if (error) {
      if (uploadedPath) await db.storage.from("tmd-merch").remove([uploadedPath]);
      redirect("/admin/events?error=save");
    }
  } else if (action === "status") {
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    if (!id || !["draft","published","cancelled"].includes(status)) redirect("/admin/events?error=update");
    if (status === "published") {
      const { data: event } = await db.from("events").select("image_url,description").eq("id", id).maybeSingle();
      if (!event?.image_url || !event.description?.trim()) redirect("/admin/events?error=incomplete");
    }
    const { error } = await db.from("events").update({ status }).eq("id", id);
    if (error) redirect("/admin/events?error=update");
  } else redirect("/admin/events");

  revalidatePath("/admin/events");
  revalidatePath("/admin/operations");
  revalidatePath("/explore");
  revalidatePath("/district");
  revalidatePath("/events");
  redirect("/admin/events?updated=1");
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  await requireTmdAdmin();
  const db = await createClient();
  const params = await searchParams;
  const { data: events, error } = await db.from("events").select("*").order("event_date", { ascending: true, nullsFirst: false });
  const live = (events || []).filter(event => event.status === "published").length;
  return <main className="min-h-screen bg-[#08090d] text-white"><div className="grid min-h-screen lg:grid-cols-[250px_minmax(0,1fr)]">
    <aside className="border-b border-white/10 bg-[#11131b] p-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
      <Link href="/admin/operations" className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-red-300 text-lg font-black text-black">T</span><span><b className="block text-xs tracking-[.16em]">THE MEMBERS</b><b className="block text-xs tracking-[.16em] text-red-300">DISTRICT · HQ</b></span></Link>
      <p className="mt-9 text-[9px] font-black tracking-[.22em] text-zinc-500">EXECUTIVE OFFICE</p>
      <nav className="mt-3 grid gap-2">{[["Command Center","/admin/operations"],["Announcements","/admin/announcements"],["Events","/admin/events"],["Merchandise","/admin/gear"],["Music Review","/admin/submissions"]].map(([label,href])=><Link key={href} href={href} className={"rounded-xl px-3 py-3 text-xs font-bold "+(href==="/admin/events"?"border border-red-300/25 bg-red-300/10 text-red-100":"text-zinc-400 hover:bg-white/5 hover:text-white")}>{label}</Link>)}</nav>
      <div className="mt-8 rounded-2xl border border-white/10 bg-black/30 p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">LIVE EXPERIENCES</p><p className="mt-2 text-sm font-bold">Event operations</p><p className="mt-1 text-[10px] leading-5 text-zinc-500">Artwork, event details and public publishing.</p></div>
    </aside>
    <div className="min-w-0"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-8"><div><p className="text-[9px] font-black tracking-[.24em] text-zinc-500">EXECUTIVE OFFICE / EXPERIENCES</p><p className="mt-1 text-xs text-zinc-300">Events desk · Public calendar</p></div><Link href="/admin/operations" className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-zinc-300">← Command Center</Link></header>
      <div className="mx-auto max-w-6xl p-4 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">EXPERIENCES DIVISION</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Event operations<span className="text-red-300">.</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">Build the public event listing with artwork, date, location and full details. Publishing makes it visible in Explore.</p></div><div className="grid grid-cols-2 gap-2"><div className="rounded-xl border border-white/10 bg-[#111] px-4 py-3"><p className="text-[8px] font-black tracking-wider text-zinc-500">PUBLISHED</p><p className="mt-1 text-2xl font-black">{live}</p></div><div className="rounded-xl border border-white/10 bg-[#111] px-4 py-3"><p className="text-[8px] font-black tracking-wider text-zinc-500">ALL EVENTS</p><p className="mt-1 text-2xl font-black">{events?.length||0}</p></div></div></div>
        {params.updated&&<p role="status" className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[.07] p-3 text-sm text-emerald-100">Event saved. Public event listings have been refreshed.</p>}
        {params.error&&<p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">{params.error==="required"?"A published event needs a title, full description and artwork.":params.error==="artwork"?"Use a JPG, PNG or WebP image up to 10 MB.":params.error==="upload"?"The event artwork upload failed. Check storage access and try again.":params.error==="incomplete"?"Add artwork and a full description before publishing this event.":"The event could not be saved. Check the form and try again."}</p>}
        <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,.8fr)]">
          <section className="rounded-2xl border border-white/10 bg-[#111216] p-5 sm:p-7"><div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.22em] text-red-300">EVENT BUILDER</p><h2 className="mt-1 text-xl font-black">Create an event listing</h2></div><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-bold text-zinc-400">PUBLIC EVENT</span></div>
            <form action={saveEvent} encType="multipart/form-data" className="mt-6 grid gap-4"><label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">EVENT NAME<input name="title" required maxLength={140} placeholder="TMD Live · Listening Session" className={field}/></label>
              <label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">EVENT DETAILS<textarea name="description" required rows={5} placeholder="Tell members what the event is, who it is for, and what they can expect…" className={field}/></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">DATE & TIME<input name="event_date" type="datetime-local" className={field}/></label><label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">VENUE / LOCATION<input name="location" placeholder="Venue, city or address" className={field}/></label></div>
              <label className="grid gap-2 text-[10px] font-black tracking-[.12em] text-zinc-400">EVENT ARTWORK<input name="artwork" type="file" accept="image/jpeg,image/png,image/webp" required className="rounded-xl border border-white/10 bg-black p-3 text-xs text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-red-300 file:px-4 file:py-2 file:text-xs file:font-black file:text-black"/></label>
              <p className="text-[10px] leading-5 text-zinc-500">Artwork is uploaded from your device to TMD storage. JPG, PNG or WebP · 10 MB max. A published event appears in Explore with a clickable artwork card and its own detail page.</p>
              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4"><button name="action" value="draft" className="rounded-full border border-white/15 px-5 py-3 text-xs font-bold text-zinc-300">Save to drafts</button><button name="action" value="publish" className="rounded-full bg-red-300 px-6 py-3 text-xs font-black uppercase tracking-wider text-black hover:bg-white">Publish Event ↗</button></div>
            </form>
          </section>
          <aside className="rounded-2xl border border-white/10 bg-[#101115] p-5"><p className="text-[9px] font-black tracking-[.22em] text-red-300">PUBLIC EVENT CARD</p><h2 className="mt-1 text-lg font-black">How members discover it</h2><div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-black/50"><div className="flex aspect-[16/9] items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.22),transparent_60%),#151010] text-4xl text-red-200">✦</div><div className="p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">THE MEMBERS DISTRICT · EVENT</p><p className="mt-2 font-black">Your event title</p><p className="mt-2 text-xs leading-5 text-zinc-400">Your event description and details appear on the event page.</p><p className="mt-3 text-[10px] text-zinc-500">Date · Venue</p></div></div><p className="mt-4 text-[10px] leading-5 text-zinc-500">This is a layout preview. The uploaded artwork and event details are used on the live listing.</p></aside>
        </div>
        <section className="mt-10"><div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.22em] text-zinc-500">EVENT REGISTER</p><h2 className="mt-1 text-2xl font-black">All event records</h2></div><span className="text-[10px] text-zinc-500">{events?.length||0} records</span></div>
          {error&&<p className="mt-4 text-sm text-red-200">Event records could not be loaded.</p>}
          {!events?.length&&!error&&<div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[.02] p-7"><p className="text-sm font-bold">No events have been entered.</p><p className="mt-2 text-xs leading-5 text-zinc-500">Create the first event above. Published events will appear in the public District.</p></div>}
          <div className="mt-4 grid gap-3">{events?.map(event=><article key={event.id} className="grid gap-4 rounded-2xl border border-white/10 bg-[#111216] p-4 sm:grid-cols-[180px_minmax(0,1fr)]"><div className="aspect-[16/10] overflow-hidden rounded-xl bg-black">{event.image_url?<img src={event.image_url} alt={event.title} className="h-full w-full object-cover"/>:<div className="grid h-full place-items-center text-3xl text-zinc-700">✦</div>}</div><div className="min-w-0"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[9px] font-black tracking-[.16em] text-zinc-500">{event.status.toUpperCase()}</span><span className="text-[9px] text-zinc-600">{event.event_date?new Date(event.event_date).toLocaleString():"DATE TO BE ANNOUNCED"}</span></div><h3 className="mt-2 text-lg font-black">{event.title}</h3><p className="mt-1 text-xs text-zinc-500">{event.location||"Location to be announced"}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{event.description}</p><div className="mt-4 flex flex-wrap items-center gap-2"><Link href={`/events/${event.id}`} className="rounded-full border border-white/15 px-4 py-2 text-[10px] font-bold text-zinc-200">View public page ↗</Link><form action={saveEvent} className="flex gap-2"><input type="hidden" name="action" value="status"/><input type="hidden" name="id" value={event.id}/><select name="status" defaultValue={event.status} className="rounded-full border border-white/10 bg-black px-3 py-2 text-[10px] text-white"><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option></select><button className="rounded-full bg-red-300 px-4 py-2 text-[10px] font-black text-black">Update status</button></form></div></div></article>)}</div>
        </section>
      </div>
    </div></div>
  </main>;
}
