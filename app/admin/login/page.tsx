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

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      redirect("/admin/login?error=invalid");
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/admin/login?error=invalid");
    }

    const { data: admin } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!admin) {
      await supabase.auth.signOut();
      redirect("/admin/login?error=unauthorized");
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
          <h2 className="text-2xl font-semibold mb-2">
            Owner Login
          </h2>

          <p className="text-gray-400 mb-8">
            Authorized TMD administration only.
          </p>

          {params.error === "invalid" && (
            <p className="text-red-400 mb-4">
              Login failed. Check your credentials and try again.
            </p>
          )}

          {params.error === "unauthorized" && (
            <p className="text-red-400 mb-4">
              This account is not authorized for TMD administration.
            </p>
          )}

          <form action={login} className="space-y-5">
            <div>
              <label className="block text-sm mb-2">Email</label>
              <input
                name="email"
                type="email"
                required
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
