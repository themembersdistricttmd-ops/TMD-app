export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=unauthorized");
  return supabase;
}

async function manageVip(formData: FormData) {
  "use server";
  const supabase = await requireAdmin();
  const action = String(formData.get("action") || "");
  if (action === "add") {
    const email = String(formData.get("email") || "").trim().toLowerCase();
    if (!email) redirect("/admin/vip?error=email");
    const { error } = await supabase.from("vip_members").insert({ email, status: "active" });
    if (error) redirect("/admin/vip?error=save");
  } else {
    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");
    if (!id || !["active", "inactive"].includes(status)) redirect("/admin/vip?error=update");
    const { error } = await supabase.from("vip_members").update({ status }).eq("id", id);
    if (error) redirect("/admin/vip?error=update");
  }
  revalidatePath("/admin/vip");
  redirect("/admin/vip");
}

export default async function VipPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTmdAdmin();
  const supabase = await createClient();
  const { error } = await searchParams;
  const { data: members, error: loadError } = await supabase.from("vip_members").select("*").order("created_at", { ascending: false });
  return (
    <main className="min-h-screen bg-black px-5 py-8 text-white md:px-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin" className="text-sm text-zinc-400 hover:text-white">← Back to dashboard</Link>
        <h1 className="mt-8 text-3xl font-bold">VIP Members</h1>
        <p className="mt-2 text-zinc-400">Manage VIP member access records.</p>
        {error && <p role="alert" className="mt-5 rounded-lg border border-red-900 p-3 text-sm text-red-200">{error === "email" ? "Enter an email address." : "That change could not be saved. Check for a duplicate email and try again."}</p>}
        <form action={manageVip} className="mt-8 flex flex-col gap-3 rounded-xl border border-zinc-800 p-5 sm:flex-row">
          <input type="hidden" name="action" value="add" />
          <input name="email" type="email" required placeholder="member@example.com" className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3" />
          <button type="submit" className="rounded-lg bg-white px-5 py-3 font-semibold text-black">Add VIP member</button>
        </form>
        {loadError && <p className="mt-6 text-red-300">Unable to load VIP members. Confirm the database schema has been applied.</p>}
        {!loadError && !members?.length && <p className="mt-6 text-zinc-500">No VIP members have been added yet.</p>}
        <div className="mt-6 grid gap-3">
          {members?.map((member) => (
            <section key={member.id} className="flex flex-col gap-4 rounded-xl border border-zinc-800 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-semibold">{member.email}</h2><p className="mt-1 text-sm text-zinc-500">Status: {member.status}</p></div>
              <form action={manageVip} className="flex items-center gap-2">
                <input type="hidden" name="id" value={member.id} />
                <select name="status" defaultValue={member.status} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2">
                  <option value="active">Active</option><option value="inactive">Inactive</option>
                </select>
                <button name="action" value="update" type="submit" className="rounded-lg border border-zinc-600 px-4 py-2 text-sm hover:border-white">Save</button>
              </form>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
