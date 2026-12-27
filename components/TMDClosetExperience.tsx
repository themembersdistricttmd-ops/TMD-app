"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import TMDAdSlot from "@/components/TMDAdSlot";

type Product = {
  id: string; title: string; description: string | null; price: number | null;
  image_url: string | null; back_image_url: string | null; gallery_image_urls: string[] | null;
  stock_quantity: number; size_options: string[] | null; color_options: string[] | null;
  drop_name: string | null; is_featured: boolean;
};

const money = (price: number | null) => price == null ? "Price coming soon" : "$" + Number(price).toFixed(2);

export default function TMDClosetExperience() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [welcome, setWelcome] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All pieces");
  const [sort, setSort] = useState("featured");
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    try {
      const lines = JSON.parse(localStorage.getItem("tmd:closet-cart:v1") || "[]");
      setCartCount(lines.reduce((sum: number, line: { quantity?: number }) => sum + (line.quantity || 0), 0));
    } catch { setCartCount(0); }
    const db = createClient();
    let active = true;
    async function load() {
      if (!db) { setLoading(false); return; }
      const { data, error } = await db.from("merch_items")
        .select("id,title,description,price,image_url,back_image_url,gallery_image_urls,stock_quantity,size_options,color_options,drop_name,is_featured")
        .eq("status", "published").order("is_featured", { ascending: false }).order("created_at", { ascending: false });
      if (active) { if (!error) setProducts((data || []) as Product[]); setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, []);

  const drops = useMemo(() => Array.from(new Set(products.map(p => p.drop_name).filter((x): x is string => Boolean(x)))), [products]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = products.filter(p => {
      const matchesSearch = !q || [p.title, p.drop_name || "", p.description || ""].join(" ").toLowerCase().includes(q);
      const matchesCategory = category === "All pieces" || (category === "Featured" ? p.is_featured : category === "In stock" ? p.stock_quantity > 0 : p.drop_name === category);
      return matchesSearch && matchesCategory;
    });
    return result.sort((a, b) => sort === "price-low" ? (a.price ?? Infinity) - (b.price ?? Infinity)
      : sort === "price-high" ? (b.price ?? -Infinity) - (a.price ?? -Infinity)
      : sort === "name" ? a.title.localeCompare(b.title)
      : Number(b.is_featured) - Number(a.is_featured));
  }, [products, search, category, sort]);

  const featured = products.find(p => p.is_featured && p.stock_quantity > 0) || products.find(p => p.stock_quantity > 0) || products[0];

  if (welcome) return (
    <main className="flex min-h-screen items-center justify-center bg-[#070707] px-5 py-10 text-white">
      <section className="w-full max-w-md text-center">
        <p className="text-[10px] font-black tracking-[.4em] text-red-300">THE MEMBERS DISTRICT</p>
        <h1 className="mt-5 text-5xl font-black leading-[.9]">WELCOME<br/>TO THE<br/><span className="text-red-500">CLOSET.</span></h1>
        <p className="mx-auto mt-5 max-w-xs text-sm leading-6 text-zinc-400">The official TMD collection. Limited drops. District essentials. Your culture, your uniform.</p>
        <button onClick={() => setWelcome(false)} className="mt-8 w-full rounded-full bg-white px-7 py-4 text-xs font-black tracking-[.18em] text-black transition hover:bg-red-300">ENTER THE TMD CLOSET ↗</button>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#080808] pb-32 pt-3 text-white">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-7 lg:px-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <Link href="/closet" className="flex items-center gap-3">
            <span className="text-[27px] font-black italic tracking-[-.12em]">TMD</span>
            <span className="h-7 w-px bg-white/20" />
            <span className="text-[9px] font-bold uppercase leading-4 tracking-[.19em] text-zinc-400">THE MEMBERS<br/>DISTRICT</span>
          </Link>
          <div className="hidden text-[9px] font-bold uppercase tracking-[.28em] text-zinc-500 sm:block">A KILLA KEN FOLK EXPERIENCE</div>
          <Link href="/cart" className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-black uppercase tracking-wider transition hover:border-red-400/60">
            Bag <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[9px] text-white">{cartCount}</span>
          </Link>
        </header>
      <TMDAdSlot placement="closet" />

        <section className="grid gap-5 border-b border-white/10 py-7 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[.34em] text-red-300">Official TMD merchandise</p>
            <h1 className="mt-2 text-4xl font-black uppercase leading-[.92] tracking-[-.055em] sm:text-6xl">The District<br/><span className="text-zinc-500">Supply.</span></h1>
            <p className="mt-3 max-w-lg text-xs leading-5 text-zinc-400">Shop the drops. Find your piece. Wear the culture.</p>
          </div>
          <label className="flex w-full items-center gap-3 rounded-full border border-white/15 bg-[#111] px-4 py-3 md:w-[330px]">
            <span className="text-lg text-zinc-500">⌕</span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products, drops…" className="w-full bg-transparent text-xs outline-none placeholder:text-zinc-600"/>
            {search && <button onClick={() => setSearch("")} className="text-sm text-zinc-500">×</button>}
          </label>
        </section>

        <nav className="sticky top-0 z-30 -mx-4 flex gap-2 overflow-x-auto border-b border-white/10 bg-[#080808]/95 px-4 py-3 backdrop-blur-xl sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10">
          {["All pieces", "Featured", "In stock", ...drops].map(item => (
            <button key={item} onClick={() => { setCategory(item); document.getElementById("product-results")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
              className={"shrink-0 rounded-full border px-4 py-2 text-[9px] font-black uppercase tracking-[.14em] transition " + (category === item ? "border-white bg-white text-black" : "border-white/10 text-zinc-400 hover:border-white/40 hover:text-white")}>{item}</button>
          ))}
        </nav>

        {featured && category === "All pieces" && !search && (
          <section className="relative mt-6 grid overflow-hidden rounded-[24px] border border-white/10 bg-[#111] md:min-h-[330px] md:grid-cols-[1.05fr_.95fr]">
            <div className="relative flex min-h-[250px] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_50%,#292020,#111_70%)] p-6">
              {featured.image_url ? <img src={featured.image_url} alt={featured.title} className="h-full max-h-[390px] w-full object-contain"/> : <span className="text-7xl font-black italic text-zinc-800">TMD</span>}
              <span className="absolute left-4 top-4 rounded-full bg-red-600 px-3 py-1.5 text-[8px] font-black uppercase tracking-[.2em]">District spotlight</span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-9">
              <p className="text-[9px] font-black uppercase tracking-[.3em] text-red-300">{featured.drop_name || "TMD ORIGINAL"}</p>
              <h2 className="mt-3 text-3xl font-black uppercase leading-none sm:text-5xl">{featured.title}</h2>
              <p className="mt-4 line-clamp-3 max-w-md text-xs leading-5 text-zinc-400">{featured.description || "An official piece from The Members District."}</p>
              <div className="mt-6 flex items-center gap-4">
                <span className="text-sm font-black">{money(featured.price)}</span>
                <Link href={"/closet/" + featured.id} className="rounded-full bg-white px-6 py-3 text-[9px] font-black uppercase tracking-[.18em] text-black transition hover:bg-red-300">View the piece ↗</Link>
              </div>
            </div>
          </section>
        )}

        <section id="product-results" className="scroll-mt-20 pt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[9px] font-black uppercase tracking-[.28em] text-red-300">The TMD collection</p><h2 className="mt-1 text-2xl font-black uppercase tracking-tight">{category === "All pieces" ? "Shop all pieces" : category}</h2><p className="mt-1 text-[10px] text-zinc-500">{filtered.length} {filtered.length === 1 ? "piece" : "pieces"} available to explore</p></div>
            <select value={sort} onChange={e => setSort(e.target.value)} className="rounded-full border border-white/15 bg-[#111] px-4 py-2.5 text-[10px] font-bold text-zinc-300 outline-none"><option value="featured">Sort: Featured</option><option value="price-low">Price: Low to high</option><option value="price-high">Price: High to low</option><option value="name">Name: A–Z</option></select>
          </div>

          {loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{[1,2,3,4,5,6,7,8].map(n=><div key={n} className="aspect-[4/5] animate-pulse rounded-2xl bg-white/[.05]"/>)}</div>
          : filtered.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
            {filtered.map(p => <Link key={p.id} href={"/closet/" + p.id} className="group min-w-0">
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#151515]">
                {p.image_url ? <img src={p.image_url} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"/> : <div className="grid h-full place-items-center text-4xl font-black italic text-zinc-700">TMD</div>}
                {p.is_featured && <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2.5 py-1 text-[7px] font-black uppercase tracking-wider">Featured</span>}
                {p.stock_quantity <= 0 && <span className="absolute inset-x-0 bottom-0 bg-black/80 py-2 text-center text-[8px] font-black uppercase tracking-widest">Sold out</span>}
                <span className="absolute bottom-2 right-2 rounded-full bg-black/75 px-3 py-2 text-[8px] font-black uppercase tracking-wider opacity-0 transition group-hover:opacity-100">View piece ↗</span>
              </div>
              <div className="pt-3">
                <p className="truncate text-[8px] font-bold uppercase tracking-[.2em] text-zinc-500">{p.drop_name || "TMD ORIGINAL"}</p>
                <h3 className="mt-1 truncate text-xs font-black uppercase tracking-wide group-hover:text-red-200">{p.title}</h3>
                <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs font-bold">{money(p.price)}</span><span className="text-[8px] text-zinc-500">{p.stock_quantity > 0 ? "In stock" : "Unavailable"}</span></div>
              </div>
            </Link>)}
          </div> : <div className="rounded-2xl border border-dashed border-white/10 px-5 py-16 text-center"><p className="text-xl font-black">No pieces in this selection.</p><p className="mt-2 text-xs text-zinc-500">Try another drop or clear your search.</p><button onClick={() => {setCategory("All pieces");setSearch("");}} className="mt-5 rounded-full border border-white/20 px-5 py-3 text-[9px] font-black uppercase tracking-widest">View all pieces</button></div>}
        </section>
        <footer className="mt-14 border-t border-white/10 py-6 text-center text-[8px] font-black uppercase tracking-[.3em] text-zinc-600">The Members District · A Killa Ken Folk Experience</footer>
      </div>
    </main>
  );
}
