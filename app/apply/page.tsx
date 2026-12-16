import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

async function submitApplication(formData: FormData) {
  "use server";
  const artist_name = String(formData.get("artist_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const instagram = String(formData.get("instagram") || "").trim();
  const music_link = String(formData.get("music_link") || "").trim();

  if (!artist_name || !email) redirect("/apply?error=required");
  const supabase = await createClient();
  const { error } = await supabase.from("artist_applications").insert({
    artist_name, email, bio, links: { instagram, music: music_link }, status: "pending"
  });
  if (error) redirect("/apply?error=submit");
  redirect("/apply?success=1");
}

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-[#090909] px-5 py-10 text-white">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Back to TMD</Link>
        <p className="mt-10 text-xs tracking-[0.35em] text-zinc-500">THE MEMBERS DISTRICT</p>
        <h1 className="mt-3 text-4xl font-bold">Artist application</h1>
        <p className="mt-3 leading-7 text-zinc-400">Tell us about your work. TMD is currently invitation-only while we prepare the private beta.</p>
        {params.success && <p role="status" className="mt-6 rounded-xl border border-emerald-900 bg-emerald-950/40 p-4 text-emerald-200">Application received. The TMD team will review your submission.</p>}
        {params.error && <p role="alert" className="mt-6 rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-200">{params.error === "required" ? "Artist name and email are required." : "We couldn't submit your application. Please try again."}</p>}
        <form action={submitApplication} className="mt-8 grid gap-5 rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <label className="grid gap-2 text-sm">Official artist / stage name<input name="artist_name" required maxLength={100} className="rounded-lg border border-zinc-700 bg-black px-3 py-3" /></label>
          <label className="grid gap-2 text-sm">Email address<input name="email" type="email" required maxLength={254} className="rounded-lg border border-zinc-700 bg-black px-3 py-3" /></label>
          <label className="grid gap-2 text-sm">Short artist bio<textarea name="bio" rows={4} maxLength={2000} className="rounded-lg border border-zinc-700 bg-black px-3 py-3" /></label>
          <label className="grid gap-2 text-sm">Instagram link or handle<input name="instagram" maxLength={300} className="rounded-lg border border-zinc-700 bg-black px-3 py-3" /></label>
          <label className="grid gap-2 text-sm">Music / video link<input name="music_link" type="url" maxLength={500} placeholder="https://" className="rounded-lg border border-zinc-700 bg-black px-3 py-3" /></label>
          <p className="text-xs leading-5 text-zinc-500">Submitting an application does not guarantee acceptance. TMD reviews all submissions before granting platform access.</p>
          <button type="submit" className="rounded-lg bg-white px-5 py-3 font-semibold text-black hover:bg-zinc-200">Submit application</button>
        </form>
      </div>
    </main>
  );
}
