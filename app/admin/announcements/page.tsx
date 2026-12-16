import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export default async function AnnouncementsPage() {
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

  async function manageAnnouncement(formData: FormData) {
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

    const action = String(formData.get("action") || "");

    if (action === "create") {
      const title = String(formData.get("title") || "").trim();
      const body = String(formData.get("body") || "").trim();

      if (!title || !body) {
        throw new Error("Title and announcement are required.");
      }

      const { error } = await db.from("announcements").insert({
        title,
        body,
        published: false,
      });

      if (error) throw new Error("Could not create announcement.");
    } else {
      const id = String(formData.get("id") || "");
      const published = String(formData.get("published") || "");

      if (!id || !["true", "false"].includes(published)) {
        throw new Error("Invalid announcement update.");
      }

      const { error } = await db
        .from("announcements")
        .update({ published: published === "true" })
        .eq("id", id);

      if (error) throw new Error("Could not update announcement.");
    }

    revalidatePath("/admin/announcements");
    redirect("/admin/announcements");
  }

  const { data: announcements, error } = await supabase
    .from("announcements")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#101010",
        color: "white",
        padding: "24px",
      }}
    >
      <a href="/admin">← Back to Dashboard</a>

      <h1>TMD Announcements</h1>
      <p>Create and manage updates for The Members District.</p>

      <h2>Create Announcement</h2>

      <form
        action={manageAnnouncement}
        style={{
          display: "grid",
          gap: "12px",
          maxWidth: "500px",
        }}
      >
        <input type="hidden" name="action" value="create" />

        <input
          name="title"
          placeholder="Announcement title"
          required
          style={{ padding: "12px" }}
        />

        <textarea
          name="body"
          placeholder="Write your announcement..."
          required
          rows={6}
          style={{ padding: "12px" }}
        />

        <button type="submit">Save Draft</button>
      </form>

      <h2>Existing Announcements</h2>

      {error && <p>Unable to load announcements.</p>}

      {!announcements?.length && <p>No announcements yet.</p>}

      {announcements?.map((announcement) => (
        <section
          key={announcement.id}
          style={{
            border: "1px solid #444",
            padding: "18px",
            borderRadius: "10px",
            marginTop: "16px",
          }}
        >
          <h3>{announcement.title}</h3>
          <p>{announcement.body}</p>
          <p>
            Status: {announcement.published ? "Published" : "Draft"}
          </p>

          <form
            action={manageAnnouncement}
            style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
          >
            <input
              type="hidden"
              name="id"
              value={announcement.id}
            />

            <select
              name="published"
              defaultValue={String(announcement.published)}
            >
              <option value="false">Draft</option>
              <option value="true">Published</option>
            </select>

            <button type="submit" name="action" value="update">
              Update Announcement
            </button>
          </form>
        </section>
      ))}
    </main>
  );
}
