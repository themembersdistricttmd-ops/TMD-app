"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Product = { id:string; title:string; price:number|null; image_url:string|null; drop_name:string|null };
type Line = { product:Product; size:string; color:string; quantity:number };
const KEY="tmd:closet-cart:v1";
const money=(n:number)=>"$"+n.toFixed(2);

export default function TMDShoppingBag(){
  const [lines,setLines]=useState<Line[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{try{setLines(JSON.parse(localStorage.getItem(KEY)||"[]") as Line[])}catch{setLines([])}},[]);
  function save(next:Line[]){setLines(next);localStorage.setItem(KEY,JSON.stringify(next));}
  const total=lines.reduce((sum,x)=>sum+(Number(x.product.price)||0)*x.quantity,0);
  async function checkout(){
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/monetization/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:lines.map(x=>({productId:x.product.id,size:x.size,color:x.color,quantity:x.quantity}))})});
      const result=await response.json();
      if(response.status===401){window.location.assign("/join?mode=login&next=/cart");return;}
      if(!response.ok)throw new Error(result.error||"Checkout could not be started.");
      if(!result.checkoutUrl)throw new Error("Square did not return a checkout link.");
      localStorage.removeItem(KEY);
      window.location.assign(result.checkoutUrl);
    }catch(e){setError(e instanceof Error?e.message:"Checkout could not be started.");setBusy(false);}
  }
  return <main className="min-h-screen bg-[#080808] px-4 py-8 pb-32 text-white sm:px-7"><div className="mx-auto max-w-3xl">
    <Link href="/closet" className="text-xs text-zinc-500 hover:text-white">← Back to the Closet</Link>
    <p className="mt-8 text-[9px] font-black uppercase tracking-[.3em] text-red-300">THE MEMBERS DISTRICT</p>
    <h1 className="mt-2 text-4xl font-black uppercase">Your bag<span className="text-red-400">.</span></h1>
    {!lines.length?<section className="mt-8 rounded-2xl border border-white/10 bg-[#111] px-6 py-16 text-center"><h2 className="text-xl font-black">Your bag is empty.</h2><p className="mt-2 text-sm text-zinc-500">The next piece is waiting in the Closet.</p><Link href="/closet" className="mt-6 inline-flex rounded-full bg-white px-6 py-3 text-[9px] font-black uppercase tracking-widest text-black">Enter the Closet ↗</Link></section>
    :<><div className="mt-7 space-y-3">{lines.map((line,i)=><article key={line.product.id+line.size+line.color} className="flex gap-4 rounded-2xl border border-white/10 bg-[#111] p-3 sm:p-4"><div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-[#1a1a1a]">{line.product.image_url&&<img src={line.product.image_url} alt={line.product.title} className="h-full w-full object-cover"/>}</div><div className="min-w-0 flex-1"><p className="text-[8px] font-bold uppercase tracking-widest text-zinc-500">{line.product.drop_name||"TMD ORIGINAL"}</p><h2 className="mt-1 truncate text-sm font-black uppercase">{line.product.title}</h2><p className="mt-1 text-[10px] text-zinc-400">{[line.size,line.color].filter(Boolean).join(" · ")||"One size"}</p><p className="mt-2 text-xs font-bold">{line.product.price==null?"Price TBD":money(Number(line.product.price)*line.quantity)}</p><div className="mt-3 flex items-center gap-3"><button onClick={()=>save(lines.map((x,j)=>j===i?{...x,quantity:Math.max(1,x.quantity-1)}:x))} className="h-7 w-7 rounded-full border border-white/15">−</button><span className="text-xs">{line.quantity}</span><button onClick={()=>save(lines.map((x,j)=>j===i?{...x,quantity:Math.min(10,x.quantity+1)}:x))} className="h-7 w-7 rounded-full border border-white/15">+</button><button onClick={()=>save(lines.filter((_,j)=>j!==i))} className="ml-auto text-[9px] font-bold uppercase tracking-wider text-red-300">Remove</button></div></div></article>)}</div>
    <section className="mt-6 rounded-2xl border border-white/10 bg-[#111] p-5"><div className="flex justify-between text-sm"><span className="text-zinc-400">Subtotal</span><strong>{money(total)}</strong></div><p className="mt-3 text-[10px] leading-5 text-zinc-500">Square collects your shipping address. Applicable tax depends on your Square location settings.</p>{error&&<p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[.05] p-3 text-xs leading-5 text-red-200">{error}</p>}<button onClick={checkout} disabled={busy||lines.some(x=>!x.product.price||x.product.price<=0)} className="mt-5 w-full rounded-full bg-white px-6 py-4 text-[10px] font-black uppercase tracking-widest text-black disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500">{busy?"Connecting to Square…":"Secure checkout · "+money(total)}</button><p className="mt-3 text-center text-[9px] text-zinc-600">Secure payment is processed by Square when TMD checkout is enabled.</p></section></>}
  </div></main>;
}
