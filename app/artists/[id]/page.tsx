import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ArtistSocialProfile from "@/components/ArtistSocialProfile";

type Props = { params: Promise<{ id: string }> };

export default async function ArtistProfilePage({ params }: Props) {
  const { id } = await params;
  const db = await createClient();
  const [{ data: artist }, { data: content }, { data: { user } }] = await Promise.all([
    db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url,created_at").eq("id", id).eq("status", "active").maybeSingle(),
    db.from("submissions").select("id,title,submission_type,file_url,created_at").eq("artist_id", id).eq("status", "approved").order("created_at", { ascending: false }),
    db.auth.getUser(),
  ]);
  if (!artist) notFound();
  const [{ data: member }, { count: followers }, { count: following }, { data: rawPosts }, { count: totalPosts }, { data: followRow }] = await Promise.all([
    artist.user_id ? db.from("member_profiles").select("avatar_url,username").eq("user_id",artist.user_id).maybeSingle() : Promise.resolve({data:null}),
    artist.user_id ? db.from("member_follows").select("follower_id",{count:"exact",head:true}).eq("followed_id",artist.user_id) : Promise.resolve({count:0}),
    artist.user_id ? db.from("member_follows").select("followed_id",{count:"exact",head:true}).eq("follower_id",artist.user_id) : Promise.resolve({count:0}),
    artist.user_id ? db.from("posts").select("id,author_id,body,media_url,media_type,created_at").eq("author_id",artist.user_id).eq("status","published").order("created_at",{ascending:false}).limit(50) : Promise.resolve({data:[]}),
    artist.user_id ? db.from("posts").select("id",{count:"exact",head:true}).eq("author_id",artist.user_id).eq("status","published") : Promise.resolve({count:0}),
    user&&artist.user_id&&user.id!==artist.user_id ? db.from("member_follows").select("follower_id").eq("follower_id",user.id).eq("followed_id",artist.user_id).maybeSingle() : Promise.resolve({data:null}),
  ]);
  const posts = rawPosts || [];
  const postIds = posts.map(p=>p.id);
  const [{data:likes},{data:comments},{data:myLikes}] = postIds.length ? await Promise.all([
    db.from("post_likes").select("post_id").in("post_id",postIds),
    db.from("post_comments").select("post_id").in("post_id",postIds),
    user ? db.from("post_likes").select("post_id").eq("user_id",user.id).in("post_id",postIds) : Promise.resolve({data:[]}),
  ]) : [{data:[]},{data:[]},{data:[]}];
  const likeCounts = new Map<string,number>(); (likes||[]).forEach(x=>likeCounts.set(x.post_id,(likeCounts.get(x.post_id)||0)+1));
  const commentCounts = new Map<string,number>(); (comments||[]).forEach(x=>commentCounts.set(x.post_id,(commentCounts.get(x.post_id)||0)+1));
  const likedIds = new Set((myLikes||[]).map(x=>x.post_id));
  const feedPosts = posts.map(p=>({...p,like_count:likeCounts.get(p.id)||0,comment_count:commentCounts.get(p.id)||0,liked:likedIds.has(p.id)}));
  const isOwnerArtist = Boolean(user&&artist.user_id===user.id);
  const {data:highlightRows}=await db.from("artist_story_highlights").select("id,title,cover_url,sort_order").eq("artist_id",artist.id).order("sort_order",{ascending:true}).order("created_at",{ascending:true});
  const highlightIds=(highlightRows||[]).map(row=>row.id);
  const {data:highlightItems}=highlightIds.length?await db.from("artist_story_highlight_items").select("id,highlight_id,media_url,media_type,sort_order,created_at").in("highlight_id",highlightIds).order("sort_order",{ascending:true}):{data:[]};
  const highlights=(highlightRows||[]).map(row=>({...row,items:(highlightItems||[]).filter(item=>item.highlight_id===row.id)})).filter(row=>row.items.length>0);
  const music = (content || []).filter(item => item.submission_type === "song");
  const videos = (content || []).filter(item => item.submission_type === "video");
  const avatarUrl = member?.avatar_url || artist.photo_url || null;
  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="border-b border-white/10 px-5 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/explore" className="text-sm text-zinc-400 hover:text-white">← Back to District</Link><span className="text-xl font-black tracking-[.25em]">TMD</span></div></header>
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ArtistSocialProfile artistId={artist.id} artistUserId={artist.user_id} artistName={artist.stage_name} artistBio={artist.bio||""} avatarUrl={avatarUrl} posts={feedPosts} currentUserId={user?.id||null} isOwnerArtist={isOwnerArtist} followerCount={followers||0} followingCount={following||0} postCount={totalPosts||0} initiallyFollowing={Boolean(followRow)} highlights={highlights}/>
        <section className="mt-12 grid gap-8 md:grid-cols-2">
          <div><h2 className="text-xl font-black">Music</h2><div className="mt-3 space-y-2">{music.map(item=><a key={item.id} href={item.file_url||"#"} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-500">♫ TMD RELEASE</p><p className="mt-1 font-semibold">{item.title}</p></a>)}</div>{music.length===0&&<p className="mt-2 text-sm text-zinc-500">Approved releases will appear here.</p>}</div>
          <div><h2 className="text-xl font-black">Videos & episodes</h2><div className="mt-3 space-y-2">{videos.map(item=><a key={item.id} href={item.file_url||"#"} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-500">▶ TMD VIDEO</p><p className="mt-1 font-semibold">{item.title}</p></a>)}</div>{videos.length===0&&<p className="mt-2 text-sm text-zinc-500">Approved videos will appear here.</p>}</div>
        </section>
      </section>
    </main>
  );
}
