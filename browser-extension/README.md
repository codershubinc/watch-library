# Archives Watch Scrobbler (Firefox / Zen Browser Extension)

A confirm-only MV3 browser extension for **Archives** (modeled after the Firefox / Zen Browser extension structure, targeting Gecko 140+ with `data_collection_permissions: ["none"]`).

## Key Features

- **Strict Opt-In Per Site (Default OFF):** Nothing is injected, monitored, prompted, or scrobbled unless you explicitly enable scrobbling for that site.
- **Rotating TLD Support for `hdplay4u.*`:** Toggle **hdplay4u.\* (all extensions)** once to cover `hdplay4u.net` and any alternate TLD (`hdplay4u.cc`, `hdplay4u.in`, `hdplay4u.co.uk`, etc.), while rejecting spoofed domains like `hdplay4u.evil.com`.
- **Custom Site Opt-In:** Enable or remove any other specific hostname directly from the toolbar popup.
- **Confirm Before Scrobbling:** Never auto-scrobbles. When a movie or series plays (including inside embedded iframe players), a Shadow DOM confirmation card appears in the page and in the toolbar popup so you can verify title, type, season/episode, status, and IMDb ID before clicking **Confirm & Scrobble**.
- **Auto Metadata Matching:** Uses explicit page IMDb/TMDB IDs and JSON-LD/OpenGraph/title parsing, then resolves missing details via your Archives server (`GET /api/v1/watch/omdb` with fallback to `GET /api/v1/watch/imdb`).
- **Session Dedupe & History:** Dismissing or scrobbling a title prevents repeat popups on pause/resume. Confirmed scrobbles are saved locally in the History tab.

## Build Package

```bash
cd browser-extension
./build.sh
```

Outputs (inside `browser-extension/dist/`):
- `archives-scrobbler-v1.0.0.zip` / `archives-scrobbler-v1.0.0.xpi`
- `archives-scrobbler.zip` / `archives-scrobbler.xpi`

## Install Locally (Firefox / Zen Browser)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `browser-extension/manifest.json` (or `browser-extension/dist/archives-scrobbler.xpi`).

## Setup

1. Open the extension popup -> **Settings** tab.
2. Enter your Archives **Server URL** (default: `http://localhost:3001`) and an **API Key** (`wl_live_...`, generated from `/api-keys` in Archives).
3. Click **Test**, then **Save Settings**.
4. Switch to the **Scrobble** tab and toggle **hdplay4u.\* (all extensions)** (or enable a specific hostname).
5. Play a movie or episode — review the confirmation popup and click **Confirm & Scrobble** (which sends `POST /api/v1/watch/webhooks/scrobble`).

You can also click **Detect Movie / Series on Active Tab** in the popup on any enabled site to trigger detection manually.
