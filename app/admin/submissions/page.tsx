export const dynamic = "force-dynamic";

import { requireTmdAdmin } from "@/lib/supabase/require-admin";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export default async function SubmissionsPage() {
  await requireTmdAdmin();
  const supabase = await createClient();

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

  const submissionsWithLinks = await Promise.all((submissions ?? []).map(async (item) => {
    if (!item.file_url) return { ...item, signed_file_url: null };
    const { data } = await supabase.storage.from("tmd-artist-submissions").createSignedUrl(item.file_url, 60 * 30);
    return { ...item, signed_file_url: data?.signedUrl ?? null };
  }));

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

      {submissionsWithLinks.map((item) => (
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

          {item.signed_file_url && (item.submission_type === "video" ? (
            <video src={item.signed_file_url} controls playsInline preload="metadata" style={{display:"block",width:"100%",maxHeight:"420px",background:"#000",borderRadius:"12px",marginTop:"14px"}} />
          ) : (
            <audio src={item.signed_file_url} controls preload="metadata" style={{display:"block",width:"100%",marginTop:"14px"}} />
          ))}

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
