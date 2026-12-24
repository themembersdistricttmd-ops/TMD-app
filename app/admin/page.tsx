import { redirect } from "next/navigation";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  await requireTmdAdmin();
  redirect("/admin/operations");
}
