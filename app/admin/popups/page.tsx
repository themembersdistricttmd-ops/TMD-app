export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function managePopup(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const action = String(formData.get("action") || "");
  if (action === "create") {
    const title = String(formData.get("title") || "").trim();
    if (!title) redirect("/admin/popups?error=title");
    const { error } = await db.from("pop_ups").insert({
      title,
      description: String(formData.get("description") || ""),
      location: String(formData.get("location") || ""),
      event_date: String(formData.get("event_date") || "") || null,
      image_url: String(formData.get("image_url") || "") || null,
      status: "published",
    });
    if (error) redirect("/admin/popups?error=save");
  } else {
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    if (!id || !["draft", "published", "cancelled"].includes(status)) redirect("/admin/popups?error=update");
    const { error } = await db.from("pop_ups").update({ status }).eq("id", id);
    if (error) redirect("/admin/popups?error=update");
  }
  revalidatePath("/admin/popups");
  revalidatePath("/explore");
  revalidatePath("/district");
  redirect("/admin/popups");
}

export default async function PopupsAdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTmdAdmin();
  const db = await createClient();
  const { error: issue } = await searchParams;
  const { data: popups, error } = await db.from("pop_ups").select("*").order("created_at", { ascending: false });
  return <main className="min-h-screen bg-[#090909] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-4xl">
    <Link href="/admin" className="text-sm text-zinc-400">← Management dashboard</Link>
    <h1 className="mt-8 text-3xl font-black">TMD Pop-ups</h1><p className="mt-2 text-zinc-400">Create neighborhood experiences, listening parties and limited drops.</p>
    {issue && <p className="mt-4 rounded-xl border border-red-900 p-3 text-sm text-red-200">{issue === "title" ? "A title is required." : "That change could not be saved. Confirm the TMD database update has been applied."}</p>}
    <form action={managePopup} className="mt-7 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5"><input type="hidden" name="action" value="create"/><h2 className="font-bold">Create a pop-up</h2>
      <input name="title" required placeholder="Experience title" className="rounded-lg border border-white/10 bg-black p-3"/>
      <textarea name="description" placeholder="Description" rows={3} className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="location" placeholder="Location / neighborhood" className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="event_date" type="datetime-local" className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="image_url" type="url" placeholder="Image URL (optional)" className="rounded-lg border border-white/10 bg-black p-3"/>
      <button className="rounded-full bg-white px-5 py-3 text-sm font-bold text-black">Publish Pop-up</button>
    </form>
    <div className="mt-8 space-y-3">{error && <p className="text-red-300">Unable to load pop-ups. Apply the TMD database update first.</p>}{popups?.map(p=><section key={p.id} className="rounded-xl border border-white/10 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{p.title}</h2><p className="mt-1 text-xs text-zinc-500">{p.location || "Location to be announced"} · {p.status}</p></div><form action={managePopup} className="flex gap-2"><input type="hidden" name="id" value={p.id}/><select name="status" defaultValue={p.status} className="rounded-lg border border-white/10 bg-black px-2 py-2 text-xs"><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option></select><button name="action" value="update" className="rounded-full border border-white/20 px-4 py-2 text-xs">Save</button></form></div><p className="mt-3 text-sm text-zinc-400">{p.description}</p></section>)}</div>
  </div></main>;
}
