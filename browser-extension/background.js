/* Archives Watch Scrobbler - Background Script (Firefox/Zen MV3) */

const pendingByTab = new Map();       // tabId -> detection payload waiting for user confirmation
const dismissedKeysByTab = new Map(); // tabId -> Set<detectionKey>
const scrobbledKeys = new Set();      // detectionKeys confirmed & scrobbled in this browser session
const lastInjectedUrlByTab = new Map();

function applyActionIcon() {
  try {
    ext.action?.setIcon?.({
      path: {
        16: "icons/archives-16.png",
        32: "icons/archives-32.png",
        48: "icons/archives-48.png",
        64: "icons/archives-64.png",
        128: "icons/archives-128.png",
      },
    });
  } catch (_) {}
}

function setTabBadge(tabId, text, color = "#f59e0b") {
  if (tabId == null || !ext.action?.setBadgeText) return;
  try {
    ext.action.setBadgeText({ tabId, text: text || "" });
    if (text && ext.action.setBadgeBackgroundColor) {
      ext.action.setBadgeBackgroundColor({ tabId, color });
    }
  } catch (_) {}
}

function clearTabState(tabId) {
  pendingByTab.delete(tabId);
  dismissedKeysByTab.delete(tabId);
  lastInjectedUrlByTab.delete(tabId);
  setTabBadge(tabId, "");
}

function getDismissedSet(tabId) {
  let set = dismissedKeysByTab.get(tabId);
  if (!set) {
    set = new Set();
    dismissedKeysByTab.set(tabId, set);
  }
  return set;
}

async function injectWatchersIfEnabled(tabId, rawUrl) {
  if (!tabId || !rawUrl || !/^https?:\/\//i.test(rawUrl)) return false;

  const settings = await getSettings();
  if (!isSiteEnabled(rawUrl, settings)) {
    if (pendingByTab.has(tabId)) {
      clearTabState(tabId);
    }
    return false;
  }

  let alreadyInjected = false;
  try {
    const ping = await ext.tabs.sendMessage(tabId, { type: "ARCHIVES_PING" }, { frameId: 0 });
    if (ping?.ok) {
      alreadyInjected = true;
      await ext.tabs.sendMessage(tabId, { type: "ARCHIVES_SITE_ENABLED" }, { frameId: 0 }).catch(() => {});
    }
  } catch (_) {
    alreadyInjected = false;
  }

  if (!alreadyInjected) {
    try {
      await ext.scripting.insertCSS({
        target: { tabId, frameIds: [0] },
        files: ["content.css"],
      });
    } catch (_) {
      // Ignore duplicate CSS insertion or restricted page errors
    }

    try {
      await ext.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        files: ["lib/config.js", "content.js"],
      });
    } catch (err) {
      console.warn("[Archives Scrobbler] Top-frame inject failed:", err?.message || err);
      return false;
    }
  }

  try {
    await ext.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ["frame-watcher.js"],
    });
  } catch (_) {
    // Some cross-origin/sandboxed subframes may block injection; top-frame detection still works.
  }

  lastInjectedUrlByTab.set(tabId, rawUrl);
  return true;
}

async function syncAllOpenTabs() {
  try {
    const settings = await getSettings();
    const tabs = await ext.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const tab of tabs) {
      if (!tab?.id || !tab?.url) continue;
      if (isSiteEnabled(tab.url, settings)) {
        await injectWatchersIfEnabled(tab.id, tab.url);
      } else {
        if (pendingByTab.has(tab.id)) clearTabState(tab.id);
        try {
          await ext.tabs.sendMessage(tab.id, { type: "ARCHIVES_SITE_DISABLED" }, { frameId: 0 });
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn("[Archives Scrobbler] Failed syncing open tabs:", err?.message || err);
  }
}

async function recordScrobbleHistory(entry) {
  const settings = await getSettings();
  const next = [entry, ...settings.recentScrobbles].slice(0, MAX_HISTORY_ITEMS);
  await ext.storage.local.set({ recentScrobbles: next });
  return next;
}

async function handleMediaDetected(tabId, rawDetection, force) {
  if (!tabId || !rawDetection) return { ok: false, ignored: true };

  let tab;
  try {
    tab = await ext.tabs.get(tabId);
  } catch {
    return { ok: false, ignored: true };
  }

  const settings = await getSettings();
  if (!isSiteEnabled(tab.url || rawDetection.pageUrl, settings)) {
    return { ok: false, ignored: true, reason: "site_disabled" };
  }

  const baseDetection = {
    title: String(rawDetection.title || "").trim(),
    type: rawDetection.type === "series" ? "series" : "movie",
    releaseYear: rawDetection.releaseYear || null,
    season: rawDetection.type === "series" ? (rawDetection.season || 1) : null,
    episode: rawDetection.type === "series" ? (rawDetection.episode || 1) : null,
    imdbId: String(rawDetection.imdbId || "").trim(),
    tmdbId: String(rawDetection.tmdbId || "").trim(),
    posterUrl: String(rawDetection.posterUrl || "").trim(),
    backdropUrl: String(rawDetection.backdropUrl || "").trim(),
    status: rawDetection.type === "series" ? "watching" : "completed",
    rating: "",
    pageUrl: tab.url || rawDetection.pageUrl || "",
    pageTitle: rawDetection.pageTitle || tab.title || "",
    matchSource: rawDetection.imdbId ? "page" : null,
    detectedAt: new Date().toISOString(),
    tabId,
  };

  if (!baseDetection.title && !baseDetection.imdbId) {
    return { ok: false, ignored: true, reason: "empty_title" };
  }

  const initialKey = buildDetectionKey(baseDetection);
  const dismissed = getDismissedSet(tabId);

  if (!force && (dismissed.has(initialKey) || scrobbledKeys.has(initialKey))) {
    return { ok: false, ignored: true, reason: "already_handled" };
  }

  // Enrich with OMDb proxy (or existing Archives entry) if IMDb ID or poster is missing
  let enriched = { ...baseDetection };
  if (settings.serverUrl && (enriched.imdbId || enriched.title)) {
    const query = enriched.imdbId || enriched.title;
    const lookup = await lookupMetadata(query, settings);
    if (lookup.ok && lookup.match) {
      const m = lookup.match;
      enriched = {
        ...enriched,
        title: m.title || enriched.title,
        imdbId: enriched.imdbId || m.imdbId || "",
        tmdbId: enriched.tmdbId || m.tmdbId || "",
        releaseYear: enriched.releaseYear || m.releaseYear || null,
        posterUrl: enriched.posterUrl || m.posterUrl || "",
        backdropUrl: enriched.backdropUrl || "",
        // Keep explicit series episode info detected from the page when present
        type: (enriched.season && enriched.episode) ? "series" : (m.type || enriched.type),
        status: ((enriched.season && enriched.episode) || m.type === "series") ? "watching" : "completed",
        matchSource: lookup.source,
      };
    }
  }

  const finalKey = buildDetectionKey(enriched);
  enriched.detectionKey = finalKey;

  if (!force && (dismissed.has(finalKey) || scrobbledKeys.has(finalKey))) {
    return { ok: false, ignored: true, reason: "already_handled" };
  }

  pendingByTab.set(tabId, enriched);
  setTabBadge(tabId, "!", "#f59e0b");

  if (settings.showInPagePrompt || force) {
    try {
      await ext.tabs.sendMessage(
        tabId,
        { type: "SHOW_CONFIRM_PROMPT", detection: enriched },
        { frameId: 0 }
      );
    } catch (_) {
      // Popup still holds the pending item even if content script is unavailable.
    }
  }

  return { ok: true, detection: enriched };
}

ext.runtime.onInstalled.addListener(() => {
  applyActionIcon();
});

ext.runtime.onStartup?.addListener(() => {
  applyActionIcon();
});

applyActionIcon();

ext.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url && lastInjectedUrlByTab.get(tabId) !== changeInfo.url) {
    pendingByTab.delete(tabId);
    setTabBadge(tabId, "");
  }
  const url = changeInfo.url || tab?.url;
  if ((changeInfo.status === "complete" || changeInfo.url) && url) {
    injectWatchersIfEnabled(tabId, url);
  }
});

ext.tabs.onRemoved.addListener((tabId) => {
  clearTabState(tabId);
});

ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const senderTabId = sender?.tab?.id;

    if (msg?.type === "IFRAME_VIDEO_PLAYING") {
      if (!senderTabId) {
        sendResponse({ ok: false });
        return;
      }
      const settings = await getSettings();
      const topTab = await ext.tabs.get(senderTabId).catch(() => null);
      if (!topTab?.url || !isSiteEnabled(topTab.url, settings)) {
        sendResponse({ ok: false, ignored: true });
        return;
      }
      try {
        await ext.tabs.sendMessage(
          senderTabId,
          {
            type: "CHILD_FRAME_PLAYING",
            duration: msg.duration || 0,
            currentTime: msg.currentTime || 0,
          },
          { frameId: 0 }
        );
      } catch (_) {}
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "MEDIA_DETECTED") {
      const targetTabId = senderTabId || msg.tabId;
      const result = await handleMediaDetected(targetTabId, msg.detection, Boolean(msg.force));
      sendResponse(result);
      return;
    }

    if (msg?.type === "CONFIRM_SCROBBLE") {
      const settings = await getSettings();
      const result = await sendScrobbleToArchives(msg.payload, settings);

      if (result.ok) {
        const key = msg.detectionKey || buildDetectionKey(msg.payload);
        scrobbledKeys.add(key);

        const targetTabId = senderTabId || msg.tabId;
        if (targetTabId != null) {
          pendingByTab.delete(targetTabId);
          setTabBadge(targetTabId, "");
          try {
            await ext.tabs.sendMessage(
              targetTabId,
              { type: "PROMPT_RESULT", ok: true, item: result.item, action: result.action },
              { frameId: 0 }
            );
          } catch (_) {}
        }

        const historyEntry = {
          id: result.item?.id || `${Date.now()}`,
          title: result.item?.title || msg.payload?.title || msg.payload?.imdbId,
          type: result.item?.type || msg.payload?.type || "movie",
          imdbId: result.item?.imdbId || msg.payload?.imdbId,
          season: result.item?.progress?.season ?? msg.payload?.season ?? null,
          episode: result.item?.progress?.episode ?? msg.payload?.episode ?? null,
          action: result.action,
          scrobbledAt: new Date().toISOString(),
        };
        const recentScrobbles = await recordScrobbleHistory(historyEntry);

        try {
          ext.notifications?.create?.({
            type: "basic",
            iconUrl: "icons/archives-128.png",
            title: "Scrobbled to Archives",
            message:
              historyEntry.type === "series" && historyEntry.season && historyEntry.episode
                ? `${historyEntry.title} — S${historyEntry.season}E${historyEntry.episode}`
                : historyEntry.title,
          });
        } catch (_) {}

        sendResponse({ ...result, recentScrobbles });
        return;
      }

      sendResponse(result);
      return;
    }

    if (msg?.type === "DISMISS_DETECTION") {
      const targetTabId = senderTabId || msg.tabId;
      if (targetTabId != null) {
        const pending = pendingByTab.get(targetTabId);
        const key = msg.detectionKey || pending?.detectionKey;
        if (key) {
          getDismissedSet(targetTabId).add(key);
        }
        pendingByTab.delete(targetTabId);
        setTabBadge(targetTabId, "");
        try {
          await ext.tabs.sendMessage(targetTabId, { type: "HIDE_CONFIRM_PROMPT" }, { frameId: 0 });
        } catch (_) {}
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg?.type === "LOOKUP_METADATA") {
      const settings = await getSettings();
      const lookup = await lookupMetadata(msg.query, settings);
      sendResponse(lookup);
      return;
    }

    if (msg?.type === "TEST_CONNECTION") {
      const current = await getSettings();
      const res = await testArchivesConnection({
        serverUrl: msg.serverUrl ?? current.serverUrl,
        apiKey: msg.apiKey ?? current.apiKey,
      });
      sendResponse(res);
      return;
    }

    if (msg?.type === "GET_POPUP_STATE") {
      const settings = await getSettings();
      const [activeTab] = await ext.tabs.query({ active: true, currentWindow: true });
      const activeUrl = activeTab?.url || "";
      const activeHost = getHostname(activeUrl);
      const activeTabId = activeTab?.id ?? null;

      sendResponse({
        ok: true,
        settings: {
          serverUrl: settings.serverUrl,
          apiKey: settings.apiKey,
          enableHdplay4u: settings.enableHdplay4u,
          enabledSites: settings.enabledSites,
          showInPagePrompt: settings.showInPagePrompt,
        },
        recentScrobbles: settings.recentScrobbles,
        activeTab: {
          id: activeTabId,
          url: activeUrl,
          hostname: activeHost,
          isHdplay4u: isHdplay4uHost(activeHost),
          isEnabled: isSiteEnabled(activeUrl, settings),
          matchReason: getMatchReason(activeUrl, settings),
        },
        pending: activeTabId != null ? (pendingByTab.get(activeTabId) || null) : null,
      });
      return;
    }

    if (msg?.type === "SAVE_SETTINGS") {
      const current = await getSettings();
      const next = {
        serverUrl: normalizeServerUrl(msg.patch?.serverUrl ?? current.serverUrl) || DEFAULT_SERVER_URL,
        apiKey: msg.patch?.apiKey !== undefined ? String(msg.patch.apiKey).trim() : current.apiKey,
        enableHdplay4u:
          msg.patch?.enableHdplay4u !== undefined ? Boolean(msg.patch.enableHdplay4u) : current.enableHdplay4u,
        enabledSites:
          msg.patch?.enabledSites !== undefined
            ? Array.from(new Set(msg.patch.enabledSites.map(normalizeHost).filter(Boolean)))
            : current.enabledSites,
        showInPagePrompt:
          msg.patch?.showInPagePrompt !== undefined ? Boolean(msg.patch.showInPagePrompt) : current.showInPagePrompt,
      };
      await ext.storage.local.set(next);
      await syncAllOpenTabs();
      sendResponse({ ok: true, settings: next });
      return;
    }

    if (msg?.type === "DETECT_ACTIVE_TAB") {
      const [activeTab] = await ext.tabs.query({ active: true, currentWindow: true });
      if (!activeTab?.id || !activeTab?.url) {
        sendResponse({ ok: false, error: "No active tab found." });
        return;
      }
      const settings = await getSettings();
      if (!isSiteEnabled(activeTab.url, settings)) {
        sendResponse({
          ok: false,
          error: "Enable scrobbling for this site first before detecting.",
        });
        return;
      }
      const injected = await injectWatchersIfEnabled(activeTab.id, activeTab.url);
      if (!injected) {
        sendResponse({ ok: false, error: "Could not inspect this tab." });
        return;
      }
      try {
        const res = await ext.tabs.sendMessage(
          activeTab.id,
          { type: "REQUEST_METADATA_NOW", force: true },
          { frameId: 0 }
        );
        sendResponse(res || { ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Tab did not respond." });
      }
      return;
    }

    if (msg?.type === "CLEAR_HISTORY") {
      await ext.storage.local.set({ recentScrobbles: [] });
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type" });
  })();

  return true;
});
