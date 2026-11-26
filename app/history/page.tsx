import { prisma } from "@/lib/prisma";
import { connection } from "next/server";

export default async function HistoryPage() {
  await connection();
  const games = await prisma.game.findMany({
    include: { bottles: true },
    orderBy: { completedAt: "desc" },
  });

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-sky-600">Bottle Match</p>
          <h1 className="mt-1 text-3xl font-bold">Saved rounds</h1>
        </div>
        <a href="/game" className="rounded-lg bg-sky-600 px-4 py-3 font-bold text-white">New round</a>
      </div>
      {games.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-bold">No completed rounds yet</h2>
          <p className="mt-2 text-slate-500">Finish a game to save it here.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4">
          {games.map((game) => (
            <article key={game.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">{game.name || `Round with ${game.bottleCount} bottles`}</h2>
                  <p className="mt-1 text-sm text-slate-500">{game.completedAt.toLocaleString()}</p>
                </div>
                <div className="rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-700">{game.status}</div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs font-bold text-slate-500">CORRECT</div><div className="mt-1 text-xl font-bold">{game.correctCount}/{game.bottleCount}</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs font-bold text-slate-500">MISTAKES</div><div className="mt-1 text-xl font-bold">{game.mistakeCount}</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs font-bold text-slate-500">TIME</div><div className="mt-1 text-xl font-bold">{`${Math.floor(game.elapsedMs / 60000).toString().padStart(2, "0")}:${Math.floor((game.elapsedMs % 60000) / 1000).toString().padStart(2, "0")}`}</div></div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
