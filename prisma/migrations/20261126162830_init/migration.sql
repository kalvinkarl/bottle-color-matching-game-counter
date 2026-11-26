-- CreateTable
CREATE TABLE "Game" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "bottleCount" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "mistakeCount" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "startedAt" DATETIME NOT NULL,
    "completedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "BottleResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gameId" TEXT NOT NULL,
    "slotNumber" INTEGER NOT NULL,
    "targetColor" TEXT NOT NULL,
    "finalDetectedColor" TEXT,
    "isCorrect" BOOLEAN NOT NULL,
    "mistakeCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BottleResult_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BottleResult_gameId_slotNumber_key" ON "BottleResult"("gameId", "slotNumber");
