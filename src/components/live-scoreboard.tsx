"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  liveGameSnapshotSchema,
  type LiveGameSnapshot,
} from "@/features/game/live-snapshot";

function formatDuration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.floor((milliseconds % 60_000) / 1_000);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export default function LiveScoreboard({ sessionId }: { sessionId: string }) {
  const [snapshot, setSnapshot] = useState<LiveGameSnapshot | null>(null);
  const [readError, setReadError] = useState("");

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    const refresh = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        const response = await fetch(
          `/api/live-games/${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        if (response.status === 404) {
          if (active) {
            setReadError(
              "The game server has not received this round yet. Keep the host game open and make sure both devices use the same server address.",
            );
          }
          return;
        }
        if (!response.ok) {
          throw new Error(`Could not load live results (${response.status}).`);
        }

        const parsed = liveGameSnapshotSchema.safeParse(await response.json());
        if (!parsed.success || parsed.data.sessionId !== sessionId) {
          throw new Error("The server returned invalid live results.");
        }
        if (active) {
          setSnapshot(parsed.data);
          setReadError("");
        }
      } catch (error: unknown) {
        if (active) {
          setReadError(
            error instanceof Error
              ? error.message
              : "Live results could not be loaded from the game server.",
          );
        }
      } finally {
        requestInFlight = false;
      }
    };

    void refresh();
    const interval = window.setInterval(() => {
      void refresh();
    }, 1_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [sessionId]);

  const statusLabel = snapshot?.status ?? "WAITING";

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 px-5 py-10 text-white sm:px-8">
      <div className="pointer-events-none absolute -left-32 top-12 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <div className="text-sm font-bold uppercase tracking-[0.25em] text-sky-300">
            Bottle Match
          </div>
          <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
            <span className={`h-2 w-2 rounded-full ${statusLabel === "PLAYING" ? "animate-pulse bg-emerald-400" : "bg-slate-400"}`} />
            {statusLabel === "PLAYING" ? "Live" : statusLabel}
          </span>
        </header>

        <section className="mt-16 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-sky-300">
            Live scoreboard
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">
            {snapshot?.roundName || (snapshot ? "Bottle Match" : "Waiting for game")}
          </h1>
          <p className="mt-4 text-slate-300">
            {snapshot
              ? `${snapshot.bottleCount} bottles`
              : "Waiting for the host to publish this round."}
          </p>
          {readError && <p className="mt-4 text-sm font-semibold text-rose-300">{readError}</p>}
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <article className="rounded-3xl border border-emerald-300/20 bg-emerald-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
              Matches
            </p>
            <p className="mt-4 text-5xl font-black text-white">
              {snapshot?.matches ?? "—"}
              <span className="ml-2 text-2xl font-semibold text-emerald-100/60">
                / {snapshot?.bottleCount ?? "—"}
              </span>
            </p>
          </article>

          <article className="rounded-3xl border border-rose-300/20 bg-rose-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-200">
              Mistakes
            </p>
            <p className="mt-4 text-5xl font-black text-white">
              {snapshot?.mistakes ?? "—"}
            </p>
          </article>

          <article className="rounded-3xl border border-sky-300/20 bg-sky-300/10 p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-200">
              Time
            </p>
            <p className="mt-4 text-5xl font-black tabular-nums text-white">
              {snapshot ? formatDuration(snapshot.elapsedMs) : "—:—"}
            </p>
          </article>
        </section>

        {snapshot?.status === "COMPLETED" && (
          <div className="mt-8 text-center">
            <Link
              href="/history"
              className="rounded-xl bg-sky-400 px-6 py-3 font-bold text-slate-950 transition hover:bg-sky-300"
            >
              View saved results
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
