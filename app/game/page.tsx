"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rgbToHex } from "@/features/color-detection/color-sampler";
import { colorDistance } from "@/features/color-detection/color-distance";
import {
  findNewMismatches,
  isMatch,
} from "@/features/game/match-evaluator";
import {
  type LiveGameSnapshot,
} from "@/features/game/live-snapshot";

const PALETTE = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#a855f7",
  "#64748b",
  "#f5f5f4",
];

export default function GamePage() {
  const router = useRouter();
  const [bottleCount, setBottleCount] = useState(10);
  const [roundName, setRoundName] = useState("");
  const [cameraStarted, setCameraStarted] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraLocked, setCameraLocked] = useState(false);
  const [cameraStabilizing, setCameraStabilizing] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState("16 / 9");
  const [tolerance, setTolerance] = useState(85);
  const [status, setStatus] = useState<"SETUP" | "READY" | "PLAYING" | "PAUSED" | "COMPLETED">("SETUP");
  const [targetColors, setTargetColors] = useState(PALETTE.slice(0, 10));
  const [topDetectedColors, setTopDetectedColors] = useState<string[]>(Array(10).fill(""));
  const [detectedColors, setDetectedColors] = useState<string[]>(Array(10).fill(""));
  const [mistakes, setMistakes] = useState<Record<number, number>>({});
  const [elapsedMs, setElapsedMs] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [liveSessionId, setLiveSessionId] = useState("");
  const [liveResultsError, setLiveResultsError] = useState("");
  const [liveResultsSyncing, setLiveResultsSyncing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef<number>(0);
  const completedAtRef = useRef<Date | null>(null);
  const pauseStartedRef = useRef<number>(0);
  const pausedMsRef = useRef(0);
  const stabilityRef = useRef<Record<number, number>>({});
  const savingRef = useRef(false);
  const autoCalibrationRef = useRef(false);
  const mismatchStateRef = useRef<Record<number, boolean>>({});
  const liveSnapshotRef = useRef<LiveGameSnapshot | null>(null);
  const gameCheckRef = useRef({
    topDetectedColors,
    detectedColors,
    tolerance,
  });

  useEffect(() => {
    gameCheckRef.current = {
      topDetectedColors,
      detectedColors,
      tolerance,
    };
  }, [topDetectedColors, detectedColors, tolerance]);

  async function lockCamera() {
    setCameraLocked(false);
    setCameraStabilizing(true);
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) {
      await track.applyConstraints({
        advanced: [
          { whiteBalanceMode: "manual" },
          { exposureMode: "manual" },
        ],
      } as unknown as MediaTrackConstraints).catch(() => undefined);
    }
    window.setTimeout(() => {
      setCameraStabilizing(false);
      setCameraLocked(true);
    }, 1800);
  }

  useEffect(() => {
    if (status !== "PLAYING") return;
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current - pausedMsRef.current);
    }, 250);
    return () => window.clearInterval(interval);
  }, [status]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!cameraStarted || !stream || !video || video.srcObject === stream) return;

    video.srcObject = stream;
    video.play().catch((error: unknown) => {
      setCameraError(
        error instanceof Error ? error.message : "Camera playback could not start.",
      );
    });
  }, [cameraStarted, status]);

  const roiForSlot = useCallback((slot: number, row: "top" | "bottom") => {
    return {
      x: (slot + 0.2) / bottleCount,
      y: row === "top" ? 0.05 : 0.55,
      width: 0.6 / bottleCount,
      height: 0.4,
    };
  }, [bottleCount]);

  async function startCamera() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        await track.applyConstraints({
          advanced: [
            { whiteBalanceMode: "manual" },
            { exposureMode: "manual" },
          ],
        } as unknown as MediaTrackConstraints).catch(() => undefined);
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraStarted(true);
      lockCamera();
    } catch (error) {
      setCameraError(
        error instanceof Error ? error.message : "Camera access is unavailable.",
      );
    }
  }

  const sampleColor = useCallback((slot: number, row: "top" | "bottom") => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return "";

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return "";

    const roi = roiForSlot(slot, row);
    const x = Math.floor(roi.x * canvas.width);
    const y = Math.floor(roi.y * canvas.height);
    const width = Math.max(1, Math.floor(roi.width * canvas.width));
    const height = Math.max(1, Math.floor(roi.height * canvas.height));
    const pixels = context.getImageData(x, y, width, height).data;
    const reds: number[] = [];
    const greens: number[] = [];
    const blues: number[] = [];

    for (let index = 0; index < pixels.length; index += 16) {
      reds.push(pixels[index]);
      greens.push(pixels[index + 1]);
      blues.push(pixels[index + 2]);
    }

    const median = (values: number[]) =>
      [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    const color = rgbToHex(median(reds), median(greens), median(blues));
    const brightness = Math.max(
      parseInt(color.slice(1, 3), 16),
      parseInt(color.slice(3, 5), 16),
      parseInt(color.slice(5, 7), 16),
    );
    return brightness < 30 ? "" : color;
  }, [roiForSlot]);

  useEffect(() => {
    if (!cameraStarted || !cameraLocked) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const interval = window.setInterval(() => {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context || video.readyState < 2) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const topColors =
        status === "PLAYING"
          ? Array.from({ length: bottleCount }, (_, slot) =>
              sampleColor(slot, "top"),
            )
          : Array(bottleCount).fill("");
      const sourceColors = Array.from({ length: bottleCount }, (_, slot) =>
        sampleColor(slot, "bottom"),
      );
      if (status === "PLAYING") setTopDetectedColors(topColors);
      setDetectedColors(sourceColors);
      if (!autoCalibrationRef.current && sourceColors.every(Boolean)) {
        setTargetColors(sourceColors);
        autoCalibrationRef.current = true;
      }
    }, status === "PLAYING" ? 1000 : 500);
    return () => window.clearInterval(interval);
  }, [cameraStarted, cameraLocked, bottleCount, status, sampleColor]);

  function calibrate(slot: number) {
    const detected = detectedColors[slot];
    if (!detected) return;
    setTargetColors((colors) => colors.map((color, index) => index === slot ? detected : color));
  }

  async function startRound() {
    const sessionId = window.crypto.randomUUID();
    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    const initialSnapshot: LiveGameSnapshot = {
      sessionId,
      roundName,
      bottleCount,
      matches: 0,
      mistakes: 0,
      elapsedMs: 0,
      status: "PLAYING",
      updatedAt: new Date().toISOString(),
    };
    liveSnapshotRef.current = initialSnapshot;
    setLiveSessionId(sessionId);
    setLiveResultsError("");
    setLiveResultsSyncing(true);
    pausedMsRef.current = 0;
    setElapsedMs(0);
    setTopDetectedColors(Array(bottleCount).fill(""));
    setMistakes({});
    savingRef.current = false;
    completedAtRef.current = null;
    setSaveError("");
    setSaveAttempt(0);
    mismatchStateRef.current = {};
    stabilityRef.current = {};
    try {
      const response = await fetch(`/api/live-games/${sessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initialSnapshot),
      });
      if (!response.ok) {
        throw new Error(`Could not start live results (${response.status}).`);
      }
      setStatus("PLAYING");
    } catch (error: unknown) {
      setLiveResultsError(
        error instanceof Error ? error.message : "Could not start live results.",
      );
    } finally {
      setLiveResultsSyncing(false);
    }
  }

  function togglePause() {
    if (status === "PLAYING") {
      pauseStartedRef.current = Date.now();
      setStatus("PAUSED");
    } else if (status === "PAUSED") {
      pausedMsRef.current += Date.now() - pauseStartedRef.current;
      setStatus("PLAYING");
    }
  }

  function resetRound() {
    setStatus("SETUP");
    setTopDetectedColors(Array(bottleCount).fill(""));
    setMistakes({});
    setElapsedMs(0);
    savingRef.current = false;
    mismatchStateRef.current = {};
  }

  const currentMatches = useMemo(
    () =>
      Array.from({ length: bottleCount }, (_, slot) =>
        isMatch(
          topDetectedColors[slot],
          detectedColors[slot],
          tolerance,
          colorDistance,
        ),
      ),
    [bottleCount, topDetectedColors, detectedColors, tolerance],
  );
  const correctCount = currentMatches.filter(Boolean).length;
  const mistakeCount = Object.values(mistakes).reduce((sum, count) => sum + count, 0);

  useEffect(() => {
    if (status !== "PLAYING") return;
    const interval = window.setInterval(() => {
      const { topDetectedColors, detectedColors, tolerance } = gameCheckRef.current;
      const result = findNewMismatches(
        topDetectedColors,
        detectedColors,
        mismatchStateRef.current,
        tolerance,
        colorDistance,
      );
      mismatchStateRef.current = result.nextMismatches;

      if (result.newMismatchSlots.length > 0) {
        setMistakes((current) => {
          const next = { ...current };
          for (const slot of result.newMismatchSlots) {
            next[slot] = (next[slot] ?? 0) + 1;
          }
          return next;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  useEffect(() => {
    if (status !== "PLAYING") return;
    for (let slot = 0; slot < bottleCount; slot += 1) {
      stabilityRef.current[slot] = currentMatches[slot]
        ? (stabilityRef.current[slot] ?? 0) + 1
        : 0;
    }
    if (
      bottleCount > 0 &&
      currentMatches.every(Boolean) &&
      Object.values(stabilityRef.current).slice(0, bottleCount).every((count) => count >= 2)
    ) {
      setStatus("COMPLETED");
      setElapsedMs(Date.now() - startedAtRef.current - pausedMsRef.current);
    }
  }, [currentMatches, bottleCount, status]);

  useEffect(() => {
    if (status !== "COMPLETED" || savingRef.current) return;
    savingRef.current = true;
    const completedAt = completedAtRef.current ?? new Date();
    completedAtRef.current = completedAt;
    const startedAt = new Date(startedAtRef.current);
    const bottleResults = Array.from({ length: bottleCount }, (_, slot) => ({
      slotNumber: slot + 1,
      targetColor: topDetectedColors[slot] || targetColors[slot],
      finalDetectedColor: detectedColors[slot] || null,
      isCorrect: true,
      mistakeCount: mistakes[slot] ?? 0,
    }));
    fetch("/api/games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: roundName || undefined,
        bottleCount,
        mistakeCount,
        elapsedMs,
        startedAt: startedAt.toISOString(),
        completedAt: completedAt.toISOString(),
        bottles: bottleResults,
      }),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Saving the round failed (${response.status}).`);
        }
        const result: unknown = await response.json();
        if (
          typeof result !== "object" ||
          result === null ||
          !("id" in result) ||
          typeof result.id !== "string"
        ) {
          throw new Error("The saved round did not return a valid result ID.");
        }
        router.push(`/results/${encodeURIComponent(result.id)}`);
      })
      .catch((error: unknown) => {
        savingRef.current = false;
        setSaveError(
          error instanceof Error ? error.message : "The round could not be saved.",
        );
      });
  }, [status, bottleCount, targetColors, topDetectedColors, detectedColors, mistakes, mistakeCount, elapsedMs, roundName, saveAttempt, router]);

  const formattedTime = `${Math.floor(elapsedMs / 60000)
    .toString()
    .padStart(2, "0")}:${Math.floor((elapsedMs % 60000) / 1000)
    .toString()
    .padStart(2, "0")}`;

  useEffect(() => {
    if (!liveSessionId) return;
    liveSnapshotRef.current = {
      sessionId: liveSessionId,
      roundName,
      bottleCount,
      matches: correctCount,
      mistakes: mistakeCount,
      elapsedMs,
      status:
        status === "PLAYING"
          ? "PLAYING"
          : status === "PAUSED"
            ? "PAUSED"
            : status === "COMPLETED"
              ? "COMPLETED"
              : "CANCELLED",
      updatedAt: new Date().toISOString(),
    };
  }, [
    liveSessionId,
    roundName,
    bottleCount,
    correctCount,
    mistakeCount,
    elapsedMs,
    status,
  ]);

  useEffect(() => {
    if (!liveSessionId) return;
    if (status === "SETUP") return;

    let requestInFlight = false;
    const publishSnapshot = async () => {
      const snapshot = liveSnapshotRef.current;
      if (!snapshot || requestInFlight) return;
      requestInFlight = true;
      try {
        const response = await fetch(`/api/live-games/${liveSessionId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(snapshot),
        });
        if (!response.ok) {
          throw new Error(`Live results sync failed (${response.status}).`);
        }
        setLiveResultsError("");
      } catch (error: unknown) {
        setLiveResultsError(
          error instanceof Error ? error.message : "Live results could not sync.",
        );
      } finally {
        requestInFlight = false;
      }
    };

    void publishSnapshot();
    if (status === "COMPLETED") return;
    const interval = window.setInterval(() => {
      void publishSnapshot();
    }, 1000);
    return () => window.clearInterval(interval);
  }, [liveSessionId, status]);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-sky-600">Bottle Match</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Game setup and play</h1>
        </div>
        <Link href="/" className="text-sm font-semibold text-slate-600 hover:text-slate-950">Exit</Link>
        {(status === "PLAYING" || status === "PAUSED") && liveSessionId && (
          <Link
            href={`/game/live/${liveSessionId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-700"
          >
            Live results
          </Link>
        )}
      </header>
      {liveResultsError && (
        <p className="mb-4 text-sm font-semibold text-red-600">{liveResultsError}</p>
      )}

      {status === "SETUP" ? (
        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative overflow-hidden rounded-xl bg-slate-950" style={{ aspectRatio: cameraAspectRatio }}>
              <video
                ref={videoRef}
                muted
                playsInline
                onLoadedMetadata={(event) => {
                  const { videoWidth, videoHeight } = event.currentTarget;
                  if (videoWidth && videoHeight) {
                    setCameraAspectRatio(`${videoWidth} / ${videoHeight}`);
                  }
                }}
                className="h-full w-full object-contain"
              />
              {!cameraStarted && (
                <div className="absolute inset-0 grid place-items-center text-center text-white">
                  <button onClick={startCamera} className="rounded-xl bg-sky-600 px-5 py-3 font-bold">
                    Start camera
                  </button>
                </div>
              )}
              {cameraStarted && (
                <>
                  <div className="pointer-events-none absolute inset-x-0 top-0 grid h-1/2 gap-0" style={{ gridTemplateColumns: `repeat(${bottleCount}, minmax(0, 1fr))` }}>
                    {Array.from({ length: bottleCount }, (_, slot) => (
                      <div key={`top-${slot}`} className="border-0 border-r border-white/60 bg-sky-500/10">
                        <span className="block pt-1 text-center text-[10px] font-bold text-white">Move {slot + 1}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 grid h-1/2 gap-0" style={{ gridTemplateColumns: `repeat(${bottleCount}, minmax(0, 1fr))` }}>
                    {Array.from({ length: bottleCount }, (_, slot) => (
                      <div key={`bottom-${slot}`} className="border-0 border-r border-white/80">
                        <span className="block pt-1 text-center text-[10px] font-bold text-white">Source {slot + 1}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-600">
                {cameraStabilizing
                  ? "Camera adjusting — hold the bottles still..."
                  : cameraLocked
                    ? "Camera locked and sampling"
                    : "Camera ready"}
              </p>
              {cameraStarted && (
                <button
                  type="button"
                  onClick={lockCamera}
                  disabled={cameraStabilizing}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-40"
                >
                  Re-lock camera
                </button>
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />
            {cameraError && <p className="mt-3 text-sm font-semibold text-red-600">{cameraError}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <label className="block text-sm font-bold text-slate-700">
              Round name
              <input value={roundName} onChange={(event) => setRoundName(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Optional team name" />
            </label>
            <label className="mt-5 block text-sm font-bold text-slate-700">
              Bottle count: {bottleCount}
              <input type="range" min={2} max={12} value={bottleCount} onChange={(event) => {
                const nextCount = Number(event.target.value);
                setBottleCount(nextCount);
                setTargetColors(PALETTE.slice(0, nextCount));
                setTopDetectedColors(Array(nextCount).fill(""));
                setDetectedColors(Array(nextCount).fill(""));
                autoCalibrationRef.current = false;
              }} className="mt-3 w-full" />
            </label>
            <label className="mt-5 block text-sm font-bold text-slate-700">
              Color tolerance: {tolerance}
              <input type="range" min={25} max={180} value={tolerance} onChange={(event) => setTolerance(Number(event.target.value))} className="mt-3 w-full" />
            </label>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {targetColors.map((color, slot) => (
                <div key={slot} className="rounded-lg border border-slate-200 p-2">
                  <div className="text-xs font-bold text-slate-600">Source bottle {slot + 1}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <input type="color" value={color} onChange={(event) => setTargetColors((colors) => colors.map((item, index) => index === slot ? event.target.value : item))} className="h-9 w-10 cursor-pointer rounded" />
                    <button onClick={() => calibrate(slot)} disabled={!detectedColors[slot]} className="flex-1 rounded-md bg-slate-100 px-2 py-2 text-xs font-bold disabled:opacity-40">Use Auto Detect</button>
                  </div>
                  <div className="mt-2 flex gap-1">
                    <div className="h-2 flex-1 rounded" title="Bottom source detected color" style={{ backgroundColor: detectedColors[slot] || "#e2e8f0" }} />
                  </div>
                </div>
              ))}
            </div>
            <button onClick={startRound} disabled={!cameraStarted || !cameraLocked || cameraStabilizing || !detectedColors.every(Boolean) || liveResultsSyncing} className="mt-6 w-full rounded-xl bg-sky-600 px-5 py-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
              {liveResultsSyncing ? "Starting live scoreboard..." : detectedColors.every(Boolean) ? "Ready — start round" : "Detecting source colors..."}
            </button>
          </div>
        </section>
      ) : (
        <section>
          <div className="mb-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center"><div className="text-xs font-bold text-slate-500">MATCHES</div><div className="mt-1 text-2xl font-bold">{correctCount}/{bottleCount}</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center"><div className="text-xs font-bold text-slate-500">MISTAKES</div><div className="mt-1 text-2xl font-bold">{mistakeCount}</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center"><div className="text-xs font-bold text-slate-500">TIME</div><div className="mt-1 text-2xl font-bold">{formattedTime}</div></div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold">Top bottles</h2>
                <p className="text-xs text-slate-500">Top and bottom bottle colors are detected automatically every second.</p>
              </div>
                <button onClick={togglePause} disabled={status === "COMPLETED"} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
                  {status === "PAUSED" ? "Resume" : "Pause"}
                </button>
            </div>
            <h2 className="mt-5 font-bold">Live source positions</h2>
            <p className="text-xs text-slate-500">
              {topDetectedColors.filter(Boolean).length}/{bottleCount} top colors · {detectedColors.filter(Boolean).length}/{bottleCount} source colors
            </p>
            <div className="relative mt-3 overflow-hidden rounded-xl bg-slate-950" style={{ aspectRatio: cameraAspectRatio }}>
              <video
                ref={videoRef}
                muted
                playsInline
                onLoadedMetadata={(event) => {
                  const { videoWidth, videoHeight } = event.currentTarget;
                  if (videoWidth && videoHeight) {
                    setCameraAspectRatio(`${videoWidth} / ${videoHeight}`);
                  }
                }}
                className="h-full w-full object-contain"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 grid h-1/2 gap-0" style={{ gridTemplateColumns: `repeat(${bottleCount}, minmax(0, 1fr))` }}>
                {Array.from({ length: bottleCount }, (_, slot) => (
                  <div key={`target-${slot}`} className={`flex flex-col items-center border-r border-white/80 pt-1 ${topDetectedColors[slot] ? "bg-green-500/20" : "bg-slate-950/20"}`}>
                    <span className="text-[8px] font-bold text-white sm:text-[10px]">TOP {slot + 1}</span>
                    <span className="mt-1 h-8 w-5 rounded-t-md border-2 border-white/90 sm:h-12 sm:w-7" style={{ backgroundColor: topDetectedColors[slot] || "transparent" }} />
                    <span className="mt-1 rounded bg-black/50 px-1 text-[7px] font-bold text-white sm:text-[9px]">{topDetectedColors[slot] || "NO READ"}</span>
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 grid h-1/2 gap-0" style={{ gridTemplateColumns: `repeat(${bottleCount}, minmax(0, 1fr))` }}>
                {Array.from({ length: bottleCount }, (_, slot) => (
                  <div key={slot} className={`border-r border-white/80 ${currentMatches[slot] ? "bg-green-500/25" : topDetectedColors[slot] && detectedColors[slot] ? "bg-red-500/25" : "bg-black/10"}`}>
                    <div className="flex h-full flex-col items-center pt-1">
                      <span className="text-[8px] font-bold text-white sm:text-xs">SOURCE {slot + 1}</span>
                      <span className="mx-auto mt-1 block h-4 w-4 rounded-full border border-white/90 sm:h-6 sm:w-6" style={{ backgroundColor: detectedColors[slot] || "transparent" }} />
                      <span className="block text-[7px] font-bold text-white sm:text-[9px]">
                        {!topDetectedColors[slot] || !detectedColors[slot] ? "NO READ" : currentMatches[slot] ? "MATCH" : "MISMATCH"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <canvas ref={canvasRef} className="hidden" />

            <div className="mt-5">
              {status === "COMPLETED" && (
                <div className="mt-6 rounded-xl bg-green-100 p-5 text-center">
                  <div className="text-2xl font-bold text-green-800">Round complete!</div>
                  <p className="mt-1 text-sm text-green-700">
                    {saveError || "Saving your results..."}
                  </p>
                  {saveError && (
                    <button
                      onClick={() => {
                        setSaveError("");
                        setSaveAttempt((attempt) => attempt + 1);
                      }}
                      className="mt-4 rounded-lg bg-green-700 px-5 py-3 font-bold text-white"
                    >
                      Retry saving
                    </button>
                  )}
                  <button onClick={resetRound} className="mt-4 rounded-lg bg-green-700 px-5 py-3 font-bold text-white">New round</button>
                </div>
              )}
              {status === "PAUSED" && <div className="mt-4 rounded-lg bg-amber-100 px-4 py-3 text-center font-bold text-amber-800">Game paused</div>}
              {status !== "COMPLETED" && <button onClick={resetRound} className="mt-5 text-sm font-bold text-slate-500 hover:text-slate-900">Cancel round</button>}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
