// Supabase project connection values. These are public client credentials by design.
// Keep Vercel environment variables when configured; fall back to the linked project
// so the app remains functional even if deployment variables are missing.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://yrcsmmdidcpiufmksrpd.supabase.co";

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_iPz1K64Uh0f-DNG9deDA2w_kr16LOue";
