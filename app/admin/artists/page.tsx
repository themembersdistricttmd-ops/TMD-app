import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function ArtistsPage() {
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

  const { data: artists, error } = await supabase
    .from("artist_profiles")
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

      <h1>TMD Artists</h1>
      <p>Manage the artists in The Members District.</p>

      {error && <p>Unable to load artists.</p>}

      {!artists?.length && (
        <p>No artist profiles have been added yet.</p>
      )}

      {artists?.map((artist) => (
        <section
          key={artist.id}
          style={{
            border: "1px solid #444",
            borderRadius: "10px",
            padding: "18px",
            marginTop: "18px"
          }}
        >
          <h2>{artist.stage_name}</h2>
          <p>{artist.bio || "No artist bio yet."}</p>
          <p>Status: {artist.status}</p>
          <p>
            Joined:{" "}
            {new Date(artist.created_at).toLocaleDateString()}
          </p>
        </section>
      ))}
    </main>
  );
}
