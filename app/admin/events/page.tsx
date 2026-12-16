import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export default async function EventsPage() {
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

  async function manageEvent(formData: FormData) {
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
      const description = String(formData.get("description") || "");
      const location = String(formData.get("location") || "");
      const dateValue = String(formData.get("event_date") || "");

      if (!title) throw new Error("Event title is required.");

      const { error } = await db.from("events").insert({
        title,
        description,
        location,
        event_date: dateValue || null,
        status: "draft",
      });

      if (error) throw new Error("Could not create event.");
    } else {
      const id = String(formData.get("id") || "");
      const status = String(formData.get("status") || "");

      if (!id || !["published", "cancelled", "draft"].includes(status)) {
        throw new Error("Invalid event update.");
      }

      const { error } = await db
        .from("events")
        .update({ status })
        .eq("id", id);

      if (error) throw new Error("Could not update event.");
    }

    revalidatePath("/admin/events");
    redirect("/admin/events");
  }

  const { data: events, error } = await supabase
    .from("events")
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

      <h1>TMD Events</h1>
      <p>Create and manage district events.</p>

      <h2>Create an Event</h2>

      <form action={manageEvent} style={{
        display: "grid",
        gap: "12px",
        maxWidth: "500px"
      }}>
        <input type="hidden" name="action" value="create" />

        <input name="title" placeholder="Event title" required />
        <textarea name="description" placeholder="Description" />
        <input name="location" placeholder="Location" />
        <input name="event_date" type="datetime-local" />

        <button type="submit">Create Draft Event</button>
      </form>

      <h2>Existing Events</h2>

      {error && <p>Unable to load events.</p>}
      {!events?.length && <p>No events yet.</p>}

      {events?.map((event) => (
        <section key={event.id} style={{
          border: "1px solid #444",
          padding: "18px",
          borderRadius: "10px",
          marginTop: "16px"
        }}>
          <h3>{event.title}</h3>
          <p>{event.description}</p>
          <p>Location: {event.location || "Not set"}</p>
          <p>Status: {event.status}</p>

          <form action={manageEvent}>
            <input type="hidden" name="id" value={event.id} />

            <button name="action" value="update" type="submit">
              Update status:
            </button>

            <select name="status" defaultValue={event.status}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </form>
        </section>
      ))}
    </main>
  );
}
