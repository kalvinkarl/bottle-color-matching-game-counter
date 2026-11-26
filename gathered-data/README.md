# Bottle Color Matching Game Counter

A mobile-friendly, camera-assisted classroom game built with Next.js,
TypeScript, Prisma, and SQLite.

The host arranges physical bottles in a camera-visible play area. During
a round, players drag the on-screen bottle tokens into target squares.
The application continuously checks the color of each physical bottle
using the live camera feed and compares it with the assigned target
color. It tracks correct matches, mistakes, and elapsed time. A game
result is saved locally only after all configured bottles are correctly
matched.

> **Implementation note:** This README is the initial product and
> development blueprint. Camera calibration, color sampling, and the
> exact scoring rules should be validated with real bottle materials and
> lighting before finalizing the detection thresholds.

## 1. Product Overview

### Goal

Create an interactive game counter for classroom or group competitions
where participants match bottle colors to target squares while a host
supervises the setup and game.

### Core game flow

1.  The host opens the settings and chooses how many bottles will be
    used in the round.
2.  The host starts the camera and grants camera permission.
3.  The host arranges the physical bottles in the visible camera canvas.
4.  The host assigns or calibrates a detection region for each bottle
    position.
5.  The application samples each bottle region from the live camera feed
    and identifies its detected color.
6.  The game displays target squares and draggable bottle tokens.
7.  Players drag tokens into target squares.
8.  The application evaluates matches continuously and updates correct
    matches, mistakes, and elapsed time.
9.  When every configured bottle is correctly matched, the round is
    completed and its result is saved to SQLite.
10. The host can start another round or view saved results.

## 2. User Roles

### Host

-   Configure the number of bottles in a round.
-   Start, pause, resume, and reset a game.
-   Enable the camera and arrange physical bottles.
-   Set or adjust bottle detection regions.
-   Calibrate bottle colors under the current lighting.
-   View live progress and results.
-   Review saved completed games.

### Player / Team

-   Drag bottle tokens into target squares.
-   View match feedback and game progress.
-   Participate in classroom or group competition.

The initial version can use a host-controlled device and shared display
without requiring player accounts. Team names or player names may be
added as optional round metadata.

## 3. Technology Stack

  Area               Technology
  ------------------ -------------------------------------------
  Web framework      Next.js (App Router)
  Language           TypeScript
  UI                 React
  Styling            Tailwind CSS (recommended)
  Drag and drop      dnd-kit (recommended)
  Camera             Browser MediaDevices API (`getUserMedia`)
  Image processing   Canvas API; optional OpenCV.js if needed
  Database           SQLite
  ORM                Prisma
  Validation         Zod
  Testing            Vitest and Playwright (recommended)

Use a currently supported Next.js and Prisma release when initializing
the project, and pin compatible versions in the package manager
lockfile.

## 4. Color Detection Design

### Camera requirements

-   Use the device's rear camera when available on mobile.
-   Request camera access only after the host starts camera setup.
-   Show a clear permission/error state if camera access is denied or
    unavailable.
-   Camera access generally requires HTTPS in production, except for
    localhost development.
-   Do not upload or persist camera frames in the initial version.

### Bottle detection regions

The host will manually define the bottle positions. Each bottle has a
region of interest (ROI) over the camera canvas.

Each ROI should store: - Bottle slot number - Position and dimensions
relative to the camera preview - Calibrated reference color - Optional
tolerance or detection settings

Store coordinates as normalized values from `0` to `1` rather than raw
pixels. This allows regions to scale with the preview size.

### Sampling and color matching

1.  Draw the live camera stream into an off-screen canvas.
2.  For each bottle ROI, sample a small set of pixels rather than
    relying on a single pixel.
3.  Ignore or down-weight pixels near the ROI boundary.
4.  Convert samples to a suitable color space, such as HSV or CIELAB.
5.  Use a robust statistic (for example, median color) to reduce noise
    and glare.
6.  Compare the sampled color with the calibrated reference color using
    a configurable distance threshold.
7.  Require the match to remain stable for several consecutive samples
    before changing the detected state.

### Calibration guidance

-   Ask the host to calibrate each bottle while it is in its assigned
    position.
-   Provide a preview of the sampled color and a confidence/stability
    indicator.
-   Allow the host to recalibrate after moving bottles or changing
    lighting.
-   Provide a manual override for difficult colors or camera conditions.

### Important limitations

Color detection can be affected by lighting, shadows, reflections,
transparent bottles, labels, background colors, camera auto-exposure,
and white balance. The first release should target solid, clearly
visible bottle colors and consistent lighting.

## 5. Game Rules and State

### Configurable settings

-   Number of bottles in the round
-   Optional round or team name
-   Optional time limit (future enhancement)
-   Color tolerance / calibration settings (host-facing)

### Round states

-   `SETUP` --- host configures bottles and camera regions
-   `READY` --- positions and colors are calibrated
-   `PLAYING` --- players can drag tokens; detection and scoring are
    active
-   `PAUSED` --- timer and gameplay are paused
-   `COMPLETED` --- all bottles are correctly matched
-   `CANCELLED` --- host abandons the round; do not save as a completed
    result

### Match evaluation

A bottle is considered correct when: - Its draggable token is placed in
the correct target square; and - The live camera detection for the
associated physical bottle matches the target's calibrated color and
remains stable for the configured confirmation interval.

The application should update correctness in real time. If a bottle is
moved out of its correct position or its detected color changes, the
match should become incorrect again while the round is active.

### Scoring

Track at minimum: - Correct matches (current) - Mistakes - Elapsed time

Recommended initial mistake rule: - Increment mistakes when a player
drops a token into an incorrect target square. - Do not increment
mistakes on every camera frame. - Avoid repeated increments for the same
unchanged incorrect drop; count a new attempt only after the token is
moved or the player makes a new drop.

The final score formula can be configured later. Initially, save the raw
correct count, mistake count, and elapsed time so the scoring formula
can evolve without losing data.

### Completion and saving

-   A round is complete only when all configured bottles are correct
    simultaneously.
-   Stop the game timer at completion.
-   Save one completed game record and its bottle-level results in a
    database transaction.
-   Prevent duplicate saves if completion is detected repeatedly.
-   Do not save cancelled or incomplete rounds as completed games.

## 6. Application Architecture

Use a client-side game interface for camera access, drag-and-drop
interaction, and live detection. Use Next.js server-side functionality
for validated game persistence and history retrieval.

``` text
Browser / Mobile Device
  ├── Camera Preview (getUserMedia)
  ├── Bottle ROI Setup and Calibration
  ├── Canvas Color Sampling
  ├── Drag-and-Drop Game Board
  ├── Live Match Evaluator
  └── Game Timer and Score UI
           │
           ▼
Next.js Server Actions or Route Handlers
  ├── Validate game result
  ├── Prevent duplicate completion save
  └── Persist completed game
           │
           ▼
Prisma ORM
           │
           ▼
SQLite Database
  ├── Game
  └── BottleResult
```

Camera processing should remain in the browser in the initial version.
Only game results and necessary configuration should be sent to the
server.

## 7. Database Design

SQLite is suitable for the initial local deployment and classroom use.
Prisma provides typed database access and migrations.

### Suggested models

#### Game

-   `id` --- primary key
-   `name` --- optional round or team name
-   `bottleCount` --- number of bottles configured
-   `correctCount` --- final correct count
-   `mistakeCount` --- final mistakes
-   `elapsedMs` --- final elapsed time in milliseconds
-   `status` --- completed or cancelled
-   `startedAt`
-   `completedAt`
-   `createdAt`

#### BottleResult

-   `id` --- primary key
-   `gameId` --- relation to Game
-   `slotNumber` --- bottle slot index
-   `targetColor` --- calibrated color value (for example, HEX)
-   `finalDetectedColor` --- optional final sampled color
-   `isCorrect` --- final correctness
-   `mistakeCount` --- optional per-bottle mistake count

The initial version does not need to store camera images or video.

### Example Prisma schema

``` prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model Game {
  id           String         @id @default(cuid())
  name         String?
  bottleCount  Int
  correctCount Int
  mistakeCount Int
  elapsedMs    Int
  status       GameStatus     @default(COMPLETED)
  startedAt    DateTime
  completedAt  DateTime
  createdAt    DateTime       @default(now())
  bottles      BottleResult[]
}

model BottleResult {
  id                 String  @id @default(cuid())
  gameId             String
  slotNumber         Int
  targetColor        String
  finalDetectedColor String?
  isCorrect          Boolean
  mistakeCount       Int     @default(0)
  game               Game    @relation(fields: [gameId], references: [id], onDelete: Cascade)

  @@unique([gameId, slotNumber])
}

enum GameStatus {
  COMPLETED
  CANCELLED
}
```

Keep this schema as a starting point. Add indexes, validation, and
fields as requirements become clearer. Use a transaction when saving the
game and its bottle results.

## 8. Suggested Project Structure

``` text
src/
  app/
    page.tsx
    layout.tsx
    game/
      page.tsx
    settings/
      page.tsx
    history/
      page.tsx
    api/
      games/
        route.ts
  components/
    camera/
      CameraPreview.tsx
      BottleRegionEditor.tsx
      ColorCalibration.tsx
    game/
      GameBoard.tsx
      BottleToken.tsx
      TargetSquare.tsx
      ScorePanel.tsx
      GameTimer.tsx
    settings/
      GameSettingsForm.tsx
  features/
    color-detection/
      color-sampler.ts
      color-distance.ts
      detection-stability.ts
    game/
      game-state.ts
      match-evaluator.ts
      scoring.ts
  lib/
    prisma.ts
    validation/
      game-result.ts
  types/
    game.ts
prisma/
  schema.prisma
  migrations/
tests/
  unit/
  e2e/
```

Adjust the structure as the project grows; keep camera/color processing
separate from game rules and database operations.

## 9. Installation and Development Setup

### Prerequisites

-   Node.js LTS compatible with the selected Next.js version
-   npm, pnpm, or another supported package manager
-   Git

### Initialize the project

``` bash
npx create-next-app@latest bottle-color-matching-counter
cd bottle-color-matching-counter
```

Choose TypeScript and App Router during setup.

### Install dependencies

``` bash
npm install prisma @prisma/client
npm install zod
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
npm install -D vitest
```

Install Tailwind CSS if it was not included during project
initialization.

### Configure SQLite

Create `.env`:

``` env
DATABASE_URL="file:./dev.db"
```

Initialize Prisma:

``` bash
npx prisma init --datasource-provider sqlite
```

After adding the schema:

``` bash
npx prisma migrate dev --name init
npx prisma generate
```

Run the development server:

``` bash
npm run dev
```

Open `http://localhost:3000`.

## 10. Security and Privacy

-   Request camera permission only when needed.
-   Explain why camera access is required.
-   Process video frames locally in the browser.
-   Do not store or transmit camera footage in the initial version.
-   Validate all submitted game results on the server.
-   Do not trust client-provided score or completion status without
    validation.
-   Use HTTPS for deployed camera access.
-   Keep `.env` and database files out of public repositories when they
    contain private data.

## 11. Testing Plan

### Unit tests

-   Color distance and threshold logic
-   ROI coordinate scaling
-   Detection stability / debounce behavior
-   Match evaluation
-   Mistake counting
-   Completion condition
-   Elapsed time calculations

### Integration tests

-   Save a completed game and bottle results
-   Ensure incomplete games are not saved as completed
-   Ensure repeated completion events do not create duplicate records
-   Validate bottle count and result payloads

### End-to-end tests

-   Host configures bottle count
-   Host grants camera permission
-   Host defines bottle regions
-   Player drags tokens to target squares
-   Correct and incorrect matches update live
-   Completed game appears in history

### Real-device testing

Test on: - Desktop webcam - Android mobile rear camera - Different
screen sizes and orientations - Bright, dim, and uneven lighting -
Similar shades and reflective bottle surfaces

## 12. Development Roadmap

### Phase 1 --- Project foundation

-   Initialize Next.js, TypeScript, Tailwind CSS, Prisma, and SQLite
-   Create main game, settings, and history screens
-   Add database schema and migrations

### Phase 2 --- Camera and setup

-   Implement camera permission and preview
-   Add configurable bottle count
-   Build host bottle-position / ROI editor
-   Add color calibration UI

### Phase 3 --- Detection

-   Implement canvas sampling
-   Implement color comparison and tolerance
-   Add stable detection confirmation
-   Display live detected color and status

### Phase 4 --- Game interaction

-   Build draggable bottle tokens and target squares
-   Implement match evaluation
-   Add score, mistakes, and timer
-   Implement pause, reset, and completion state

### Phase 5 --- Persistence and history

-   Save completed games transactionally
-   Build local game history
-   Display saved scores and round details

### Phase 6 --- Testing and deployment

-   Test camera behavior on mobile and desktop
-   Tune color detection under realistic classroom conditions
-   Deploy over HTTPS
-   Verify database persistence and backup strategy

## 13. Initial Release Acceptance Criteria

The first usable release is ready when:

-   The host can set the number of bottles for a round.
-   The host can open the camera and arrange physical bottles in the
    canvas.
-   The host can define and calibrate a detection region for each
    bottle.
-   The game displays draggable bottle tokens and target squares.
-   The application detects bottle colors from the live camera feed.
-   Correct matches, mistakes, and elapsed time update during play.
-   The round completes only when all configured bottles are correct.
-   A completed round is saved to SQLite and can be viewed in history.
-   Camera frames are not saved or uploaded by the initial version.
-   The interface is usable on mobile and desktop screens.

## 14. Future Enhancements

-   Team and player profiles
-   Leaderboard and classroom tournament mode
-   Configurable round duration
-   Sound and visual effects
-   QR code join flow
-   Export results to CSV
-   Advanced color calibration and lighting compensation
-   Multiple camera support
-   Admin dashboard

------------------------------------------------------------------------

## License

Choose and add a license before publishing the project publicly.
