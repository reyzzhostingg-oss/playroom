"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type Story = { id: string; user_id: string; media_url: string | null; caption: string | null; created_at: string; expires_at: string };
export default function StoriesPage() {
  const [stories,setStories]=useState<Story[]>([]);
  const [caption,setCaption]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const input=useRef<HTMLInputElement>(null);
  const refresh=useCallback(async()=>{const r=await fetch("/api/stories",{cache:"no-store"});const j=await r.json();if(!r.ok)throw new Error(j.message||"Gagal memuat story.");setStories(j.data||[]);},[]);
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[refresh]);
  async function publish(e:React.FormEvent){e.preventDefault();if(!file)return;setBusy(true);setError("");setNotice("");try{const body=new FormData();body.set("file",file);body.set("caption",caption);const r=await fetch("/api/stories",{method:"POST",body});const j=await r.json();if(!r.ok)throw new Error(j.message||j.error||"Story gagal diunggah.");setNotice("Story berhasil dibagikan dan akan kedaluwarsa dalam 24 jam.");setCaption("");setFile(null);if(input.current)input.current.value="";await refresh();}catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}finally{setBusy(false);}}
  return <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8"><div className="mx-auto max-w-5xl"><header className="mb-7 flex items-center justify-between"><Link href="/dashboard" className="font-black">← NEXUS CHAT</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">24H MOMENTS</span></header>
    <section className="brutal-card bg-[#FFE14A] p-6"><p className="text-xs font-black tracking-[.2em]">SHARE A MOMENT</p><h1 className="mt-2 text-3xl font-black">Stories</h1><p className="mt-1 text-sm">Bagikan foto atau video. Story otomatis berakhir setelah 24 jam.</p>
      <form onSubmit={publish} className="mt-5 grid gap-3"><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0]??null)} required className="field bg-white"/><input className="field bg-white" value={caption} onChange={e=>setCaption(e.target.value)} maxLength={180} placeholder="Tulis caption (opsional)..."/><button disabled={busy||!file} className="brutal-button w-fit bg-[#9747FF] text-white">{busy?"Mengunggah...":"Bagikan story ↗"}</button><p className="text-xs">Format: JPG, PNG, WEBP, GIF, MP4, WEBM · Maksimal 15 MB.</p></form>
    </section>
    {error&&<p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-xl border-2 border-black bg-lime-100 p-3 text-sm font-bold">{notice}</p>}
    <section className="mt-7"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">Story terbaru</h2><button onClick={()=>refresh().catch(e=>setError(e.message))} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Muat ulang</button></div>
      {stories.length===0?<div className="brutal-card bg-white p-10 text-center"><p className="text-4xl">✨</p><h3 className="mt-3 font-black">Belum ada story aktif</h3><p className="mt-1 text-sm text-zinc-500">Jadilah yang pertama membagikan momen.</p></div>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{stories.map(s=><article key={s.id} className="brutal-card overflow-hidden bg-white"><div className="aspect-[4/5] bg-zinc-100">{s.media_url?(s.media_url.match(/\.(mp4|webm)(\?|$)/i)?<video src={s.media_url} controls playsInline className="h-full w-full object-cover"/>:<a href={s.media_url} target="_blank" rel="noreferrer"><img src={s.media_url} alt={s.caption||"Nexus story"} className="h-full w-full object-cover"/></a>):<div className="grid h-full place-items-center text-sm">Media tidak tersedia</div>}</div><div className="p-3"><p className="text-sm font-bold">{s.caption||"Momen baru"}</p><p className="mt-1 text-xs text-zinc-500">Berakhir {new Date(s.expires_at).toLocaleString("id-ID")}</p></div></article>)}</div>}
    </section>
  </div></main>;
}
