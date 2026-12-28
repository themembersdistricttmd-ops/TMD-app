"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; username: string; display_name: string; avatar_url: string | null };

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  rows?: number;
  disabled?: boolean;
  id?: string;
};

export default function TMDMentionTextarea({ value, onChange, placeholder, className, maxLength, rows = 3, disabled, id }: Props) {
  const db = useMemo(() => createClient(), []);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [cursor, setCursor] = useState(0);
  const [members, setMembers] = useState<Member[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const activeToken = useMemo(() => {
    const beforeCursor = value.slice(0, cursor);
    const match = beforeCursor.match(/(?:^|\\s)@([a-zA-Z0-9_]*)$/);
    if (!match) return null;
    return { query: match[1], start: beforeCursor.length - match[0].length + (match[0].startsWith(" ") ? 1 : 0), end: cursor };
  }, [value, cursor]);

  useEffect(() => {
    if (!activeToken || !db || disabled) {
      setMembers([]);
      setOpen(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const { data, error } = await db.from("member_profiles")
        .select("user_id,username,display_name,avatar_url")
        .not("username", "is", null)
        .ilike("username", activeToken.query ? activeToken.query + "%" : "%")
        .order("username", { ascending: true })
        .limit(10);
      if (!active) return;
      setMembers(error ? [] : (data || []) as Member[]);
      setOpen(Boolean(!error && data?.length));
      setLoading(false);
    }, 120);
    return () => { active = false; window.clearTimeout(timer); };
  }, [activeToken?.query, activeToken?.start, activeToken?.end, db, disabled]);

  function choose(member: Member) {
    if (!activeToken) return;
    const next = value.slice(0, activeToken.start) + "@" + member.username + " " + value.slice(activeToken.end);
    const nextCursor = activeToken.start + member.username.length + 2;
    onChange(next.slice(0, maxLength || 10000));
    setOpen(false);
    setMembers([]);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCursor, nextCursor);
      setCursor(nextCursor);
    });
  }

  return <div className="relative w-full">
    <textarea
      ref={inputRef}
      id={id}
      value={value}
      onChange={event => { onChange(event.target.value); setCursor(event.target.selectionStart); }}
      onClick={event => setCursor(event.currentTarget.selectionStart)}
      onKeyUp={event => setCursor(event.currentTarget.selectionStart)}
      onSelect={event => setCursor(event.currentTarget.selectionStart)}
      maxLength={maxLength}
      rows={rows}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
    />
    {open && <div role="listbox" aria-label="TMD member suggestions" className="absolute left-0 right-0 top-full z-[90] mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-[#171717] p-1 shadow-2xl">
      {members.map(member => <button key={member.user_id} type="button" role="option" onMouseDown={event => event.preventDefault()} onClick={() => choose(member)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-red-500/15">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-xs font-black text-red-200">{member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover"/> : member.display_name.slice(0,1).toUpperCase()}</span>
        <span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{member.display_name}</span><span className="block text-[10px] text-zinc-400">@{member.username}</span></span>
      </button>)}
      {loading && <p className="px-3 py-2 text-[10px] text-zinc-500">Searching TMD members…</p>}
    </div>}
  </div>;
}
