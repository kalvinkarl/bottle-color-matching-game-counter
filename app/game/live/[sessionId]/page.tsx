import { connection } from "next/server";
import LiveScoreboard from "@/components/live-scoreboard";

export default async function LiveGamePage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  await connection();
  const { sessionId } = await params;
  return <LiveScoreboard sessionId={sessionId} />;
}
