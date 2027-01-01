/* Archives Watch Scrobbler - Top-frame metadata extractor & confirmation prompt.
 * Only injected into tabs explicitly enabled by the user.
 */
(() => {
  if (window !== window.top) return;
  if (window.__archivesScrobblerInjected) return;
  window.__archivesScrobblerInjected = true;

  let activeHost = null;
  let activeShadow = null;
  let currentDetection = null;
  let lastTriggerAt = 0;
  let lastAutoPromptUrl = "";
  let autoPromptTimer = null;
  let lastUrl = location.href;
  let disposed = false;

  const OVERLAY_CSS = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .card {
      pointer-events: auto;
      width: 344px;
      max-width: calc(100vw - 32px);
      max-height: 75vh;
      max-height: 75dvh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      background: rgba(9, 14, 22, 0.96);
      color: #f8fafc;
      border: 1px solid rgba(245, 158, 11, 0.42);
      border-radius: 16px;
      padding: 14px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12.5px;
      line-height: 1.4;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72);
      backdrop-filter: blur(14px);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    @media (max-width: 520px), (hover: none) and (pointer: coarse) {
      .card {
        width: 100%;
        max-width: 100%;
        max-height: 72dvh;
        padding: 13px;
      }
      input, select {
        font-size: 15px;
        padding: 8px 10px;
      }
      .btn {
        min-height: 40px;
        font-size: 13px;
      }
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #fbbf24;
    }
    .brand img {
      width: 18px;
      height: 18px;
      border-radius: 5px;
    }
    .close-btn {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 16px;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .close-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }
    .media-row {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .poster {
      width: 52px;
      height: 76px;
      border-radius: 8px;
      object-fit: cover;
      background: #0f172a;
      border: 1px solid rgba(255,255,255,0.1);
      flex-shrink: 0;
    }
    .fields {
      display: flex;
      flex-direction: column;
      gap: 7px;
      flex: 1;
      min-width: 0;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: 1.2fr 0.9fr 0.9fr;
      gap: 6px;
    }
    label {
      display: block;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #94a3b8;
      margin-bottom: 3px;
    }
    input, select {
      width: 100%;
      background: #020617;
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 8px;
      color: #f8fafc;
      padding: 6px 8px;
      font-size: 12px;
      outline: none;
    }
    input:focus, select:focus {
      border-color: #f59e0b;
    }
    .inline-row {
      display: flex;
      gap: 6px;
      align-items: flex-end;
    }
    .inline-row > div { flex: 1; }
    .btn {
      border: none;
      border-radius: 9px;
      padding: 8px 11px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: opacity 0.15s ease, transform 0.12s ease;
    }
    .btn:active { transform: scale(0.98); }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary {
      background: #f59e0b;
      color: #0f172a;
      flex: 1;
    }
    .btn-primary:hover { background: #fbbf24; }
    .btn-ghost {
      background: rgba(255,255,255,0.07);
      color: #cbd5e1;
      border: 1px solid rgba(255,255,255,0.12);
    }
    .btn-ghost:hover { background: rgba(255,255,255,0.13); color: #fff; }
    .btn-sm {
      padding: 6px 9px;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 2px;
    }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.14);
      color: #6ee7b7;
      border: 1px solid rgba(16, 185, 129, 0.3);
      align-self: flex-start;
    }
    .msg {
      font-size: 11px;
      padding: 6px 8px;
      border-radius: 8px;
    }
    .msg.err {
      background: rgba(239, 68, 68, 0.14);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
    }
    .msg.ok {
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #6ee7b7;
    }
    .hidden { display: none !important; }
  `;

  function getMetaContent(selector) {
    const el = document.querySelector(selector);
    return el ? String(el.getAttribute("content") || "").trim() : "";
  }

  function extractFromJsonLd() {
    const out = { title: "", type: null, releaseYear: null, posterUrl: "", backdropUrl: "", imdbId: "", season: null, episode: null };
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const s of scripts) {
      try {
        const parsed = JSON.parse(s.textContent || "");
        const items = Array.isArray(parsed) ? parsed : (parsed?.["@graph"] || [parsed]);
        for (const item of items) {
          if (!item || typeof item !== "object") continue;
          const kind = String(item["@type"] || "").toLowerCase();
          const itemId = String(item["@id"] || "").toLowerCase();
          if (itemId.includes("#movie") && !out.type) out.type = "movie";
          if ((itemId.includes("#series") || itemId.includes("#episode")) && !out.type) out.type = "series";
          if (kind.includes("movie") || kind.includes("tvseries") || kind.includes("tvepisode")) {
            if (!out.title && item.name) out.title = String(item.name).trim();
            if (kind.includes("tvepisode") || kind.includes("tvseries")) out.type = "series";
            if (kind.includes("movie") && !out.type) out.type = "movie";
            if (!out.posterUrl && typeof item.image === "string") out.posterUrl = item.image;
            if (!out.releaseYear && item.datePublished) {
              const yr = parseInt(String(item.datePublished).slice(0, 4), 10);
              if (!isNaN(yr) && yr >= 1900 && yr <= 2100) out.releaseYear = yr;
            }
            if (item.episodeNumber != null && !out.episode) {
              const ep = parseInt(String(item.episodeNumber), 10);
              if (!isNaN(ep)) out.episode = ep;
            }
            if (item.partOfSeason?.seasonNumber != null && !out.season) {
              const sn = parseInt(String(item.partOfSeason.seasonNumber), 10);
              if (!isNaN(sn)) out.season = sn;
            }
            if (typeof item.sameAs === "string") {
              const m = item.sameAs.match(/imdb\.com\/title\/(tt\d{5,})/i);
              if (m) out.imdbId = m[1];
            } else if (Array.isArray(item.sameAs)) {
              for (const u of item.sameAs) {
                const m = String(u || "").match(/imdb\.com\/title\/(tt\d{5,})/i);
                if (m) {
                  out.imdbId = m[1];
                  break;
                }
              }
            }
          }
          if (kind === "webpage" && item.primaryImageOfPage?.url && !out.backdropUrl) {
            out.backdropUrl = String(item.primaryImageOfPage.url).trim();
          }
        }
      } catch (_) {}
    }
    return out;
  }

  function extractExternalIds() {
    let imdbId = "";
    let tmdbId = "";
    let tmdbType = null;

    // 1. Highest priority: IMDb ID directly in URL path (e.g. /watch/tt26735127)
    const pathMatch = location.pathname.match(/\/(?:watch|movie|series|tv)\/(tt\d{5,10})\b/i) ||
      location.pathname.match(/\b(tt\d{6,10})\b/i);
    if (pathMatch) {
      imdbId = pathMatch[1];
    }

    // 2. Canonical URL fallback (avoids picking up related-card IDs)
    if (!imdbId) {
      const canonical = document.querySelector('link[rel="canonical"]');
      const href = canonical ? String(canonical.getAttribute("href") || "") : "";
      const cm = href.match(/\/(tt\d{5,10})\b/i);
      if (cm) imdbId = cm[1];
    }

    // 3. Explicit external links outside related/sidebar widgets
    const links = document.querySelectorAll('a[href*="imdb.com/title/tt"], a[href*="themoviedb.org/"]');
    for (const a of links) {
      if (a.closest(".related, .related-grid, .related-card, aside, .sidebar")) continue;
      const href = String(a.getAttribute("href") || "");
      if (!imdbId) {
        const im = href.match(/imdb\.com\/title\/(tt\d{5,})/i);
        if (im) imdbId = im[1];
      }
      if (!tmdbId) {
        const tm = href.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i);
        if (tm) {
          tmdbType = tm[1].toLowerCase() === "tv" ? "series" : "movie";
          tmdbId = tm[2];
        }
      }
    }

    if (!imdbId) {
      const attrEl = document.querySelector("[data-imdb], [data-imdb-id], [data-imdbid]");
      if (attrEl) {
        const val = attrEl.getAttribute("data-imdb") || attrEl.getAttribute("data-imdb-id") || attrEl.getAttribute("data-imdbid") || "";
        const m = val.match(/(tt\d{5,})/i);
        if (m) imdbId = m[1];
      }
    }

    return { imdbId, tmdbId, tmdbType };
  }

  function extractImages(jsonLdBackdrop) {
    const veil = document.getElementById("posterVeil");
    const vinfoPoster = document.querySelector(".vinfo-poster img");

    let posterUrl =
      (veil && (veil.getAttribute("data-port-hq") || veil.getAttribute("data-port-thumb"))) ||
      (vinfoPoster && vinfoPoster.getAttribute("src")) ||
      "";
    let backdropUrl =
      (veil && (veil.getAttribute("data-land-hq") || veil.getAttribute("data-land-thumb"))) ||
      jsonLdBackdrop ||
      "";

    const ogImages = document.querySelectorAll('meta[property="og:image"]');
    for (const meta of ogImages) {
      const content = String(meta.getAttribute("content") || "").trim();
      if (!content) continue;
      if (!backdropUrl && content.includes("/w1280/")) {
        backdropUrl = content;
      } else if (!posterUrl && (content.includes("/w500/") || content.includes("/w342/"))) {
        posterUrl = content;
      }
    }

    if (!posterUrl) {
      posterUrl = getMetaContent('meta[property="og:image"]') || getMetaContent('meta[name="twitter:image"]') || "";
    }

    return { posterUrl, backdropUrl };
  }

  function extractUrlEpisodeHint() {
    const path = `${location.pathname} ${location.search}`;
    const se = path.match(/s(?:eason)?[-_/ =&]*(\d{1,2})[-_/ =&]*e(?:p(?:isode)?)?[-_/ =&]*(\d{1,3})/i);
    if (se) {
      return { type: "series", season: parseInt(se[1], 10), episode: parseInt(se[2], 10) };
    }
    const slashSe = location.pathname.match(/\/tt\d{5,10}\/(\d{1,2})\/(\d{1,3})\b/i);
    if (slashSe) {
      return { type: "series", season: parseInt(slashSe[1], 10), episode: parseInt(slashSe[2], 10) };
    }
    const epOnly = path.match(/(?:episode|ep)[-_/ =]*(\d{1,3})\b/i);
    if (epOnly) {
      return { type: "series", season: 1, episode: parseInt(epOnly[1], 10) };
    }
    if (/\/(?:series|tv|show|tv-shows?)\//i.test(path)) {
      return { type: "series", season: null, episode: null };
    }
    return { type: null, season: null, episode: null };
  }

  function isEpisodesBarVisible() {
    const btn = document.getElementById("btnEpisodesBar");
    if (!btn) return false;
    return btn.style.display !== "none" && btn.offsetParent !== null;
  }

  function extractMetadata() {
    const jsonLd = extractFromJsonLd();
    const ids = extractExternalIds();
    const urlHint = extractUrlEpisodeHint();
    const images = extractImages(jsonLd.backdropUrl);

    const headingEl = document.querySelector(
      'h1[itemprop="name"], .movie-title, .film-title, .video-title, .entry-title, h1'
    );
    const rawHeading = headingEl ? String(headingEl.textContent || "").trim() : "";
    const ogTitle = getMetaContent('meta[property="og:title"]') || getMetaContent('meta[name="twitter:title"]');
    const ogType = getMetaContent('meta[property="og:type"]').toLowerCase();

    const candidateRaw = rawHeading || jsonLd.title || ogTitle || document.title || "";
    const cleaned = cleanMediaTitle(candidateRaw);
    const titleCleanedFallback = cleanMediaTitle(document.title || "");

    const title = cleaned.title || titleCleanedFallback.title || "";
    const releaseYear = jsonLd.releaseYear || cleaned.year || titleCleanedFallback.year || null;

    let type =
      (isEpisodesBarVisible() ? "series" : null) ||
      ids.tmdbType ||
      jsonLd.type ||
      cleaned.type ||
      titleCleanedFallback.type ||
      urlHint.type;
    if (!type) {
      type = ogType.includes("tv") || ogType.includes("episode") ? "series" : "movie";
    }

    const season = type === "series"
      ? (jsonLd.season || cleaned.season || titleCleanedFallback.season || urlHint.season || 1)
      : null;
    const episode = type === "series"
      ? (jsonLd.episode || cleaned.episode || titleCleanedFallback.episode || urlHint.episode || 1)
      : null;

    return {
      title,
      type,
      releaseYear,
      season,
      episode,
      imdbId: ids.imdbId || jsonLd.imdbId || "",
      tmdbId: ids.tmdbId || "",
      posterUrl: images.posterUrl || jsonLd.posterUrl || "",
      backdropUrl: images.backdropUrl || "",
      pageUrl: location.href,
      pageTitle: document.title || "",
    };
  }

  function isAutoPromptWatchPage() {
    if (!isHdplay4uHost(location.hostname)) return false;
    return (
      document.body?.classList.contains("is-watch") ||
      /^\/watch\//i.test(location.pathname) ||
      Boolean(document.querySelector("#player video, video#video"))
    );
  }

  function scheduleAutoPrompt() {
    if (disposed) return;
    if (!isAutoPromptWatchPage()) return;
    if (lastAutoPromptUrl === location.href) return;

    if (autoPromptTimer) clearTimeout(autoPromptTimer);
    autoPromptTimer = setTimeout(() => {
      autoPromptTimer = null;
      if (disposed || !isAutoPromptWatchPage()) return;
      if (lastAutoPromptUrl === location.href) return;
      lastAutoPromptUrl = location.href;
      triggerDetection(false);
    }, 700);
  }

  function triggerDetection(force = false) {
    if (disposed) return;
    const now = Date.now();
    if (!force && now - lastTriggerAt < 5000) return;
    lastTriggerAt = now;

    const detection = extractMetadata();
    if (!detection.title && !detection.imdbId) return;

    ext.runtime.sendMessage({
      type: "MEDIA_DETECTED",
      detection,
      force,
    }).catch?.(() => {});
  }

  function removePrompt() {
    if (activeHost && activeHost.parentNode) {
      activeHost.parentNode.removeChild(activeHost);
    }
    activeHost = null;
    activeShadow = null;
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function showConfirmPrompt(detection) {
    if (disposed) return;
    currentDetection = { ...detection };
    removePrompt();

    const host = document.createElement("div");
    host.id = "archives-scrobbler-root";
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = OVERLAY_CSS;
    shadow.appendChild(style);

    const card = makeEl("div", "card");

    // Header
    const head = makeEl("div", "head");
    const brand = makeEl("div", "brand");
    const icon = document.createElement("img");
    icon.src = ext.runtime.getURL("icons/archives-32.png");
    icon.alt = "Archives";
    brand.appendChild(icon);
    brand.appendChild(makeEl("span", "", "Confirm Scrobble"));
    head.appendChild(brand);

    const closeBtn = makeEl("button", "close-btn", "×");
    closeBtn.type = "button";
    closeBtn.title = "Dismiss";
    closeBtn.addEventListener("click", () => {
      ext.runtime.sendMessage({
        type: "DISMISS_DETECTION",
        detectionKey: currentDetection?.detectionKey,
      }).catch?.(() => {});
      removePrompt();
    });
    head.appendChild(closeBtn);
    card.appendChild(head);

    if (detection.matchSource) {
      const label =
        detection.matchSource === "omdb"
          ? "Matched via OMDb"
          : detection.matchSource === "archives"
            ? "Found in your Archives"
            : "IMDb ID detected on page";
      card.appendChild(makeEl("span", "badge", label));
    }

    // Media info row
    const mediaRow = makeEl("div", "media-row");
    const posterImg = makeEl("img", "poster");
    if (detection.posterUrl) {
      posterImg.src = detection.posterUrl;
    } else {
      posterImg.classList.add("hidden");
    }
    mediaRow.appendChild(posterImg);

    const fields = makeEl("div", "fields");

    // Title
    const titleWrap = makeEl("div");
    titleWrap.appendChild(makeEl("label", "", "Title"));
    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.value = detection.title || "";
    titleInput.placeholder = "Movie or series title";
    titleWrap.appendChild(titleInput);
    fields.appendChild(titleWrap);

    // Type + Year
    const typeYear = makeEl("div", "grid-2");
    const typeWrap = makeEl("div");
    typeWrap.appendChild(makeEl("label", "", "Type"));
    const typeSelect = document.createElement("select");
    const optMovie = makeEl("option", "", "Movie");
    optMovie.value = "movie";
    const optSeries = makeEl("option", "", "Series");
    optSeries.value = "series";
    typeSelect.append(optMovie, optSeries);
    typeSelect.value = detection.type === "series" ? "series" : "movie";
    typeWrap.appendChild(typeSelect);

    const yearWrap = makeEl("div");
    yearWrap.appendChild(makeEl("label", "", "Year"));
    const yearInput = document.createElement("input");
    yearInput.type = "number";
    yearInput.value = detection.releaseYear ? String(detection.releaseYear) : "";
    yearInput.placeholder = "2026";
    yearWrap.appendChild(yearInput);
    typeYear.append(typeWrap, yearWrap);
    fields.appendChild(typeYear);

    mediaRow.appendChild(fields);
    card.appendChild(mediaRow);

    // Series progress row (Status, Season, Episode)
    const seriesRow = makeEl("div", "grid-3");
    const statusWrap = makeEl("div");
    statusWrap.appendChild(makeEl("label", "", "Status"));
    const statusSelect = document.createElement("select");
    for (const [val, lbl] of [
      ["watching", "Watching"],
      ["completed", "Completed"],
      ["plan_to_watch", "Plan to Watch"],
      ["on_hold", "On Hold"],
      ["dropped", "Dropped"],
    ]) {
      const o = makeEl("option", "", lbl);
      o.value = val;
      statusSelect.appendChild(o);
    }
    statusSelect.value = detection.status || (typeSelect.value === "series" ? "watching" : "completed");
    statusWrap.appendChild(statusSelect);

    const seasonWrap = makeEl("div");
    seasonWrap.appendChild(makeEl("label", "", "Season"));
    const seasonInput = document.createElement("input");
    seasonInput.type = "number";
    seasonInput.min = "1";
    seasonInput.value = detection.season ? String(detection.season) : "1";
    seasonWrap.appendChild(seasonInput);

    const episodeWrap = makeEl("div");
    episodeWrap.appendChild(makeEl("label", "", "Episode"));
    const episodeInput = document.createElement("input");
    episodeInput.type = "number";
    episodeInput.min = "1";
    episodeInput.value = detection.episode ? String(detection.episode) : "1";
    episodeWrap.appendChild(episodeInput);

    seriesRow.append(statusWrap, seasonWrap, episodeWrap);
    card.appendChild(seriesRow);

    function syncSeriesVisibility() {
      const isSeries = typeSelect.value === "series";
      seasonWrap.classList.toggle("hidden", !isSeries);
      episodeWrap.classList.toggle("hidden", !isSeries);
      seriesRow.style.gridTemplateColumns = isSeries ? "1.2fr 0.9fr 0.9fr" : "1fr";
    }
    typeSelect.addEventListener("change", () => {
      statusSelect.value = typeSelect.value === "series" ? "watching" : "completed";
      syncSeriesVisibility();
    });
    syncSeriesVisibility();

    // IMDb ID + Lookup
    const imdbRow = makeEl("div", "inline-row");
    const imdbWrap = makeEl("div");
    imdbWrap.appendChild(makeEl("label", "", "IMDb ID (required)"));
    const imdbInput = document.createElement("input");
    imdbInput.type = "text";
    imdbInput.value = detection.imdbId || "";
    imdbInput.placeholder = "tt1375666";
    imdbWrap.appendChild(imdbInput);

    const lookupBtn = makeEl("button", "btn btn-ghost btn-sm", "Lookup");
    lookupBtn.type = "button";
    imdbRow.append(imdbWrap, lookupBtn);
    card.appendChild(imdbRow);

    const msgBox = makeEl("div", "msg hidden");
    card.appendChild(msgBox);

    function showMsg(text, kind) {
      msgBox.textContent = text;
      msgBox.className = `msg ${kind}`;
    }

    lookupBtn.addEventListener("click", async () => {
      const q = imdbInput.value.trim() || titleInput.value.trim();
      if (!q) {
        showMsg("Enter a title or IMDb ID first.", "err");
        return;
      }
      lookupBtn.disabled = true;
      lookupBtn.textContent = "...";
      try {
        const res = await ext.runtime.sendMessage({ type: "LOOKUP_METADATA", query: q });
        if (res?.ok && res.match) {
          const m = res.match;
          if (m.title) titleInput.value = m.title;
          if (m.imdbId) imdbInput.value = m.imdbId;
          if (m.releaseYear) yearInput.value = String(m.releaseYear);
          if (m.posterUrl) {
            posterImg.src = m.posterUrl;
            posterImg.classList.remove("hidden");
            currentDetection.posterUrl = m.posterUrl;
          }
          if (m.type && !(typeSelect.value === "series" && episodeInput.value)) {
            typeSelect.value = m.type;
            syncSeriesVisibility();
          }
          showMsg(`Matched via ${res.source === "omdb" ? "OMDb" : "Archives"}.`, "ok");
        } else {
          showMsg("No match found. Enter the IMDb ID manually.", "err");
        }
      } catch (err) {
        showMsg(err?.message || "Lookup failed.", "err");
      } finally {
        lookupBtn.disabled = false;
        lookupBtn.textContent = "Lookup";
      }
    });

    // Actions
    const actions = makeEl("div", "actions");
    const dismissBtn = makeEl("button", "btn btn-ghost", "Not Now");
    dismissBtn.type = "button";
    dismissBtn.addEventListener("click", () => {
      ext.runtime.sendMessage({
        type: "DISMISS_DETECTION",
        detectionKey: currentDetection?.detectionKey,
      }).catch?.(() => {});
      removePrompt();
    });

    const confirmBtn = makeEl("button", "btn btn-primary", "Confirm & Scrobble");
    confirmBtn.type = "button";
    confirmBtn.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Scrobbling...";
      msgBox.classList.add("hidden");

      const payload = {
        title: titleInput.value.trim(),
        type: typeSelect.value,
        imdbId: imdbInput.value.trim(),
        tmdbId: currentDetection?.tmdbId || undefined,
        releaseYear: yearInput.value ? Number(yearInput.value) : undefined,
        posterUrl: currentDetection?.posterUrl || undefined,
        backdropUrl: currentDetection?.backdropUrl || undefined,
        status: statusSelect.value,
        season: typeSelect.value === "series" ? Number(seasonInput.value || 1) : undefined,
        episode: typeSelect.value === "series" ? Number(episodeInput.value || 1) : undefined,
      };

      try {
        const res = await ext.runtime.sendMessage({
          type: "CONFIRM_SCROBBLE",
          payload,
          detectionKey: currentDetection?.detectionKey,
        });
        if (res?.ok) {
          showMsg("Scrobbled to Archives!", "ok");
          confirmBtn.textContent = "Saved";
          setTimeout(() => removePrompt(), 1800);
        } else {
          showMsg(res?.error || "Could not scrobble title.", "err");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Confirm & Scrobble";
        }
      } catch (err) {
        showMsg(err?.message || "Extension error.", "err");
        confirmBtn.disabled = false;
        confirmBtn.textContent = "Confirm & Scrobble";
      }
    });

    actions.append(dismissBtn, confirmBtn);
    card.appendChild(actions);

    shadow.appendChild(card);
    (document.body || document.documentElement).appendChild(host);
    activeHost = host;
    activeShadow = shadow;
  }

  // Bind any local <video> elements in the top frame
  function bindVideo(video) {
    if (!video || video.__archivesTopBound) return;
    video.__archivesTopBound = true;

    const onPlay = () => {
      const dur = Number(video.duration) || 0;
      if (dur > 0 && dur < 90) return;
      triggerDetection(false);
    };

    video.addEventListener("playing", onPlay, { passive: true });
    video.addEventListener(
      "timeupdate",
      () => {
        if (video.currentTime >= 2) onPlay();
      },
      { passive: true }
    );

    if (!video.paused && video.readyState >= 2) {
      onPlay();
    }
  }

  function scanVideos() {
    document.querySelectorAll("video").forEach(bindVideo);
  }

  scanVideos();
  scheduleAutoPrompt();

  const domObserver = new MutationObserver(() => {
    if (disposed) return;
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      lastTriggerAt = 0;
      lastAutoPromptUrl = "";
      removePrompt();
      scheduleAutoPrompt();
    }
    scanVideos();
  });
  domObserver.observe(document.documentElement || document.body, {
    childList: true,
    subtree: true,
  });

  ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "ARCHIVES_PING") {
      sendResponse({ ok: true, disposed });
      return;
    }

    if (msg?.type === "ARCHIVES_SITE_ENABLED") {
      if (disposed) {
        disposed = false;
        domObserver.observe(document.documentElement || document.body, {
          childList: true,
          subtree: true,
        });
        scanVideos();
      }
      lastAutoPromptUrl = "";
      scheduleAutoPrompt();
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "ARCHIVES_SITE_DISABLED") {
      disposed = true;
      if (autoPromptTimer) {
        clearTimeout(autoPromptTimer);
        autoPromptTimer = null;
      }
      lastAutoPromptUrl = "";
      removePrompt();
      domObserver.disconnect();
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "CHILD_FRAME_PLAYING") {
      triggerDetection(false);
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "REQUEST_METADATA_NOW") {
      triggerDetection(Boolean(msg.force));
      sendResponse({ ok: true, detection: extractMetadata() });
      return;
    }

    if (msg?.type === "SHOW_CONFIRM_PROMPT" && msg.detection) {
      showConfirmPrompt(msg.detection);
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "HIDE_CONFIRM_PROMPT") {
      removePrompt();
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "PROMPT_RESULT" && msg.ok) {
      removePrompt();
      sendResponse({ ok: true });
      return;
    }
  });
})();
