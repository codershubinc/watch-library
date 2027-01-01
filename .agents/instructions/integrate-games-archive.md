# How to Integrate the Games Archive

Follow this guide step by step to turn `src/modules/games/` from a `'planned'` scaffold into a live, fully integrated archive inside **Archives**, matching all rules in [`../rules/archives-rules.md`](../rules/archives-rules.md).

---

## Current State (Already Scaffolded)

Inspect these existing files before writing code:
- **Collection constant:** `COLLECTIONS.games` (`'game_items'`) in [`src/core/db/collections.ts`](../../src/core/db/collections.ts)
- **Registry entry:** `gamesManifest` is already registered in [`src/core/archives/registry.ts`](../../src/core/archives/registry.ts)
- **Data contract:** [`src/modules/games/models/GameItem.ts`](../../src/modules/games/models/GameItem.ts) (`GameItem`, `GameStatus`, `CreateGameInput`, `UpdateGameInput`)
- **Manifest:** [`src/modules/games/manifest.ts`](../../src/modules/games/manifest.ts) (`status: 'planned'`, `apiBasePath: '/api/v1/games'`, `uiPath: '/games'`, `accent: 'emerald'`, `envVars: ['IGDB_CLIENT_ID', 'IGDB_CLIENT_SECRET', 'RAWG_API_KEY']`)
- **Stub handler:** [`src/modules/games/handlers/index.ts`](../../src/modules/games/handlers/index.ts) (returns HTTP `501`)
- **API catch-all:** `src/app/api/v1/games/route.ts` and `src/app/api/v1/games/[...path]/route.ts`
- **UI placeholder:** [`src/app/games/page.tsx`](../../src/app/games/page.tsx)

---

## Step 1: Finalize Models & Input Sanitization (`src/modules/games/models/`)

1. Review `src/modules/games/models/GameItem.ts`. Preserve existing fields (`id`, `title`, `slug`, `igdbId`, `steamAppId`, `coverUrl`, `backdropUrl`, `releaseYear`, `status`, `platforms`, `genres`, `developer`, `publisher`, `rating`, `hoursPlayed`, `completionPercent`, `summary`, `notes`, `lastPlayed`, `createdAt`, `updatedAt`). Add fields cleanly if importing from an existing Games project (keep optional where possible).
2. Add `sanitizeGameInput(input: any): Partial<GameItem>` (follow the pattern in [`src/modules/watch/models/Movie.ts`](../../src/modules/watch/models/Movie.ts)):
   - Trim strings; validate `status` against `['playing', 'completed', 'backlog', 'on_hold', 'dropped']`.
   - Validate numeric ranges: `releaseYear` (`1970–2100`), `rating` (`0–10`), `hoursPlayed` (`>= 0`), `completionPercent` (`0–100`).
   - Normalize `platforms` and `genres` from either `string[]` or comma-separated `string`.
   - Validate `coverUrl` / `backdropUrl` strings cleanly.
3. Add `GameStats` interface (mirror `LibraryStats` in Watch):
   - `totalCount`, `statusBreakdown` (`playing`, `completed`, `backlog`, `on_hold`, `dropped`), `topGenres`, `topPlatforms`, `averageRating`, `totalHoursPlayed`.
4. Add `src/modules/games/models/index.ts` re-exporting all model types and `sanitizeGameInput`.

---

## Step 2: Add Database Layer (`src/modules/games/db/`)

Mirror [`src/modules/watch/db/`](../../src/modules/watch/db/) using `COLLECTIONS.games` (`'game_items'`):

1. **`src/modules/games/db/indexes.ts`**
   - Export `GAMES_INDEXES: IndexDescription[]` (reuse the indexes already listed in `gamesManifest.indexes`, adding any unique/query indexes needed, e.g. `{ key: { platforms: 1 } }`, `{ key: { genres: 1 } }`, `{ key: { title: 1 } }`).
2. **`src/modules/games/db/memoryStore.ts`**
   - Keep `global._localGamesStore: GameItem[]` fallback store for when `MONGODB_URI` is unset.
3. **`src/modules/games/db/gameRepository.ts`**
   - Import `COLLECTIONS, mongoClient, mongoDbConnected, registerCollectionIndexes` from `@/core/db`.
   - Call `registerCollectionIndexes(COLLECTIONS.games, GAMES_INDEXES)` at module load so cold-starting serverless routes register indexes before `initMongo()` completes.
   - Implement clean methods (both MongoDB and `localGamesStore` paths):
     - `findGames(skip, limit, filters?)` — support optional `status`, `platform`, `genre`, and sorting (`updatedAt`, `lastPlayed`, `rating`, `hoursPlayed`, `releaseYear`, `title`).
     - `findGameById(id)` — match `{ _id: new ObjectId(id) }` (if `ObjectId.isValid(id)`) or `{ id }`.
     - `findByExternalId({ igdbId, steamAppId })` — dedupe check on create / batch import / webhook.
     - `findByTitle(title)` — escaped case-insensitive exact match.
     - `findLastPlayed(status?)` — sort strictly by `lastPlayed: -1, createdAt: -1` (never `updatedAt`, so editing notes does not falsify last played).
     - `createGame(item)`, `updateGame(id, updates)`, `updateProgress(id, { hoursPlayed?, completionPercent?, status? })` (updates `lastPlayed` + `updatedAt`), `deleteGame(id)`.
     - `getStats(): Promise<GameStats>` — use MongoDB `$facet` aggregation (like `mediaRepository.getStats()`).
     - `search(query, limit)` — use native MongoDB `$or` + escaped `$regex` (title, developer, publisher, genres, platforms, igdbId, steamAppId) with `.limit(limit)` instead of scanning all docs into memory.
     - `getRandom(filter?)` — use MongoDB `$match` + `$sample: { size: 1 }` (avoid full-collection scan).
     - `batchImport(rawItems, onDuplicate)` and `exportAll()`.
4. **`src/modules/games/db/index.ts`** — export `indexes`, `memoryStore`, and `gameRepository`.

---

## Step 3: Implement Reusable Route Handlers (`src/modules/games/handlers/`)

Follow [`src/modules/watch/handlers/`](../../src/modules/watch/handlers/) and reuse `@/core/auth`, `@/core/db`, `@/core/http`:

- `games.ts` — `OPTIONS`, `GET` (paginated list with `guardReadOnly` + `parsePagination`), `POST` (`guardMutation`, 1 MB payload check, `sanitizeGameInput`, external ID dedupe)
- `gameItem.ts` — `OPTIONS`, `GET` (`guardReadOnly`), `PUT` (`guardMutation`, 1 MB check), `DELETE` (`guardMutation`)
- `gameProgress.ts` — `OPTIONS`, `PATCH` (`guardMutation` — updates `hoursPlayed`, `completionPercent`, `status`, `lastPlayed`)
- `search.ts` — `OPTIONS`, `GET` (`guardReadOnly`, max `limit` 100)
- `stats.ts` — `OPTIONS`, `GET` (`guardReadOnly`)
- `random.ts` — `OPTIONS`, `GET` (`guardReadOnly`, override `'Cache-Control': 'no-store'` so random results aren't edge-cached)
- `lastPlayed.ts` — `OPTIONS`, `GET` (`guardReadOnly`)
- `batch.ts` — `OPTIONS`, `POST` (`guardMutation`, 5 MB / 1,000 item cap)
- `export.ts` — `OPTIONS`, `GET` (`guardMutation`, JSON adds `archive: 'games'`, filename `archives-games-backup-YYYY-MM-DD.{json,csv}`)
- *(Optional)* `metadata.ts` — metadata proxy for IGDB/RAWG/Steam using `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` / `RAWG_API_KEY` (gracefully return `400` if env vars are unset)
- *(Optional)* `scrobble.ts` — webhook for playtime/launch sync (`guardMutation`, matches by `igdbId` / `steamAppId` / `title`)

Use `/api/images/cache` (shared proxy) for remote cover/backdrop URLs via `src/utils/imageHelper.ts` instead of creating a new image proxy.

---

## Step 4: Wire Canonical `/api/v1/games/*` Routes

Create thin 1-line re-export files (matching `src/app/api/v1/watch/**`):

- `src/app/api/v1/games/route.ts` → `@/modules/games/handlers/games`
- `src/app/api/v1/games/[id]/route.ts` → `@/modules/games/handlers/gameItem`
- `src/app/api/v1/games/[id]/progress/route.ts` → `@/modules/games/handlers/gameProgress`
- `src/app/api/v1/games/search/route.ts` → `@/modules/games/handlers/search`
- `src/app/api/v1/games/stats/route.ts` → `@/modules/games/handlers/stats`
- `src/app/api/v1/games/random/route.ts` → `@/modules/games/handlers/random`
- `src/app/api/v1/games/last-played/route.ts` → `@/modules/games/handlers/lastPlayed`
- `src/app/api/v1/games/batch/route.ts` → `@/modules/games/handlers/batch`
- `src/app/api/v1/games/export/route.ts` → `@/modules/games/handlers/export`
- *(Optional)* `src/app/api/v1/games/metadata/route.ts` & `webhooks/scrobble/route.ts`

> **Important:** Remove `src/app/api/v1/games/[...path]/route.ts` (and unused `src/modules/games/handlers/index.ts` 501 stub) once concrete routes are in place so unknown paths return standard HTTP `404` instead of `501`.

---

## Step 5: Activate the Module Manifest

Update [`src/modules/games/manifest.ts`](../../src/modules/games/manifest.ts):
1. Import `GAMES_INDEXES` from `./db/indexes` and `gameRepository` from `./db`.
2. Change `status: 'planned'` to **`status: 'active'`**.
3. Replace `indexes: [...]` with `indexes: GAMES_INDEXES`.
4. Update `endpoints` descriptions (remove `(planned)` and list all live routes).
5. Implement `getSummaryStats()`:
   ```ts
   async getSummaryStats() {
     await initMongo();
     const stats = await gameRepository.getStats();
     return {
       totalItems: stats.totalCount,
       label: 'games',
       highlights: {
         playing: stats.statusBreakdown.playing,
         completed: stats.statusBreakdown.completed,
         backlog: stats.statusBreakdown.backlog,
         hoursPlayed: stats.totalHoursPlayed,
         averageRating: stats.averageRating,
       },
     };
   },
   ```
Because `src/core/archives/registry.ts` registers indexes and fetches summary stats automatically for every module with `status === 'active'`, `GET /api/v1/archives`, `GET /api/v1/status`, and `/` immediately pick up the Games Archive.

---

## Step 6: Update Hub Card & Build `/games` UI

1. **Archives Hub ([`src/app/page.tsx`](../../src/app/page.tsx)):**
   - Currently the active stat tiles on hub cards are hardcoded to Watch (`movies` / `series`). Update that block to render domain-specific highlight stats per `archive.id` (e.g., for `'games'`: `Total`, `Playing`, `Completed` or `Hours` — keep Watch showing `Total`, `Movies`, `Series`).
2. **Games UI ([`src/app/games/page.tsx`](../../src/app/games/page.tsx)):**
   - Replace `<ArchivePlaceholderPage />` with the Games Archive UI (use `emerald` accent matching `gamesManifest.accent`).
   - Place Games-specific hooks/components under `src/modules/games/hooks/` and `src/modules/games/components/` (e.g., `useGamesLibrary.ts` calling `/api/v1/games/*` and `/api/v1/status`).
   - Reuse shared pieces: `useAdminAuth()` from `@/hooks/useAdminAuth`, `ApiKeysModal`, `MongoInfoModal`, `CachedImage`, and `SITE_CONFIG`.
   - Include a clear nav link back to `/` (`Hub`), `/doc`, and admin sign-in (`/login`).
   - Avoid hydration mismatches (no `autoFocus`, guard `localStorage` access until mount).
3. **If integrating an existing standalone Games project:**
   - Map its DB schema into `GameItem` (do **not** introduce a second MongoDB connection — reuse `mongoClient`/`mongoDbConnected` from `@/core/db`).
   - Rewrite its API fetches to `/api/v1/games/*` and auth checks to `useAdminAuth()`.
   - Check for duplicate dependencies in `package.json` before adding new packages.
   - If the old Games app had its own unversioned routes that external clients still rely on, add thin compatibility aliases only when explicitly needed — never collide with existing Watch `/api/*` aliases.

---

## Step 7: Update Docs & Environment Template

- Add empty placeholders for any new metadata env vars (e.g., `IGDB_CLIENT_ID=""`, `IGDB_CLIENT_SECRET=""`, `RAWG_API_KEY=""`) to `.env.example` (never touch `.env` secrets).
- Add `doc/GAMES_API.md` documenting all `/api/v1/games/*` endpoints, payloads, and `curl` examples.
- Register `games` in `DOC_CONFIG` in both [`src/app/doc/page.tsx`](../../src/app/doc/page.tsx) and [`src/app/doc/[slug]/page.tsx`](../../src/app/doc/[slug]/page.tsx) (plus `ICON_MAP` in [`src/app/doc/DocViewer.tsx`](../../src/app/doc/DocViewer.tsx)).
- Update archive status tables in [`README.md`](../../README.md), [`doc/README.md`](../../doc/README.md), and [`doc/ARCHITECTURE.md`](../../doc/ARCHITECTURE.md).

---

## Step 8: Verify Everything

Run all checks before handing back:
1. `npx tsc --noEmit` — must exit 0 (delete generated `tsconfig.tsbuildinfo` afterward).
2. `npm run build` — verify `/games`, `/`, `/doc/games`, and all `/api/v1/games/*` routes build cleanly and `src/app/api/v1/games/[...path]` is gone.
3. Smoke-test (when server & MongoDB are available):
   - `GET /api/v1/archives` shows `games.status === 'active'` with live `stats`.
   - Unauthenticated `POST /api/v1/games` returns `401`.
   - Authenticated `POST` → `GET` → `PATCH .../progress` → `GET .../search` → `GET .../stats` → `DELETE` round-trip succeeds.
   - Watch routes (`/api/v1/watch/*` and legacy `/api/*`) remain unaffected and still read from `media_items`.
4. Confirm `.env` was not modified or leaked, and check `git status --short`.
