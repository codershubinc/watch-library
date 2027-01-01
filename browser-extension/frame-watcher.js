/* Archives Watch Scrobbler - Lightweight iframe video playback watcher.
 * Only injected into tabs explicitly opted in by the user.
 */
(() => {
  if (window === window.top) return;
  if (window.__archivesFrameWatcherInjected) return;
  window.__archivesFrameWatcherInjected = true;

  const ext = typeof browser !== "undefined" ? browser : chrome;
  let lastSignalAt = 0;

  function notifyPlaying(video) {
    if (!video || video.paused || video.ended) return;
    // Skip very short clips (ads / spinners) when duration is known
    const duration = Number(video.duration) || 0;
    if (duration > 0 && duration < 90) return;

    const now = Date.now();
    if (now - lastSignalAt < 15000) return;
    lastSignalAt = now;

    try {
      ext.runtime.sendMessage({
        type: "IFRAME_VIDEO_PLAYING",
        duration,
        currentTime: Number(video.currentTime) || 0,
      }).catch?.(() => {});
    } catch (_) {}
  }

  function bindVideo(video) {
    if (!video || video.__archivesBound) return;
    video.__archivesBound = true;

    video.addEventListener("playing", () => notifyPlaying(video), { passive: true });
    video.addEventListener(
      "timeupdate",
      () => {
        if (video.currentTime >= 2) {
          notifyPlaying(video);
        }
      },
      { passive: true }
    );

    if (!video.paused && video.readyState >= 2) {
      notifyPlaying(video);
    }
  }

  function scan() {
    const videos = document.querySelectorAll("video");
    videos.forEach(bindVideo);
  }

  scan();

  const observer = new MutationObserver(() => scan());
  observer.observe(document.documentElement || document.body, {
    childList: true,
    subtree: true,
  });
})();
