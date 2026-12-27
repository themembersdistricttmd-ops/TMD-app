"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; username: string | null; display_name: string | null };

export default function TMDMentionTextarea({ value, onChange, placeholder, rows = 3, maxLength = 2000, className = "" }: {
  value: string; onChange: (value: string) => void; placeholder: string; rows?: number; maxLength?: number; className?: string;
}) {
  const db = useMemo(() => createClient(), []);
  const [members, setMembers] = useState<Member[]>([]);
  const [token, setToken] = useState("");
  const [cursor, setCursor] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const match = value.slice(0, cursor).match(/(^|\\s)@([a-zA-Z0-9_.-]{1,30})$/);
    if (!match) { setToken(""); setMembers([]); return; }
    const query = match[2];
    setToken(query);
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const { data } = await db.from("member_profiles").select("user_id,username,display_name")
        .or("username.ilike.%"+query+"%,display_name.ilike.%"+query+"%").limit(8);
      setMembers((data || []) as Member[]);
      setLoading(false);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [value, cursor, db]);
  function choose(member: Member) {
    const before = value.slice(0, cursor);
    const after = value.slice(cursor);
    const replaced = before.replace(/(^|\\s)@([a-zA-Z0-9_.-]{1,30})$/, (_all, prefix) => prefix + "@" + (member.username || member.display_name?.replace(/\\s+/g, "") || "member") + " ");
    onChange((replaced + after).slice(0, maxLength));
    setToken("");
    setMembers([]);
  }
  return <div className="relative">
    <textarea value={value} onChange={event => { onChange(event.target.value); setCursor(event.target.selectionStart); }}
      onClick={event => setCursor(event.currentTarget.selectionStart)} onKeyUp={event => setCursor(event.currentTarget.selectionStart)}
      maxLength={maxLength} rows={rows} placeholder={placeholder} className={className} />
    {token && <div className="absolute bottom-full left-0 z-50 mb-2 max-h-52 w-full overflow-y-auto rounded-xl border border-white/15 bg-[#171717] p-1 shadow-2xl">
      {loading ? <p className="px-3 py-2 text-xs text-zinc-500">Finding members…</p> : members.length ? members.map(member => <button key={member.user_id} type="button" onMouseDown={event => event.preventDefault()} onClick={() => choose(member)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-red-950 text-xs font-black text-red-200">{(member.display_name || member.username || "M").slice(0,1).toUpperCase()}</span>
        <span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{member.display_name || "TMD Member"}</span><span className="block text-[10px] text-zinc-500">@{member.username || "member"}</span></span>
      </button>) : <p className="px-3 py-2 text-xs text-zinc-500">No matching members.</p>}
    </div>}
  </div>;
}
