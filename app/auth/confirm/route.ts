import type { EmailOtpType } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/profile";
  }
  const pathname = value.split(/[?#]/, 1)[0];
  if (["/account", "/login", "/join"].includes(pathname) || pathname.startsWith("/auth/")) {
    return "/profile";
  }
  return value;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const destination = safeNext(searchParams.get("next"));
  const supabase = await createClient();

  let error: Error | null = null;
  if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code);
    error = result.error;
  } else if (tokenHash && type) {
    const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    error = result.error;
  } else {
    error = new Error("The confirmation link is missing its verification details.");
  }

  if (error) {
    const failed = new URL("/join", request.url);
    failed.searchParams.set("mode", "signup");
    failed.searchParams.set("confirmation", "failed");
    return NextResponse.redirect(failed);
  }

  return NextResponse.redirect(new URL(destination, request.url));
}
