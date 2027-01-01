# Archives

A modular personal catalog platform built with Next.js, React, Tailwind CSS, and MongoDB. Manage **Watch** (movies & TV series) today, with ready-to-integrate module scaffolds and versioned REST routes for **Games** and **Music**.

---

## Archives Overview

| Archive | Status | UI Route | Canonical API | Legacy Alias | MongoDB Collection |
| --- | --- | --- | --- | --- | --- |
| **Watch Archive** | Active | `/watch` | `/api/v1/watch/*` | `/api/*` | `media_items` *(preserved)* |
| **Games Archive** | Ready to integrate | `/games` | `/api/v1/games/*` | — | `game_items` |
| **Music Archive** | Ready to integrate | `/music` | `/api/v1/music/*` | — | `music_items` |

Discover all registered archives programmatically via `GET /api/v1/archives`.

---

## Key Features

- **Unified Archives Hub (`/`)** — Entry page displaying all registered archives, live Watch statistics, storage status, and links to docs and API keys.
- **Modular Domain Architecture** — Shared platform infrastructure (`src/core/`) separated from isolated domain modules (`src/modules/{watch,games,music}/`).
- **Watch Archive (`/watch`)** — Movies & TV series catalog with search, filtering, sorting, episode progress tracking, spotlight view, OMDb enrichment, CSV/JSON batch import & export, statistics, random picker, and Plex/Jellyfin scrobble webhook.
- **Shared Auth, API Keys & Image Proxy** — Timing-safe MongoDB password verification (`admin_auth`), persistent 24-hour sessions (`admin_sessions`), `wl_live_*` API keys (`api_keys`), rate-limited public reads (30 req/s per IP), and an SSRF-protected image proxy (`/api/images/cache` and `/api/v1/images/cache`).
- **Built-in API Documentation (`/doc`)** — Interactive API reference, architecture guide, and `curl` examples loaded from `doc/`.

---

## Architecture

```text
src/
├── core/                  # Shared platform infra (archives registry, DB client, auth, CORS, HTTP helpers)
├── modules/
│   ├── watch/             # Active: models, Mongo repository, reusable handlers, manifest
│   ├── games/             # Scaffold: typed contract, manifest, 501 integration handlers
│   └── music/             # Scaffold: typed contract, manifest, 501 integration handlers
├── models/, db/, server/  # Compatibility re-exports
└── app/
    ├── page.tsx           # Archives Hub
    ├── watch/page.tsx     # Watch Archive UI
    ├── games/page.tsx     # Games integration blueprint
    ├── music/page.tsx     # Music integration blueprint
    ├── doc/, login/, api-keys/
    └── api/
        ├── v1/            # Canonical versioned API (/v1/archives, /v1/watch/*, /v1/games/*, /v1/music/*)
        └── *              # Shared routes & legacy unversioned Watch compatibility aliases
```

See [`doc/ARCHITECTURE.md`](./doc/ARCHITECTURE.md) for the step-by-step guide to integrating Games or Music.

---

## Getting Started

### 1. Install dependencies

```bash
bun install
```

*(You can also use `npm install`.)*

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```env
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>/archives"
OMDB_API_KEY="your_omdb_api_key"
```

- `MONGODB_URI` *(optional for read/demo usage)* — Single shared MongoDB database for all archives. Watch stays on the existing `media_items` collection with zero migration required. Without `MONGODB_URI`, Watch falls back to an ephemeral in-memory store.
- `OMDB_API_KEY` *(optional)* — Used by `/api/v1/watch/omdb` and auto-enrichment in `/api/v1/watch/webhooks/scrobble`.

### 3. Set up an admin account (for write access)

Admin login (`/login`) checks documents in MongoDB's `admin_auth` (or `auth`) collection. Supported fields include `passwordHash` (SHA-256, SHA-512, SHA-384, SHA-1, MD5) or `password`.

```json
{
  "username": "admin",
  "role": "admin",
  "passwordHash": "<sha256-hex-of-your-password>"
}
```

### 4. Run the application

```bash
# Development server (http://localhost:3001)
bun run dev

# Production build & start (http://localhost:3001)
bun run build
bun run start

# Lint
bun run lint
```

---

## API Overview

All `/api/*` and `/api/v1/*` routes support CORS (`Access-Control-Allow-Origin: *`) and preflight `OPTIONS`.

- **Public `GET` endpoints:** Open without auth, rate-limited to **30 req/s** per IP. Providing an API key removes the limit.
- **Mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`):** Require an admin session token or API key:
  ```http
  Authorization: Bearer wl_live_YOUR_API_KEY
  ```

| Area | Endpoints |
| --- | --- |
| **Archives Discovery** | `GET /api/v1/archives`, `GET /api/v1/status` |
| **Watch — Library** | `GET/POST /api/v1/watch/library`, `GET/PUT/DELETE /api/v1/watch/library/[id]`, `PATCH /api/v1/watch/library/[id]/progress`, `POST /api/v1/watch/library/batch`, `GET /api/v1/watch/library/export` |
| **Watch — Movies & Series** | `GET/POST /api/v1/watch/movies`, `GET/PUT/DELETE /api/v1/watch/movies/[id]`, `GET/POST /api/v1/watch/series`, `GET/PUT/DELETE /api/v1/watch/series/[id]`, `PATCH /api/v1/watch/series/[id]/progress` |
| **Watch — Discovery & Hooks** | `GET /api/v1/watch/search`, `GET /api/v1/watch/stats`, `GET /api/v1/watch/random`, `GET /api/v1/watch/last-seen`, `GET /api/v1/watch/imdb`, `GET /api/v1/watch/imdb/[id]`, `GET /api/v1/watch/omdb`, `POST /api/v1/watch/webhooks/scrobble` |
| **Games *(planned)*** | `/api/v1/games` & `/api/v1/games/[...path]` (returns `501` integration payload) |
| **Music *(planned)*** | `/api/v1/music` & `/api/v1/music/[...path]` (returns `501` integration payload) |
| **Shared Platform** | `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/verify`, `GET/POST /api/v1/keys`, `DELETE /api/v1/keys/[id]`, `GET /api/v1/images/cache` |

Legacy unversioned paths (`/api/movies`, `/api/series`, `/api/library`, `/api/search`, `/api/stats`, `/api/random`, `/api/last-seen`, `/api/imdb`, `/api/omdb`, `/api/webhooks/scrobble`, `/api/auth/*`, `/api/keys/*`, `/api/status`, `/api/images/cache`) share the exact same handlers for full backwards compatibility.

Browse the full documentation at `http://localhost:3001/doc` or in [`doc/README.md`](./doc/README.md).
