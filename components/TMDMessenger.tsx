"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; display_name: string; username: string | null; avatar_url: string | null };
type InboxRow = { id: string; other: Member; lastMessage: string; lastAt: string | null; request: boolean; pinned: boolean };
type Message = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string; read_at: string | null; reply_to: string | null; media_path: string | null; media_type: string | null; media_url?: string | null; reactions?: { reaction: string; user_id: string }[] };

export default function TMDMessenger({ currentUserId }: { currentUserId: string | null }) {
  const db = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [inbox, setInbox] = useState<InboxRow[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [otherMember, setOtherMember] = useState<Member | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Member[]>([]);
  const [conversationSearch, setConversationSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [typing, setTyping] = useState(false);
  const [myAccepted, setMyAccepted] = useState(true);
  const [otherAccepted, setOtherAccepted] = useState(true);
  const [busyConversation, setBusyConversation] = useState("");
  const touchStart = useRef<{x:number;y:number}|null>(null);
  const channelRef = useRef<any>(null);
  const fileRef = useRef<HTMLInputElement|null>(null);

  const loadInbox = useCallback(async () => {
    if (!db || !currentUserId) return;
    const { data: rows, error } = await db.from("tmd_dm_conversations")
      .select("id,user_one,user_two,last_message_at,created_at")
      .or("user_one.eq." + currentUserId + ",user_two.eq." + currentUserId)
      .order("last_message_at", { ascending: false, nullsFirst: false }).limit(100);
    if (error) { setNotice(error.message); return; }
    const conversations = rows || [];
    const ids = conversations.map(row => row.id);
    if (!ids.length) { setInbox([]); return; }
    const [{data:members},{data:lastMessages}] = await Promise.all([
      db.from("tmd_dm_members").select("conversation_id,user_id,accepted_at,archived_at,pinned_at").in("conversation_id", ids),
      db.from("tmd_dm_messages").select("conversation_id,body,sender_id,created_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(200),
    ]);
    const visible = conversations.filter(row => !(members || []).some(m => m.conversation_id === row.id && m.user_id === currentUserId && m.archived_at));
    const otherIds = [...new Set(visible.map(row => row.user_one === currentUserId ? row.user_two : row.user_one))];
    const {data:profiles} = otherIds.length ? await db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id", otherIds) : {data:[] as any[]};
    const profileMap = new Map((profiles || []).map((p:any) => [p.user_id, p]));
    const memberMap = new Map((members || []).map((m:any) => [m.conversation_id + ":" + m.user_id, m]));
    const messageMap = new Map<string, any>();
    (lastMessages || []).forEach((m:any) => { if (!messageMap.has(m.conversation_id)) messageMap.set(m.conversation_id, m); });
    setInbox(visible.map(row => {
      const otherId = row.user_one === currentUserId ? row.user_two : row.user_one;
      const profile:any = profileMap.get(otherId);
      const mine:any = memberMap.get(row.id + ":" + currentUserId);
      const other:any = memberMap.get(row.id + ":" + otherId);
      const last:any = messageMap.get(row.id);
      return { id:row.id, other:{user_id:otherId,display_name:profile?.display_name || "District Member",username:profile?.username || null,avatar_url:profile?.avatar_url || null}, lastMessage:last?.body || "Start a conversation", lastAt:last?.created_at || row.last_message_at, request:!mine?.accepted_at, pinned:Boolean(mine?.pinned_at), otherAccepted:Boolean(other?.accepted_at) };
    }).sort((a,b) => Number(b.pinned)-Number(a.pinned)));
  }, [db, currentUserId]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!db || !currentUserId) return;
    setLoading(true);
    try {
      const {data:rows,error} = await db.from("tmd_dm_messages")
        .select("id,conversation_id,sender_id,body,created_at,read_at,reply_to,media_path,media_type")
        .eq("conversation_id", conversationId).order("created_at", {ascending:true}).limit(200);
      if (error) throw error;
      const raw = rows || [];
      const messageIds = raw.map(row => row.id);
      const senderIds = [...new Set(raw.map(row => row.sender_id))];
      const [{data:profiles},{data:reactions}] = await Promise.all([
        senderIds.length ? db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",senderIds) : Promise.resolve({data:[] as any[]}),
        messageIds.length ? db.from("tmd_dm_reactions").select("message_id,user_id,reaction").in("message_id",messageIds) : Promise.resolve({data:[] as any[]}),
      ]);
      const profileMap = new Map((profiles || []).map((p:any) => [p.user_id,p]));
      const mediaMessages = await Promise.all(raw.map(async (message:any) => {
        let media_url:string|null = null;
        if (message.media_path) {
          const {data} = await db.storage.from("tmd-dm-media").createSignedUrl(message.media_path, 3600);
          media_url = data?.signedUrl || null;
        }
        return {...message, media_url, sender:profileMap.get(message.sender_id), reactions:(reactions||[]).filter((r:any)=>r.message_id===message.id)};
      }));
      setMessages(mediaMessages);
      const {data:memberRows} = await db.from("tmd_dm_members").select("user_id,accepted_at").eq("conversation_id",conversationId);
      const mine = (memberRows || []).find((m:any)=>m.user_id===currentUserId);
      const other = (memberRows || []).find((m:any)=>m.user_id!==currentUserId);
      setMyAccepted(Boolean(mine?.accepted_at));
      setOtherAccepted(Boolean(other?.accepted_at));
      if (mine?.accepted_at) await db.rpc("tmd_mark_direct_messages_read", {p_conversation_id:conversationId});
      await loadInbox();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Messages couldn't load.");
    } finally { setLoading(false); }
  }, [db, currentUserId, loadInbox]);

  useEffect(() => {
    if (!currentUserId) return;
    function onStart(event:TouchEvent) {
      if (event.touches.length !== 1) { touchStart.current=null; return; }
      const target=event.target;
      if (target instanceof Element && target.closest('input,textarea,button,a,[role="dialog"],[data-no-dm-swipe]')) { touchStart.current=null; return; }
      const touch=event.touches[0];
      touchStart.current={x:touch.clientX,y:touch.clientY};
    }
    function onEnd(event:TouchEvent) {
      const start=touchStart.current; touchStart.current=null;
      if (!start || event.changedTouches.length!==1) return;
      const touch=event.changedTouches[0], dx=touch.clientX-start.x, dy=touch.clientY-start.y;
      if (!open && dx < -100 && start.x > 80 && Math.abs(dy) < 70) setOpen(true);
      if (open && dx > 100 && Math.abs(dy) < 70 && start.x < 100) { setOpen(false); setActiveId(null); }
    }
    window.addEventListener("touchstart",onStart,{passive:true});
    window.addEventListener("touchend",onEnd,{passive:true});
    return ()=>{window.removeEventListener("touchstart",onStart);window.removeEventListener("touchend",onEnd);};
  },[currentUserId,open]);

  useEffect(()=>{ if(open) void loadInbox(); },[open,loadInbox]);

  useEffect(()=>{
    if(!open || !activeId || !db) return;
    const channel=db.channel("tmd-dm-"+activeId)
      .on("postgres_changes",{event:"*",schema:"public",table:"tmd_dm_messages",filter:"conversation_id=eq."+activeId},()=>{void loadMessages(activeId);})
      .on("broadcast",{event:"typing"},payload=>{if(payload.payload?.user_id!==currentUserId){setTyping(true);window.setTimeout(()=>setTyping(false),1800);}})
      .subscribe();
    channelRef.current=channel;
    return ()=>{void db.removeChannel(channel);channelRef.current=null;};
  },[open,activeId,db,currentUserId,loadMessages]);

  async function searchMembers(value:string) {
    setSearch(value);
    const term=value.trim().replace(/[^a-zA-Z0-9_ ]/g,"").slice(0,32);
    if(!db || term.length<2){setSearchResults([]);return;}
    const {data,error}=await db.from("member_profiles").select("user_id,display_name,username,avatar_url")
      .or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%").neq("user_id",currentUserId).limit(12);
    if(error){setNotice(error.message);return;}
    setSearchResults((data||[]) as Member[]);
  }

  async function openMember(member:Member) {
    if(!db || !currentUserId) return;
    setNotice("");
    const {data,error}=await db.rpc("tmd_start_direct_message",{p_other_user:member.user_id,p_initial_message:""});
    if(error){setNotice(error.message);return;}
    setSearch("");setSearchResults([]);
    setActiveId(data as string);setOtherMember(member);
    setOpen(true);
    await loadMessages(data as string);
  }

  async function sendMessage() {
    if(!db || !currentUserId || !activeId || sending || (!draft.trim()&&!file)) return;
    setSending(true);setNotice("");
    let mediaPath:string|null=null;
    try {
      let mediaType:"image"|"video"|null=null;
      if(file){
        if(!file.type.startsWith("image/")&&!file.type.startsWith("video/")) throw new Error("Choose an image or video.");
        if(file.size>25*1024*1024) throw new Error("DM media must be 25 MB or smaller.");
        mediaType=file.type.startsWith("video/")?"video":"image";
        const ext=file.name.split(".").pop()?.toLowerCase()|| (mediaType==="video"?"mp4":"jpg");
        mediaPath=activeId+"/"+currentUserId+"/"+crypto.randomUUID()+"."+ext;
        const {error}=await db.storage.from("tmd-dm-media").upload(mediaPath,file,{upsert:false,contentType:file.type,cacheControl:"3600"});
        if(error)throw error;
      }
      const {error}=await db.from("tmd_dm_messages").insert({conversation_id:activeId,sender_id:currentUserId,body:draft.trim(),media_path:mediaPath,media_type:mediaType,reply_to:replyTo?.id||null});
      if(error)throw error;
      setDraft("");setFile(null);setReplyTo(null);
      await db.from("tmd_dm_conversations").update({last_message_at:new Date().toISOString()}).eq("id",activeId);
      await loadMessages(activeId);
    } catch(error) {
      if(mediaPath) await db.storage.from("tmd-dm-media").remove([mediaPath]);
      setNotice(error instanceof Error?error.message:"Message couldn't send.");
    } finally {setSending(false);}
  }

  async function sendGift(gift:{emoji:string;label:string}) {
    if(!db||!currentUserId||!activeId||sending)return;
    setSending(true);setNotice("");
    try {
      const {error}=await db.from("tmd_dm_messages").insert({
        conversation_id:activeId,
        sender_id:currentUserId,
        body:"Sent you a "+gift.label+" "+gift.emoji,
      });
      if(error)throw error;
      await db.from("tmd_dm_conversations").update({last_message_at:new Date().toISOString()}).eq("id",activeId);
      setGiftOpen(false);
      await loadMessages(activeId);
    } catch(error) {
      setNotice(error instanceof Error?error.message:"Gift couldn't be sent.");
    } finally {setSending(false);}
  }

  async function acceptRequest() {
    if(!db||!activeId)return;
    const {error}=await db.rpc("tmd_accept_direct_message",{p_conversation_id:activeId});
    if(error){setNotice(error.message);return;}
    await loadMessages(activeId);
  }

  async function react(messageId:string,reaction:string) {
    if(!db||!currentUserId)return;
    const {error}=await db.from("tmd_dm_reactions").insert({message_id:messageId,user_id:currentUserId,reaction});
    if(error)setNotice(error.message);else if(activeId)await loadMessages(activeId);
  }

  async function pinConversation(row:InboxRow) {
    if(!db||!currentUserId)return;
    const pinned=row.pinned?null:new Date().toISOString();
    const {error}=await db.from("tmd_dm_members").update({pinned_at:pinned}).eq("conversation_id",row.id).eq("user_id",currentUserId);
    if(error)setNotice(error.message);else await loadInbox();
  }

  async function archiveConversation(row:InboxRow) {
    if(!db||!currentUserId)return;
    const {error}=await db.from("tmd_dm_members").update({archived_at:new Date().toISOString()}).eq("conversation_id",row.id).eq("user_id",currentUserId);
    if(error)setNotice(error.message);else await loadInbox();
  }

  if(!currentUserId) return null;
  const selected=inbox.find(row=>row.id===activeId);
  const visibleInbox=inbox.filter(row=>!conversationSearch.trim()||row.other.display_name.toLowerCase().includes(conversationSearch.toLowerCase())||(row.other.username||"").toLowerCase().includes(conversationSearch.toLowerCase()));

  return <>
    {open&&<div className="fixed inset-x-0 top-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[100050] flex flex-col overflow-hidden rounded-b-[28px] border-b border-white/10 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(190,25,35,.16),transparent_45%),#050505] text-white shadow-[0_24px_80px_rgba(0,0,0,.7)]">
      <header className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black/70 px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))] backdrop-blur-xl">
        <div className="flex items-center gap-3">{activeId&&<button type="button" onClick={()=>{setActiveId(null);setOtherMember(null);setMessages([]);}} aria-label="Back to inbox" className="grid h-10 w-10 place-items-center rounded-full text-2xl text-white">‹</button>}<div><h2 className="text-xl font-bold tracking-tight">{activeId?(otherMember?.display_name||selected?.other.display_name||""):"Messages"}</h2>{activeId&&<p className="text-[11px] text-zinc-500">@{otherMember?.username||selected?.other.username||"member"}{typing?" · typing…":""}</p>}</div></div>
        <button type="button" onClick={()=>{setOpen(false);setActiveId(null);setOtherMember(null);}} aria-label="Close messages" className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-xl">×</button>
      </header>
      {!activeId?<div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-2xl">
          <div className="relative"><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">⌕</span><input value={search} onChange={e=>{void searchMembers(e.target.value);setConversationSearch(e.target.value);}} placeholder="Search" className="w-full rounded-full border border-white/10 bg-[#171717] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-red-400/40"/></div>
          {searchResults.length>0&&<div className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">{searchResults.map(member=><button key={member.user_id} type="button" onClick={()=>void openMember(member)} className="flex w-full items-center gap-3 border-b border-white/[.06] px-4 py-3 text-left hover:bg-white/[.04]"><Avatar member={member}/><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{member.display_name}</strong><span className="text-xs text-zinc-500">@{member.username||"member"}</span></span><span className="text-xs text-zinc-500">›</span></button>)}</div>}
          <div className="mb-2 mt-6 flex items-center justify-end"><button type="button" onClick={()=>void loadInbox()} aria-label="Refresh inbox" className="rounded-full px-3 py-1 text-lg text-zinc-500">↻</button></div>
          {visibleInbox.length?visibleInbox.map(row=><div key={row.id} className="group flex items-center gap-2 border-b border-white/[.07] py-3 transition hover:bg-white/[.025]"><button type="button" onClick={()=>{setActiveId(row.id);setOtherMember(row.other);void loadMessages(row.id);}} className="flex min-w-0 flex-1 items-center gap-3 text-left"><Avatar member={row.other}/><span className="min-w-0 flex-1"><strong className="flex items-center gap-2 truncate text-sm">{row.other.display_name}{row.request&&<span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[8px] font-black text-red-200">REQUEST</span>}</strong><span className="mt-1 block truncate text-xs text-zinc-500">{row.lastMessage||"Start a conversation"}</span></span><span className="text-[9px] text-zinc-600">{row.lastAt?new Date(row.lastAt).toLocaleDateString(undefined,{month:"short",day:"numeric"}):""}</span></button><button type="button" onClick={()=>void pinConversation(row)} aria-label={row.pinned?"Unpin conversation":"Pin conversation"} className={"rounded-lg px-2 py-2 text-sm "+(row.pinned?"text-red-300":"text-zinc-600")}>⌖</button><button type="button" onClick={()=>void archiveConversation(row)} aria-label="Archive conversation" className="rounded-lg px-2 py-2 text-sm text-zinc-600 hover:text-white">×</button></div>):<div className="px-4 py-16 text-center text-sm text-zinc-600">No conversations yet</div>}
        </div>
      </div>:<div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-white/[.06] bg-[#090909] px-4 py-3.5"><Avatar member={otherMember||selected?.other||{user_id:"",display_name:"TMD Member",username:null,avatar_url:null}}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{otherMember?.display_name||selected?.other.display_name}</p><p className="text-[10px] text-zinc-500">{typing?"typing…":otherMember?.username?"@"+otherMember.username:""}</p></div><button type="button" onClick={async()=>{if(!db||!currentUserId||!otherMember)return;const {error}=await db.from("tmd_dm_blocks").insert({blocker_id:currentUserId,blocked_id:otherMember.user_id});setNotice(error?.message||"This member is blocked from starting new conversations.");}} className="rounded-full border border-white/10 px-3 py-2 text-[10px] text-zinc-400">Block</button></div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[radial-gradient(ellipse_at_50%_0%,rgba(120,20,25,.07),transparent_45%)] px-4 py-5">
          {loading?<p className="py-10 text-center text-xs text-zinc-500">Loading messages…</p>:messages.map(message=><div key={message.id} className={"flex "+(message.sender_id===currentUserId?"justify-end":"justify-start")}><div className={"max-w-[84%] rounded-[22px] px-4 py-3.5 shadow-[0_8px_24px_rgba(0,0,0,.22)] "+(message.sender_id===currentUserId?"rounded-br-md border border-red-300/20 bg-[linear-gradient(135deg,#b91f2b,#76121c)] text-white":"rounded-bl-md border border-white/[.09] bg-[linear-gradient(135deg,#1b1b1b,#101010)] text-zinc-100")}>
            {message.reply_to&&<p className="mb-2 border-l-2 border-white/30 pl-2 text-[10px] text-white/70">Replying to a message</p>}
            {message.body&&<p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p>}
            {message.media_url&&(message.media_type==="video"?<video src={message.media_url} controls playsInline className="mt-2 max-h-64 rounded-xl"/>:<img src={message.media_url} alt="Shared media" className="mt-2 max-h-64 rounded-xl object-contain"/> )}
            <div className="mt-2 flex items-center justify-between gap-3"><span className="text-[9px] opacity-60">{new Date(message.created_at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</span>{message.sender_id===currentUserId&&message.read_at&&<span className="text-[9px] text-white/70">Seen</span>}</div>
            <div className="mt-2 flex items-center gap-2"><button type="button" onClick={()=>setReplyTo(message)} className="text-[9px] opacity-60 hover:opacity-100">Reply</button><button type="button" onClick={()=>void react(message.id,"❤️")} className="text-[11px] opacity-70 hover:opacity-100">♡</button>{(message.reactions||[]).map((r,i)=><span key={i} className="text-[10px]">{r.reaction}</span>)}</div>
          </div></div>)}
        </div>
        {!myAccepted?<div className="border-t border-white/10 p-4"><p className="mb-3 text-center text-xs text-zinc-400">This is a message request. Accept it to reply.</p><button type="button" onClick={()=>void acceptRequest()} className="w-full rounded-full bg-white py-3 text-xs font-black text-black">Accept message request</button></div>:!otherAccepted&&messages.length>0?<div className="border-t border-white/10 p-4 text-center text-xs text-zinc-500">Message request sent. You can send another message after they accept.</div>:<div className="border-t border-white/10 bg-[#080808]/95 p-3 pb-3 backdrop-blur-xl">
          {replyTo&&<div className="mb-2 flex items-center justify-between rounded-lg bg-white/[.05] px-3 py-2 text-[10px] text-zinc-400">Replying to message<button type="button" onClick={()=>setReplyTo(null)} className="text-lg">×</button></div>}
          {file&&<div className="mb-2 flex items-center justify-between rounded-lg bg-white/[.05] px-3 py-2 text-[10px] text-zinc-400">{file.name}<button type="button" onClick={()=>setFile(null)}>Remove</button></div>}
          {emojiOpen&&<div className="mb-3 grid grid-cols-8 gap-1 rounded-2xl border border-white/10 bg-[#121212] p-2">{["😀","😂","🤣","🥹","😍","😘","😎","🤔","😭","🙏","❤️","🔥","💯","🙌","👏","🤝","🫶","👀","💀","✨","🎉","🎶","🎤","🎧","💸","🖤","🥶","😤","😈","🤦","💪","🏆"].map(emoji=><button key={emoji} type="button" onClick={()=>setDraft(value=>value+emoji)} className="grid aspect-square place-items-center rounded-lg text-xl transition hover:bg-white/10" aria-label={"Insert "+emoji}>{emoji}</button>)}</div>}
          {giftOpen&&<div className="mb-3 rounded-2xl border border-red-500/20 bg-[#121212] p-3"><div className="mb-2 flex items-center justify-between"><p className="text-[9px] font-black tracking-[.2em] text-red-300">SEND A DISTRICT GIFT</p><button type="button" onClick={()=>setGiftOpen(false)} className="text-xs text-zinc-500">Close</button></div><div className="grid grid-cols-4 gap-2">{[{emoji:"🌹",label:"Rose"},{emoji:"🎁",label:"Gift"},{emoji:"💐",label:"Bouquet"},{emoji:"❤️",label:"Love"},{emoji:"🔥",label:"Fire"},{emoji:"👑",label:"Crown"},{emoji:"💎",label:"Diamond"},{emoji:"🏆",label:"Trophy"}].map(gift=><button key={gift.label} type="button" disabled={sending} onClick={()=>void sendGift(gift)} className="flex flex-col items-center gap-1 rounded-xl border border-white/[.07] bg-white/[.03] px-2 py-3 transition hover:border-red-400/40 hover:bg-red-500/10 disabled:opacity-40"><span className="text-2xl">{gift.emoji}</span><span className="text-[9px] font-bold text-zinc-300">{gift.label}</span></button>)}</div><p className="mt-2 text-[9px] text-zinc-600">Gifts are sent as messages in this conversation.</p></div>}
          <div className="flex items-end gap-2"><button type="button" onClick={()=>fileRef.current?.click()} aria-label="Attach photo or video" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/10 text-lg text-zinc-300">＋</button><input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e=>setFile(e.target.files?.[0]||null)}/><button type="button" onClick={()=>setEmojiOpen(value=>!value)} aria-label="Open emoji keyboard" aria-expanded={emojiOpen} className={"grid h-11 w-11 shrink-0 place-items-center rounded-full border text-xl "+(emojiOpen?"border-red-400/50 bg-red-500/10":"border-white/10 text-zinc-300")}>☺</button><button type="button" onClick={()=>{setGiftOpen(value=>!value);setEmojiOpen(false);}} aria-label="Send a gift" aria-expanded={giftOpen} className={"grid h-11 w-11 shrink-0 place-items-center rounded-full border text-xl "+(giftOpen?"border-red-400/50 bg-red-500/10":"border-white/10 text-zinc-300")}>🎁</button><textarea value={draft} onChange={e=>{setDraft(e.target.value);if(channelRef.current)void channelRef.current.send({type:"broadcast",event:"typing",payload:{user_id:currentUserId}});}} rows={1} maxLength={4000} placeholder="Message…" className="min-h-11 max-h-32 min-w-0 flex-1 resize-none rounded-[22px] border border-white/10 bg-[#151515] px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-red-400/40"/><button type="button" onClick={()=>void sendMessage()} disabled={sending||(!draft.trim()&&!file)} className="h-11 shrink-0 rounded-full border border-red-300/20 bg-red-500 px-5 text-xs font-black text-white shadow-[0_0_24px_rgba(220,38,38,.18)] transition hover:bg-red-400 disabled:opacity-40">{sending?"…":"Send"}</button></div>
        </div>}
      </div>}
      {notice&&<p role="status" className="fixed bottom-4 left-4 right-4 z-10 mx-auto max-w-xl rounded-xl border border-white/10 bg-[#181818] px-4 py-3 text-xs text-zinc-200 shadow-2xl">{notice}</p>}
    </div>}
  </>;
}

function Avatar({member}:{member:Member}) {
  return <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-[#202020] text-sm font-black text-white">{member.avatar_url?<img src={member.avatar_url} alt="" className="h-full w-full object-cover"/>:member.display_name.slice(0,1).toUpperCase()}</span>;
}
