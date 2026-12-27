import type { SupabaseClient } from "@supabase/supabase-js";

export async function persistTMDMentions(
  db: SupabaseClient,
  contentType: "post" | "story" | "thought",
  contentId: string,
  authorId: string,
  text: string
) {
  const handles = [...new Set(Array.from(text.matchAll(/@([a-zA-Z0-9_.-]{1,30})/g), match => match[1].toLowerCase()))];
  if (!handles.length) return;
  const { data: members, error: lookupError } = await db.from("member_profiles")
    .select("user_id,username").in("username", handles);
  if (lookupError) throw lookupError;
  const rows = (members || []).filter(member => member.user_id !== authorId).map(member => ({
    content_type: contentType, content_id: contentId, created_by: authorId, mentioned_user_id: member.user_id,
  }));
  if (!rows.length) return;
  const { error } = await db.from("tmd_content_mentions").upsert(rows, {
    onConflict: "content_type,content_id,mentioned_user_id", ignoreDuplicates: true,
  });
  if (error) throw error;
}
