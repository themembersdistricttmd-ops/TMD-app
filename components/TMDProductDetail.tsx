"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Product = {
  id: string; title: string; description: string | null; price: number | null;
  image_url: string | null; back_image_url: string | null; gallery_image_urls: string[] | null;
  stock_quantity: number; size_options: string[] | null; color_options: string[] | null;
  drop_name: string | null; is_featured: boolean;
};
type CartLine = { product: Product; size: string; color: string; quantity: number };
const KEY = "tmd:closet-cart:v1";

export default function TMDProductDetail({ productId }: { productId: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const [bagCount, setBagCount] = useState(0);

  useEffect(() => {
    try {
      const rows = JSON.parse(localStorage.getItem(KEY) || "[]");
      setBagCount(rows.reduce((n: number, x: { quantity?: number }) => n + (x.quantity || 0), 0));
    } catch { setBagCount(0); }
    const db = createClient();
    let active = true;
    async function load() {
      if (!db) { setLoading(false); return; }
      const { data, error } = await db.from("merch_items")
        .select("id,title,description,price,image_url,back_image_url,gallery_image_urls,stock_quantity,size_options,color_options,drop_name,is_featured")
        .eq("id", productId).eq("status", "published").maybeSingle();
      if (active) {
        if (!error && data) {
          const item = data as Product;
          setProduct(item);
          setSize(item.size_options?.[0] || "");
          setColor(item.color_options?.[0] || "");
        }
        setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [productId]);

  const photos = useMemo(() => product ? [product.image_url, product.back_image_url, ...(product.gallery_image_urls || [])].filter((x): x is string => Boolean(x)) : [], [product]);

  function addToBag() {
    if (!product) return;
    if (product.size_options?.length && !size) { setNotice("Choose your size to continue."); return; }
    if (product.color_options?.length && !color) { setNotice("Choose a color to continue."); return; }
    if (product.stock_quantity < 1) { setNotice("This piece is currently sold out."); return; }
    let lines: CartLine[] = [];
    try { lines = JSON.parse(localStorage.getItem(KEY) || "[]") as CartLine[]; } catch { lines = []; }
    const index = lines.findIndex(x => x.product.id === product.id && x.size === size && x.color === color);
    if (index >= 0) lines[index] = { ...lines[index], quantity: Math.min(product.stock_quantity, lines[index].quantity + quantity) };
    else lines.push({ product, size, color, quantity: Math.min(product.stock_quantity, quantity) });
    localStorage.setItem(KEY, JSON.stringify(lines));
    setBagCount(lines.reduce((n, x) => n + x.quantity, 0));
    setNotice("Added to your bag.");
  }

  if (loading) return <main className="min-h-screen bg-[#080808] px-4 pt-10 text-white"><div className="mx-auto max-w-6xl animate-pulse"><div className="h-4 w-32 rounded bg-white/10"/><div className="mt-8 grid gap-8 md:grid-cols-2"><div className="aspect-[4/5] rounded-2xl bg-white/[.05]"/><div className="space-y-4"><div className="h-8 w-2/3 rounded bg-white/10"/><div className="h-4 w-1/3 rounded bg-white/10"/></div></div></div></main>;
  if (!product) return <main className="min-h-screen bg-[#080808] px-4 pt-10 text-white"><div className="mx-auto max-w-3xl"><Link href="/closet" className="text-xs text-zinc-500">← Back to the District Supply</Link><div className="mt-10 rounded-2xl border border-white/10 p-10 text-center"><h1 className="text-2xl font-black">Piece not found.</h1><p className="mt-2 text-xs text-zinc-500">This item may have been unpublished or removed.</p><Link href="/closet" className="mt-5 inline-flex rounded-full bg-white px-5 py-3 text-[9px] font-black uppercase text-black">Back to shop</Link></div></div></main>;

  return (
    <main className="min-h-screen bg-[#080808] pb-32 pt-4 text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-7">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <Link href="/closet" className="flex items-center gap-3"><span className="text-2xl font-black italic tracking-[-.12em]">TMD</span><span className="h-6 w-px bg-white/20"/><span className="text-[8px] font-bold uppercase leading-4 tracking-[.18em] text-zinc-400">THE MEMBERS<br/>DISTRICT</span></Link>
          <Link href="/cart" className="rounded-full border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-wider">Bag · {bagCount}</Link>
        </header>
        <div className="py-5"><Link href="/closet" className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white">← Back to all pieces</Link></div>
        <div className="grid gap-8 md:grid-cols-[1.08fr_.92fr] md:gap-12">
          <section>
            <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl bg-[#141414]">
              {photos[photo] ? <img src={photos[photo]} alt={product.title + " product view"} className="h-full w-full object-contain"/> : <span className="text-7xl font-black italic text-zinc-700">TMD</span>}
              {product.is_featured && <span className="absolute left-4 top-4 rounded-full bg-red-600 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest">Featured drop</span>}
            </div>
            {photos.length > 1 && <div className="mt-3 grid grid-cols-5 gap-2">{photos.map((src, i) => <button key={src + i} onClick={() => setPhoto(i)} className={"aspect-square overflow-hidden rounded-lg border bg-[#151515] " + (photo === i ? "border-red-400" : "border-white/10")}><img src={src} alt={"Product view " + (i + 1)} className="h-full w-full object-cover"/></button>)}</div>}
          </section>
          <section className="md:sticky md:top-8 md:self-start">
            <p className="text-[9px] font-black uppercase tracking-[.28em] text-red-300">{product.drop_name || "TMD ORIGINAL"}</p>
            <h1 className="mt-3 text-3xl font-black uppercase leading-[.98] tracking-tight sm:text-5xl">{product.title}</h1>
            <p className="mt-4 text-xl font-black">{product.price == null ? "Price coming soon" : "$" + Number(product.price).toFixed(2)}</p>
            <p className="mt-5 whitespace-pre-line text-sm leading-6 text-zinc-400">{product.description || "An official piece from The Members District."}</p>
            <div className="my-6 border-t border-white/10"/>
            {Boolean(product.size_options?.length) && <div><div className="mb-3 flex items-center justify-between"><span className="text-[9px] font-black uppercase tracking-widest">Select size</span><span className="text-[9px] text-zinc-500">Choose your fit</span></div><div className="grid grid-cols-4 gap-2">{product.size_options!.map(x => <button key={x} onClick={() => {setSize(x);setNotice("");}} className={"rounded-lg border py-3 text-xs font-black transition " + (size === x ? "border-white bg-white text-black" : "border-white/15 text-zinc-300 hover:border-white/50")}>{x}</button>)}</div></div>}
            {Boolean(product.color_options?.length) && <div className="mt-6"><p className="mb-3 text-[9px] font-black uppercase tracking-widest">Colorway</p><div className="flex flex-wrap gap-2">{product.color_options!.map(x => <button key={x} onClick={() => {setColor(x);setNotice("");}} className={"rounded-full border px-4 py-2.5 text-[10px] font-bold " + (color === x ? "border-red-400 bg-red-500/15 text-white" : "border-white/15 text-zinc-400")}>{x}</button>)}</div></div>}
            <div className="mt-6 flex items-center justify-between"><span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Quantity</span><div className="flex items-center gap-4"><button onClick={() => setQuantity(x => Math.max(1, x - 1))} className="h-9 w-9 rounded-full border border-white/15">−</button><span className="min-w-4 text-center text-sm font-bold">{quantity}</span><button onClick={() => setQuantity(x => Math.min(Math.max(1, product.stock_quantity), x + 1))} className="h-9 w-9 rounded-full border border-white/15">+</button></div></div>
            <p className="mt-3 text-[9px] text-zinc-500">{product.stock_quantity > 0 ? product.stock_quantity + " available" : "Currently sold out"}</p>
            {notice && <p className={"mt-4 text-xs " + (notice.startsWith("Added") ? "text-emerald-300" : "text-red-300")}>{notice}</p>}
            <button onClick={addToBag} disabled={product.stock_quantity <= 0 || product.price == null} className="mt-5 w-full rounded-full bg-white px-6 py-4 text-[10px] font-black uppercase tracking-[.18em] text-black transition hover:bg-red-300 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500">{product.stock_quantity <= 0 ? "Sold out" : product.price == null ? "Price coming soon" : "Add to bag · $" + (Number(product.price) * quantity).toFixed(2)}</button>
            <p className="mt-3 text-center text-[8px] leading-4 text-zinc-600">Secure Square checkout appears when TMD payment processing is enabled.</p>
            <div className="mt-7 border-t border-white/10 pt-5"><p className="text-[9px] font-black uppercase tracking-widest text-zinc-400">The Members District</p><p className="mt-2 text-[10px] leading-5 text-zinc-500">Official TMD merchandise. A Killa Ken Folk Experience.</p></div>
          </section>
        </div>
      </div>
    </main>
  );
}
