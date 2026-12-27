import Link from "next/link";
import { headers } from "next/headers";
import { requireTmdAdmin } from "@/lib/supabase/require-admin";

export const dynamic = "force-dynamic";

export default async function SquareSetupPage() {
  await requireTmdAdmin();
  const requestHeaders = await headers();
  const host = (requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "").split(",")[0].trim();
  const protocol = (requestHeaders.get("x-forwarded-proto") || "https").split(",")[0].trim();
  const callbackUrl = host ? `${protocol}://${host}/api/monetization/square/callback` : "/api/monetization/square/callback";

  return (
    <main className="min-h-screen bg-[#080808] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-2xl">
        <Link href="/admin/finance" className="text-xs text-zinc-500 hover:text-white">← Back to Revenue & Creator Finance</Link>
        <p className="mt-8 text-[9px] font-black tracking-[.28em] text-red-300">THE MEMBERS DISTRICT · CEO SETUP</p>
        <h1 className="mt-3 text-4xl font-black">Connect Square<span className="text-red-400">.</span></h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">Your Square seller account is ready to be linked. TMD still needs its Square Developer application before it can open the secure permission screen. Nothing is broken with your seller account.</p>

        <section className="mt-7 rounded-2xl border border-white/10 bg-[#111] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-black">Step 1 · Create the TMD application</h2>
            <span className="rounded-full border border-amber-300/20 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-amber-200">Required</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Open Square Developer Console, sign in with the Square account you want TMD to connect to, and create an application for The Members District.</p>
          <a href="https://developer.squareup.com/apps" target="_blank" rel="noreferrer" className="mt-4 inline-flex rounded-full bg-red-600 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white hover:bg-red-500">Open Square Developer Console ↗</a>
        </section>

        <section className="mt-4 rounded-2xl border border-white/10 bg-[#111] p-5 sm:p-6">
          <h2 className="text-lg font-black">Step 2 · Register TMD's callback URL</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Inside your new application, open OAuth settings and add this exact URL as the redirect URL. Square must send the approval back to this address.</p>
          <div className="mt-3 break-all rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-zinc-200">{callbackUrl}</div>
        </section>

        <section className="mt-4 rounded-2xl border border-white/10 bg-[#111] p-5 sm:p-6">
          <h2 className="text-lg font-black">Step 3 · Finish the secure server setup</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The application provides a Sandbox and a Production Application ID and Application Secret. Those credentials, the registered callback URL, and TMD's encryption key must be configured as server-side Vercel environment variables:</p>
          <ul className="mt-3 space-y-2 font-mono text-xs text-zinc-300">
            <li>SQUARE_APPLICATION_ID</li>
            <li>SQUARE_APPLICATION_SECRET</li>
            <li>SQUARE_REDIRECT_URI</li>
            <li>TMD_TOKEN_ENCRYPTION_KEY</li>
            <li>SQUARE_ENVIRONMENT</li>
          </ul>
          <p className="mt-3 text-xs leading-5 text-zinc-500">Keep the Application Secret and encryption key private. Do not paste them into chat, the app UI, or source code. Use Vercel's encrypted environment-variable settings.</p>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-sm text-xs leading-5 text-zinc-500">After the server setup is complete, return to Monetization Controls and tap Connect Square again. TMD will open Square's authorization screen and then return here after approval.</p>
          <Link href="/admin/finance" className="rounded-full border border-red-400/30 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-red-100 hover:bg-red-500/10">Back to controls</Link>
        </div>
      </div>
    </main>
  );
}
