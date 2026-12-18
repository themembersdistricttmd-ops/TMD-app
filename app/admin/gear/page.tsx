export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function manageGear(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  const action = String(formData.get("action") || "");
  if (action === "create") {
    const title = String(formData.get("title") || "").trim();
    if (!title) redirect("/admin/gear?error=title");
    const priceText = String(formData.get("price") || "").trim();
    const price = priceText ? Number(priceText) : null;
    if (price !== null && (!Number.isFinite(price) || price < 0)) redirect("/admin/gear?error=price");
    const { error } = await db.from("merch_items").insert({
      title,
      description: String(formData.get("description") || ""),
      price,
      image_url: String(formData.get("image_url") || "") || null,
      product_url: String(formData.get("product_url") || "") || null,
      status: "draft",
    });
    if (error) redirect("/admin/gear?error=save");
  } else {
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    if (!id || !["draft", "published", "archived"].includes(status)) redirect("/admin/gear?error=update");
    const { error } = await db.from("merch_items").update({ status }).eq("id", id);
    if (error) redirect("/admin/gear?error=update");
  }
  revalidatePath("/admin/gear");
  revalidatePath("/explore");
  redirect("/admin/gear");
}

export default async function GearAdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTmdAdmin();
  const db = await createClient();
  const { error: issue } = await searchParams;
  const { data: items, error } = await db.from("merch_items").select("*").order("created_at", { ascending: false });
  return <main className="min-h-screen bg-[#090909] px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-4xl">
    <Link href="/admin" className="text-sm text-zinc-400">← Management dashboard</Link>
    <h1 className="mt-8 text-3xl font-black">TMD Gear & Drops</h1><p className="mt-2 text-zinc-400">Prepare merchandise and link each published drop to its checkout.</p>
    {issue && <p className="mt-4 rounded-xl border border-red-900 p-3 text-sm text-red-200">{issue === "title" ? "A product title is required." : issue === "price" ? "Enter a valid non-negative price." : "That change could not be saved. Confirm the TMD database update has been applied."}</p>}
    <form action={manageGear} className="mt-7 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5"><input type="hidden" name="action" value="create"/><h2 className="font-bold">Add a gear item</h2>
      <input name="title" required placeholder="Product / drop name" className="rounded-lg border border-white/10 bg-black p-3"/>
      <textarea name="description" placeholder="Description" rows={3} className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="price" type="number" min="0" step="0.01" placeholder="Price (optional)" className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="image_url" type="url" placeholder="Product image URL (optional)" className="rounded-lg border border-white/10 bg-black p-3"/>
      <input name="product_url" type="url" placeholder="Checkout / product URL (optional)" className="rounded-lg border border-white/10 bg-black p-3"/>
      <button className="rounded-full bg-white px-5 py-3 text-sm font-bold text-black">Save draft</button>
    </form>
    <div className="mt-8 space-y-3">{error && <p className="text-red-300">Unable to load gear. Apply the TMD database update first.</p>}{items?.map(item=><section key={item.id} className="rounded-xl border border-white/10 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{item.title}</h2><p className="mt-1 text-xs text-zinc-500">{item.price == null ? "Price TBD" : "$" + Number(item.price).toFixed(2)} · {item.status}</p></div><form action={manageGear} className="flex gap-2"><input type="hidden" name="id" value={item.id}/><select name="status" defaultValue={item.status} className="rounded-lg border border-white/10 bg-black px-2 py-2 text-xs"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select><button name="action" value="update" className="rounded-full border border-white/20 px-4 py-2 text-xs">Save</button></form></div><p className="mt-3 text-sm text-zinc-400">{item.description}</p></section>)}</div>
  </div></main>;
}
