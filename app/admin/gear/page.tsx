export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

const field = "w-full rounded-xl border border-white/10 bg-black px-3 py-3 text-sm text-white placeholder:text-zinc-600";
const button = "rounded-full bg-red-300 px-5 py-3 text-xs font-black uppercase tracking-wider text-black hover:bg-white";

async function manageGear(formData: FormData) {
  "use server";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const adminUserId = user.id;
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");

  async function uploadMerchImage(value: FormDataEntryValue | null, label: string): Promise<string | null> {
    if (!value || typeof value === "string" || value.size === 0) return null;
    if (!["image/jpeg", "image/png", "image/webp"].includes(value.type) || value.size > 10 * 1024 * 1024) redirect("/admin/gear?error=image");
    const extension = value.type === "image/png" ? "png" : value.type === "image/webp" ? "webp" : "jpg";
    const path = adminUserId + "/" + crypto.randomUUID() + "-" + label + "." + extension;
    const { error } = await db.storage.from("tmd-merch").upload(path, value, { contentType: value.type, upsert: false });
    if (error) redirect("/admin/gear?error=image");
    return db.storage.from("tmd-merch").getPublicUrl(path).data.publicUrl;
  }
  const action = String(formData.get("action") || "");
  if (action === "create") {
    const title = String(formData.get("title") || "").trim();
    const priceText = String(formData.get("price") || "").trim();
    const price = priceText ? Number(priceText) : null;
    const stock = Number(formData.get("stock_quantity") || 0);
    const frontUpload = await uploadMerchImage(formData.get("front_image"), "front");
    const backUpload = await uploadMerchImage(formData.get("back_image"), "back");
    const galleryUploads = await Promise.all(formData.getAll("gallery_images").map(value => uploadMerchImage(value, "detail")));
    const galleryUrls = galleryUploads.filter((value): value is string => Boolean(value));
    if (!title || (price !== null && (!Number.isFinite(price) || price < 0)) || !Number.isSafeInteger(stock) || stock < 0) redirect("/admin/gear?error=invalid");
    const { data: created, error } = await db.from("merch_items").insert({
      title, description: String(formData.get("description") || "").trim(),
      price, image_url: frontUpload || String(formData.get("image_url") || "").trim() || null,
      back_image_url: backUpload, gallery_image_urls: galleryUrls,
      product_url: String(formData.get("product_url") || "").trim() || null,
      sku: String(formData.get("sku") || "").trim() || null,
      drop_name: String(formData.get("drop_name") || "").trim() || null,
      stock_quantity: stock,
      size_options: String(formData.get("sizes") || "").split(",").map(x => x.trim()).filter(Boolean),
      color_options: String(formData.get("colors") || "").split(",").map(x => x.trim()).filter(Boolean),
      is_featured: formData.get("is_featured") === "on",
      status: "draft",
    }).select("id").single();
    if (error || !created) redirect("/admin/gear?error=save");
    if (stock > 0) {
      const { error: historyError } = await db.from("merch_inventory_events").insert({ merch_item_id: created.id, change_quantity: stock, reason: "Initial stock intake", changed_by: user.id });
      if (historyError) redirect("/admin/gear?error=inventory");
    }
  } else if (action === "update") {
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    const title = String(formData.get("title") || "").trim();
    const priceText = String(formData.get("price") || "").trim();
    const price = priceText ? Number(priceText) : null;
    if (!id || !title || !["draft","published","archived"].includes(status) || (price !== null && (!Number.isFinite(price) || price < 0))) redirect("/admin/gear?error=invalid");
    const frontUpload = await uploadMerchImage(formData.get("front_image"), "front");
    const backUpload = await uploadMerchImage(formData.get("back_image"), "back");
    const galleryUploads = await Promise.all(formData.getAll("gallery_images").map(value => uploadMerchImage(value, "detail")));
    const galleryUrls = galleryUploads.filter((value): value is string => Boolean(value));
    const { error } = await db.from("merch_items").update({
      title, price, drop_name: String(formData.get("drop_name") || "").trim() || null,
      image_url: frontUpload || String(formData.get("image_url") || "").trim() || null,
      back_image_url: backUpload || undefined,
      gallery_image_urls: galleryUrls.length ? galleryUrls : undefined,
      product_url: String(formData.get("product_url") || "").trim() || null,
      is_featured: formData.get("is_featured") === "on", status,
      size_options: String(formData.get("sizes") || "").split(",").map(x => x.trim()).filter(Boolean),
      color_options: String(formData.get("colors") || "").split(",").map(x => x.trim()).filter(Boolean),
    }).eq("id", id);
    if (error) redirect("/admin/gear?error=update");
  } else if (action === "inventory") {
    const id = String(formData.get("id") || "");
    const delta = Number(formData.get("delta"));
    const reason = String(formData.get("reason") || "").trim();
    if (!id || !Number.isSafeInteger(delta) || delta === 0 || reason.length < 2) redirect("/admin/gear?error=inventory");
    const { error } = await db.rpc("tmd_adjust_merch_stock", { p_item_id: id, p_delta: delta, p_reason: reason });
    if (error) redirect("/admin/gear?error=inventory");
  } else {
    redirect("/admin/gear?error=invalid");
  }

  revalidatePath("/admin/gear");
  revalidatePath("/admin/operations");
  revalidatePath("/explore");
  redirect("/admin/gear?saved=1");
}

export default async function GearAdminPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireTmdAdmin();
  const db = await createClient();
  const params = await searchParams;
  const [{ data: items, error }, { data: history }] = await Promise.all([
    db.from("merch_items").select("*").order("created_at", { ascending: false }),
    db.from("merch_inventory_events").select("id,merch_item_id,change_quantity,reason,created_at").order("created_at", { ascending: false }).limit(30),
  ]);
  const inventory = new Map<string, NonNullable<typeof history>>();
  for (const event of history || []) {
    const current = inventory.get(event.merch_item_id) || [];
    inventory.set(event.merch_item_id, [...current, event]);
  }
  const published = (items || []).filter(x => x.status === "published").length;
  const lowStock = (items || []).filter(x => x.status === "published" && x.stock_quantity <= 5).length;
  return <main className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs text-zinc-500 hover:text-white">← CEO Desk</Link>
    <p className="mt-7 text-[9px] font-black tracking-[.3em] text-red-300">TMD COMMERCE DIVISION</p>
    <h1 className="mt-2 text-4xl font-black tracking-tight">Gear & Drops<span className="text-red-400">.</span></h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Build the product catalog, stage drops, control stock and keep a traceable record of every inventory adjustment.</p>
    {params.saved && <p className="mt-5 rounded-xl border border-white/10 bg-white/[.04] p-3 text-sm text-zinc-200">Changes saved to the live TMD Gear catalog.</p>}
    {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">Could not save that change. Check the values and admin permissions.</p>}
    <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[["PRODUCTS",(items || []).length],["PUBLISHED",published],["DRAFTS",(items || []).filter(x=>x.status==="draft").length],["LOW STOCK",lowStock]].map(([label,value])=><div key={label} className="rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-[9px] font-black tracking-[.18em] text-zinc-500">{label}</p><p className="mt-3 text-3xl font-black">{value}</p></div>)}
    </div>
    <section className="mt-9 rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-7">
      <p className="text-[9px] font-black tracking-[.2em] text-red-300">PRODUCT DEVELOPMENT</p><h2 className="mt-1 text-xl font-black">Create a gear item</h2>
      <form action={manageGear} className="mt-5 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="action" value="create"/>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Product / drop name<input name="title" required placeholder="TMD Issue #001" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Drop / collection<input name="drop_name" placeholder="Issue #001 · First Run" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">SKU<input name="sku" placeholder="TMD-001-BLK" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Price (USD)<input name="price" type="number" min="0" step="0.01" placeholder="45.00" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Starting stock<input name="stock_quantity" type="number" min="0" step="1" defaultValue="0" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Sizes (comma separated)<input name="sizes" placeholder="S, M, L, XL, 2XL" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Colors (comma separated)<input name="colors" placeholder="Black, Stonewash" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Front image · upload<input name="front_image" type="file" accept="image/png,image/jpeg,image/webp" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500">Back image · upload<input name="back_image" type="file" accept="image/png,image/jpeg,image/webp" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500 sm:col-span-2">Additional product views<input name="gallery_images" type="file" multiple accept="image/png,image/jpeg,image/webp" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500 sm:col-span-2">Or front image URL<input name="image_url" type="url" placeholder="https://…" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500 sm:col-span-2">Description<textarea name="description" rows={3} placeholder="Product story, fabric, fit and drop details…" className={field}/></label>
        <label className="grid gap-1 text-[10px] font-bold text-zinc-500 sm:col-span-2">External product / checkout URL<input name="product_url" type="url" placeholder="Optional until checkout is integrated" className={field}/></label>
        <label className="flex items-center gap-2 text-xs text-zinc-300 sm:col-span-2"><input type="checkbox" name="is_featured" className="accent-red-400"/> Feature this item in the District</label>
        <button className={button+" sm:col-span-2"}>Save product draft</button>
      </form>
    </section>
    <section className="mt-10"><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-300">CATALOG CONTROL</p><h2 className="mt-1 text-2xl font-black">Products & live drops</h2></div><span className="text-[10px] text-zinc-500">Upload front, back & detail views · Only published items appear publicly</span></div>
      {error && <p className="text-sm text-red-200">Could not load the merchandise catalog.</p>}
      {!items?.length && !error && <p className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-500">No products yet. Create the first product draft above.</p>}
      <div className="grid gap-4">{items?.map(item=><article key={item.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.18em] text-red-300">{item.drop_name || "UNASSIGNED COLLECTION"}{item.is_featured?" · FEATURED":""}</p><h3 className="mt-1 text-xl font-black">{item.title}</h3><p className="mt-1 text-xs text-zinc-500">{item.sku || "No SKU"} · {item.price == null ? "Price TBD" : "$"+Number(item.price).toFixed(2)} · {item.stock_quantity} in stock</p><p className="mt-2 text-sm text-zinc-400">{item.description || "No product description."}</p><p className="mt-2 text-[10px] text-zinc-600">Sizes: {(item.size_options || []).join(", ") || "—"} · Colors: {(item.color_options || []).join(", ") || "—"}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] uppercase tracking-wider text-zinc-300">{item.status}</span></div>
        <details className="mt-5 rounded-xl border border-white/[.07] bg-black/30 p-4"><summary className="cursor-pointer text-xs font-bold text-zinc-300">Edit product & publishing</summary>
          <form action={manageGear} className="mt-4 grid gap-3 sm:grid-cols-2"><input type="hidden" name="action" value="update"/><input type="hidden" name="id" value={item.id}/>
            <input name="title" required defaultValue={item.title} className={field}/><input name="drop_name" defaultValue={item.drop_name || ""} placeholder="Drop / collection" className={field}/>
            <input name="price" type="number" min="0" step="0.01" defaultValue={item.price ?? ""} placeholder="Price" className={field}/><select name="status" defaultValue={item.status} className={field}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
            <input name="sizes" defaultValue={(item.size_options || []).join(", ")} placeholder="Sizes, comma separated" className={field}/><input name="colors" defaultValue={(item.color_options || []).join(", ")} placeholder="Colors, comma separated" className={field}/>
            <label className="grid gap-1 text-[10px] text-zinc-500">Replace front image<input name="front_image" type="file" accept="image/png,image/jpeg,image/webp" className={field}/></label><label className="grid gap-1 text-[10px] text-zinc-500">Replace back image<input name="back_image" type="file" accept="image/png,image/jpeg,image/webp" className={field}/></label><label className="grid gap-1 text-[10px] text-zinc-500 sm:col-span-2">Add product detail views<input name="gallery_images" type="file" multiple accept="image/png,image/jpeg,image/webp" className={field}/></label><input name="image_url" type="url" defaultValue={item.image_url || ""} placeholder="Front image URL" className={field}/><input name="product_url" type="url" defaultValue={item.product_url || ""} placeholder="External product URL" className={field}/>
            <label className="flex items-center gap-2 text-xs text-zinc-300 sm:col-span-2"><input type="checkbox" name="is_featured" defaultChecked={item.is_featured} className="accent-red-400"/> Feature this item</label>
            <button className={button+" sm:col-span-2"}>Save product changes</button>
          </form>
        </details>
        <details className="mt-3 rounded-xl border border-white/[.07] bg-black/30 p-4"><summary className="cursor-pointer text-xs font-bold text-zinc-300">Adjust inventory · current stock {item.stock_quantity}</summary>
          <form action={manageGear} className="mt-4 grid gap-3 sm:grid-cols-[.7fr_1.3fr_auto]"><input type="hidden" name="action" value="inventory"/><input type="hidden" name="id" value={item.id}/><input name="delta" type="number" step="1" required placeholder="+12 or -2" className={field}/><input name="reason" required minLength={2} maxLength={200} placeholder="Reason: received shipment, damaged, count correction…" className={field}/><button className={button}>Apply adjustment</button></form>
          <div className="mt-4 space-y-2">{(inventory.get(item.id) || []).slice(0,5).map(event=><div key={event.id} className="flex flex-wrap justify-between gap-2 border-t border-white/[.06] pt-2 text-[10px]"><span className="text-zinc-400">{event.reason}</span><span className={event.change_quantity>0?"text-emerald-300":"text-red-300"}>{event.change_quantity>0?"+":""}{event.change_quantity} · {new Date(event.created_at).toLocaleString()}</span></div>)}</div>
        </details>
      </article>)}</div>
    </section>
    <p className="mt-8 border-t border-white/10 pt-5 text-[10px] leading-5 text-zinc-600">This workspace manages products, drops and inventory. It does not claim to process payments, shipping, refunds or orders; checkout integration is a separate step.</p>
  </div></main>;
}
