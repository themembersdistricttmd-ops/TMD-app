export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

async function ownerClient() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  return db;
}

async function reviewApplication(formData: FormData) {
  "use server";
  const db = await ownerClient();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["approved", "rejected"].includes(status)) redirect("/admin/operations");
  const { error } = await db.rpc("tmd_review_artist_application", {
    p_application_id: id,
    p_status: status,
  });
  if (error) redirect("/admin/operations?error=application");
  revalidatePath("/admin/applications");
  revalidatePath("/admin/artists");
  revalidatePath("/admin/operations");
  revalidatePath("/profile");
  redirect("/admin/operations?updated=application");
}

async function reviewSubmission(formData: FormData) {
  "use server";
  const db = await ownerClient();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["approved", "rejected"].includes(status)) redirect("/admin/operations");
  const { data, error } = await db.from("submissions")
    .update({ status })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/admin/operations?error=submission");
  revalidatePath("/admin/submissions");
  revalidatePath("/admin/operations");
  revalidatePath("/music");
  redirect("/admin/operations?updated=submission");
}

async function publishGearItem(formData: FormData) {
  "use server";
  const db = await ownerClient();
  const id = String(formData.get("id") || "");
  if (!id) redirect("/admin/operations");
  const { data: item, error: readError } = await db.from("merch_items")
    .select("id,title,price,image_url,stock_quantity,status")
    .eq("id", id)
    .eq("status", "draft")
    .maybeSingle();
  if (readError || !item) redirect("/admin/operations?error=gear");
  if (!item.title?.trim() || item.price === null || !item.image_url?.trim() || item.stock_quantity < 1) {
    redirect("/admin/operations?error=gear-incomplete");
  }
  const { data: published, error } = await db.from("merch_items")
    .update({ status: "published", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error || !published) redirect("/admin/operations?error=gear");
  revalidatePath("/admin/gear");
  revalidatePath("/admin/operations");
  revalidatePath("/closet");
  redirect("/admin/operations?updated=gear");
}

const destinations = [
  { key:"applications", label:"Talent applications", href:"/admin/applications", note:"Review artist applications and activate approved profiles." },
  { key:"submissions", label:"Music submissions", href:"/admin/submissions", note:"Listen to submitted work and approve the official catalog." },
  { key:"producers", label:"Producer roster", href:"/admin/beats", note:"Activate producer accounts and manage verification." },
  { key:"beats", label:"Beat listings", href:"/admin/beats", note:"Review beat listings, licensing prices and publishing." },
  { key:"episodes", label:"Series episodes", href:"/admin/series", note:"Review episodes, schedule releases and publish shows." },
  { key:"gear", label:"Gear drafts", href:"/admin/gear", note:"Complete product details and publish upcoming drops." },
  { key:"events", label:"Events", href:"/admin/events", note:"Prepare and publish official events." },
  { key:"popups", label:"Pop-ups", href:"/admin/popups", note:"Build listening parties, neighborhood experiences and limited drops." },
  { key:"clearances", label:"Production clearances", href:"/admin/series", note:"Resolve cast, appearance and location permissions." },
];

export default async function OperationsDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>;
}) {
  await requireTmdAdmin();
  const params = await searchParams;
  const db = await createClient();
  const [
    applications, submissions, producers, beats, episodes, gear, events, popups, clearances,
    publishedGear, lowStock, publishedEpisodes, publishedMusic, publishedBeats, publishedPopups,
    applicationRows, submissionRows, gearRows, artistRows,
  ] = await Promise.all([
    db.from("artist_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("submissions").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("producer_profiles").select("id",{count:"exact",head:true}).eq("status","pending"),
    db.from("producer_beats").select("id",{count:"exact",head:true}).eq("status","review"),
    db.from("series_episodes").select("id",{count:"exact",head:true}).in("status",["review","approved"]),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","draft"),
    db.from("events").select("id",{count:"exact",head:true}).eq("status","draft"),
    db.from("pop_ups").select("id",{count:"exact",head:true}).eq("status","draft"),
    db.from("series_appearance_releases").select("id",{count:"exact",head:true}).neq("release_status","signed"),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("merch_items").select("id",{count:"exact",head:true}).eq("status","published").lte("stock_quantity",5),
    db.from("series_episodes").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("submissions").select("id",{count:"exact",head:true}).eq("status","approved").eq("submission_type","song"),
    db.from("producer_beats").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("pop_ups").select("id",{count:"exact",head:true}).eq("status","published"),
    db.from("artist_applications").select("id,artist_name,email,bio,created_at").eq("status","pending").order("created_at",{ascending:true}).limit(4),
    db.from("submissions").select("id,title,submission_type,artist_id,file_url,beat_license_confirmed,created_at").eq("status","pending").order("created_at",{ascending:true}).limit(4),
    db.from("merch_items").select("id,title,price,image_url,stock_quantity,drop_name,created_at").eq("status","draft").order("created_at",{ascending:true}).limit(4),
    db.from("artist_profiles").select("id,stage_name"),
  ]);

  const artistNames = new Map((artistRows.data || []).map((artist) => [artist.id, artist.stage_name]));
  const reviewMedia = await Promise.all((submissionRows.data || []).map(async (item) => {
    const { data } = item.file_url
      ? await db.storage.from("tmd-artist-submissions").createSignedUrl(item.file_url, 60 * 30)
      : { data: null };
    return { ...item, artist_name: artistNames.get(item.artist_id) || "TMD Artist", media_url: data?.signedUrl || null };
  }));

  const queues = [
    { ...destinations[0], count:applications.count, error:applications.error },
    { ...destinations[1], count:submissions.count, error:submissions.error },
    { ...destinations[2], count:producers.count, error:producers.error },
    { ...destinations[3], count:beats.count, error:beats.error },
    { ...destinations[4], count:episodes.count, error:episodes.error },
    { ...destinations[5], count:gear.count, error:gear.error },
    { ...destinations[6], count:events.count, error:events.error },
    { ...destinations[7], count:popups.count, error:popups.error },
    { ...destinations[8], count:clearances.count, error:clearances.error },
  ];
  const attention = queues.reduce((sum,item)=>sum+(item.count||0),0);
  const metrics = [
    ["APPROVED MUSIC",publishedMusic.count],["PUBLISHED BEATS",publishedBeats.count],
    ["LIVE EPISODES",publishedEpisodes.count],["LIVE GEAR",publishedGear.count],
    ["LOW-STOCK ITEMS",lowStock.count],["LIVE POP-UPS",publishedPopups.count],
  ];
  const updateMessages: Record<string,string> = {
    application:"Artist application decision saved and roster access refreshed.",
    submission:"Music submission decision saved and the public music catalog refreshed.",
    gear:"Merchandise item published to the Closet.",
  };
  const errorMessages: Record<string,string> = {
    application:"The artist application could not be reviewed. Refresh the queue and check its status.",
    submission:"The music submission could not be reviewed. Confirm it is still pending and its record is accessible.",
    gear:"The merchandise item could not be published. Open Gear & Drops to inspect the product.",
    "gear-incomplete":"This product is missing a price, image, or available stock. Complete those fields before publishing.",
  };

  return <main className="min-h-screen bg-[#090a10] text-white">
    <div className="grid min-h-screen lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="border-b border-white/10 bg-[#11131c] p-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-orange-300 to-rose-500 text-xl font-black text-black">T</div>
          <div><p className="text-xs font-black tracking-[.16em]">THE MEMBERS</p><p className="text-xs font-black tracking-[.16em] text-orange-300">DISTRICT · HQ</p></div>
        </div>
        <p className="mt-9 text-[9px] font-black tracking-[.24em] text-zinc-500">EXECUTIVE NAVIGATION</p>
        <nav className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1">
          {[
            ["Command overview","/admin/operations","⌂"],
            ["Audience intelligence","/admin/insights","◉"],
            ["Artists & talent","/admin/applications","✳"],
            ["A&R / music","/admin/submissions","♫"],
            ["Merchandise / drops","/admin/gear","▧"],
            ["Events & pop-ups","/admin/events","◇"],
            ["Announcements","/admin/announcements","✉"],
            ["Memberships","/admin/members","♙"],
            ["Creator finance","/admin/finance","$"],
          ].map(([label,href,icon])=><Link key={href} href={href} className={href==="/admin/operations"?"flex items-center gap-3 rounded-xl border border-orange-300/30 bg-orange-300/10 px-3 py-3 text-xs font-bold text-orange-100":"flex items-center gap-3 rounded-xl border border-transparent px-3 py-3 text-xs font-semibold text-zinc-400 transition hover:border-white/10 hover:bg-white/5 hover:text-white"}><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/[.06] text-sm">{icon}</span>{label}</Link>)}
        </nav>
        <div className="mt-8 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-[9px] font-black tracking-[.2em] text-orange-300">FOUNDER ACCESS</p>
          <p className="mt-2 text-sm font-black">Wayne35</p>
          <p className="mt-1 text-[10px] text-zinc-500">CEO · The Members District</p>
          <Link href="/profile" className="mt-4 inline-flex text-[10px] font-bold text-zinc-300 hover:text-white">View member experience ↗</Link>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d0e15]/90 px-5 py-4 sm:px-8">
          <div><p className="text-[9px] font-black tracking-[.24em] text-zinc-500">EXECUTIVE OFFICE / OPERATIONS</p><p className="mt-1 text-xs font-semibold text-zinc-300">Company command · All departments</p></div>
          <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.8)]"/><span className="text-[10px] font-bold text-emerald-200">LIVE DATABASE SNAPSHOT</span><Link href="/admin/insights" className="ml-2 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold hover:bg-white/5">Analytics ↗</Link></div>
        </header>

        <div className="mx-auto max-w-[1600px] p-4 sm:p-7 xl:p-9">
          <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_88%_18%,rgba(251,146,60,.27),transparent_26%),radial-gradient(circle_at_70%_100%,rgba(244,63,94,.18),transparent_34%),linear-gradient(115deg,#24202b,#15151e_55%,#17120f)] p-6 sm:p-9">
            <div className="absolute -right-10 -top-20 h-72 w-72 rounded-full border border-orange-200/10"/><div className="absolute right-8 top-8 h-48 w-48 rounded-full border border-rose-200/10"/>
            <div className="relative max-w-3xl">
              <p className="text-[9px] font-black tracking-[.3em] text-orange-200">THE MEMBERS DISTRICT · CEO COMMAND</p>
              <h1 className="mt-4 text-4xl font-black tracking-[-.05em] sm:text-6xl">Run the whole<br/><span className="text-orange-300">operation.</span></h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300">One executive workspace for talent, music, commerce, events, membership and audience growth. Review the work, make decisions and move each division forward.</p>
              <div className="mt-6 flex flex-wrap gap-2"><Link href="/admin/insights" className="rounded-xl bg-orange-300 px-5 py-3 text-xs font-black text-black hover:bg-orange-200">Explore live intelligence ↗</Link><Link href="/admin/announcements" className="rounded-xl border border-white/20 bg-black/20 px-5 py-3 text-xs font-bold text-white hover:bg-white/10">Open publishing desk ↗</Link></div>
            </div>
            <div className="relative mt-8 grid grid-cols-2 gap-2 sm:absolute sm:bottom-7 sm:right-7 sm:mt-0 sm:w-64">
              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 backdrop-blur"><p className="text-[8px] font-black tracking-wider text-zinc-400">OPEN WORK ITEMS</p><p className="mt-1 text-3xl font-black">{attention}</p></div>
              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 backdrop-blur"><p className="text-[8px] font-black tracking-wider text-zinc-400">LIVE DIVISIONS</p><p className="mt-1 text-3xl font-black">09</p></div>
            </div>
          </section>

          {params.updated&&<p role="status" className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] p-3 text-sm text-emerald-100">{updateMessages[params.updated]||"Your action was saved."}</p>}
          {params.error&&<p role="alert" className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[.08] p-3 text-sm text-amber-100">{errorMessages[params.error]||"That action could not be completed."}</p>}

          <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {metrics.map(([label,value],index)=><div key={label} className={["rounded-2xl border border-orange-200/15 bg-gradient-to-br from-orange-300/15 to-transparent p-4","rounded-2xl border border-rose-200/15 bg-gradient-to-br from-rose-300/15 to-transparent p-4","rounded-2xl border border-amber-200/15 bg-gradient-to-br from-amber-300/15 to-transparent p-4","rounded-2xl border border-cyan-200/15 bg-gradient-to-br from-cyan-300/15 to-transparent p-4","rounded-2xl border border-violet-200/15 bg-gradient-to-br from-violet-300/15 to-transparent p-4","rounded-2xl border border-emerald-200/15 bg-gradient-to-br from-emerald-300/15 to-transparent p-4"][index]}><p className="min-h-7 text-[8px] font-black tracking-[.13em] text-zinc-400">{label}</p><p className="mt-2 text-3xl font-black tabular-nums">{value??"—"}</p><div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-orange-300 to-rose-400"/></div></div>)}
          </section>

          <section className="mt-9 grid gap-5 2xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,.8fr)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.24em] text-orange-300">DECISION CENTER</p><h2 className="mt-1 text-2xl font-black">Work requiring your attention</h2></div><span className="text-[10px] text-zinc-500">{attention} open records across the operation</span></div>
              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <section className="rounded-2xl border border-white/10 bg-[#12131b] p-5">
                  <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-orange-300">TALENT PIPELINE</p><h3 className="mt-1 text-lg font-black">Artist applications</h3></div><span className="rounded-lg bg-orange-300/10 px-3 py-2 text-lg font-black text-orange-200">{applications.count??"—"}</span></div>
                  {!applicationRows.data?.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No pending artist applications.</p>}
                  <div className="mt-4 space-y-3">{(applicationRows.data||[]).map(item=><article key={item.id} className="rounded-xl border border-white/[.08] bg-black/30 p-4"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-bold">{item.artist_name}</h4><p className="mt-1 text-[10px] text-zinc-500">{item.email}</p></div><span className="text-[9px] text-zinc-600">{new Date(item.created_at).toLocaleDateString()}</span></div><p className="mt-3 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-zinc-400">{item.bio||"No artist bio supplied."}</p><form action={reviewApplication} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><button name="status" value="approved" className="rounded-lg bg-orange-300 px-4 py-2.5 text-[10px] font-black text-black">Approve & activate</button><button name="status" value="rejected" className="rounded-lg border border-white/15 px-4 py-2.5 text-[10px] font-bold text-zinc-300">Reject</button></form></article>)}</div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-[#12131b] p-5">
                  <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-rose-300">A&R REVIEW ROOM</p><h3 className="mt-1 text-lg font-black">Music submissions</h3></div><span className="rounded-lg bg-rose-300/10 px-3 py-2 text-lg font-black text-rose-200">{submissions.count??"—"}</span></div>
                  {!reviewMedia.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No pending music or video submissions.</p>}
                  <div className="mt-4 space-y-3">{reviewMedia.map(item=><article key={item.id} className="rounded-xl border border-white/[.08] bg-black/30 p-4"><p className="text-[9px] font-black tracking-[.15em] text-rose-200">{item.artist_name} · {item.submission_type}</p><h4 className="mt-1 font-bold">{item.title}</h4>{item.media_url&&item.submission_type==="song"&&<audio src={item.media_url} controls preload="metadata" className="mt-4 w-full"/>}{item.media_url&&item.submission_type==="video"&&<video src={item.media_url} controls playsInline preload="metadata" className="mt-4 max-h-56 w-full rounded-lg bg-black"/>}{!item.media_url&&<p className="mt-3 text-xs text-amber-200">Private media could not be opened. Verify storage access.</p>}<p className="mt-3 text-[10px] text-zinc-500">Beat / license confirmation: {item.beat_license_confirmed?"Confirmed":"Not confirmed / not applicable"}</p><form action={reviewSubmission} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><button name="status" value="approved" disabled={!item.media_url} className="rounded-lg bg-rose-300 px-4 py-2.5 text-[10px] font-black text-black disabled:opacity-40">Approve</button><button name="status" value="rejected" className="rounded-lg border border-white/15 px-4 py-2.5 text-[10px] font-bold text-zinc-300">Reject</button></form></article>)}</div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-[#12131b] p-5 xl:col-span-2">
                  <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-amber-200">COMMERCE CONTROL</p><h3 className="mt-1 text-lg font-black">Merchandise publishing</h3></div><Link href="/admin/gear" className="text-[10px] font-bold text-amber-200">Open stockroom ↗</Link></div>
                  {!gearRows.data?.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No merchandise drafts waiting to publish.</p>}
                  <div className="mt-4 grid gap-3 md:grid-cols-2">{(gearRows.data||[]).map(item=>{const ready=Boolean(item.title?.trim()&&item.price!==null&&item.image_url?.trim()&&item.stock_quantity>0);return <article key={item.id} className="flex gap-4 rounded-xl border border-white/[.08] bg-black/30 p-4"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-white/5">{item.image_url?<img src={item.image_url} alt="" className="h-full w-full object-cover"/>:<div className="grid h-full place-items-center text-[9px] text-zinc-600">NO IMAGE</div>}</div><div className="min-w-0 flex-1"><h4 className="truncate font-bold">{item.title}</h4><p className="mt-1 text-xs text-zinc-400">{item.price===null?"Price missing":`$${Number(item.price).toFixed(2)}`} · {item.stock_quantity} in stock</p><p className="mt-1 text-[9px] text-zinc-600">{ready?"Ready to publish":"Complete price, image and stock first"}</p><div className="mt-3 flex flex-wrap gap-2">{ready&&<form action={publishGearItem}><input type="hidden" name="id" value={item.id}/><button className="rounded-lg bg-amber-200 px-3 py-2 text-[9px] font-black text-black">Publish to Closet</button></form>}<Link href="/admin/gear" className="rounded-lg border border-white/15 px-3 py-2 text-[9px] font-bold text-zinc-300">Edit product</Link></div></div></article>})}</div>
                </section>
              </div>
            </div>

            <aside className="space-y-4">
              <section className="rounded-2xl border border-white/10 bg-[#12131b] p-5">
                <p className="text-[9px] font-black tracking-[.2em] text-cyan-200">COMPANY CONTROL PANEL</p><h2 className="mt-1 text-xl font-black">Department pulse</h2>
                <div className="mt-4 space-y-2">{queues.map(item=><Link key={item.key} href={item.href} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-black/20 p-3 transition hover:border-white/20 hover:bg-white/[.04]"><div className="min-w-0"><p className="truncate text-xs font-bold">{item.label}</p><p className="mt-1 truncate text-[9px] text-zinc-500">{item.note}</p></div><span className="min-w-9 rounded-lg bg-white/[.07] px-2 py-2 text-center text-sm font-black">{item.error?"!":item.count??"—"}</span></Link>)}</div>
              </section>
              <section className="rounded-2xl border border-white/10 bg-[#12131b] p-5">
                <p className="text-[9px] font-black tracking-[.2em] text-violet-200">PUBLISHING & COMMUNICATION</p><h2 className="mt-1 text-xl font-black">Launch an operation</h2>
                <div className="mt-4 grid grid-cols-2 gap-2">{[["Announcement","/admin/announcements"],["Event","/admin/events"],["Pop-up","/admin/popups"],["Merch drop","/admin/gear"],["Artist message","/admin/support"],["Memberships","/admin/members"]].map(([label,href])=><Link key={label} href={href} className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs font-bold text-zinc-200 transition hover:border-violet-200/30 hover:bg-violet-200/[.06]">{label}<span className="mt-2 block text-[9px] font-medium text-zinc-500">Open workspace ↗</span></Link>)}</div>
                <p className="mt-4 text-[10px] leading-5 text-zinc-500">These shortcuts open their existing department workspaces. Message delivery and publish actions remain governed by each workspace's permissions.</p>
              </section>
              <section className="rounded-2xl border border-amber-200/15 bg-amber-200/[.05] p-5"><p className="text-[9px] font-black tracking-[.2em] text-amber-100">DATA INTEGRITY</p><p className="mt-2 text-sm font-bold">No invented revenue. No pretend activity.</p><p className="mt-2 text-xs leading-5 text-zinc-400">Financial performance is only reported when verified orders, payments and creator payout records exist. Audience analytics are in the separate intelligence workspace.</p><Link href="/admin/insights" className="mt-4 inline-flex text-[10px] font-black text-amber-100">Review analytics ↗</Link></section>
            </aside>
          </section>
          <footer className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[9px] text-zinc-600"><span>THE MEMBERS DISTRICT · EXECUTIVE OPERATIONS</span><span>OWNER-ONLY WORKSPACE · DATABASE-BACKED QUEUES</span></footer>
        </div>
      </div>
    </div>
  </main>;
}
