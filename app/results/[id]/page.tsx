import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

function formatDuration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.floor((milliseconds % 60_000) / 1_000);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const game = await prisma.game.findUnique({
    where: { id },
    include: { bottles: { orderBy: { slotNumber: "asc" } } },
  });

  if (!game) notFound();

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 px-5 py-10 text-white sm:px-8">
      <div className="pointer-events-none absolute -left-32 top-12 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <div className="text-sm font-bold uppercase tracking-[0.25em] text-sky-300">
            Bottle Match
          </div>
          <Link href="/history" className="text-sm font-semibold text-slate-300 hover:text-white">
            Game history
          </Link>
        </header>

        <section className="mt-16 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-white/15 bg-white/10 text-3xl shadow-lg shadow-sky-950/30">
            ★
          </div>
          <p className="mt-6 text-sm font-bold uppercase tracking-[0.3em] text-emerald-300">
            Round complete
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">
            {game.name || "Great matching!"}
          </h1>
          <p className="mt-4 text-slate-300">
            {game.bottleCount} bottles <span className="px-2 text-slate-500">·</span>
            Completed {game.completedAt.toLocaleString()}
          </p>
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <article className="rounded-3xl border border-emerald-300/20 bg-emerald-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
              Matches
            </p>
            <p className="mt-4 text-5xl font-black text-white">
              {game.correctCount}
              <span className="ml-2 text-2xl font-semibold text-emerald-100/60">
                / {game.bottleCount}
              </span>
            </p>
            <p className="mt-2 text-sm text-emerald-100/70">bottles matched</p>
          </article>

          <article className="rounded-3xl border border-rose-300/20 bg-rose-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-200">
              Mistakes
            </p>
            <p className="mt-4 text-5xl font-black text-white">{game.mistakeCount}</p>
            <p className="mt-2 text-sm text-rose-100/70">mismatch streaks</p>
          </article>

          <article className="rounded-3xl border border-sky-300/20 bg-sky-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-200">
              Time
            </p>
            <p className="mt-4 text-5xl font-black tabular-nums text-white">
              {formatDuration(game.elapsedMs)}
            </p>
            <p className="mt-2 text-sm text-sky-100/70">minutes : seconds</p>
          </article>
        </section>

        <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Bottle colors</h2>
              <p className="mt-1 text-sm text-slate-400">Final detected colors for this round</p>
            </div>
            <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
              Completed
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {game.bottles.map((bottle) => (
              <div key={bottle.id} className="flex items-center gap-3 rounded-xl bg-black/20 p-3">
                <span
                  className="h-8 w-8 shrink-0 rounded-lg border border-white/20"
                  style={{ backgroundColor: bottle.targetColor }}
                  title={bottle.targetColor}
                />
                <span className="text-sm font-semibold text-slate-200">
                  Bottle {bottle.slotNumber}
                </span>
              </div>
            ))}
          </div>
        </section>

        <nav className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/game"
            className="rounded-xl bg-sky-400 px-6 py-3 font-bold text-slate-950 transition hover:bg-sky-300"
          >
            Start another round
          </Link>
          <Link
            href="/history"
            className="rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-bold text-white transition hover:bg-white/10"
          >
            View all results
          </Link>
        </nav>
      </div>
    </main>
  );
}
