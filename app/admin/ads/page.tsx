import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import AdsManager from "./AdsManager";

export const dynamic = "force-dynamic";

export default async function AdsManagerPage() {
  await requireTmdAdmin();
  return <AdsManager />;
}
