import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireTmdAdmin() {
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) redirect("/join?mode=login&next=/admin");

  const { data: admin, error: adminError } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) redirect("/profile?error=unauthorized");
  return user;
}
