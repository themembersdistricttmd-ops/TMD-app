import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import VerifiedBadge from "@/components/VerifiedBadge";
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
  const music = (content || []).filter(item => item.submission_type === "song");
  const videos = (content || []).filter(item => item.submission_type === "video");
  const avatarUrl = member?.avatar_url || artist.photo_url || null;
  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="border-b border-white/10 px-5 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/explore" className="text-sm text-zinc-400 hover:text-white">← Back to District</Link><span className="text-xl font-black tracking-[.25em]">TMD</span></div></header>
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-red-300/15 bg-[#101010]">
          {artist.cover_url&&<img src={artist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30"/>}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/10"/>
          <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-end sm:p-9">
            {avatarUrl?<img src={avatarUrl} alt={artist.stage_name} className="h-24 w-24 rounded-full border-4 border-[#101010] object-cover sm:h-32 sm:w-32"/>:<div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#101010] bg-zinc-800 text-4xl font-black sm:h-32 sm:w-32">{artist.stage_name.slice(0,1)}</div>}
            <div className="min-w-0 flex-1"><p className="text-[10px] font-black tracking-[.3em] text-red-300">TMD APPROVED ARTIST</p><div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="text-4xl font-black sm:text-5xl">{artist.stage_name}</h1><VerifiedBadge className="h-7 w-7" label="TMD verified artist"/></div><p className="mt-2 text-sm text-zinc-300">@{member?.username||artist.stage_name.toLowerCase().replace(/[^a-z0-9_]/g,"")}</p></div>
          </div>
        </div>
        <ArtistSocialProfile artistId={artist.id} artistUserId={artist.user_id} artistName={artist.stage_name} artistBio={artist.bio||""} avatarUrl={avatarUrl} posts={feedPosts} currentUserId={user?.id||null} isOwnerArtist={isOwnerArtist} followerCount={followers||0} followingCount={following||0} postCount={totalPosts||0} initiallyFollowing={Boolean(followRow)}/>
        <section className="mt-12 grid gap-8 md:grid-cols-2">
          <div><h2 className="text-xl font-black">Music</h2><div className="mt-3 space-y-2">{music.map(item=><a key={item.id} href={item.file_url||"#"} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-500">♫ TMD RELEASE</p><p className="mt-1 font-semibold">{item.title}</p></a>)}</div>{music.length===0&&<p className="mt-2 text-sm text-zinc-500">Approved releases will appear here.</p>}</div>
          <div><h2 className="text-xl font-black">Videos & episodes</h2><div className="mt-3 space-y-2">{videos.map(item=><a key={item.id} href={item.file_url||"#"} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-500">▶ TMD VIDEO</p><p className="mt-1 font-semibold">{item.title}</p></a>)}</div>{videos.length===0&&<p className="mt-2 text-sm text-zinc-500">Approved videos will appear here.</p>}</div>
        </section>
      </section>
    </main>
  );
}
