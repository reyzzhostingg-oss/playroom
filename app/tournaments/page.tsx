"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Tournament = {
  id: string; name: string; game_key: string; description: string;
  max_players: number; status: string; created_by: string;
  registered_count: number; joined: boolean;
};

const gameNames: Record<string,string> = {
  uno: "UNO", chess: "Catur", ludo: "Ludo", snakes_ladders: "Ular Tangga"
};

export default function TournamentsPage() {
  const router = useRouter();
  const [items,setItems] = useState<Tournament[]>([]);
  const [name,setName] = useState("");
  const [game,setGame] = useState("uno");
  const [description,setDescription] = useState("");
  const [capacity,setCapacity] = useState(8);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/tournaments",{cache:"no-store"});
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat turnamen.");
    setItems(json.data ?? []);
  },[]);

  useEffect(()=>{
    refresh().catch((err:unknown)=>setError(err instanceof Error?err.message:"Terjadi kesalahan."))
      .finally(()=>setLoading(false));
  },[refresh]);

  const createTournament = async (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/tournaments",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({name,game_key:game,description,max_players:capacity})
      });
      const json=await response.json();
      if(!response.ok) throw new Error(json.message || json.error || "Turnamen gagal dibuat.");
      router.push(`/tournaments/${json.data.id}`);
    } catch(err) {
      setError(err instanceof Error?err.message:"Terjadi kesalahan.");
    } finally { setBusy(false); }
  };

  const join = async (id:string) => {
    setBusy(true);setError("");
    try {
      const response=await fetch(`/api/tournaments/${id}/membership`,{method:"POST"});
      const json=await response.json();
      if(!response.ok) throw new Error(json.message || json.error || "Pendaftaran gagal.");
      await refresh();
    } catch(err) { setError(err instanceof Error?err.message:"Terjadi kesalahan."); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">NEXUS TOURNAMENTS</span>
        </header>
        <section className="brutal-card bg-[#171717] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">PLAY · COMPETE · CONNECT</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Turnamen</h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-300">Buat kompetisi komunitas untuk UNO, Catur, Ludo, dan Ular Tangga. Pendaftaran dan bracket tersimpan di server.</p>
        </section>

        <form onSubmit={createTournament} className="brutal-card mt-6 grid gap-3 bg-white p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><h2 className="text-xl font-black">Buat turnamen baru</h2></div>
          <label className="grid gap-2 text-sm font-black">Nama turnamen
            <input value={name} onChange={event=>setName(event.target.value)} minLength={3} maxLength={80} required placeholder="Contoh: Nexus Weekend Cup" className="rounded-xl border-2 border-black px-3 py-3 font-semibold outline-none focus:ring-2 focus:ring-[#9747FF]"/>
          </label>
          <label className="grid gap-2 text-sm font-black">Game
            <select value={game} onChange={event=>setGame(event.target.value)} className="rounded-xl border-2 border-black px-3 py-3 font-semibold">
              <option value="uno">UNO</option><option value="chess">Catur</option><option value="ludo">Ludo</option><option value="snakes_ladders">Ular Tangga</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-black">Kapasitas peserta
            <select value={capacity} onChange={event=>setCapacity(Number(event.target.value))} className="rounded-xl border-2 border-black px-3 py-3 font-semibold">
              {[2,4,8,16,32,64].map(size=><option key={size} value={size}>{size} peserta</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-black">Deskripsi
            <input value={description} onChange={event=>setDescription(event.target.value)} maxLength={500} placeholder="Aturan dan keterangan turnamen" className="rounded-xl border-2 border-black px-3 py-3 font-semibold"/>
          </label>
          <div className="sm:col-span-2"><button disabled={busy} className="rounded-xl border-2 border-black bg-[#B8F34A] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">{busy?"Membuat...":"Buat Turnamen"}</button></div>
        </form>

        {error&&<p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <div className="mt-8 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">Jelajahi turnamen</h2>
          <button onClick={()=>refresh().catch(err=>setError(err.message))} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Refresh</button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item=>(
            <article key={item.id} className="brutal-card bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-12 place-items-center rounded-xl border-2 border-black bg-[#FFE14A] text-2xl">🏆</span>
                <span className={`rounded-lg border-2 border-black px-2 py-1 text-[10px] font-black ${item.status==="open"?"bg-[#B8F34A]":"bg-zinc-200"}`}>{item.status.toUpperCase().replace("_"," ")}</span>
              </div>
              <h3 className="mt-4 text-xl font-black">{item.name}</h3>
              <p className="mt-1 text-xs font-bold text-[#9747FF]">{gameNames[item.game_key]??item.game_key.toUpperCase()}</p>
              <p className="mt-2 min-h-10 text-sm text-zinc-600">{item.description||"Turnamen komunitas NEXUS CHAT."}</p>
              <div className="mt-4 flex items-center justify-between text-xs font-bold">
                <span>{item.registered_count}/{item.max_players} peserta</span>
                <span>{item.joined?"Terdaftar":"Terbuka"}</span>
              </div>
              <div className="mt-4 flex gap-2">
                <Link href={`/tournaments/${item.id}`} className="flex-1 rounded-xl border-2 border-black bg-[#397BFF] px-3 py-3 text-center text-xs font-black text-white">Buka Bracket</Link>
                {!item.joined&&item.status==="open"&&item.registered_count<item.max_players&&
                  <button disabled={busy} onClick={()=>join(item.id)} className="rounded-xl border-2 border-black bg-[#B8F34A] px-3 py-3 text-xs font-black disabled:opacity-50">Daftar</button>}
              </div>
            </article>
          ))}
          {!items.length&&!loading&&<p className="text-sm font-semibold">Belum ada turnamen publik. Buat turnamen pertama.</p>}
          {loading&&<p className="text-sm font-semibold">Memuat turnamen...</p>}
        </div>
      </div>
    </main>
  );
}
