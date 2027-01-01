const ext = typeof browser !== "undefined" ? browser : chrome;

let state = {
  settings: {
    serverUrl: "http://localhost:3001",
    apiKey: "",
    enableHdplay4u: false,
    enabledSites: [],
    showInPagePrompt: true,
  },
  recentScrobbles: [],
  activeTab: null,
  pending: null,
};

const $ = (id) => document.getElementById(id);

function showMsg(id, text, kind = "info") {
  const el = $(id);
  if (!el) return;
  if (!text) {
    el.className = "status-msg hidden";
    el.textContent = "";
    return;
  }
  el.textContent = text;
  el.className = `status-msg ${kind}`;
}

function setActiveTabUI(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  ["scrobble", "settings", "history"].forEach((name) => {
    $(`tab-${name}`).classList.toggle("hidden", name !== tabName);
  });
}

function syncPendingSeriesVisibility() {
  const isSeries = $("p-type").value === "series";
  $("p-season-wrap").classList.toggle("hidden", !isSeries);
  $("p-episode-wrap").classList.toggle("hidden", !isSeries);
  $("p-series-row").style.gridTemplateColumns = isSeries ? "1.3fr 0.85fr 0.85fr" : "1fr";
}

function renderPending(pending) {
  const card = $("pending-card");
  if (!pending) {
    card.classList.add("hidden");
    return;
  }

  card.classList.remove("hidden");
  $("p-title").value = pending.title || "";
  $("p-type").value = pending.type === "series" ? "series" : "movie";
  $("p-year").value = pending.releaseYear ? String(pending.releaseYear) : "";
  $("p-status").value = pending.status || ($("p-type").value === "series" ? "watching" : "completed");
  $("p-season").value = pending.season ? String(pending.season) : "1";
  $("p-episode").value = pending.episode ? String(pending.episode) : "1";
  $("p-imdb").value = pending.imdbId || "";
  $("p-rating").value = pending.rating !== undefined && pending.rating !== "" ? String(pending.rating) : "";

  const poster = $("p-poster");
  if (pending.posterUrl) {
    poster.src = pending.posterUrl;
    poster.classList.remove("hidden");
  } else {
    poster.classList.add("hidden");
  }

  const srcBadge = $("pending-source");
  if (pending.matchSource) {
    srcBadge.textContent =
      pending.matchSource === "omdb"
        ? "OMDb Match"
        : pending.matchSource === "archives"
          ? "In Archives"
          : "Page ID";
    srcBadge.classList.remove("hidden");
  } else {
    srcBadge.classList.add("hidden");
  }

  syncPendingSeriesVisibility();
}

function renderCustomSites(sites) {
  const card = $("custom-sites-card");
  const list = $("custom-sites-list");
  list.replaceChildren();

  if (!Array.isArray(sites) || sites.length === 0) {
    card.classList.add("hidden");
    return;
  }

  card.classList.remove("hidden");
  for (const host of sites) {
    const chip = document.createElement("div");
    chip.className = "site-chip";

    const label = document.createElement("span");
    label.textContent = host;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-remove";
    btn.title = `Disable ${host}`;
    btn.textContent = "×";
    btn.addEventListener("click", async () => {
      const nextSites = state.settings.enabledSites.filter((s) => s !== host);
      await saveSettingsPatch({ enabledSites: nextSites });
    });

    chip.append(label, btn);
    list.appendChild(chip);
  }
}

function renderHistory(items) {
  const container = $("history-list");
  container.replaceChildren();

  if (!Array.isArray(items) || items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No confirmed scrobbles yet.";
    container.appendChild(empty);
    return;
  }

  for (const entry of items) {
    const row = document.createElement("div");
    row.className = "history-item";

    const left = document.createElement("div");
    left.style.minWidth = "0";

    const title = document.createElement("div");
    title.className = "history-title";
    title.textContent = entry.title || entry.imdbId || "Untitled";

    const meta = document.createElement("div");
    meta.className = "history-meta";
    const parts = [];
    if (entry.type === "series" && entry.season && entry.episode) {
      parts.push(`S${entry.season}E${entry.episode}`);
    }
    if (entry.imdbId) parts.push(entry.imdbId);
    if (entry.scrobbledAt) {
      parts.push(new Date(entry.scrobbledAt).toLocaleString());
    }
    meta.textContent = parts.join(" • ");

    left.append(title, meta);

    const badge = document.createElement("span");
    badge.className = "badge-type";
    badge.textContent = entry.type === "series" ? "Series" : "Movie";

    row.append(left, badge);
    container.appendChild(row);
  }
}

function render() {
  const { settings, activeTab, pending, recentScrobbles } = state;
  const host = activeTab?.hostname || "";

  $("active-host-label").textContent = host || "no site";
  $("toggle-hdplay4u").checked = Boolean(settings.enableHdplay4u);
  $("toggle-overlay").checked = settings.showInPagePrompt !== false;

  const pill = $("site-pill");
  const pillText = $("site-pill-text");
  if (activeTab?.isEnabled) {
    pill.className = "pill ok";
    pillText.textContent = "Active";
  } else if (activeTab?.isHdplay4u) {
    pill.className = "pill warn";
    pillText.textContent = "Opt-in off";
  } else {
    pill.className = "pill";
    pillText.textContent = "Off";
  }

  // Show per-host toggle only for non-hdplay4u http(s) hosts
  const customRow = $("custom-tab-toggle-row");
  if (host && !activeTab?.isHdplay4u) {
    customRow.classList.remove("hidden");
    const bareHost = host.replace(/^www\./, "");
    $("custom-tab-host-title").textContent = `Enable ${bareHost}`;
    $("toggle-current-site").checked = settings.enabledSites.includes(bareHost);
  } else {
    customRow.classList.add("hidden");
  }

  const detectBtn = $("btn-detect-now");
  detectBtn.disabled = !activeTab?.isEnabled;
  if (!activeTab?.isEnabled) {
    showMsg(
      "scrobble-msg",
      activeTab?.isHdplay4u
        ? "Scrobbling is OFF for hdplay4u.* — flip the switch above to enable it."
        : "This site is not opted in. Enable a site toggle above before scrobbling.",
      "info"
    );
  } else if (!settings.apiKey) {
    showMsg(
      "scrobble-msg",
      "Site enabled. Add your Archives API key in Settings to confirm & scrobble.",
      "info"
    );
  } else {
    showMsg("scrobble-msg", "", "");
  }

  $("cfg-server").value = settings.serverUrl || "http://localhost:3001";
  $("cfg-key").value = settings.apiKey || "";

  renderPending(pending);
  renderCustomSites(settings.enabledSites);
  renderHistory(recentScrobbles);
}

async function refreshState() {
  const res = await ext.runtime.sendMessage({ type: "GET_POPUP_STATE" });
  if (res?.ok) {
    state = {
      settings: res.settings,
      recentScrobbles: res.recentScrobbles || [],
      activeTab: res.activeTab,
      pending: res.pending,
    };
    render();
  }
}

async function saveSettingsPatch(patch) {
  const res = await ext.runtime.sendMessage({ type: "SAVE_SETTINGS", patch });
  if (res?.ok) {
    await refreshState();
  }
}

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => setActiveTabUI(btn.dataset.tab));
});

// Site opt-in toggles
$("toggle-hdplay4u").addEventListener("change", async (e) => {
  await saveSettingsPatch({ enableHdplay4u: e.target.checked });
});

$("toggle-current-site").addEventListener("change", async (e) => {
  const host = state.activeTab?.hostname?.replace(/^www\./, "");
  if (!host) return;
  const set = new Set(state.settings.enabledSites);
  if (e.target.checked) {
    set.add(host);
  } else {
    set.delete(host);
  }
  await saveSettingsPatch({ enabledSites: Array.from(set) });
});

$("toggle-overlay").addEventListener("change", async (e) => {
  await saveSettingsPatch({ showInPagePrompt: e.target.checked });
});

// Detect now
$("btn-detect-now").addEventListener("click", async () => {
  const btn = $("btn-detect-now");
  btn.disabled = true;
  btn.textContent = "Inspecting tab...";
  showMsg("scrobble-msg", "", "");
  try {
    const res = await ext.runtime.sendMessage({ type: "DETECT_ACTIVE_TAB" });
    if (!res?.ok) {
      showMsg("scrobble-msg", res?.error || "Could not detect media on this tab.", "err");
    } else {
      setTimeout(() => refreshState(), 600);
    }
  } catch (err) {
    showMsg("scrobble-msg", err?.message || "Detection failed.", "err");
  } finally {
    btn.disabled = !state.activeTab?.isEnabled;
    btn.textContent = "Detect Movie / Series on Active Tab";
  }
});

// Pending card controls
$("p-type").addEventListener("change", () => {
  $("p-status").value = $("p-type").value === "series" ? "watching" : "completed";
  syncPendingSeriesVisibility();
});

$("btn-lookup").addEventListener("click", async () => {
  const query = $("p-imdb").value.trim() || $("p-title").value.trim();
  if (!query) {
    showMsg("p-msg", "Enter a title or IMDb ID first.", "err");
    return;
  }
  const btn = $("btn-lookup");
  btn.disabled = true;
  btn.textContent = "...";
  try {
    const res = await ext.runtime.sendMessage({ type: "LOOKUP_METADATA", query });
    if (res?.ok && res.match) {
      const m = res.match;
      if (m.title) $("p-title").value = m.title;
      if (m.imdbId) $("p-imdb").value = m.imdbId;
      if (m.releaseYear) $("p-year").value = String(m.releaseYear);
      if (m.posterUrl) {
        $("p-poster").src = m.posterUrl;
        $("p-poster").classList.remove("hidden");
        if (state.pending) state.pending.posterUrl = m.posterUrl;
      }
      if (m.type && !($("p-type").value === "series" && state.pending?.episode)) {
        $("p-type").value = m.type;
        syncPendingSeriesVisibility();
      }
      showMsg("p-msg", `Matched via ${res.source === "omdb" ? "OMDb" : "Archives"}.`, "ok");
    } else {
      showMsg("p-msg", "No match found. Enter the IMDb ID manually.", "err");
    }
  } catch (err) {
    showMsg("p-msg", err?.message || "Lookup failed.", "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Lookup";
  }
});

$("btn-dismiss").addEventListener("click", async () => {
  await ext.runtime.sendMessage({
    type: "DISMISS_DETECTION",
    tabId: state.activeTab?.id,
    detectionKey: state.pending?.detectionKey,
  });
  await refreshState();
});

$("btn-confirm").addEventListener("click", async () => {
  const btn = $("btn-confirm");
  btn.disabled = true;
  btn.textContent = "Scrobbling...";
  showMsg("p-msg", "", "");

  const type = $("p-type").value;
  const payload = {
    title: $("p-title").value.trim(),
    type,
    imdbId: $("p-imdb").value.trim(),
    tmdbId: state.pending?.tmdbId || undefined,
    releaseYear: $("p-year").value ? Number($("p-year").value) : undefined,
    posterUrl: state.pending?.posterUrl || undefined,
    backdropUrl: state.pending?.backdropUrl || undefined,
    status: $("p-status").value,
    season: type === "series" ? Number($("p-season").value || 1) : undefined,
    episode: type === "series" ? Number($("p-episode").value || 1) : undefined,
    rating: $("p-rating").value !== "" ? Number($("p-rating").value) : undefined,
  };

  try {
    const res = await ext.runtime.sendMessage({
      type: "CONFIRM_SCROBBLE",
      payload,
      tabId: state.activeTab?.id,
      detectionKey: state.pending?.detectionKey,
    });

    if (res?.ok) {
      showMsg("scrobble-msg", `Scrobbled "${payload.title || payload.imdbId}" to Archives!`, "ok");
      await refreshState();
    } else {
      showMsg("p-msg", res?.error || "Failed to scrobble.", "err");
    }
  } catch (err) {
    showMsg("p-msg", err?.message || "Error scrobbling.", "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Confirm & Scrobble";
  }
});

// Settings controls
$("btn-toggle-key").addEventListener("click", () => {
  const input = $("cfg-key");
  const isPw = input.type === "password";
  input.type = isPw ? "text" : "password";
  $("btn-toggle-key").textContent = isPw ? "Hide" : "Show";
});

$("btn-save").addEventListener("click", async () => {
  const serverUrl = $("cfg-server").value.trim();
  const apiKey = $("cfg-key").value.trim();
  await saveSettingsPatch({ serverUrl, apiKey });
  showMsg("cfg-msg", "Settings saved.", "ok");
});

$("btn-test").addEventListener("click", async () => {
  const btn = $("btn-test");
  btn.disabled = true;
  btn.textContent = "Testing...";
  showMsg("cfg-msg", "", "");
  try {
    const res = await ext.runtime.sendMessage({
      type: "TEST_CONNECTION",
      serverUrl: $("cfg-server").value.trim(),
      apiKey: $("cfg-key").value.trim(),
    });
    if (res?.ok) {
      showMsg(
        "cfg-msg",
        `Connected (${res.apiVersion}, storage: ${res.storage}).`,
        "ok"
      );
    } else {
      showMsg("cfg-msg", res?.error || "Connection failed.", "err");
    }
  } catch (err) {
    showMsg("cfg-msg", err?.message || "Connection test failed.", "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Test";
  }
});

// History
$("btn-clear-history").addEventListener("click", async () => {
  await ext.runtime.sendMessage({ type: "CLEAR_HISTORY" });
  await refreshState();
});

refreshState();
