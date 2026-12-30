"use client";
import { useCallback,useEffect,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
type Profile={id:string;username:string;display_name:string;avatar_url:string|null;bio:string};
type FriendRequest={id:string;sender_id:string;receiver_id:string;status:string;created_at:string;direction:"incoming"|"outgoing";other_profile:Profile|null};
export default function FriendsPage(){
 const router = useRouter();
 const [opening,setOpening] = useState("");
 const [friends,setFriends]=useState<Profile[]>([]);const [requests,setRequests]=useState<FriendRequest[]>([]);const [username,setUsername]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [error,setError]=useState("");
 const refresh=useCallback(async()=>{const res=await fetch("/api/friends",{cache:"no-store"});const json=await res.json();if(!res.ok)throw new Error(json.message||json.error||"Gagal memuat teman.");setFriends(json.friends||[]);setRequests(json.requests||[]);},[]);
 useEffect(()=>{refresh().catch(e=>setError(e.message));},[refresh]);
 async function startChat(friendId:string){
  setOpening(friendId);setError("");
  try{
   const res=await fetch("/api/chats/direct",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({user_id:friendId})});
   const json=await res.json();
   if(!res.ok)throw new Error(json.message||json.error||"Chat tidak dapat dibuat.");
   router.push(`/chat?conversation_id=${json.data.conversation_id}`);
  }catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}
  finally{setOpening("");}
 }
 async function addFriend(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const res=await fetch("/api/friends",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username})});const json=await res.json();if(!res.ok)throw new Error(json.message||json.error||"Permintaan gagal.");setNotice("Permintaan pertemanan terkirim.");setUsername("");await refresh();}catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}finally{setBusy(false);}}
 async function decide(id:string,status:"accepted"|"declined"){setBusy(true);setError("");try{const res=await fetch("/api/friends",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({request_id:id,status})});const json=await res.json();if(!res.ok)throw new Error(json.message||json.error||"Tidak dapat memperbarui permintaan.");await refresh();}catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}finally{setBusy(false);}}
 const incoming=requests.filter(r=>r.direction==="incoming"&&r.status==="pending");const outgoing=requests.filter(r=>r.direction==="outgoing"&&r.status==="pending");
 return <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8"><div className="mx-auto max-w-5xl"><header className="mb-7 flex items-center justify-between"><Link href="/dashboard" className="font-black">← NEXUS CHAT</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">YOUR PEOPLE</span></header>
 <div className="brutal-card bg-[#FFE14A] p-6"><h1 className="text-3xl font-black">Friends & Community</h1><p className="mt-2 text-sm">Cari teman menggunakan username Nexus.</p><form onSubmit={addFriend} className="mt-5 flex flex-col gap-2 sm:flex-row"><input className="field flex-1" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Masukkan username..." minLength={3} maxLength={24} required/><button className="brutal-button bg-[#9747FF] text-white" disabled={busy}>Tambah teman ↗</button></form></div>
 {notice&&<p role="status" className="mt-4 rounded-xl border-2 border-black bg-lime-100 p-3 text-sm font-bold">{notice}</p>}{error&&<p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
 <div className="mt-7 grid gap-5 md:grid-cols-2"><section className="brutal-card bg-white p-5"><h2 className="text-xl font-black">Teman ({friends.length})</h2><div className="mt-4 space-y-3">{friends.map(friend=><div key={friend.id} className="flex items-center justify-between gap-3 rounded-xl border-2 border-black p-3"><div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-black bg-[#B8F34A] font-black">{(friend.display_name||friend.username).slice(0,1).toUpperCase()}</div><div className="min-w-0"><p className="truncate font-extrabold">{friend.display_name||friend.username}</p><p className="text-xs text-zinc-500">@{friend.username}</p></div></div><button disabled={Boolean(opening)} onClick={()=>startChat(friend.id)} className="shrink-0 rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-xs font-black disabled:opacity-40">{opening===friend.id?"Membuka...":"Chat"}</button></div>)}{!friends.length&&<p className="text-sm text-zinc-500">Belum ada teman yang terhubung.</p>}</div></section>
 <section className="brutal-card bg-white p-5"><h2 className="text-xl font-black">Permintaan masuk ({incoming.length})</h2><div className="mt-4 space-y-3">{incoming.map(req=><div key={req.id} className="rounded-xl border-2 border-black p-3"><p className="text-sm font-bold">{req.other_profile?.display_name||req.other_profile?.username||"Pengguna Nexus"}</p><p className="text-xs text-zinc-500">@{req.other_profile?.username||"unknown"}</p><p className="mt-1 text-xs text-zinc-500">{new Date(req.created_at).toLocaleString("id-ID")}</p><div className="mt-3 flex gap-2"><button className="brutal-button bg-[#B8F34A] px-3 py-2 text-xs" disabled={busy} onClick={()=>decide(req.id,"accepted")}>Terima</button><button className="brutal-button bg-white px-3 py-2 text-xs" disabled={busy} onClick={()=>decide(req.id,"declined")}>Tolak</button></div></div>)}{!incoming.length&&<p className="text-sm text-zinc-500">Tidak ada permintaan baru.</p>}</div>
 <h3 className="mt-6 border-t-2 border-black pt-4 text-sm font-black">Permintaan terkirim ({outgoing.length})</h3><p className="mt-2 text-xs text-zinc-500">Permintaan menunggu konfirmasi teman.</p></section></div></div></main>;
}
