"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Community = {
  id: string; name: string; slug: string; description: string;
  created_by: string; created_at: string; membership: { role: string; joined_at: string } | null;
};
type Post = {
  id: string; author_id: string; body: string; created_at: string;
  author: { username: string; display_name: string; avatar_url: string | null } | null;
};

export default function CommunityDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/communities?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Komunitas tidak ditemukan.");
    setCommunity(json.data);
    const postResponse = await fetch(`/api/communities/${json.data.id}/posts`, { cache: "no-store" });
    const postJson = await postResponse.json();
    if (!postResponse.ok) throw new Error(postJson.message || "Gagal memuat postingan.");
    setPosts(postJson.data ?? []);
  }, [slug]);

  useEffect(() => {
    refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const joinOrLeave = async () => {
    if (!community) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/communities/${community.id}/membership`, {
        method: community.membership?.role === "member" ? "DELETE" : "POST"
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Gagal memperbarui keanggotaan.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  };

  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!community) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/communities/${community.id}/posts`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Gagal mengirim postingan.");
      setBody("");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  };

  if (loading) return <main className="grid min-h-screen place-items-center font-bold">Memuat komunitas...</main>;
  if (!community) return <main className="p-8"><p>{error || "Komunitas tidak ditemukan."}</p><Link href="/communities" className="underline">Kembali</Link></main>;

  const isMember = Boolean(community.membership);
  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/communities" className="font-black">← Komunitas</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">COMMUNITY FEED</span>
        </header>
        <section className="brutal-card bg-[#9747FF] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">PUBLIC COMMUNITY</p>
          <h1 className="mt-2 text-4xl font-black">{community.name}</h1>
          <p className="mt-2 text-sm">{community.description || "Selamat datang di komunitas ini."}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="rounded-lg border-2 border-white px-3 py-2 text-xs font-black">{community.membership?.role?.toUpperCase() ?? "PENGUNJUNG"}</span>
            {community.membership?.role !== "owner" && (
              <button onClick={joinOrLeave} disabled={busy} className="rounded-xl border-2 border-black bg-[#FFE14A] px-4 py-3 text-xs font-black text-black disabled:opacity-50">
                {busy ? "Memproses..." : isMember ? "Keluar Komunitas" : "Gabung Komunitas"}
              </button>
            )}
          </div>
        </section>

        {isMember && (
          <form onSubmit={publish} className="brutal-card mt-6 bg-white p-5">
            <label className="grid gap-2 text-sm font-black">Buat postingan
              <textarea value={body} onChange={event => setBody(event.target.value)} maxLength={2000} required rows={3} placeholder="Bagikan sesuatu ke komunitas..." className="resize-y rounded-xl border-2 border-black p-3 font-medium outline-none focus:ring-2 focus:ring-[#9747FF]" />
            </label>
            <button disabled={busy || !body.trim()} className="mt-3 rounded-xl border-2 border-black bg-[#B8F34A] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">{busy ? "Mengirim..." : "Kirim Postingan"}</button>
          </form>
        )}

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <div className="mt-7 flex items-center justify-between">
          <h2 className="text-2xl font-black">Postingan</h2>
          <button onClick={() => refresh().catch(err => setError(err.message))} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Refresh Feed</button>
        </div>
        <div className="mt-4 grid gap-4">
          {posts.map(post => (
            <article key={post.id} className="brutal-card bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center overflow-hidden rounded-full border-2 border-black bg-[#FFE14A] font-black">
                  {post.author?.avatar_url ? <img src={post.author.avatar_url} alt="" className="size-full object-cover" /> : (post.author?.display_name || post.author?.username || "N").slice(0,1).toUpperCase()}
                </div>
                <div><p className="text-sm font-black">{post.author?.display_name || post.author?.username || "Anggota"}</p><p className="text-[11px] text-zinc-500">@{post.author?.username || "member"} · {new Date(post.created_at).toLocaleString("id-ID")}</p></div>
              </div>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6">{post.body}</p>
            </article>
          ))}
          {!posts.length && <div className="brutal-card bg-white p-6 text-sm text-zinc-500">Belum ada postingan. Jadilah yang pertama berbagi.</div>}
        </div>
      </div>
    </main>
  );
}
