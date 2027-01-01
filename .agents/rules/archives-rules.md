# Archives Repository Rules

These rules are mandatory for every change in this repository (enforced via [`AGENT.md`](../../AGENT.md)).

---

## 1. Architecture & Module Boundaries
- **MUST** keep shared platform infrastructure inside `src/core/`:
  - `src/core/archives/` — module contracts & `ARCHIVE_MODULES` registry
  - `src/core/auth/` — session validation, rate limiting, `guardReadOnly`, `guardMutation`
  - `src/core/db/` — `COLLECTIONS`, pooled `MongoClient`, `registerCollectionIndexes`, auth & API key repositories
  - `src/core/http/` — `corsHeaders`, `handleCorsOptions`, `parsePagination`, `archiveNotImplemented`
  - `src/core/handlers/` — shared route handlers (`archives`, `status`, `auth`, `keys`, `images`)
  - `src/core/config/site.ts` — branding & `localStorage` key constants
- **MUST** isolate each archive domain inside `src/modules/<archive>/` (`models/`, `db/`, `handlers/`, `manifest.ts`, `index.ts`).
- **MUST** keep Next.js route files under `src/app/api/v1/<archive>/**/route.ts` as thin re-exports of handlers in `src/modules/<archive>/handlers/*` (no business logic or database queries directly in `route.ts`).
- **NEVER** break backwards compatibility for legacy unversioned Watch endpoints under `src/app/api/*`; keep them re-exporting the exact same handlers as `/api/v1/watch/*`.
- **NEVER** create circular imports between `src/core/db/client.ts` and domain modules. Declare indexes in `src/modules/<archive>/db/indexes.ts` and call `registerCollectionIndexes()` from the module's repository.
- **MUST** keep `src/db/*`, `src/models/*`, and `src/server/*` compatibility re-exports working unless the user explicitly asks to remove them.

## 2. MongoDB & Storage Rules
- **MUST** use a single shared MongoDB database (`MONGODB_URI`) and reference collection names exclusively from `COLLECTIONS` in `src/core/db/collections.ts`.
- **NEVER** rename `COLLECTIONS.watch` (`'media_items'`) — existing Watch data depends on it with zero migration.
- **MUST** use `'game_items'` for Games (`COLLECTIONS.games`) and `'music_items'` for Music (`COLLECTIONS.music`).
- **NEVER** register MongoDB indexes for a module whose `manifest.status` is `'planned'` (prevents creating empty collections before integration).
- **MUST** provide an in-memory fallback store (`src/modules/<archive>/db/memoryStore.ts` using `globalThis`) in every repository so read/demo mode still works when `MONGODB_URI` is unset.
- **MUST** prefer native MongoDB queries and aggregation (`$facet`, `$sample`, indexed `$match` + `.limit()`) over loading entire collections into Node memory.

## 3. API, Auth & Security Rules
- **MUST** export `OPTIONS` (`handleCorsOptions`) on every API route file.
- **MUST** guard every public `GET` route with `guardReadOnly(req)` and pass `guard.headers` in the response (enforces CORS + 30 req/s per-IP rate limit for unauthenticated callers, unlimited with API key/token).
  - For non-cacheable endpoints like random pickers, override `Cache-Control: no-store` instead of inheriting `s-maxage=30`.
- **MUST** guard every mutating route (`POST`, `PUT`, `PATCH`, `DELETE`) and sensitive read (e.g., exports, keys) with `guardMutation(req)`.
- **MUST** enforce request payload size limits on `POST`/`PUT`/`batch` endpoints (1 MB standard, 5 MB batch).
- **MUST** sanitize all incoming request payloads via typed module sanitizer functions before persisting to MongoDB or memory store.
- **MUST** treat `api_keys` scope carefully: currently `apiKeyRepository.validateKey()` does **not** enforce `read_only` vs `full_access`. Do not assume `read_only` keys are blocked from mutations unless you explicitly implement scope checking in `src/core/`.
- **NEVER** read, log, expose, or commit `.env` values or secrets. Update only `.env.example` with empty placeholder keys.
- **NEVER** bypass authentication, rate limits, SSRF checks in `src/core/handlers/images.ts`, or external anti-bot/CAPTCHA gates.

## 4. UI & Branding Rules
- **MUST** use **Archives** as the product name across metadata, headers, footers, docs, and export filenames (e.g., `archives-<archive>-backup-YYYY-MM-DD.{json,csv}`).
- **MUST** preserve domain accents defined in each module manifest: Watch = `amber`, Games = `emerald`, Music = `sky`.
- **MUST** keep `/` as the **Archives Hub** (`src/app/page.tsx`) and place each archive's UI at its manifest `uiPath` (`/watch`, `/games`, `/music`).
- **MUST** reuse `useAdminAuth()` (which manages `archives_admin_token` with legacy migration from `watch_lib_admin_token`) for admin UI actions.
- **MUST** avoid React hydration mismatches (no `autoFocus`, guard client-only storage reads until mount).
- **MUST** call canonical `/api/v1/<archive>/*` endpoints from UI code (never legacy unversioned paths).

## 5. Browser Extension Rules (`browser-extension/`)
- **MUST** maintain strict opt-in site gating (nothing injected, detected, prompted, or scrobbled unless enabled by the user).
- **NEVER** auto-scrobble without explicit user confirmation (in-page Shadow DOM card or toolbar popup).
- **NEVER** use `innerHTML` with scraped webpage data; construct DOM nodes with `document.createElement` / `.textContent` / `.value`.
- **MUST** keep `manifest.json` MV3 compatible with both `gecko` and `gecko_android` (`strict_min_version: "140.0"`, `data_collection_permissions.required: ["none"]`) and responsive on mobile viewports.
- **MUST** bump `manifest.json` version, run `node --check` on modified JS files, and rebuild via `./browser-extension/build.sh` after extension changes.
- **NEVER** commit `browser-extension/dist/` (already gitignored).

## 6. Verification & Git Hygiene
- **MUST** run `npx tsc --noEmit` and `npm run build` after app/API changes, and delete any untracked `tsconfig.tsbuildinfo` created by `tsc`.
- **MUST** keep changes strictly scoped to the task; do not modify unrelated files or modules.
- **MUST** split commits chronologically by functionality using Conventional Commits (`<type>(<scope>): <summary>`), and **only** commit or push when explicitly asked by the user.
