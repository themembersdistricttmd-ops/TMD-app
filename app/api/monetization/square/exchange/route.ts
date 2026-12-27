import { NextResponse } from "next/server";
export async function POST() { return NextResponse.json({ error: "Use the signed Square OAuth callback." }, { status: 410 }); }
