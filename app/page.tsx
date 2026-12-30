import Link from "next/link";
const games = [
  { name:"UNO", detail:"Kartu, strategi, dan momen reverse.", color:"bg-[#FF5CA8]", icon:"🃏" },
  { name:"CHESS", detail:"Duel strategi satu lawan satu.", color:"bg-[#FFE14A]", icon:"♟" },
  { name:"LUDO", detail:"Ajak hingga empat teman bermain.", color:"bg-[#397BFF] text-white", icon:"🎲" },
  { name:"SNAKES & LADDERS", detail:"Naik tangga, hindari ular.", color:"bg-[#B8F34A]", icon:"🐍" }
];
export default function HomePage() {
  return <main className="min-h-screen overflow-hidden">
    <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6">
      <Link href="/" className="flex items-center gap-3 text-xl font-black tracking-tight"><span className="grid size-10 place-items-center rounded-xl border-2 border-black bg-[#9747FF] text-white shadow-[3px_3px_0_#171717]">N</span>NEXUS CHAT<span className="text-[#9747FF]">.</span></Link>
      <nav className="flex items-center gap-3"><Link href="/login" className="rounded-xl px-4 py-2 text-sm font-extrabold">Masuk</Link><Link href="/register" className="brutal-button bg-[#FFE14A] text-sm">Gabung Nexus ↗</Link></nav>
    </header>
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 md:grid-cols-2 md:pt-20">
      <div>
        <div className="mb-5 inline-flex rounded-full border-2 border-black bg-[#B8F34A] px-4 py-2 text-xs font-black tracking-widest">YOUR PEOPLE. YOUR PLAYGROUND.</div>
        <h1 className="max-w-3xl text-5xl leading-[.98] font-black tracking-[-.06em] sm:text-7xl">Ngobrol lebih dekat. <span className="text-[#9747FF]">Main lebih seru.</span></h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-600">Satu tempat untuk chat, membangun komunitas, bermain bersama, dan merayakan setiap pencapaian.</p>
        <div className="mt-8 flex flex-wrap gap-4"><Link href="/register" className="brutal-button bg-[#FF5CA8]">Mulai sekarang ↗</Link><a href="#arcade" className="brutal-button bg-white">Jelajahi fitur ↓</a></div>
      </div>
      <div className="relative grid grid-cols-2 gap-4">
        <div className="brutal-card rotate-[-3deg] bg-[#FFE14A] p-6"><span className="text-5xl">💬</span><p className="mt-8 text-2xl font-black">CHAT<br/>TOGETHER.</p></div>
        <div className="brutal-card translate-y-8 rotate-[3deg] bg-[#397BFF] p-6 text-white"><span className="text-5xl">🎮</span><p className="mt-8 text-2xl font-black">PLAY<br/>TOGETHER.</p></div>
        <div className="brutal-card rotate-[2deg] bg-[#B8F34A] p-6"><span className="text-5xl">🏆</span><p className="mt-8 text-2xl font-black">LEVEL<br/>UP.</p></div>
        <div className="brutal-card translate-y-8 rotate-[-2deg] bg-[#FF5CA8] p-6"><span className="text-5xl">🌐</span><p className="mt-8 text-2xl font-black">FIND<br/>YOUR CREW.</p></div>
      </div>
    </section>
    <section id="arcade" className="mx-auto max-w-7xl px-5 pb-24">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black tracking-[.25em] text-[#9747FF]">NEXUS ARCADE</p><h2 className="mt-2 text-4xl font-black tracking-tight">Pilih permainanmu.</h2></div><p className="max-w-md text-sm text-zinc-600">Empat game inti menjadi bagian dari roadmap produk. Multiplayer akan diaktifkan bertahap dan diuji.</p></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{games.map(game => <article key={game.name} className={`brutal-card ${game.color} p-5`}><div className="text-4xl">{game.icon}</div><h3 className="mt-8 text-xl font-black">{game.name}</h3><p className="mt-2 text-sm opacity-75">{game.detail}</p></article>)}</div>
    </section>
    <footer className="border-t-2 border-black bg-[#171717] px-5 py-8 text-center text-sm font-semibold text-white">NEXUS CHAT · Connect. Play. Belong.</footer>
  </main>;
}
