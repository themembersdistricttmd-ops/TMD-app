import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export default async function SubmissionsPage() {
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

  async function updateSubmission(formData: FormData) {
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
      redirect("/admin/submissions");
    }

    const { error } = await db
      .from("submissions")
      .update({ status })
      .eq("id", id);

    if (error) {
      throw new Error("Could not update submission.");
    }

    revalidatePath("/admin/submissions");
    redirect("/admin/submissions");
  }

  const { data: submissions, error } = await supabase
    .from("submissions")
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

      <h1>Music & Video Submissions</h1>
      <p>Review content before approving it for TMD.</p>

      {error && <p>Unable to load submissions.</p>}

      {!submissions?.length && (
        <p>No submissions yet.</p>
      )}

      {submissions?.map((item) => (
        <section
          key={item.id}
          style={{
            border: "1px solid #444",
            borderRadius: "10px",
            padding: "18px",
            marginTop: "18px"
          }}
        >
          <h2>{item.title}</h2>
          <p>Type: {item.submission_type}</p>
          <p>Status: {item.status}</p>
          <p>
            Beat license confirmed:{" "}
            {item.beat_license_confirmed ? "Yes" : "No"}
          </p>

          {item.file_url && (
            <p>
              <a
                href={item.file_url}
                target="_blank"
                rel="noreferrer"
              >
                View submitted file
              </a>
            </p>
          )}

          <form action={updateSubmission}>
            <input
              type="hidden"
              name="id"
              value={item.id}
            />

            <button
              type="submit"
              name="status"
              value="approved"
              style={{ padding: "10px", marginRight: "10px" }}
            >
              Approve
            </button>

            <button
              type="submit"
              name="status"
              value="rejected"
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
