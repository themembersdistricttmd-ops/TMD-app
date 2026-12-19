export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import VerifiedBadge from "@/components/VerifiedBadge";

async function assignArtist(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const artistId = String(formData.get("artist_id") || "");
  const email = String(formData.get("email") || "").trim();
  if (!artistId || !email) redirect("/admin/artists?error=missing");
  const { error } = await db.rpc("tmd_assign_artist_account", { p_artist_id: artistId, p_email: email });
  if (error) redirect("/admin/artists?error=assign");
  revalidatePath("/admin/artists");
  redirect("/admin/artists?success=assigned");
}

export default async function ArtistsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireTmdAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const { data: artists, error } = await supabase.from("artist_profiles").select("id,stage_name,bio,status,user_id,created_at").order("created_at", { ascending: false });
  return <main className="min-h-screen bg-[#050a12] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-4xl">
    <a href="/admin" className="text-sm text-zinc-400 hover:text-white">← Back to Dashboard</a>
    <p className="mt-8 text-[10px] font-black tracking-[.3em] text-sky-300">TMD OWNER CONTROL</p><h1 className="mt-2 text-3xl font-black">Authorized Artists</h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Only artist accounts you explicitly connect here can submit music or video for TMD review. Members cannot publish posts, stories, or promotions.</p>
    {params.success&&<p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-200">Artist account authorized.</p>}
    {params.error&&<p className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-sm text-rose-200">{params.error==="missing"?"Enter the artist's registered email.":"Could not authorize that account. Confirm the artist has registered and the database permission migration is applied."}</p>}
    {error&&<p className="mt-5 text-rose-200">Unable to load artist roster. Apply the TMD publishing permissions migration if this is a new database.</p>}
    <div className="mt-6 grid gap-4">{artists?.map(artist=><section key={artist.id} className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{artist.stage_name}</h2>{artist.status==="active"&&<VerifiedBadge className="h-5 w-5" label="TMD verified artist"/>}</div><p className="mt-1 text-sm text-zinc-400">{artist.bio||"No bio yet."}</p></div><span className="rounded-full border border-sky-300/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-200">{artist.status}</span></div>
      <p className="mt-4 text-xs text-zinc-500">{artist.user_id?"Artist account connected":"No artist account connected"} · Added {new Date(artist.created_at).toLocaleDateString()}</p>
      {artist.status==="active"&&<form action={assignArtist} className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="hidden" name="artist_id" value={artist.id}/><input type="email" name="email" required placeholder="Artist's TMD account email" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-sky-300/50"/><button className="rounded-xl bg-sky-400 px-5 py-3 text-xs font-black text-[#04101c]">Authorize artist account</button></form>}
    </section>)}</div>
  </div></main>;
}
