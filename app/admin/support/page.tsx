import { requireTmdAdmin } from "@/lib/supabase/require-admin";
import AdminSupportInbox from "@/components/AdminSupportInbox";
export const dynamic="force-dynamic";
export default async function AdminSupportPage(){await requireTmdAdmin();return <AdminSupportInbox/>;}
