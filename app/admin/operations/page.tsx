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

  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-center gap-4"><Link href="/profile" className="text-xs text-zinc-500 hover:text-white">← Back to TMD</Link><Link href="/admin/insights" className="text-xs font-bold text-red-200 hover:text-white">Executive analytics ↗</Link></div>
    <p className="mt-7 text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · OPERATIONS</p>
    <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Command Center<span className="text-red-400">.</span></h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Run the label from one live operations desk. Review talent, listen to submitted music, publish ready merchandise, and move directly into every department workspace.</p>

    {params.updated&&<p role="status" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.07] p-3 text-sm text-red-100">{updateMessages[params.updated]||"Your action was saved."}</p>}
    {params.error&&<p role="alert" className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[.07] p-3 text-sm text-amber-100">{errorMessages[params.error]||"That action could not be completed."}</p>}

    <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {metrics.map(([label,value])=><div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.16em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black">{value ?? "—"}</p></div>)}
    </section>

    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">LIVE ACTION DESK</p><h2 className="mt-1 text-2xl font-black">Work that needs your decision</h2></div><span className="text-[10px] text-zinc-500">{attention} records waiting across departments</span></div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">A&R · TALENT INTAKE</p><h3 className="mt-1 text-lg font-black">Artist applications</h3></div><Link href="/admin/applications" className="text-[10px] font-bold text-red-200">Full queue ↗</Link></div>
          {!applicationRows.data?.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No pending artist applications.</p>}
          <div className="mt-4 space-y-3">{(applicationRows.data||[]).map((item)=><article key={item.id} className="rounded-xl border border-white/[.08] bg-black/30 p-4"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-bold">{item.artist_name}</h4><p className="mt-1 text-[10px] text-zinc-500">{item.email}</p></div><span className="text-[9px] text-zinc-600">{new Date(item.created_at).toLocaleDateString()}</span></div><p className="mt-3 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-zinc-400">{item.bio||"No artist bio supplied."}</p><form action={reviewApplication} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><button name="status" value="approved" className="rounded-lg bg-red-300 px-4 py-2.5 text-[10px] font-black text-black">Approve & activate artist</button><button name="status" value="rejected" className="rounded-lg border border-white/15 px-4 py-2.5 text-[10px] font-bold text-zinc-300">Reject</button></form></article>)}</div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#101010] p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">A&R · MUSIC REVIEW</p><h3 className="mt-1 text-lg font-black">New music & video</h3></div><Link href="/admin/submissions" className="text-[10px] font-bold text-red-200">Full review room ↗</Link></div>
          {!reviewMedia.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No pending music or video submissions.</p>}
          <div className="mt-4 space-y-3">{reviewMedia.map((item)=><article key={item.id} className="rounded-xl border border-white/[.08] bg-black/30 p-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="text-[9px] font-black tracking-[.15em] text-red-300">{item.artist_name} · {item.submission_type}</p><h4 className="mt-1 font-bold">{item.title}</h4></div><span className="text-[9px] text-zinc-600">{new Date(item.created_at).toLocaleDateString()}</span></div>{item.media_url&&item.submission_type==="song"&&<audio src={item.media_url} controls preload="metadata" className="mt-4 w-full"/>}{item.media_url&&item.submission_type==="video"&&<video src={item.media_url} controls playsInline preload="metadata" className="mt-4 max-h-64 w-full rounded-lg bg-black"/>}{!item.media_url&&<p className="mt-3 text-xs text-amber-200">Private media could not be opened. Check storage permissions before approval.</p>}<p className="mt-3 text-[10px] text-zinc-500">Beat/license confirmation: {item.beat_license_confirmed?"Confirmed":"Not confirmed / not applicable"}</p><form action={reviewSubmission} className="mt-4 flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><button name="status" value="approved" disabled={!item.media_url} className="rounded-lg bg-red-300 px-4 py-2.5 text-[10px] font-black text-black disabled:opacity-40">Approve & publish</button><button name="status" value="rejected" className="rounded-lg border border-white/15 px-4 py-2.5 text-[10px] font-bold text-zinc-300">Reject</button></form></article>)}</div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#101010] p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">COMMERCE · MERCHANDISE</p><h3 className="mt-1 text-lg font-black">Ready-to-publish gear</h3></div><Link href="/admin/gear" className="text-[10px] font-bold text-red-200">Manage all products ↗</Link></div>
          {!gearRows.data?.length&&<p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">No merchandise drafts waiting to be published.</p>}
          <div className="mt-4 grid gap-3 md:grid-cols-2">{(gearRows.data||[]).map((item)=>{const ready=Boolean(item.title?.trim()&&item.price!==null&&item.image_url?.trim()&&item.stock_quantity>0);return <article key={item.id} className="flex gap-4 rounded-xl border border-white/[.08] bg-black/30 p-4"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-white/5">{item.image_url?<img src={item.image_url} alt="" className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center text-[9px] text-zinc-600">NO IMAGE</div>}</div><div className="min-w-0 flex-1"><h4 className="truncate font-bold">{item.title}</h4><p className="mt-1 text-xs text-zinc-400">{item.price===null?"Price missing":`$${Number(item.price).toFixed(2)}`} · {item.stock_quantity} in stock</p><p className="mt-1 text-[9px] text-zinc-600">{ready?"Ready to publish":"Complete price, image and stock first"}</p><div className="mt-3 flex flex-wrap gap-2">{ready&&<form action={publishGearItem}><input type="hidden" name="id" value={item.id}/><button className="rounded-lg bg-red-300 px-3 py-2 text-[9px] font-black text-black">Publish to Closet</button></form>}<Link href="/admin/gear" className="rounded-lg border border-white/15 px-3 py-2 text-[9px] font-bold text-zinc-300">Edit product</Link></div></div></article>})}</div>
        </section>
      </div>
    </section>

    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">DEPARTMENT CONTROL</p><h2 className="mt-1 text-2xl font-black">All label operations</h2></div><span className="text-[10px] text-zinc-500">Live counts · open any workspace</span></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">{queues.map(item=><Link key={item.key} href={item.href} className="group rounded-2xl border border-white/10 bg-[#101010] p-5 transition hover:border-red-300/40 hover:bg-[#151111]"><div className="flex items-start justify-between gap-4"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">DEPARTMENT WORKSPACE</p><h3 className="mt-2 text-lg font-black">{item.label}</h3><p className="mt-2 text-xs leading-5 text-zinc-500">{item.note}</p></div><div className="min-w-12 rounded-xl border border-white/10 bg-black px-3 py-2 text-center"><p className="text-xl font-black tabular-nums">{item.error?"!":item.count??"—"}</p><p className="text-[8px] font-bold tracking-wider text-zinc-600">{item.error?"ERROR":"OPEN"}</p></div></div><p className="mt-4 text-xs font-bold text-zinc-300 group-hover:text-red-300">Open workspace →</p></Link>)}</div>
    </section>

    <section className="mt-10 rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-6"><p className="text-[9px] font-black tracking-[.2em] text-red-300">OPERATOR SHORTCUTS</p><h2 className="mt-1 text-xl font-black">Move between divisions</h2><div className="mt-4 flex flex-wrap gap-3">{[["Gear & Drops","/admin/gear"],["Beat Store","/admin/beats"],["Music submissions","/admin/submissions"],["Series production","/admin/series"],["Member accounts","/admin/members"],["Events & Pop-ups","/admin/events"],["Announcements","/admin/announcements"],["Support inbox","/admin/support"]].map(([label,href])=><Link key={href} href={href} className="rounded-full border border-white/10 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:border-red-300/50 hover:text-white">{label} ↗</Link>)}</div></section>
    <p className="mt-8 border-t border-white/10 pt-5 text-[10px] leading-5 text-zinc-600">Financial reporting remains separate until customer payments and order records are connected and verified. This screen never labels estimates as actual revenue.</p>
  </div></main>;
}
