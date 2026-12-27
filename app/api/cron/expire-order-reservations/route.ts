import { NextResponse } from "next/server";
import { createMonetizationAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const db = createMonetizationAdminClient();
    const { data, error } = await db.rpc("tmd_expire_order_stock_reservations");
    if (error) return NextResponse.json({ error: "Reservation cleanup failed." }, { status: 500 });
    return NextResponse.json({ releasedReservations: Number(data || 0) });
  } catch {
    return NextResponse.json({ error: "Reservation cleanup unavailable." }, { status: 503 });
  }
}
