
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  async function login(formData: FormData) {
    "use server";

    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      redirect(
        `/admin/login?error=${encodeURIComponent(error.message)}`
      );
    }

    if (!data.user) {
      redirect("/admin/login?error=No user returned from Supabase");
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError || !admin) {
      await supabase.auth.signOut();

      redirect(
        `/admin/login?error=${encodeURIComponent(
          adminError?.message || "This account is not authorized as a TMD admin."
        )}`
      );
    }

    redirect("/admin");
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <h1 className="text-4xl font-bold tracking-widest text-center">
          TMD
        </h1>

        <p className="text-center text-gray-400 mt-2 mb-10">
          THE MEMBERS DISTRICT
        </p>

        <div className="border border-gray-800 rounded-xl p-8">
          <h2 className="text-2xl font-semibold mb-2">Owner Login</h2>

          <p className="text-gray-400 mb-8">
            Authorized TMD administration only.
          </p>

          {params.error && (
            <div className="bg-red-950 border border-red-800 rounded-lg p-3 mb-5">
              <p className="text-red-300 text-sm">
                Login error: {params.error}
              </p>
            </div>
          )}

          <form action={login} className="space-y-5">
            <div>
              <label className="block text-sm mb-2">Email</label>
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3"
                placeholder="Admin email"
              />
            </div>

            <div>
              <label className="block text-sm mb-2">Password</label>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3"
                placeholder="Password"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-white text-black font-bold rounded-lg p-3"
            >
              Sign In
            </button>
          </form>
        </div>

        <p className="text-center text-gray-600 text-xs mt-8">
          © 2026 TMD — The Members District
        </p>
      </div>
    </main>
  );
}
