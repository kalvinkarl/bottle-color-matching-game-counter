import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveGameSnapshotSchema } from "@/features/game/live-snapshot";

const sessionIdSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await context.params;
  const parsedSessionId = sessionIdSchema.safeParse(sessionId);
  if (!parsedSessionId.success) {
    return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
  }

  const game = await prisma.liveGameState.findUnique({
    where: { sessionId: parsedSessionId.data },
  });
  if (!game) {
    return NextResponse.json({ error: "Live game not found" }, { status: 404 });
  }

  return NextResponse.json(game, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await context.params;
  const parsedSessionId = sessionIdSchema.safeParse(sessionId);
  if (!parsedSessionId.success) {
    return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
  }

  const body: unknown = await request.json().catch(() => undefined);
  const parsedSnapshot = liveGameSnapshotSchema.safeParse(body);
  if (!parsedSnapshot.success || parsedSnapshot.data.sessionId !== parsedSessionId.data) {
    return NextResponse.json(
      { error: "Invalid live game snapshot" },
      { status: 400 },
    );
  }

  const snapshot = parsedSnapshot.data;
  if (snapshot.matches > snapshot.bottleCount) {
    return NextResponse.json(
      { error: "Match count cannot exceed bottle count" },
      { status: 400 },
    );
  }

  const game = await prisma.liveGameState.upsert({
    where: { sessionId: parsedSessionId.data },
    create: {
      sessionId: parsedSessionId.data,
      roundName: snapshot.roundName,
      bottleCount: snapshot.bottleCount,
      matches: snapshot.matches,
      mistakes: snapshot.mistakes,
      elapsedMs: snapshot.elapsedMs,
      status: snapshot.status,
    },
    update: {
      roundName: snapshot.roundName,
      bottleCount: snapshot.bottleCount,
      matches: snapshot.matches,
      mistakes: snapshot.mistakes,
      elapsedMs: snapshot.elapsedMs,
      status: snapshot.status,
    },
  });

  return NextResponse.json(game, {
    headers: { "Cache-Control": "no-store" },
  });
}
