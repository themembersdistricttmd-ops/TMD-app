import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default function AdminLoginPage() {
  async function login(formData: FormData) {
    "use server";

    const email = String(formData.get("email") || "");
    const password = String(formData.get("password") || "");

    const supabase = await createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      redirect("/admin/login?error=invalid");
    }

    redirect("/admin");
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#101010",
      color: "white",
      padding: "24px"
    }}>
      <form action={login} style={{
        width: "100%",
        maxWidth: "400px",
        display: "grid",
        gap: "16px"
      }}>
        <h1>TMD Owner Login</h1>
        <p>The Members District — Administration</p>

        <input
          name="email"
          type="email"
          placeholder="Owner email"
          required
          style={{ padding: "14px", color: "black" }}
        />

        <input
          name="password"
          type="password"
          placeholder="Password"
          required
          style={{ padding: "14px", color: "black" }}
        />

        <button type="submit" style={{
          padding: "14px",
          background: "white",
          color: "black",
          fontWeight: "bold"
        }}>
          Sign In
        </button>
      </form>
    </main>
  );
}
