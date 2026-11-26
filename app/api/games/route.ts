import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const bottleResultSchema = z.object({
  slotNumber: z.number().int().min(1),
  targetColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  finalDetectedColor: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
  isCorrect: z.literal(true),
  mistakeCount: z.number().int().min(0),
});

const gameSchema = z.object({
  name: z.string().max(80).optional(),
  bottleCount: z.number().int().min(2).max(12),
  mistakeCount: z.number().int().min(0),
  elapsedMs: z.number().int().min(0),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  bottles: z.array(bottleResultSchema).min(1),
});

export async function GET() {
  const games = await prisma.game.findMany({
    include: { bottles: true },
    orderBy: { completedAt: "desc" },
  });
  return NextResponse.json(games);
}

export async function POST(request: Request) {
  const parsed = gameSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid game result", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const data = parsed.data;
  if (
    data.bottleCount !== data.bottles.length ||
    data.bottleCount !== data.bottles.filter((bottle) => bottle.isCorrect).length
  ) {
    return NextResponse.json(
      { error: "A completed game must contain every bottle as correct" },
      { status: 400 },
    );
  }

  const existing = await prisma.game.findFirst({
    where: {
      startedAt: new Date(data.startedAt),
      bottleCount: data.bottleCount,
      completedAt: new Date(data.completedAt),
    },
  });
  if (existing) return NextResponse.json(existing);

  const game = await prisma.game.create({
    data: {
      name: data.name,
      bottleCount: data.bottleCount,
      correctCount: data.bottleCount,
      mistakeCount: data.mistakeCount,
      elapsedMs: data.elapsedMs,
      status: "COMPLETED",
      startedAt: new Date(data.startedAt),
      completedAt: new Date(data.completedAt),
      bottles: {
        create: data.bottles.map((bottle) => ({
          slotNumber: bottle.slotNumber,
          targetColor: bottle.targetColor,
          finalDetectedColor: bottle.finalDetectedColor,
          isCorrect: true,
          mistakeCount: bottle.mistakeCount,
        })),
      },
    },
    include: { bottles: true },
  });

  return NextResponse.json(game, { status: 201 });
}
