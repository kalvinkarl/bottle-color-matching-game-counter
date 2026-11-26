import { z } from "zod";

export const liveGameSnapshotSchema = z.object({
  sessionId: z.string().uuid(),
  roundName: z.string(),
  bottleCount: z.number().int().min(2).max(12),
  matches: z.number().int().min(0),
  mistakes: z.number().int().min(0),
  elapsedMs: z.number().int().min(0),
  status: z.enum(["PLAYING", "PAUSED", "COMPLETED", "CANCELLED"]),
  updatedAt: z.string().datetime(),
});

export type LiveGameSnapshot = z.infer<typeof liveGameSnapshotSchema>;
