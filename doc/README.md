# Archives API Documentation

This directory contains documentation and `curl` examples for the **Archives** platform backend.

---

## Documentation Index

- [**Architecture & Integration Guide**](./ARCHITECTURE.md) - Modular layout, MongoDB collections, and how to integrate Games & Music.
- [**CURL Quick Cheatsheet**](./CURL_CHEATSHEET.md) - One-liner `curl` commands for Watch endpoints.
- [**Authentication & API Keys**](./AUTHENTICATION_AND_KEYS.md) - Managing API keys, rate limits, and Bearer tokens across projects.
- [**Movies API**](./MOVIES_API.md) - Full CRUD examples for movie records.
- [**Series API**](./SERIES_API.md) - Full CRUD and progress tracking examples for TV series.
- [**Last Seen & IMDb Lookup API**](./LAST_SEEN_AND_IMDB_API.md) - Lookups for most recently watched titles and IMDb ID searches.
- [**Unified Library & Utilities API**](./LIBRARY_AND_UTILITIES_API.md) - Unified catalog queries, OMDb proxy, image caching, and DB status.
- [**Advanced Endpoints**](./ADVANCED_ENDPOINTS.md) - Stats, search, random picker, batch import, export, and scrobble webhook.

---

## Base URL & Route Versioning

During local development:
```
http://localhost:3001
```

Canonical versioned routes live under `/api/v1/`:
- **Archives discovery:** `GET /api/v1/archives`
- **Watch Archive:** `/api/v1/watch/*` *(all legacy unversioned `/api/*` Watch endpoints remain active as compatibility aliases)*
- **Games Archive (planned):** `/api/v1/games/*` *(returns HTTP `501` integration payload until enabled)*
- **Music Archive (planned):** `/api/v1/music/*` *(returns HTTP `501` integration payload until enabled)*
- **Shared platform:** `/api/v1/auth/*`, `/api/v1/keys/*`, `/api/v1/status`, `/api/v1/images/cache`

---

## Security & Access Model

1. **Mutating Endpoints (`POST`, `PUT`, `PATCH`, `DELETE`)**:
   - Strictly protected. Require an authenticated API Key or Admin Session Token.
   - Missing or invalid credentials return `HTTP 401 Unauthorized`.

2. **Read-Only Endpoints (`GET`)**:
   - **With API Key**: Full, unrestricted, unthrottled access (`X-RateLimit-Limit: unlimited`).
   - **Without API Key (Public)**: Allowed, with an automated rate limit shield of **30 requests per second** per IP address.
   - Exceeding 30 req/sec returns `HTTP 429 Too Many Requests` with `Retry-After: 1`.

---

## Authentication Modes

Pass your API key using standard HTTP headers:
1. **Bearer Token (Standard & Recommended)**:
   ```http
   Authorization: Bearer wl_live_YOUR_API_KEY
   ```
2. **Custom Header**:
   ```http
   x-api-key: wl_live_YOUR_API_KEY
   ```

---

## CORS & Cross-Project Access

All `/api/*` and `/api/v1/*` endpoints have Cross-Origin Resource Sharing (CORS) enabled by default:
- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, x-api-key`
- Preflight `OPTIONS` requests are handled automatically on all routes.
