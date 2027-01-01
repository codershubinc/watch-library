function buildAuthHeaders(apiKey, includeJson) {
  const headers = { Accept: "application/json" };
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  if (apiKey && String(apiKey).trim()) {
    headers.Authorization = `Bearer ${String(apiKey).trim()}`;
  }
  return headers;
}

async function fetchJsonWithTimeout(url, options, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, data: json, rawText: text };
  } finally {
    clearTimeout(timer);
  }
}

async function testArchivesConnection(settings) {
  const baseUrl = normalizeServerUrl(settings?.serverUrl);
  if (!baseUrl) {
    return { ok: false, error: "Server URL is required." };
  }

  try {
    const statusRes = await fetchJsonWithTimeout(`${baseUrl}/api/v1/status`, {
      method: "GET",
      headers: buildAuthHeaders(settings.apiKey, false),
    });

    if (!statusRes.ok) {
      // Fallback to legacy /api/status for older deployments
      const legacy = await fetchJsonWithTimeout(`${baseUrl}/api/status`, {
        method: "GET",
        headers: buildAuthHeaders(settings.apiKey, false),
      });
      if (!legacy.ok) {
        return { ok: false, error: `Server returned HTTP ${statusRes.status}` };
      }
      return {
        ok: true,
        connected: Boolean(legacy.data?.connected),
        storage: legacy.data?.type || "local",
        apiVersion: "legacy",
        message: legacy.data?.message || "Connected",
      };
    }

    return {
      ok: true,
      connected: Boolean(statusRes.data?.connected),
      storage: statusRes.data?.type || "local",
      apiVersion: statusRes.data?.apiVersion || "v1",
      message: statusRes.data?.message || "Connected",
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === "AbortError" ? "Connection timed out." : (err?.message || "Could not reach Archives server."),
    };
  }
}

/**
 * Resolves metadata (imdbId, poster, year, type) using Archives' OMDb proxy
 * first, then falling back to existing Archives library title lookup.
 */
async function lookupMetadata(query, settings) {
  const baseUrl = normalizeServerUrl(settings?.serverUrl);
  const q = String(query || "").trim();
  if (!baseUrl || !q) return { ok: false, source: null, match: null };

  // 1. Try OMDb proxy via Archives
  try {
    const omdbRes = await fetchJsonWithTimeout(
      `${baseUrl}/api/v1/watch/omdb?t=${encodeURIComponent(q)}`,
      {
        method: "GET",
        headers: buildAuthHeaders(settings.apiKey, false),
      },
      7000
    );

    if (omdbRes.ok && omdbRes.data && omdbRes.data.imdbID) {
      const d = omdbRes.data;
      const parsedYear = d.Year ? parseInt(String(d.Year), 10) : null;
      return {
        ok: true,
        source: "omdb",
        match: {
          title: d.Title || q,
          imdbId: d.imdbID,
          type: d.Type === "series" ? "series" : "movie",
          releaseYear: parsedYear && !isNaN(parsedYear) ? parsedYear : null,
          posterUrl: d.Poster && d.Poster !== "N/A" ? d.Poster : "",
          genres: d.Genre && d.Genre !== "N/A" ? String(d.Genre).split(",").map((g) => g.trim()).filter(Boolean) : [],
          plot: d.Plot && d.Plot !== "N/A" ? d.Plot : "",
        },
      };
    }
  } catch {
    // Continue to local lookup fallback
  }

  // 2. Fallback: look up already-cataloged title in Archives
  try {
    const param = /^tt\d{5,}$/i.test(q) ? `imdbId=${encodeURIComponent(q)}` : `title=${encodeURIComponent(q)}`;
    const libRes = await fetchJsonWithTimeout(
      `${baseUrl}/api/v1/watch/imdb?${param}`,
      {
        method: "GET",
        headers: buildAuthHeaders(settings.apiKey, false),
      },
      7000
    );

    if (libRes.ok && libRes.data?.item) {
      const item = libRes.data.item;
      return {
        ok: true,
        source: "archives",
        match: {
          title: item.title || q,
          imdbId: item.imdbId || "",
          tmdbId: item.tmdbId || "",
          type: item.type === "series" ? "series" : "movie",
          releaseYear: item.releaseYear || null,
          posterUrl: item.posterUrl || "",
          genres: Array.isArray(item.genres) ? item.genres : [],
          plot: item.plot || "",
        },
      };
    }
  } catch {
    // Ignore
  }

  return { ok: false, source: null, match: null };
}

async function sendScrobbleToArchives(payload, settings) {
  const baseUrl = normalizeServerUrl(settings?.serverUrl);
  if (!baseUrl) {
    return { ok: false, error: "Configure your Archives server URL first." };
  }
  if (!settings?.apiKey) {
    return { ok: false, error: "API key or admin token is required to scrobble." };
  }
  if (!payload?.imdbId || !/^tt\d{5,}$/i.test(String(payload.imdbId).trim())) {
    return { ok: false, error: "A valid IMDb ID (e.g. tt1375666) is required. Click Lookup to search automatically." };
  }

  const body = {
    title: String(payload.title || "").trim() || undefined,
    type: payload.type === "series" ? "series" : "movie",
    imdbId: String(payload.imdbId).trim(),
    tmdbId: payload.tmdbId ? String(payload.tmdbId).trim() : undefined,
    releaseYear: payload.releaseYear ? Number(payload.releaseYear) : undefined,
    posterUrl: payload.posterUrl ? String(payload.posterUrl).trim() : undefined,
    backdropUrl: payload.backdropUrl ? String(payload.backdropUrl).trim() : undefined,
    status: payload.status || (payload.type === "series" ? "watching" : "completed"),
  };

  if (body.type === "series") {
    if (payload.season !== undefined && payload.season !== "" && !isNaN(Number(payload.season))) {
      body.season = Number(payload.season);
    }
    if (payload.episode !== undefined && payload.episode !== "" && !isNaN(Number(payload.episode))) {
      body.episode = Number(payload.episode);
    }
  }

  if (payload.rating !== undefined && payload.rating !== "" && payload.rating !== null) {
    const r = Number(payload.rating);
    if (!isNaN(r) && r >= 0 && r <= 10) {
      body.rating = r;
    }
  }

  try {
    let res = await fetchJsonWithTimeout(
      `${baseUrl}/api/v1/watch/webhooks/scrobble`,
      {
        method: "POST",
        headers: buildAuthHeaders(settings.apiKey, true),
        body: JSON.stringify(body),
      },
      10000
    );

    if (res.status === 404) {
      res = await fetchJsonWithTimeout(
        `${baseUrl}/api/webhooks/scrobble`,
        {
          method: "POST",
          headers: buildAuthHeaders(settings.apiKey, true),
          body: JSON.stringify(body),
        },
        10000
      );
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: res.data?.error || `Scrobble failed (HTTP ${res.status})`,
      };
    }

    return {
      ok: true,
      action: res.data?.action || "scrobbled",
      item: res.data?.item || null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === "AbortError" ? "Scrobble request timed out." : (err?.message || "Network error while scrobbling."),
    };
  }
}
