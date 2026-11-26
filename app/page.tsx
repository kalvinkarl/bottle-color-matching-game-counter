import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-6 text-center">
      <div className="rounded-full bg-sky-100 px-4 py-2 text-sm font-semibold text-sky-800">
        Classroom color challenge
      </div>
      <h1 className="mt-6 max-w-3xl text-5xl font-bold tracking-tight text-slate-950 sm:text-7xl">
        Match every bottle. Beat the clock.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-slate-600">
        Set up the camera, calibrate bottle colors, and race to place every
        bottle in its matching target square.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-4">
        <Link
          href="/game"
          className="rounded-xl bg-sky-600 px-7 py-4 font-bold text-white shadow-lg shadow-sky-200 transition hover:bg-sky-700"
        >
          Start a game
        </Link>
        <Link
          href="/history"
          className="rounded-xl border border-slate-300 bg-white px-7 py-4 font-bold text-slate-800 transition hover:border-slate-400"
        >
          View history
        </Link>
      </div>
    </main>
  );
}
