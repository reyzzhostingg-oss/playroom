"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Profile = { id:string; username:string|null; display_name:string|null; avatar_url:string|null } | null;
type Tournament = { id:string;name:string;game_key:string;description:string;max_players:number;status:string;created_by:string;created_at:string };
type Registration = { user_id:string;joined_at:string;profile:Profile };
type Match = { id:string;round_number:number;match_number:number;player1_id:string|null;player2_id:string|null;winner_id:string|null;status:string;player1:Profile;player2:Profile;winner:Profile };

const names:Record<string,string>={uno:"UNO",chess:"Catur",ludo:"Ludo",snakes_ladders:"Ular Tangga"};
const display=(profile:Profile,id:string|null)=>profile?.display_name||profile?.username||(id?id.slice(0,8):"Belum ditentukan");

export default function TournamentDetailPage(){
  const params=useParams<{id:string}>();
  const id=params.id;
  const [tournament,setTournament]=useState<Tournament|null>(null);
  const [registrations,setRegistrations]=useState<Registration[]>([]);
  const [matches,setMatches]=useState<Match[]>([]);
  const [currentUserId,setCurrentUserId]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const refresh=useCallback(async()=>{
    const response=await fetch(`/api/tournaments/${id}`,{cache:"no-store"});
    const json=await response.json();
    if(!response.ok)throw new Error(json.message||json.error||"Turnamen tidak ditemukan.");
    setTournament(json.data.tournament);
    setRegistrations(json.data.registrations??[]);
    setMatches(json.data.matches??[]);
    setCurrentUserId(json.data.current_user_id??"");
  },[id]);

  useEffect(()=>{
    refresh().catch((err:unknown)=>setError(err instanceof Error?err.message:"Gagal memuat turnamen."))
      .finally(()=>setLoading(false));
  },[refresh]);

  const runAction=async(url:string,method:string,body?:Record<string,unknown>)=>{
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch(url,{method,headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
      const json=await response.json();
      if(!response.ok)throw new Error(json.message||json.error||"Aksi turnamen gagal.");
      setNotice("Perubahan turnamen berhasil disimpan.");
      await refresh();
    }catch(err){setError(err instanceof Error?err.message:"Terjadi kesalahan.");}
    finally{setBusy(false);}
  };

  if(loading)return <main className="grid min-h-screen place-items-center font-bold">Memuat bracket...</main>;
  if(!tournament)return <main className="p-8"><p>{error||"Turnamen tidak ditemukan."}</p><Link href="/tournaments" className="underline">Kembali</Link></main>;

  const isHost=tournament.created_by===currentUserId;
  const isJoined=registrations.some(reg=>reg.user_id===currentUserId);
  const rounds=[...new Set(matches.map(match=>match.round_number))].sort((a,b)=>a-b);
  const isOpen=tournament.status==="open";
  const canJoin=isOpen&&!isJoined&&registrations.length<tournament.max_players;
  const canStart=isHost&&isOpen&&registrations.length>=2;

  return(
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/tournaments" className="font-black">← Turnamen</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">NEXUS BRACKET</span>
        </header>
        <section className="brutal-card bg-[#FFE14A] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-black tracking-[.2em]">NEXUS TOURNAMENT</p>
              <h1 className="mt-2 text-4xl font-black">{tournament.name}</h1>
              <p className="mt-2 text-sm font-bold">{names[tournament.game_key]??tournament.game_key} · {tournament.status.toUpperCase().replace("_"," ")}</p>
              <p className="mt-2 max-w-2xl text-sm">{tournament.description||"Turnamen komunitas NEXUS CHAT."}</p>
            </div>
            <div className="rounded-xl border-2 border-black bg-white px-4 py-3 text-center">
              <p className="text-[10px] font-black tracking-widest">PESERTA</p>
              <p className="text-3xl font-black tabular-nums">{registrations.length}<span className="text-base">/{tournament.max_players}</span></p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {canJoin&&<button disabled={busy} onClick={()=>runAction(`/api/tournaments/${id}/membership`,"POST")} className="rounded-xl border-2 border-black bg-[#B8F34A] px-5 py-3 text-sm font-black disabled:opacity-50">Daftar Turnamen</button>}
            {isJoined&&isOpen&&!isHost&&<button disabled={busy} onClick={()=>runAction(`/api/tournaments/${id}/membership`,"DELETE")} className="rounded-xl border-2 border-black bg-white px-5 py-3 text-sm font-black disabled:opacity-50">Batalkan Pendaftaran</button>}
            {canStart&&<button disabled={busy} onClick={()=>runAction(`/api/tournaments/${id}/start`,"POST")} className="rounded-xl border-2 border-black bg-[#9747FF] px-5 py-3 text-sm font-black text-white disabled:opacity-50">Mulai Bracket</button>}
          </div>
          {isHost&&isOpen&&registrations.length<2&&<p className="mt-3 text-xs font-bold">Minimal dua peserta terdaftar untuk memulai.</p>}
          {isHost&&isOpen&&registrations.length>=2&&<p className="mt-3 text-xs font-bold">Peserta yang tidak mendapat lawan pada ronde pertama akan mendapat bye otomatis.</p>}
        </section>

        {error&&<p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        {notice&&<p role="status" className="mt-5 rounded-xl border-2 border-black bg-lime-100 p-3 text-sm font-bold">{notice}</p>}

        <section className="mt-7">
          <h2 className="text-2xl font-black">Peserta terdaftar</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {registrations.map((reg,index)=>(
              <div key={reg.user_id} className="brutal-card flex items-center gap-3 bg-white p-3">
                <span className="grid size-9 place-items-center rounded-lg border-2 border-black bg-[#B8F34A] text-sm font-black">{index+1}</span>
                <div className="min-w-0"><p className="truncate text-sm font-black">{display(reg.profile,reg.user_id)}</p><p className="text-[10px] text-zinc-500">{reg.user_id===tournament.created_by?"HOST":"PESERTA"}</p></div>
              </div>
            ))}
            {!registrations.length&&<p className="text-sm text-zinc-600">Belum ada peserta.</p>}
          </div>
        </section>

        {tournament.status!=="open"&&(
          <section className="mt-8">
            <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-black">Bracket</h2><span className="text-xs font-bold">{rounds.length} ronde</span></div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {rounds.map(round=>(
                <section key={round} className="brutal-card bg-white p-4 sm:p-5">
                  <h3 className="text-lg font-black">Ronde {round}</h3>
                  <div className="mt-3 space-y-3">
                    {matches.filter(match=>match.round_number===round).map(match=>(
                      <article key={match.id} className="rounded-xl border-2 border-black bg-[#f7f7f4] p-3">
                        <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-black">MATCH {match.match_number}</span><span className="text-[10px] font-black">{match.status.toUpperCase()}</span></div>
                        {[{id:match.player1_id,profile:match.player1},{id:match.player2_id,profile:match.player2}].map((player,index)=>(
                          <div key={index} className={`flex items-center justify-between rounded-lg border-2 p-2 text-sm ${match.winner_id===player.id?"border-black bg-[#B8F34A] font-black":"border-black/20 bg-white"}`}>
                            <span>{display(player.profile,player.id)}</span>
                            {match.winner_id===player.id&&<span className="text-[10px] font-black">WINNER</span>}
                            {!player.id&&<span className="text-[10px] text-zinc-400">BYE</span>}
                          </div>
                        ))}
                        {isHost&&match.status==="pending"&&match.player1_id&&match.player2_id&&(
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button disabled={busy} onClick={()=>runAction(`/api/tournaments/${id}/matches/${match.id}/result`,"PATCH",{winner_id:match.player1_id!})} className="rounded-lg border-2 border-black bg-[#FFE14A] px-2 py-2 text-[10px] font-black disabled:opacity-40">Pilih P1 Menang</button>
                            <button disabled={busy} onClick={()=>runAction(`/api/tournaments/${id}/matches/${match.id}/result`,"PATCH",{winner_id:match.player2_id!})} className="rounded-lg border-2 border-black bg-[#397BFF] px-2 py-2 text-[10px] font-black text-white disabled:opacity-40">Pilih P2 Menang</button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            {tournament.status==="completed"&&<div className="brutal-card mt-5 bg-[#B8F34A] p-5 text-center"><p className="text-xs font-black tracking-widest">JUARA TURNAMEN</p><h3 className="mt-1 text-3xl font-black">{display(matches[matches.length-1]?.winner,matches[matches.length-1]?.winner_id??null)}</h3></div>}
          </section>
        )}
      </div>
    </main>
  );
}
