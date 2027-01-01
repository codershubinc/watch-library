const ext = typeof browser !== "undefined" ? browser : chrome;

const DEFAULT_SERVER_URL = "http://localhost:3001";
const HDPLAY4U_HOST_RE = /(?:^|\.)hdplay4u\.(?:[a-z]{2,12}|(?:co|com|org|net|gov|edu)\.[a-z]{2})$/i;
const MAX_HISTORY_ITEMS = 25;

const DEFAULT_SETTINGS = {
  serverUrl: DEFAULT_SERVER_URL,
  apiKey: "",
  // Explicitly opt-in: nothing is injected, detected, or scrobbled unless enabled.
  enableHdplay4u: false,
  enabledSites: [], // Optional exact hostnames opted in by the user
  showInPagePrompt: true,
  recentScrobbles: [],
};

const STORAGE_KEYS = Object.keys(DEFAULT_SETTINGS);

function normalizeServerUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withScheme.replace(/\/+$/, "");
}

function getHostname(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ""));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.hostname.toLowerCase();
  } catch {
    return "";
  }
}

function normalizeHost(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (s.includes("://")) return getHostname(s);
  return s.replace(/^www\./, "").split("/")[0].split(":")[0].trim();
}

function isHdplay4uHost(hostname) {
  const host = String(hostname || "").toLowerCase().trim();
  if (!host) return false;
  return HDPLAY4U_HOST_RE.test(host);
}

function isSiteEnabled(rawUrl, settings) {
  const host = getHostname(rawUrl);
  if (!host) return false;

  const bareHost = host.replace(/^www\./, "");
  if (settings?.enableHdplay4u && isHdplay4uHost(host)) {
    return true;
  }

  const customSites = Array.isArray(settings?.enabledSites) ? settings.enabledSites : [];
  return customSites.some((entry) => {
    const clean = normalizeHost(entry);
    if (!clean) return false;
    return bareHost === clean || host === clean || bareHost.endsWith(`.${clean}`);
  });
}

function getMatchReason(rawUrl, settings) {
  const host = getHostname(rawUrl);
  if (!host) return "";
  if (settings?.enableHdplay4u && isHdplay4uHost(host)) {
    return `hdplay4u.* (${host})`;
  }
  const bareHost = host.replace(/^www\./, "");
  const customSites = Array.isArray(settings?.enabledSites) ? settings.enabledSites : [];
  const matched = customSites.find((entry) => {
    const clean = normalizeHost(entry);
    return clean && (bareHost === clean || host === clean || bareHost.endsWith(`.${clean}`));
  });
  return matched ? normalizeHost(matched) : "";
}

function cleanMediaTitle(rawTitle) {
  let title = String(rawTitle || "").trim();
  if (!title) return { title: "", year: null, type: null, season: null, episode: null };

  // Replace separators commonly found in page titles
  title = title.replace(/\s*[|•·—–]\s*/g, " - ");

  // Strip site branding and streaming/cam quality noise
  title = title
    .replace(/\bhdplay4u(?:\.[a-z0-9-]+)?\b/gi, "")
    .replace(/\b(?:watch\s+online|online\s+free|free\s+streaming|stream\s+online|watch\s+free)\b/gi, "")
    .replace(/\b(?:full\s+movie|hd\s+movie|download\s+free|free\s+download|full\s+hd|web-?dl|webrip|bluray|brrip|hdrip|dvdrip|dvdscr|screener|hdts|hdcam|hdtc|camrip|predvd|remux|hdr10\+?)\b/gi, "")
    .replace(/\b(?:480p|720p|1080p|2160p|4k|uhd|hdr|x264|x265|hevc|10bit|aac|ddp?5\.1|dual\s+audio|multi\s+audio|hindi\s+dubbed|english\s+subtitles?|eng\s+sub|esub|msub|hindi|english|tamil|telugu|malayalam|kannada|punjabi|bengali)\b/gi, "")
    .replace(/^watch\s+/i, "");

  // Extract Season / Episode markers
  let season = null;
  let episode = null;
  let type = null;

  const seMatch = title.match(/\bS(\d{1,2})\s*[-._ ]*\s*E(\d{1,3})\b/i) ||
    title.match(/\bSeason\s*(\d{1,2})\s*[-._, ]*\s*(?:Episode|Ep\.?)\s*(\d{1,3})\b/i) ||
    title.match(/\b(\d{1,2})x(\d{2,3})\b/i);
  if (seMatch) {
    season = parseInt(seMatch[1], 10);
    episode = parseInt(seMatch[2], 10);
    type = "series";
    title = title.replace(seMatch[0], " ");
  } else {
    const epOnly = title.match(/\b(?:Episode|Ep\.?)\s*(\d{1,3})\b/i);
    if (epOnly) {
      season = 1;
      episode = parseInt(epOnly[1], 10);
      type = "series";
      title = title.replace(epOnly[0], " ");
    } else if (/\b(?:Season\s*\d+|Complete\s+Series|TV\s+Series|Web\s+Series)\b/i.test(title)) {
      const sOnly = title.match(/\bSeason\s*(\d{1,2})\b/i);
      if (sOnly) season = parseInt(sOnly[1], 10);
      type = "series";
      title = title.replace(/\b(?:Season\s*\d+|Complete\s+Series|TV\s+Series|Web\s+Series)\b/gi, " ");
    }
  }

  // Extract release year (1900 - 2039)
  let year = null;
  const parenYear = title.match(/\(\s*((?:19|20)\d{2})\s*\)/);
  const bracketYear = title.match(/\[\s*((?:19|20)\d{2})\s*\]/);
  const bareYear = title.match(/\b((?:19|20)\d{2})\b/);
  const yearMatch = parenYear || bracketYear || bareYear;
  if (yearMatch) {
    year = parseInt(yearMatch[1], 10);
    title = title.replace(yearMatch[0], " ");
  }

  // Trim trailing descriptor chunks separated by " - "
  title = title
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/(?:\s*-\s*){2,}/g, " - ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-:,]+|[\s\-:,]+$/g, "")
    .trim();

  if (title.includes(" - ")) {
    const firstChunk = title.split(" - ")[0].trim();
    if (firstChunk.length >= 2) {
      title = firstChunk;
    }
  }

  title = title.replace(/^[\s\-:,]+|[\s\-:,]+$/g, "").trim();

  return { title, year, type, season, episode };
}

function buildDetectionKey(detection) {
  const title = String(detection?.title || "").trim().toLowerCase();
  const type = detection?.type === "series" ? "series" : "movie";
  const season = type === "series" ? (detection?.season || 1) : "";
  const episode = type === "series" ? (detection?.episode || 1) : "";
  const id = detection?.imdbId || "";
  const host = getHostname(detection?.pageUrl || "");
  return `${host}|${id || title}|${type}|${season}|${episode}`;
}

async function getSettings() {
  const data = await ext.storage.local.get(STORAGE_KEYS);
  return {
    serverUrl: normalizeServerUrl(data.serverUrl) || DEFAULT_SERVER_URL,
    apiKey: String(data.apiKey || "").trim(),
    enableHdplay4u: Boolean(data.enableHdplay4u),
    enabledSites: Array.isArray(data.enabledSites)
      ? Array.from(new Set(data.enabledSites.map(normalizeHost).filter(Boolean)))
      : [],
    showInPagePrompt: data.showInPagePrompt !== false,
    recentScrobbles: Array.isArray(data.recentScrobbles) ? data.recentScrobbles : [],
  };
}
