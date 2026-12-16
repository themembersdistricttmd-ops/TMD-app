import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export default async function ApplicationsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: admin } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!admin) redirect("/admin/login");

  async function updateApplication(formData: FormData) {
    "use server";

    const db = await createClient();

    const {
      data: { user },
    } = await db.auth.getUser();

    if (!user) redirect("/admin/login");

    const { data: admin } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!admin) redirect("/admin/login");

    const id = String(formData.get("id") || "");
    const status = String(formData.get("status") || "");

    if (!id || !["approved", "rejected"].includes(status)) {
      redirect("/admin/applications");
    }

    await db
      .from("artist_applications")
      .update({ status })
      .eq("id", id);

    revalidatePath("/admin/applications");
    redirect("/admin/applications");
  }

  const { data: applications, error } = await supabase
    .from("artist_applications")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <main style={{
      minHeight: "100vh",
      background: "#101010",
      color: "white",
      padding: "24px"
    }}>
      <a href="/admin">← Back to Dashboard</a>

      <h1>Artist Applications</h1>
      <p>Review and manage artists applying to join TMD.</p>

      {error && <p>Unable to load applications.</p>}

      {!applications?.length && (
        <p>No artist applications yet.</p>
      )}

      {applications?.map((application) => (
        <section
          key={application.id}
          style={{
            border: "1px solid #444",
            borderRadius: "10px",
            padding: "18px",
            marginTop: "18px"
          }}
        >
          <h2>{application.artist_name}</h2>
          <p>Email: {application.email}</p>
          <p>Bio: {application.bio || "No bio provided"}</p>
          <p>Status: {application.status}</p>
          <p>
            Submitted:{" "}
            {new Date(application.created_at).toLocaleDateString()}
          </p>

          <form action={updateApplication}>
            <input
              type="hidden"
              name="id"
              value={application.id}
            />

            <button
              name="status"
              value="approved"
              type="submit"
              style={{ padding: "10px", marginRight: "10px" }}
            >
              Approve
            </button>

            <button
              name="status"
              value="rejected"
              type="submit"
              style={{ padding: "10px" }}
            >
              Reject
            </button>
          </form>
        </section>
      ))}
    </main>
  );
}
