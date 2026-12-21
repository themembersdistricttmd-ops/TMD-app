export const dynamic = "force-dynamic";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function manageBeat(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const id = String(formData.get("beat_id") || "");
  const status = String(formData.get("status") || "");
  const nonexclusive = Number(formData.get("nonexclusive_price") || 0);
  const exclusive = Number(formData.get("exclusive_price") || 0);
  if (!id || !["draft","review","published","archived"].includes(status) || !Number.isFinite(nonexclusive) || nonexclusive < 0 || !Number.isFinite(exclusive) || exclusive < 0) redirect("/admin/beats?error=invalid");
  const { error } = await db.from("producer_beats").update({status,nonexclusive_price_cents:Math.round(nonexclusive*100),exclusive_price_cents:Math.round(exclusive*100)}).eq("id",id);
  if (error) redirect("/admin/beats?error=save");
  revalidatePath("/admin/beats"); revalidatePath("/admin"); revalidatePath("/beats");
  redirect("/admin/beats?saved=beat");
}
async function manageProducer(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const id=String(formData.get("producer_id")||"");
  const status=String(formData.get("status")||"");
  if(!id||!["pending","active","suspended"].includes(status)) redirect("/admin/beats?error=invalid");
  const {error}=await db.from("producer_profiles").update({status,is_verified:formData.get("verified")==="on"}).eq("id",id);
  if(error) redirect("/admin/beats?error=producer");
  revalidatePath("/admin/beats"); revalidatePath("/admin");
  redirect("/admin/beats?saved=producer");
}
export default async function BeatStoreAdminPage({searchParams}:{searchParams:Promise<{error?:string;saved?:string}>}) {
  await requireTmdAdmin();
  const db=await createClient();
  const params=await searchParams;
  const [{data:producers,error:producerError},{data:beats,error:beatError}]=await Promise.all([
    db.from("producer_profiles").select("id,producer_name,slug,role,title,bio,status,is_verified,created_at").order("created_at",{ascending:false}),
    db.from("producer_beats").select("id,producer_id,title,description,genre,bpm,musical_key,preview_url,nonexclusive_price_cents,exclusive_price_cents,status,created_at").order("created_at",{ascending:false})
  ]);
  const names=new Map((producers||[]).map(p=>[p.id,p.producer_name]));
  const pendingProducers=(producers||[]).filter(p=>p.status==="pending").length;
  const pendingBeats=(beats||[]).filter(b=>b.status==="review").length;
  return <main className="min-h-screen bg-[#090909] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-sm text-zinc-400 hover:text-white">← CEO Dashboard</Link>
    <p className="mt-8 text-[10px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · CEO CONTROL</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Beat Store & Producers</h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Oversee producer access, review every beat listing, control publishing status, and manage license prices before beats go live.</p>
    {params.saved&&<p role="status" className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-200">{params.saved==="beat"?"Beat listing updated.":"Producer profile updated."}</p>}
    {params.error&&<p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/10 p-3 text-sm text-red-200">That change could not be saved. Check the selected status, prices, and admin permissions.</p>}
    <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["PRODUCERS",producers?.length||0],["PENDING PRODUCERS",pendingProducers],["BEAT LISTINGS",beats?.length||0],["BEATS IN REVIEW",pendingBeats]].map(([label,value])=><div key={label} className="rounded-2xl border border-white/10 bg-[#101010] p-4"><p className="text-[9px] font-black tracking-[.15em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black">{value}</p></div>)}</div>
    <section className="mt-10"><p className="text-[9px] font-black tracking-[.2em] text-red-300">ROSTER CONTROL</p><h2 className="mb-4 mt-1 text-xl font-black">Producer accounts</h2>
      {producerError&&<p className="text-sm text-red-200">Producer data could not be loaded. Check admin database access.</p>}
      {!producers?.length&&!producerError&&<p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No producer profiles yet.</p>}
      <div className="grid gap-3">{producers?.map(p=><article key={p.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{p.producer_name}</h3><p className="mt-1 text-xs text-zinc-500">{p.title} · {p.role.replaceAll("_"," ")} · /{p.slug}</p><p className="mt-2 text-sm text-zinc-400">{p.bio||"No producer bio."}</p></div><span className="rounded-full border border-red-300/20 px-3 py-1 text-[10px] uppercase tracking-wider text-red-200">{p.status}{p.is_verified?" · verified":""}</span></div>
        <form action={manageProducer} className="mt-4 flex flex-wrap items-center gap-3"><input type="hidden" name="producer_id" value={p.id}/><select name="status" defaultValue={p.status} className="rounded-lg border border-white/10 bg-black px-3 py-2 text-xs"><option value="pending">Pending</option><option value="active">Active</option><option value="suspended">Suspended</option></select><label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" name="verified" defaultChecked={p.is_verified} className="accent-red-400"/> Verified producer</label><button className="rounded-full bg-red-300 px-4 py-2 text-xs font-black text-black">Save producer</button></form>
      </article>)}</div>
    </section>
    <section className="mt-10"><p className="text-[9px] font-black tracking-[.2em] text-red-300">CATALOG CONTROL</p><h2 className="mb-4 mt-1 text-xl font-black">Beat listings</h2>
      {beatError&&<p className="text-sm text-red-200">Beat listings could not be loaded. Check admin database access.</p>}
      {!beats?.length&&!beatError&&<p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">No beats have been submitted yet.</p>}
      <div className="grid gap-4">{beats?.map(b=><article key={b.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{b.title}</h3><p className="mt-1 text-xs text-zinc-500">{names.get(b.producer_id)||"Unknown producer"} · {b.genre||"Genre not set"}{b.bpm?" · "+b.bpm+" BPM":""}{b.musical_key?" · "+b.musical_key:""}</p><p className="mt-2 text-sm text-zinc-400">{b.description||"No description."}</p></div><span className="rounded-full border border-red-300/20 px-3 py-1 text-[10px] uppercase tracking-wider text-red-200">{b.status}</span></div>
        {b.preview_url&&<audio controls preload="none" src={b.preview_url} className="mt-4 w-full"/>}
        <form action={manageBeat} className="mt-4 grid gap-3 rounded-xl border border-white/[.07] bg-black/30 p-4 sm:grid-cols-3"><input type="hidden" name="beat_id" value={b.id}/><label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Listing status<select name="status" defaultValue={b.status} className="rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-white"><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option><option value="archived">Archived</option></select></label><label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Non-exclusive price ($)<input name="nonexclusive_price" type="number" min="0" step="0.01" defaultValue={b.nonexclusive_price_cents==null?"":(b.nonexclusive_price_cents/100).toFixed(2)} className="rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-white"/></label><label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Exclusive price ($)<input name="exclusive_price" type="number" min="0" step="0.01" defaultValue={b.exclusive_price_cents==null?"":(b.exclusive_price_cents/100).toFixed(2)} className="rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-white"/></label><button className="rounded-full bg-red-300 px-4 py-2.5 text-xs font-black text-black sm:col-span-3">Save beat listing</button></form>
      </article>)}</div>
    </section>
    <p className="mt-8 border-t border-white/10 pt-5 text-[10px] leading-5 text-zinc-600">CEO controls cover producer approvals, verification, beat review, publishing status, and license prices. Sales, payouts, commissions, and purchase history are not yet connected to a payment/order ledger and will not be represented as live financial data.</p>
  </div></main>;
}
