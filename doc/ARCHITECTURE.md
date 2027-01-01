# Archives Architecture & Integration Guide

**Archives** uses a modular, plugin-style architecture so Watch, Games, Music (and any future archive) share core infrastructure while staying cleanly isolated inside their own domain folders.

---

## Directory Layout

```text
src/
├── core/                         # Shared, archive-agnostic platform code
│   ├── archives/
│   │   ├── types.ts              # ArchiveModule, ArchiveId, ArchivePublicInfo contracts
│   │   └── registry.ts           # Central ARCHIVE_MODULES list & overview loader
│   ├── auth/
│   │   ├── types.ts              # AuthState, TokenSession, ApiKey*, DbStatus
│   │   └── session.ts            # Session persistence, rate limiters, guardReadOnly, guardMutation
│   ├── config/site.ts            # Branding & localStorage key constants
│   ├── db/
│   │   ├── collections.ts        # Single source of truth for MongoDB collection names
│   │   ├── client.ts             # Pooled MongoClient + per-collection index registration
│   │   ├── authRepository.ts     # admin_auth verification
│   │   └── apiKeyRepository.ts   # api_keys CRUD & SHA-256 validation
│   ├── handlers/                 # Shared route handlers (archives, status, auth, keys, images)
│   └── http/                     # CORS headers, pagination parser, 501 integration helper
│
├── modules/
│   ├── watch/                    # Active domain module (collection: media_items)
│   │   ├── models/               # MediaItem, MovieItem, SeriesItem + sanitizers
│   │   ├── db/                   # memoryStore, indexes, mediaRepository
│   │   ├── handlers/             # Shared Next.js handlers used by /api/v1/watch/* & /api/*
│   │   ├── manifest.ts           # Archive metadata, endpoints, summary stats loader
│   │   └── index.ts
│   ├── games/                    # Scaffold ready for integration (collection: game_items)
│   │   ├── models/GameItem.ts
│   │   ├── handlers/index.ts     # Returns standardized HTTP 501 until enabled
│   │   ├── manifest.ts
│   │   └── index.ts
│   └── music/                    # Scaffold ready for integration (collection: music_items)
│       ├── models/MusicItem.ts
│       ├── handlers/index.ts     # Returns standardized HTTP 501 until enabled
│       ├── manifest.ts
│       └── index.ts
│
└── app/
    ├── page.tsx                  # Archives Hub
    ├── watch/page.tsx            # Watch Archive UI
    ├── games/page.tsx            # Games integration blueprint
    ├── music/page.tsx            # Music integration blueprint
    └── api/
        ├── v1/                   # Canonical versioned endpoints
        │   ├── archives/
        │   ├── auth/, keys/, status/, images/
        │   ├── watch/...
        │   ├── games/...
        │   └── music/...
        └── ...                   # Shared routes & legacy Watch compatibility aliases
```

---

## MongoDB Collections

All archives share a single MongoDB database (`MONGODB_URI`), configured centrally in `src/core/db/collections.ts`:

- **Platform:** `admin_auth` (fallback `auth`), `admin_sessions`, `api_keys`
- **Watch:** `media_items` *(preserved so existing Watch Library data works with zero migration)*
- **Games:** `game_items` *(indexes are not created until `gamesManifest.status` becomes `'active'`)*
- **Music:** `music_items` *(indexes are not created until `musicManifest.status` becomes `'active'`)*

---

## How to Integrate Games or Music

1. **Add database layer** under `src/modules/<archive>/db/`:
   - Reuse `COLLECTIONS.<archive>`, `mongoClient`, `mongoDbConnected`, and `registerCollectionIndexes` from `@/core/db`.
2. **Implement handlers** under `src/modules/<archive>/handlers/`:
   - Reuse `guardReadOnly` / `guardMutation` from `@/core/auth` and `corsHeaders` / `handleCorsOptions` / `parsePagination` from `@/core/http`.
3. **Replace catch-all stubs** under `src/app/api/v1/<archive>/`:
   - Export concrete route handlers (e.g., `src/app/api/v1/games/route.ts`, `[id]/route.ts`, `search/route.ts`, `stats/route.ts`) as thin 1-line re-exports from `src/modules/<archive>/handlers/*`.
4. **Activate the manifest** in `src/modules/<archive>/manifest.ts`:
   - Change `status: 'planned'` to `status: 'active'`.
   - Implement `getSummaryStats()` so `/` (Archives Hub) and `GET /api/v1/archives` display live counts automatically.
5. **Replace the placeholder UI** in `src/app/<archive>/page.tsx`:
   - Reuse `useAdminAuth()` from `@/hooks/useAdminAuth` and existing modal/layout patterns.

---

## Adding a Brand-New Archive (e.g., Books)

1. Add `books: 'book_items'` to `COLLECTIONS` in `src/core/db/collections.ts` and `'books'` to `ArchiveId` in `src/core/archives/types.ts`.
2. Create `src/modules/books/` (`models/`, `db/`, `handlers/`, `manifest.ts`, `index.ts`).
3. Append `booksManifest` to `ARCHIVE_MODULES` in `src/core/archives/registry.ts`.
4. Expose thin routes in `src/app/api/v1/books/` and UI in `src/app/books/`.
