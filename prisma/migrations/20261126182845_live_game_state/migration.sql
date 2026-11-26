-- CreateTable
CREATE TABLE "LiveGameState" (
    "sessionId" TEXT NOT NULL PRIMARY KEY,
    "roundName" TEXT NOT NULL,
    "bottleCount" INTEGER NOT NULL,
    "matches" INTEGER NOT NULL,
    "mistakes" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
