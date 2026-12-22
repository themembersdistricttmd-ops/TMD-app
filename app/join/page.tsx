"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Mode = "signup" | "login";
const interestOptions = ["Music", "Artists & creators", "Local culture", "Events", "Fashion", "Sports", "Community", "Behind the scenes"];

function is18OrOlder(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const birth = new Date(value + "T00:00:00");
  if (Number.isNaN(birth.getTime()) || birth.toISOString().slice(0, 10) !== value) return false;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 18;
}

const inputClass = "mt-2 w-full rounded-2xl border border-white/10 bg-[#090909]/90 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-red-400/70 focus:ring-2 focus:ring-red-400/10";
const labelClass = "block text-xs font-semibold tracking-wide text-slate-300";

export default function JoinPage() {
  const [mode, setMode] = useState<Mode>("signup");
  const [returnTo, setReturnTo] = useState("/");
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "login") setMode("login");
    if (params.get("confirmation") === "failed") {
      setMode("signup");
      setConfirmationPending(true);
      setError("That confirmation link could not be completed. Enter your signup email below and request a fresh link.");
    }
    if (params.get("compact") === "1") setCompact(true);
    const requested = params.get("next");
    if (requested && requested.startsWith("/") && !requested.startsWith("//")) setReturnTo(requested);
  }, []);
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmationPending, setConfirmationPending] = useState(false);

  function resetMessages() { setError(""); setNotice(""); }
  function toggleInterest(value: string) {
    setInterests(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
  }
  function nextStep() {
    resetMessages();
    if (step === 0 && (!displayName.trim() || !/^[a-zA-Z0-9_]{3,24}$/.test(username))) {
      setError("Add your display name and a username with 3–24 letters, numbers or underscores."); return;
    }
    if (step === 1) {
      if (!is18OrOlder(birthDate)) { setError("TMD is for adults 18 and older. You must be at least 18 to create an account."); return; }
      if (!/^\S+@\S+\.\S+$/.test(email)) { setError("Enter a valid email address."); return; }
      if (password.length < 8) { setError("Your password must be at least 8 characters."); return; }
      if (password !== confirmPassword) { setError("Those passwords don't match."); return; }
    }
    if (step === 2 && interests.length === 0) { setError("Choose at least one interest so we can shape your District experience."); return; }
    setStep(s => Math.min(3, s + 1));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); resetMessages();
    if (mode === "signup" && step < 3) { nextStep(); return; }
    if (mode === "signup" && interests.length === 0) { setError("Choose at least one interest before creating your account."); return; }
    setBusy(true);
    try {
      const db = createClient();
      if (!db) throw new Error("TMD account services are not connected yet. The site can display this page, but registration needs the Supabase public URL and key configured in Vercel.");
      if (mode === "login") {
        const { data: signedIn, error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw error;
        // Claim an approved producer profile for this verified, signed-in account.
        // Producer access is separate from the public verification badge.
        const { data: producerClaim, error: producerClaimError } = await db.rpc("claim_tmd_producer_access");
        if (producerClaimError) console.warn("Producer access lookup could not complete:", producerClaimError.message);
        const { data: producerProfile } = await db.from("producer_profiles")
          .select("id").eq("user_id", signedIn.user.id).eq("status", "active").maybeSingle();
        window.location.assign(producerProfile || producerClaim ? "/producer/studio" : returnTo);
        return;
      }
      if (!is18OrOlder(birthDate)) throw new Error("TMD membership is limited to people who are at least 18 years old.");
      if (!acceptedTerms || !acceptedPrivacy || !acceptedGuidelines) throw new Error("Please review and accept the Terms, Privacy Notice and Community Guidelines.");
      const emailRedirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(returnTo)}`;
      const { data, error } = await db.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { emailRedirectTo, data: {
          display_name: displayName.trim(),
          username: username.trim().toLowerCase(),
          birth_date: birthDate,
          interests,
          accepted_terms: acceptedTerms,
          accepted_privacy: acceptedPrivacy,
          accepted_guidelines: acceptedGuidelines,
        } }
      });
      if (error) throw error;
      if (data.session) {
        window.location.assign(returnTo);
        return;
      }
      setConfirmationPending(true);
      setNotice("One last step: check your inbox for the TMD confirmation email. Open the newest link once to activate your account.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "We couldn't complete that request. Please try again.";
      if (/user_repeated_signup|already registered|already exists/i.test(message)) {
        setConfirmationPending(true);
        setNotice("This email may already have a TMD signup waiting for confirmation. Request a fresh confirmation email below.");
      } else {
        setError(message);
      }
    } finally { setBusy(false); }
  }

  async function resendConfirmation() {
    resetMessages();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter the email address you used to register first.");
      return;
    }
    setBusy(true);
    try {
      const db = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(returnTo)}`;
      const { error } = await db.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo },
      });
      if (error) throw error;
      setConfirmationPending(true);
      setNotice("A fresh confirmation email has been requested. Use the newest email and open its link once.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't resend the confirmation email. Please try again.");
    } finally { setBusy(false); }
  }

  const titles = ["Build your identity", "Your account & age", "Make it your District", "Community commitments"];
  const descriptions = [
    "Choose how people will recognize you around TMD.",
    "Secure your account. TMD membership is strictly 18+.",
    "Tell us what parts of the District interest you.",
    "A few important things before you join."
  ];
  const stepPrompts = [
    "Enter a display name and username, then tap Continue below.",
    "Complete your date of birth, email and password details, then tap Continue.",
    "Select at least one interest, then tap Continue.",
    "Review and check all three commitments, then tap Create my TMD account."
  ];
  const nextLabels = ["Continue to account details", "Continue to your interests", "Continue to community commitments"];

  return <main className={"tmd-app-shell tmd-join-page min-h-screen px-4 pb-28 pt-8 text-white sm:pt-12 " + (compact ? "is-compact" : "")}>
    <div className="mx-auto max-w-xl">
      <Link href="/" className="text-sm text-slate-400 transition hover:text-red-300">← Back to TMD</Link>

      <section className="relative mt-6 overflow-hidden rounded-[30px] border border-red-300/20 bg-[radial-gradient(ellipse_at_82%_8%,rgba(220, 38, 38,.25),transparent_42%),linear-gradient(145deg,#211010,#090909_72%)] px-6 py-9 shadow-[0_25px_90px_rgba(0,0,0,.5)] sm:px-9 sm:py-12">
        <p className="text-[10px] font-black tracking-[.38em] text-red-300">THE MEMBERS DISTRICT</p>
        <h1 className="mt-5 max-w-lg text-4xl font-black leading-[1.04] tracking-tight sm:text-5xl">THERE'S A PLACE FOR YOU HERE.</h1>
        <p className="mt-4 max-w-lg text-base leading-7 text-slate-300">Come for the culture. Stay for the connection. TMD brings artists, creators, tastemakers and culture lovers closer to the music, ideas, people and experiences moving things forward.</p>
        <div className="mt-7 flex flex-wrap gap-2">
          {["FIRST LOOKS", "LIMITED TMD PIECES", "REAL-WORLD EXPERIENCES", "YOUR PEOPLE"].map(item => <span key={item} className="rounded-full border border-red-300/20 bg-red-300/[.07] px-3 py-2 text-[9px] font-black tracking-[.14em] text-red-100">{item}</span>)}
        </div>
        <p className="mt-8 text-sm font-bold text-white">Don't just watch what's next. Be part of it.</p>
        <p className="mt-2 max-w-lg text-xs leading-6 text-slate-400">Discover what inspires you, connect with the culture and help shape a District that grows with its people.</p>
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">01 / DISCOVER</p><h2 className="mt-2 text-sm font-bold">Closer to the culture.</h2><p className="mt-1 text-xs leading-5 text-slate-400">Find music, creators, projects and stories worth knowing.</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">02 / EXPERIENCE</p><h2 className="mt-2 text-sm font-bold">Be part of the moment.</h2><p className="mt-1 text-xs leading-5 text-slate-400">Get closer to drops, events, opportunities and what's happening around TMD.</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">03 / BELONG</p><h2 className="mt-2 text-sm font-bold">Make it mean something.</h2><p className="mt-1 text-xs leading-5 text-slate-400">Build your identity, find your people and help write the next chapter.</p></div>
      </section>

      <section className="mt-4 overflow-hidden rounded-[24px] border border-red-300/20 bg-[linear-gradient(120deg,rgba(28,12,14,.92),rgba(5,5,5,.98))] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.24em] text-red-300">THE DISTRICT APPRECIATION SERIES</p><h2 className="mt-2 text-2xl font-black">ONE OF ONE. ONE AND DONE.</h2></div>
          <span className="rounded-full border border-red-300/20 px-3 py-1.5 text-[9px] font-bold tracking-widest text-red-200">A TMD PROMISE IN THE MAKING</span>
        </div>
        <p className="mt-3 max-w-lg text-sm leading-6 text-slate-300">Imagine receiving a piece made in a run so limited it will never come back. TMD is building a quarterly appreciation series for eligible active paid members — surprise pieces created to celebrate the people who make the District what it is.</p>
        <p className="mt-3 text-[11px] leading-5 text-slate-500">The quarterly gift program is planned but not active during beta. Paid membership, eligibility cutoffs and fulfillment details will be published before the first gift cycle.</p>
      </section>

      <div className="mt-7 overflow-hidden rounded-[30px] border border-red-300/15 bg-[radial-gradient(ellipse_at_80%_0%,rgba(220, 38, 38,.17),transparent_48%),linear-gradient(145deg,rgba(24,10,12,.97),rgba(7,7,7,.98))] shadow-[0_25px_90px_rgba(0,0,0,.55),0_0_45px_rgba(220, 38, 38,.08)]">
        <div className="border-b border-white/10 px-6 pb-6 pt-7 sm:px-9">
          <p className="text-[10px] font-black tracking-[.38em] text-red-300">THE MEMBERS DISTRICT</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div><h1 className="text-3xl font-black tracking-tight sm:text-4xl">{mode === "login" ? "Welcome back." : "Find your people."}</h1>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">{mode === "login" ? "Sign in and pick up where your District left off." : "Create your free TMD account. You belong in the District from day one. Premium is an optional upgrade for extra access."}</p>
            </div>
            <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-red-300/30 bg-red-400/10 text-xl font-black text-red-200 shadow-[0_0_25px_rgba(220, 38, 38,.18)] sm:flex">TMD</div>
          </div>
          <div className="mt-6 flex items-center gap-2">
            <button type="button" onClick={() => {setMode("signup");setStep(0);resetMessages();}} className={`rounded-full px-4 py-2 text-xs font-bold ${mode === "signup" ? "bg-red-300 text-slate-950" : "bg-white/5 text-slate-400"}`}>Create account</button>
            <button type="button" onClick={() => {setMode("login");resetMessages();}} className={`rounded-full px-4 py-2 text-xs font-bold ${mode === "login" ? "bg-red-300 text-slate-950" : "bg-white/5 text-slate-400"}`}>Sign in</button>
            <span className="ml-auto text-[10px] font-bold tracking-widest text-slate-500">{mode === "signup" ? "18+ ONLY" : "MEMBER ACCESS"}</span>
          </div>
          {mode === "signup" && <div className="mt-7">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[.18em] text-slate-500"><span>Registration</span><span>Step {step + 1} of 4</span></div>
            <div className="grid grid-cols-4 gap-2">{titles.map((title, i) => <div key={title} className={`h-1.5 rounded-full ${i <= step ? "bg-red-400 shadow-[0_0_12px_rgba(220, 38, 38,.65)]" : "bg-white/10"}`} />)}</div>
          </div>}
        </div>

        <form id="tmd-signup-form" onSubmit={submit} className="px-6 py-7 pb-28 sm:px-9">
          {error && <p role="alert" className="mb-5 rounded-2xl border border-red-400/20 bg-red-400/10 p-3 text-xs leading-5 text-red-200">{error}</p>}
          {notice && <p role="status" className="mb-5 rounded-2xl border border-red-300/20 bg-red-400/[.07] p-3 text-xs leading-5 text-red-100">{notice}</p>}
          {confirmationPending && mode === "signup" && <button type="button" onClick={resendConfirmation} disabled={busy} className="mb-5 w-full rounded-xl border border-red-300/30 bg-red-300/[.08] px-4 py-3 text-xs font-bold text-red-100 transition hover:bg-red-300/[.14] disabled:opacity-50">{busy ? "Sending…" : "Resend confirmation email"}</button>}
          {mode === "login" ? <div className="space-y-5">
            <div><h2 className="text-xl font-bold">Sign in to your account</h2><p className="mt-1 text-xs text-slate-500">Use the email and password you registered with.</p></div>
            <label className={labelClass}>Email address<input className={inputClass} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
            <label className={labelClass}>Password<input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/></label>
            <button disabled={busy} className="w-full rounded-2xl bg-gradient-to-r from-red-300 to-red-500 px-5 py-4 text-sm font-black text-slate-950 shadow-[0_0_24px_rgba(220, 38, 38,.22)] disabled:opacity-50">{busy ? "Signing in…" : "Enter the District"}</button>
          </div> : <div>
            <div className="mb-6"><p className="text-[10px] font-black tracking-[.22em] text-red-300">STEP {step + 1}</p><h2 className="mt-2 text-2xl font-black">{titles[step]}</h2><p className="mt-1 text-sm text-slate-400">{descriptions[step]}</p><p className="mt-4 rounded-xl border border-red-300/20 bg-red-400/[.07] px-3 py-3 text-xs font-semibold leading-5 text-red-100">{stepPrompts[step]}</p></div>
            {step === 0 && <div className="space-y-5">
              <label className={labelClass}>Display name<input className={inputClass} value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60} autoComplete="name" placeholder="What should we call you?"/></label>
              <label className={labelClass}>Your username<div className="relative"><span className="absolute left-4 top-[26px] text-red-300">@</span><input className={inputClass + " pl-9"} value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g,"").slice(0,24))} minLength={3} maxLength={24} autoComplete="username" placeholder="yourname"/></div><span className="mt-2 block text-[11px] font-normal text-slate-500">3–24 characters. Letters, numbers and underscores. Your username is your District identity.</span></label>
            </div>}
            {step === 1 && <div className="space-y-5">
              <div className="rounded-2xl border border-red-300/20 bg-red-400/[.07] p-4"><p className="text-sm font-bold text-red-100">TMD is an 18+ community.</p><p className="mt-1 text-xs leading-5 text-slate-400">Enter your real date of birth. People under 18 cannot register. Your birth date is kept private and is not shown on your public profile.</p></div>
              <label className={labelClass}>Date of birth<input className={inputClass + " [color-scheme:dark]"} type="date" required max={new Date().toISOString().slice(0,10)} value={birthDate} onChange={e=>setBirthDate(e.target.value)}/></label>
              {birthDate && <p className={`text-xs ${is18OrOlder(birthDate) ? "text-emerald-300" : "text-amber-300"}`}>{is18OrOlder(birthDate) ? "Age requirement met." : "You must be at least 18 years old to join TMD."}</p>}
              <label className={labelClass}>Email address<input className={inputClass} type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
              <label className={labelClass}>Create a password<input className={inputClass} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
              <label className={labelClass}>Confirm password<input className={inputClass} type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Enter it again"/></label>
            </div>}
            {step === 2 && <div>
              <p className="mb-4 text-sm text-slate-300">Pick at least one. You can change your interests later.</p>
              <div className="grid grid-cols-2 gap-3">{interestOptions.map(item => <button key={item} type="button" onClick={()=>toggleInterest(item)} className={`rounded-2xl border px-4 py-4 text-left text-sm font-semibold transition ${interests.includes(item) ? "border-red-300/60 bg-red-400/15 text-red-100 shadow-[0_0_18px_rgba(220, 38, 38,.12)]" : "border-white/10 bg-white/[.025] text-slate-400 hover:border-white/20"}`}><span className="mr-2">{interests.includes(item) ? "✓" : "+"}</span>{item}</button>)}</div>
              <p className="mt-4 text-xs text-slate-500">{interests.length} selected</p>
            </div>}
            {step === 3 && <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><h3 className="text-sm font-bold">Your District. Your responsibility.</h3><p className="mt-2 text-xs leading-5 text-slate-400">Respect other members. No harassment, threats, hate, impersonation, or unlawful content. TMD may remove content or restrict accounts that violate its rules.</p></div>
              <label className="flex items-start gap-3 text-xs leading-5 text-slate-300"><input className="mt-1 accent-red-400" type="checkbox" checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)}/><span>I agree to the <Link className="text-red-300 underline" href="/terms" target="_blank">Terms of Service</Link>.</span></label>
              <label className="flex items-start gap-3 text-xs leading-5 text-slate-300"><input className="mt-1 accent-red-400" type="checkbox" checked={acceptedPrivacy} onChange={e=>setAcceptedPrivacy(e.target.checked)}/><span>I have read the <Link className="text-red-300 underline" href="/privacy" target="_blank">Privacy Notice</Link>.</span></label>
              <label className="flex items-start gap-3 text-xs leading-5 text-slate-300"><input className="mt-1 accent-red-400" type="checkbox" checked={acceptedGuidelines} onChange={e=>setAcceptedGuidelines(e.target.checked)}/><span>I agree to follow the <Link className="text-red-300 underline" href="/community-guidelines" target="_blank">Community Guidelines</Link>.</span></label>
              <p className="rounded-xl border border-red-300/15 bg-red-400/[.05] p-3 text-[11px] leading-5 text-slate-400">After registration, confirm your email to activate your membership. Members can discover and interact with TMD content; publishing is reserved for TMD and its authorized artists.</p>
            </div>}
            <div className="mt-8 text-center text-[11px] text-slate-500">Use the red action bar at the bottom of your screen to move between steps.</div>
          </div>}
        </form>
      </div>
      {mode === "signup" && <div className="fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-[120] mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-red-300/25 bg-[#090909]/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,.8)] backdrop-blur-xl">
        {step > 0 && <button type="button" onClick={()=>{resetMessages();setStep(s=>s-1);}} className="min-h-12 rounded-xl border border-white/15 px-4 text-sm font-bold text-slate-200">Back</button>}
        {step < 3 ? <button type="button" onClick={nextStep} className="min-h-12 flex-1 rounded-xl bg-[#e53945] px-4 text-sm font-black text-white shadow-[0_0_22px_rgba(229,57,69,.25)]">{nextLabels[step]} <span aria-hidden="true">→</span></button> : <button type="submit" form="tmd-signup-form" disabled={busy || !acceptedTerms || !acceptedPrivacy || !acceptedGuidelines} className="min-h-12 flex-1 rounded-xl bg-[#e53945] px-4 text-sm font-black text-white disabled:opacity-40">{busy ? "Creating your account…" : "Create my TMD account"}</button>}
      </div>}
      <p className="mx-auto mt-5 max-w-md text-center text-[10px] leading-5 text-slate-600">TMD — The Members District · Private beta · Membership is limited to adults 18 and older.</p>
    </div>
  </main>;
}
