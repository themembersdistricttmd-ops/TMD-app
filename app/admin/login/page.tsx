import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

async function signIn(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) redirect("/admin/login?error=missing");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/admin/login?error=invalid");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login?error=invalid");
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=unauthorized");
  }
  redirect("/admin");
}

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const messages: Record<string, string> = {
    missing: "Enter your email and password.",
    invalid: "Those login details were not accepted.",
    unauthorized: "This account does not have TMD owner access."
  };
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-8">
        <Link href="/" className="text-sm text-zinc-400 hover:text-white">← TMD homepage</Link>
        <p className="mt-8 text-xs tracking-[0.35em] text-zinc-500">THE MEMBERS DISTRICT</p>
        <h1 className="mt-3 text-3xl font-bold">Owner Login</h1>
        <p className="mt-2 text-sm text-zinc-400">Sign in to manage the District.</p>
        {error && <p role="alert" className="mt-5 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-200">{messages[error] || "Unable to sign in."}</p>}
        <form action={signIn} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">Email
            <input name="email" type="email" autoComplete="username" required className="rounded-lg border border-zinc-700 bg-black px-3 py-3 text-white" />
          </label>
          <label className="grid gap-2 text-sm">Password
            <input name="password" type="password" autoComplete="current-password" required className="rounded-lg border border-zinc-700 bg-black px-3 py-3 text-white" />
          </label>
          <button className="rounded-lg bg-white px-4 py-3 font-semibold text-black hover:bg-zinc-200" type="submit">Sign in</button>
        </form>
      </section>
    </main>
  );
}
