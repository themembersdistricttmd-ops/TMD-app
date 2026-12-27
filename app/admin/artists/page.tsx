export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import VerifiedBadge from "@/components/VerifiedBadge";

async function adminClient() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  return db;
}

async function assignProducerAccount(formData: FormData) {
  "use server";
  const db = await adminClient();
  const producerId = String(formData.get("producer_id") || "");
  const accountId = String(formData.get("user_id") || "");
  if (!producerId) redirect("/admin/artists?error=producer");
  const { error } = await db.rpc("tmd_admin_assign_producer_account", { p_producer_id: producerId, p_user_id: accountId || null });
  if (error) redirect("/admin/artists?error=producer-assign");
  revalidatePath("/admin/artists");
  revalidatePath("/producer/studio");
  redirect("/admin/artists?success=producer-assigned");
}

async function addProducerFromMember(formData: FormData) {
  "use server";
  const db = await adminClient();
  const accountId = String(formData.get("user_id") || "");
  if (!accountId) redirect("/admin/artists?error=producer-member");
  const { error } = await db.rpc("tmd_admin_add_producer_from_member", { p_user_id: accountId });
  if (error) redirect("/admin/artists?error=producer-member");
  revalidatePath("/admin/artists");
  revalidatePath("/producer/studio");
  redirect("/admin/artists?success=producer-created");
}

async function assignArtist(formData: FormData) {
  "use server";
  const db = await adminClient();
  const artistId = String(formData.get("artist_id") || "");
  const email = String(formData.get("email") || "").trim();
  if (!artistId || !email) redirect("/admin/artists?error=missing");
  const { error } = await db.rpc("tmd_assign_artist_account", { p_artist_id: artistId, p_email: email });
  if (error) redirect("/admin/artists?error=assign");
  revalidatePath("/admin/artists");
  redirect("/admin/artists?success=assigned");
}

async function setHomeArtist(formData: FormData) {
  "use server";
  const db = await adminClient();
  const artistId = String(formData.get("artist_id") || "");
  if (!artistId) redirect("/admin/artists?error=home");
  const { error } = await db.rpc("tmd_set_home_artist", { p_artist_id: artistId });
  if (error) redirect("/admin/artists?error=home");
  revalidatePath("/admin/artists");
  revalidatePath("/");
  redirect("/admin/artists?success=home");
}

type Account = { user_id: string; email: string | null; display_name: string | null; username: string | null };

export default async function ArtistsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireTmdAdmin();
  const params = await searchParams;
  const db = await adminClient();
  const [{ data: artists, error }, { data: producers, error: producerError }, { data: accounts, error: accountsError }] = await Promise.all([
    db.from("artist_profiles").select("id,stage_name,bio,status,user_id,created_at,is_home_artist").order("created_at", { ascending: false }),
    db.from("producer_profiles").select("id,producer_name,role,title,status,user_id,is_verified").order("producer_name"),
    db.rpc("tmd_admin_list_assignable_accounts"),
  ]);
  const accountRows = (accounts || []) as Account[];

  return <main className="min-h-screen bg-[#090909] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-4xl">
    <a href="/admin" className="text-sm text-zinc-400 hover:text-white">← Back to Dashboard</a>
    <p className="mt-8 text-[10px] font-black tracking-[.3em] text-red-300">TMD OWNER CONTROL</p><h1 className="mt-2 text-3xl font-black">Artists & Producers</h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Control artist approvals separately from producer access. Existing free member accounts can be assigned directly to an approved producer profile—no artist application or second account required.</p>
    {params.success==="assigned"&&<p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-200">Artist account authorized.</p>}
    {params.success==="producer-assigned"&&<p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-200">Producer account assignment saved. The selected account now carries the producer role.</p>}
    {params.success==="home"&&<p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-200">Home Artist updated for every member.</p>}
    {params.error&&<p className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-sm text-rose-200">{params.error==="missing"?"Enter the artist's registered email.":params.error==="producer-assign"?"Could not assign that account. It may already belong to another producer, or the database migration is not installed.":"Could not complete that account change. Check the selected profile and database permissions."}</p>}

    <section className="mt-8 rounded-2xl border border-red-300/30 bg-[#101010] p-5 sm:p-6">
      <p className="text-[10px] font-black tracking-[.25em] text-red-200">CEO · ADD PRODUCER FROM MEMBERS</p>
      <h2 className="mt-2 text-xl font-black">Choose any free TMD member</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-400">This list comes from registered TMD login accounts. Pick a member by their profile name and actual signup email. Their existing free account is granted Producer Studio access—no second login, subscription, or artist application.</p>
      {producerError||accountsError ? <p className="mt-4 text-sm text-amber-100">The live member list could not be loaded.</p> : <form action={addProducerFromMember} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <select name="user_id" required defaultValue="" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#191919] px-4 py-4 text-sm text-white outline-none focus:border-red-300">
          <option value="" disabled>Select a free TMD member…</option>
          {accountRows.map(account=>{const existing=producers?.find(producer=>producer.user_id===account.user_id);return <option key={account.user_id} value={account.user_id}>{account.display_name||account.username||"TMD Member"} · {account.email||"Email unavailable"}{existing?` · Already ${existing.role.replaceAll("_"," ")}`:""}</option>;})}
        </select>
        <button className="rounded-xl bg-red-400 px-6 py-4 text-xs font-black text-black">ADD PRODUCER</button>
      </form>}
      <p className="mt-3 text-[11px] text-zinc-500">{accountRows.length} registered member accounts available. Existing producer assignments are labeled and preserved; CEO accounts are excluded.</p>
    </section>

    <section className="mt-8 rounded-2xl border border-red-300/20 bg-[#101010] p-5 sm:p-6">
      <p className="text-[10px] font-black tracking-[.25em] text-red-200">PRODUCER ACCOUNT CONTROL</p><h2 className="mt-2 text-xl font-black">Assign an existing member as a producer</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-400">Choose the TMD member login that should own each producer profile. This grants producer access only; it does not create an artist application, artist account, or CEO access.</p>
      {producerError||accountsError ? <p className="mt-4 rounded-xl border border-amber-300/20 p-4 text-sm text-amber-100">Producer account controls are waiting for the account-assignment database migration.</p> : !producers?.length ? <p className="mt-4 text-sm text-zinc-500">No producer profiles are available to assign.</p> :
        <div className="mt-5 space-y-4">{producers.map(producer=>{
          const assigned = accountRows.find(account=>account.user_id===producer.user_id);
          return <form key={producer.id} action={assignProducerAccount} className="rounded-xl border border-white/10 bg-black/30 p-4">
            <input type="hidden" name="producer_id" value={producer.id}/>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="flex items-center gap-2"><h3 className="font-bold">{producer.producer_name}</h3>{producer.is_verified&&<VerifiedBadge className="h-4 w-4" label="Verified producer"/>}</div><p className="mt-1 text-xs text-zinc-500">{producer.title} · {producer.role.replaceAll("_"," ")}</p></div><span className="rounded-full border border-red-300/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-red-200">{producer.status}</span></div>
            <div className="mt-4 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3">
              <p className="text-[9px] font-black tracking-[.18em] text-red-200">CURRENTLY LINKED MEMBER LOGIN</p>
              <p className="mt-1 text-sm font-bold text-white">{assigned?.display_name||assigned?.username||"No member selected"}</p>
              <p className="mt-0.5 break-all text-xs text-zinc-300">{assigned?.email||"No email linked"}</p>
            </div>
            <fieldset className="mt-4">
              <legend className="text-[10px] font-bold tracking-[.16em] text-zinc-300">SELECT FROM REGISTERED TMD MEMBERS</legend>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">Tap the member login you want connected to this producer profile. The email is the account's actual sign-in email.</p>
              <div className="mt-3 grid gap-2">
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171717] p-3 has-[:checked]:border-red-300/60 has-[:checked]:bg-red-300/[.08]">
                  <input type="radio" name="user_id" value="" defaultChecked={!producer.user_id} className="h-4 w-4 accent-red-400"/>
                  <span><span className="block text-sm font-semibold text-white">No account assigned</span><span className="block text-[11px] text-zinc-500">Remove the member login from this producer profile</span></span>
                </label>
                {accountRows.map(account=><label key={account.user_id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171717] p-3 has-[:checked]:border-red-300/60 has-[:checked]:bg-red-300/[.08]">
                  <input type="radio" name="user_id" value={account.user_id} defaultChecked={producer.user_id===account.user_id} className="h-4 w-4 accent-red-400"/>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{account.display_name||account.username||"TMD Member"}</span><span className="block break-all text-xs text-zinc-400">{account.email||"Email unavailable"}</span></span>
                  {producer.user_id===account.user_id&&<span className="shrink-0 text-[9px] font-black tracking-wider text-red-200">LINKED</span>}
                </label>)}
                {!accountRows.length&&<p className="rounded-xl border border-amber-300/20 p-3 text-xs text-amber-100">No registered member accounts were returned. Check the member-list permission before assigning access.</p>}
              </div>
            </fieldset>
            <button className="mt-4 w-full rounded-xl bg-red-400 px-4 py-3 text-xs font-black text-black sm:w-auto">Save producer assignment</button>
          </form>;
        })}</div>}
    </section>

    <section className="mt-10"><h2 className="text-xl font-black">Authorized Artists</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Only artist accounts you explicitly connect here can submit music or video for TMD review. Members cannot publish posts, stories, or promotions.</p>
      {error&&<p className="mt-5 text-rose-200">Unable to load artist roster. Apply the TMD publishing permissions migration if this is a new database.</p>}
      <div className="mt-6 grid gap-4">{artists?.map(artist=><section key={artist.id} className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{artist.stage_name}</h2>{artist.status==="active"&&<VerifiedBadge className="h-5 w-5" label="TMD verified artist"/>}</div><p className="mt-1 text-sm text-zinc-400">{artist.bio||"No bio yet."}</p></div><span className="rounded-full border border-red-300/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-200">{artist.status}</span></div>
        <p className="mt-4 text-xs text-zinc-500">{artist.user_id?"Artist account connected":"No artist account connected"} · Added {new Date(artist.created_at).toLocaleDateString()}</p>
        {artist.is_home_artist&&<p className="mt-3 inline-flex rounded-full border border-red-300/30 bg-red-300/10 px-3 py-1.5 text-[10px] font-black tracking-[.18em] text-red-200">CURRENT HOME ARTIST · SHOWN TO EVERYONE</p>}
        {artist.status==="active"&&<form action={setHomeArtist} className="mt-3"><input type="hidden" name="artist_id" value={artist.id}/><button className="rounded-full border border-red-300/30 px-4 py-2.5 text-xs font-bold text-red-100 hover:bg-red-300/10">{artist.is_home_artist?"Current Home Artist":"Set as Home Artist for Everyone"}</button></form>}
        {artist.status==="active"&&<form action={assignArtist} className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="hidden" name="artist_id" value={artist.id}/><input type="email" name="email" required placeholder="Artist's TMD account email" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-red-300/50"/><button className="rounded-xl bg-red-400 px-5 py-3 text-xs font-black text-black">Authorize artist account</button></form>}
      </section>)}</div>
    </section>
  </div></main>;
}
