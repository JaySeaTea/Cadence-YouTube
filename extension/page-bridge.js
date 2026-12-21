(() => {
  // src/extension/shared/shorts.ts
  var SHORTS_PATH_PATTERN = /^\/shorts\/([a-zA-Z0-9_-]{6,24})(?:\/|$)/;
  function parseShortsIdFromHref(rawHref, origin = "https://www.youtube.com") {
    if (!rawHref) return "";
    try {
      const parsed = new URL(rawHref, origin);
      const match = parsed.pathname.match(SHORTS_PATH_PATTERN);
      if (match && match[1]) {
        return match[1];
      }
    } catch (_) {
    }
    return "";
  }
  function buildWatchUrlFromShortsHref(rawHref, origin = "https://www.youtube.com") {
    if (!rawHref) return "";
    try {
      const parsed = new URL(rawHref, origin);
      const match = parsed.pathname.match(SHORTS_PATH_PATTERN);
      if (!match || !match[1]) return "";
      const nextParams = new URLSearchParams();
      nextParams.set("v", match[1]);
      const tVal = parsed.searchParams.get("t");
      if (tVal) nextParams.set("t", tVal);
      return "/watch?" + nextParams.toString();
    } catch (_) {
    }
    return "";
  }
  function getCanonicalAnchorHrefStateFromAdapter(anchor) {
    if (!anchor) return null;
    const rawHref = anchor.getAttribute("href") || "";
    let origShortsHref = anchor.getAttribute("data-cadence-orig-shorts-href") || "";
    const rewrittenHref = anchor.getAttribute("data-cadence-watch-href") || "";
    if (rewrittenHref && rawHref && rawHref !== rewrittenHref) {
      anchor.removeAttribute("data-cadence-orig-shorts-href");
      anchor.removeAttribute("data-cadence-watch-href");
      origShortsHref = "";
    }
    const isShortsUrl = rawHref.includes("/shorts/");
    const effectiveShortsHref = origShortsHref || (isShortsUrl ? rawHref : "");
    return {
      rawHref,
      origShortsHref,
      effectiveShortsHref,
      isShorts: Boolean(effectiveShortsHref)
    };
  }
  var SHORTS_BROWSE_FALLBACK_INTERVAL_MS = 1e4;
  var SHORTS_DETACHED_FALLBACK_INTERVAL_MS = 1500;
  function resolveShortsSyncPolicy(input) {
    if (input.isWatchPage) {
      return { observeDom: false, runFallback: false };
    }
    const fallbackIntervalMs = input.observerAttached ? SHORTS_BROWSE_FALLBACK_INTERVAL_MS : SHORTS_DETACHED_FALLBACK_INTERVAL_MS;
    return {
      observeDom: true,
      runFallback: input.hasReceivedConfig && input.msSinceLastFallback >= fallbackIntervalMs
    };
  }

  // src/extension/shared/speed.ts
  function formatDisplaySpeed(speed) {
    return Number(speed).toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1");
  }

  // src/extension/shared/liveDvr.ts
  var LIVE_NEAR_HEAD_WAIT_LAG_SEC = 2.5;
  var LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS = 15e3;
  function evaluateLiveBehindExit(input) {
    if (input.inBackwardSeekGrace || input.pendingSeekActive) {
      return { shouldExit: false, nextNearHeadWaitSinceMs: 0 };
    }
    if (!input.isPaused && input.catchupActive && input.pinnedAtLiveBufferCeiling) {
      return { shouldExit: true, nextNearHeadWaitSinceMs: 0 };
    }
    const mustWaitForYoutubeSignal = !input.isPaused && input.catchupActive && input.psIsAtHead === false && !input.badgeAtHead;
    if (mustWaitForYoutubeSignal) {
      if (input.verifiedLagSec <= LIVE_NEAR_HEAD_WAIT_LAG_SEC) {
        const startMs = input.nearHeadWaitSinceMs > 0 ? input.nearHeadWaitSinceMs : input.nowMs;
        const timeoutMs = typeof input.safetyTimeoutMs === "number" && input.safetyTimeoutMs >= 0 ? input.safetyTimeoutMs : LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS;
        if (input.nowMs - startMs >= timeoutMs) {
          return { shouldExit: true, nextNearHeadWaitSinceMs: 0 };
        }
        return { shouldExit: false, nextNearHeadWaitSinceMs: startMs };
      }
      return { shouldExit: false, nextNearHeadWaitSinceMs: 0 };
    }
    const shouldExit = !input.isPaused && input.catchupActive && (input.verifiedLagSec <= 2 || input.rawNearHead) || input.verifiedLagSec <= 2;
    return { shouldExit, nextNearHeadWaitSinceMs: 0 };
  }

  // src/extension/bridge/index.ts
  (() => {
    if (typeof window.__CADENCE_PAGE_BRIDGE_CLEANUP__ === "function") {
      try {
        window.__CADENCE_PAGE_BRIDGE_CLEANUP__();
      } catch (_) {
      }
    }
    const bridgeController = new AbortController();
    const bridgeSignal = bridgeController.signal;
    const bridgeInstanceId = Symbol("cadenceBridge");
    let hasReceivedConfig = Boolean(window.__CADENCE_LAST_CONFIG__);
    let config = window.__CADENCE_LAST_CONFIG__ || {
      enabled: true,
      perChannelSpeedEnabled: true,
      hasSessionOverride: false,
      stopAfterVideoEnds: true,
      convertShortsToWatch: true,
      disableVideoPreviews: true,
      showWatchLaterRemoveAction: true,
      showEndBannerOnEndCards: false,
      defaultTheaterMode: "off",
      defaultSpeed: 1,
      targetSpeed: 1,
      debugHudEnabled: false
    };
    let isApplyingProgrammatically = false;
    let programmaticTimer = null;
    let heartbeatTimer = null;
    let fastBurstInterval = null;
    let shortsLinkObserver = null;
    let shortsObservedRoot = null;
    let shortsSyncDebounceTimer = null;
    let lastShortsFallbackSyncAt = 0;
    let lastTimeupdateWakeAt = 0;
    let bridgeCleanedUp = false;
    let schedulerStats = {
      tier: "INIT",
      cadenceMs: 250,
      tickCount: 0,
      lastWakeReason: "init",
      lastTickAt: 0,
      shortsSyncCount: 0,
      shortsObserverRuns: 0,
      shortsFallbackRuns: 0
    };
    let lastAppliedSpeed = Number(config.targetSpeed) || 1;
    let lastDetectedKey = "";
    let lockedVideoId = "";
    let wasOnWatchPage = false;
    let pendingCardHint = null;
    let heldAtEndVideoId = window.__CADENCE_HELD_VIDEO_ID__ || null;
    let manualHoldUntil = 0;
    let manualStopBannerVideoId = null;
    let earlyEndCardActiveVideoId = null;
    let earlyEndCardDismissedVideoId = null;
    const endedPostLiveVideoIds = /* @__PURE__ */ new Set();
    const replayedPostLiveVideoIds = /* @__PURE__ */ new Set();
    const SHORTS_ORIGIN_STORAGE_KEY = "cadence_shorts_origin_ids_v1";
    const shortsOriginVideoIds = /* @__PURE__ */ new Set();
    try {
      const rawSavedShorts = sessionStorage.getItem(SHORTS_ORIGIN_STORAGE_KEY);
      if (rawSavedShorts) {
        const parsed = JSON.parse(rawSavedShorts);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === "string" && id) shortsOriginVideoIds.add(id);
          }
        }
      }
    } catch (_) {
    }
    let lastTheaterVideoId = "";
    let manualTheaterOverrideVideoId = "";
    let programmaticTheaterToggleUntil = 0;
    let lastTheaterEvaluationKey = "";
    let theaterRetryCount = 0;
    let theaterRetryVideoId = "";
    let userInitiatedNavUntil = 0;
    let replayGraceUntil = 0;
    let recentNativeSpeedGestureUntil = 0;
    let lastRemainingEmitAt = 0;
    let lastRemainingSignature = "";
    let lastShortsLinkSyncAt = 0;
    let liveStateVideoId = "";
    let liveHeadHysteresisBehind = false;
    let wasAtLiveHead = false;
    let liveAnchorVideoSec = null;
    let liveAnchorWallMs = 0;
    let pausedAtWallMs = 0;
    let resumedAtWallMs = 0;
    let lastObservedCurrentTime = null;
    let lastObservedSeekableEnd = null;
    let lastSeekableEndWallMs = 0;
    let seekableEndAdvanceCount = 0;
    let explicitJumpToLiveUntil = 0;
    let recentBackwardSeekUntil = 0;
    let pendingSeekTargetPlayheadSec = null;
    let pendingSeekUntil = 0;
    let psHasMseCeiling = false;
    let lastCleanPsLagSec = null;
    let lastCleanPsLagAt = 0;
    let lastUiNegativeLagSec = null;
    let lastUiNegativeLagAt = 0;
    let catchupMaxLagSec = null;
    let catchupActive = false;
    let lastCatchupVideoSec = null;
    let nearHeadWaitSinceMs = 0;
    let lastAutoLiveSyncAt = 0;
    let lastDvrRestoreAt = 0;
    let dvrRestoreAttempts = 0;
    let nonDvrSlowActiveSince = 0;
    let lastNonDvrSlowMediaTime = null;
    let lastNonDvrSlowStreamTime = null;
    let lastNonDvrSlowWallMs = 0;
    let lastNonDvrCatchupAt = 0;
    let nonDvrSubOneRuleClamped = false;
    let wasAdPlaying = false;
    let observedPlayerEl = null;
    let playerClassObserver = null;
    let postSpeedVerifyTimer = null;
    let playlistSuppressedByCadence = false;
    let progressBarDragActive = false;
    let lastYtNavigateStartAt = 0;
    let thumbnailClickRescueTimer = null;
    let currentVideoTimeSavedSec = 0;
    let unflushedTimeSavedDeltaSec = 0;
    let lastSavedTickWallMs = 0;
    let lastSavedTickVideoSec = null;
    let lastSavedTickRate = 1;
    let lastTimeSavedFlushAt = 0;
    let currentSavedTrackingVideoId = "";
    let savedModelStability = {
      videoId: "",
      rate: 0,
      durationSec: 0,
      lastVideoSec: null,
      lastWallMs: 0,
      lastDisplayedSec: null
    };
    let lastTickDebugState = {
      updatedAt: 0,
      dtWallSec: 0,
      dtVideoSec: 0,
      cappedDtVideoSec: 0,
      effectiveRate: 1,
      deltaSec: 0,
      status: "INIT"
    };
    let lastSavedModelDebug = {
      mode: "hidden",
      projectedSec: 0,
      rawTotalSec: 0,
      displayedSec: 0,
      deadbandHold: false,
      seeked: false
    };
    let lastLiveDvrDebug = null;
    function resetSavedModelStability() {
      savedModelStability = {
        videoId: "",
        rate: 0,
        durationSec: 0,
        lastVideoSec: null,
        lastWallMs: 0,
        lastDisplayedSec: null
      };
    }
    function resetSavedTickBaseline(video, rateOverride = null) {
      lastSavedTickWallMs = Date.now();
      lastSavedTickVideoSec = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      lastSavedTickRate = typeof rateOverride === "number" && Number.isFinite(rateOverride) && rateOverride > 0 ? rateOverride : video ? Number(video.playbackRate) || 1 : 1;
    }
    function resetCurrentVideoTimeSaved() {
      flushTimeSavedDelta();
      currentVideoTimeSavedSec = 0;
      unflushedTimeSavedDeltaSec = 0;
      lastSavedTickWallMs = 0;
      lastSavedTickVideoSec = null;
      lastSavedTickRate = 1;
      lastTickDebugState = {
        updatedAt: Date.now(),
        dtWallSec: 0,
        dtVideoSec: 0,
        cappedDtVideoSec: 0,
        effectiveRate: 1,
        deltaSec: 0,
        status: "INIT"
      };
      lastSavedModelDebug = {
        mode: "hidden",
        projectedSec: 0,
        rawTotalSec: 0,
        displayedSec: 0,
        deadbandHold: false,
        seeked: false
      };
      resetSavedModelStability();
    }
    function ensurePerVideoSavedTimeBoundary(videoId) {
      if (!videoId) return;
      if (currentSavedTrackingVideoId && currentSavedTrackingVideoId !== videoId) {
        resetCurrentVideoTimeSaved();
      }
      currentSavedTrackingVideoId = videoId;
    }
    function trackTimeSavedTick(rateOverride = null, allowLiveTail = false) {
      const player = getMoviePlayer();
      const video = getMainVideo();
      const vid = getCurrentVideoId(player);
      if (vid) {
        ensurePerVideoSavedTimeBoundary(vid);
      }
      const now = Date.now();
      const curVideoTime = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      const currentVideoRate = video ? Number(video.playbackRate) || 1 : 1;
      const effectiveRate = typeof rateOverride === "number" && Number.isFinite(rateOverride) && rateOverride > 0 ? rateOverride : lastSavedTickRate > 0 && lastSavedTickWallMs > 0 ? lastSavedTickRate : currentVideoRate;
      const adActive = isAdPlaying(player);
      const liveActive = !adActive && Boolean(video && isLiveBroadcast(player, video));
      const liveDvrSupported = liveActive ? isLiveDvrSupported(player, video, vid) : true;
      const liveHeadBlocked = liveActive && liveDvrSupported && !liveHeadHysteresisBehind && !allowLiveTail;
      if (!video || video.paused || video.seeking || adActive || liveActive && (!liveDvrSupported || liveHeadBlocked)) {
        const skipStatus = !video ? "NO_VIDEO" : adActive ? "AD" : liveActive ? !liveDvrSupported ? "LIVE_NODVR" : "LIVE_HEAD" : video.seeking ? "SEEKING" : "PAUSED";
        lastTickDebugState = {
          updatedAt: now,
          dtWallSec: 0,
          dtVideoSec: 0,
          cappedDtVideoSec: 0,
          effectiveRate,
          deltaSec: 0,
          status: skipStatus
        };
        lastSavedTickWallMs = now;
        lastSavedTickVideoSec = curVideoTime;
        lastSavedTickRate = currentVideoRate;
        return;
      }
      if (lastSavedTickWallMs > 0 && lastSavedTickVideoSec !== null && curVideoTime !== null) {
        const dtWall = (now - lastSavedTickWallMs) / 1e3;
        const dtVideo = Math.max(0, curVideoTime - lastSavedTickVideoSec);
        const maxExpectedStepSec = Math.max(3, dtWall * Math.max(1, effectiveRate) + 0.5);
        let nextStatus = "NOOP";
        let nextCappedDt = 0;
        let nextDelta = 0;
        if (dtWall > 1.5) {
          nextStatus = "THROTTLE";
        } else if (dtWall > 0.05 && dtVideo <= 0.02) {
          nextStatus = "STALL";
        } else if (dtWall > 0.05 && dtVideo > maxExpectedStepSec) {
          nextStatus = "JUMP_SKIP";
        } else if (dtWall > 0.05 && dtWall <= 1.5 && dtVideo > 0.02 && dtVideo <= maxExpectedStepSec) {
          if (effectiveRate > 1.005) {
            const wallMaxDt = dtWall * effectiveRate;
            nextCappedDt = Math.min(dtVideo, wallMaxDt);
            nextDelta = nextCappedDt * (effectiveRate - 1) / effectiveRate;
            if (nextDelta > 0) {
              currentVideoTimeSavedSec += nextDelta;
              unflushedTimeSavedDeltaSec += nextDelta;
              nextStatus = dtVideo > wallMaxDt + 0.015 ? "CAPPED" : "OK";
            }
          }
        }
        lastTickDebugState = {
          updatedAt: now,
          dtWallSec: dtWall,
          dtVideoSec: dtVideo,
          cappedDtVideoSec: nextCappedDt,
          effectiveRate,
          deltaSec: nextDelta,
          status: nextStatus
        };
      } else {
        lastTickDebugState = {
          updatedAt: now,
          dtWallSec: 0,
          dtVideoSec: 0,
          cappedDtVideoSec: 0,
          effectiveRate,
          deltaSec: 0,
          status: "INIT"
        };
      }
      lastSavedTickWallMs = now;
      lastSavedTickVideoSec = curVideoTime;
      lastSavedTickRate = currentVideoRate;
      if (now - lastTimeSavedFlushAt > 5e3) {
        flushTimeSavedDelta();
      }
    }
    function flushTimeSavedDelta() {
      lastTimeSavedFlushAt = Date.now();
      if (unflushedTimeSavedDeltaSec >= 0.5) {
        const toSend = Math.round(unflushedTimeSavedDeltaSec);
        if (toSend >= 1) {
          postToContent("TIME_SAVED_DELTA", { deltaSec: toSend });
          unflushedTimeSavedDeltaSec -= toSend;
        }
      }
    }
    function isPreviewVideoElement(video) {
      if (!video || video.nodeName !== "VIDEO") return false;
      const watchPlayer = getMoviePlayer();
      if (watchPlayer && watchPlayer.contains(video)) return false;
      if (typeof video.closest === "function" && video.closest("ytd-watch-flexy #movie_player, #ytd-player #movie_player, ytd-shorts")) {
        return false;
      }
      if (typeof video.closest === "function" && video.closest(
        "ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer, #inline-preview-player, #video-preview-container, ytd-moving-thumbnail-renderer, yt-animated-thumbnail-view-model, yt-thumbnail-hover-overlay-view-model, yt-lockup-view-model, ytd-video-renderer, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-thumbnail-view-model, ytd-channel-video-player-renderer, #c4-player, #mouseover-overlay"
      )) {
        return true;
      }
      return !isSupportedWatchPage();
    }
    function stopPreviewVideoElement(video) {
      if (!video) return;
      try {
        video.autoplay = false;
        video.muted = true;
        if (!video.paused) {
          video.pause();
        }
      } catch (_) {
      }
    }
    function suppressInlinePreviewPlayerIfNeeded() {
      if (!config.enabled || config.disableVideoPreviews === false) return;
      const previewHosts = document.querySelectorAll(
        "ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer"
      );
      for (const host of previewHosts) {
        try {
          if (host.hasAttribute("active")) {
            host.removeAttribute("active");
          }
          if (host.classList && host.classList.contains("ytdVideoPreviewLoaderActive")) {
            host.classList.remove("ytdVideoPreviewLoaderActive");
          }
          host.setAttribute("aria-hidden", "true");
          if (host instanceof HTMLElement) {
            host.style.pointerEvents = "none";
          }
        } catch (_) {
        }
      }
      const inlinePlayers = document.querySelectorAll(
        "ytd-video-preview #inline-preview-player, ytd-video-preview-loader #inline-preview-player, .ytdVideoPreviewLoaderVideoPreviewContainer #inline-preview-player, #inline-preview-player"
      );
      for (const inlinePlayer of inlinePlayers) {
        if (typeof inlinePlayer.mute === "function") {
          try {
            inlinePlayer.mute();
          } catch (_) {
          }
        }
        if (typeof inlinePlayer.stopVideo === "function") {
          try {
            inlinePlayer.stopVideo();
          } catch (_) {
          }
        }
        if (typeof inlinePlayer.pauseVideo === "function") {
          try {
            inlinePlayer.pauseVideo();
          } catch (_) {
          }
        }
      }
      const previewVideos = document.querySelectorAll(
        "ytd-video-preview video, ytd-video-preview-loader video, .ytdVideoPreviewLoaderVideoPreviewContainer video, #inline-preview-player video, #video-preview-container video, yt-lockup-view-model video, ytd-video-renderer video, ytd-rich-item-renderer video, ytd-rich-grid-media video, ytd-grid-video-renderer video, ytd-compact-video-renderer video, yt-thumbnail-view-model video, ytd-moving-thumbnail-renderer video, yt-animated-thumbnail-view-model video, ytd-channel-video-player-renderer video, #c4-player video"
      );
      for (const previewVideo of previewVideos) {
        if (isPreviewVideoElement(previewVideo)) {
          stopPreviewVideoElement(previewVideo);
        }
      }
    }
    function postToContent(type, payload) {
      window.postMessage(
        {
          source: "CADENCE_MAIN_BRIDGE",
          type,
          payload
        },
        "*"
      );
    }
    function setPlaylistAutoAdvanceFlag(playlistManager, allow) {
      if (!playlistManager) return;
      const targets = [
        playlistManager,
        playlistManager.polymerController,
        playlistManager.inst
      ];
      for (const target of targets) {
        if (target && typeof target === "object") {
          try {
            if ("canAutoAdvance_" in target || target === playlistManager) {
              target.canAutoAdvance_ = allow;
            }
          } catch (_) {
          }
        }
      }
    }
    function restorePlaylistAutoAdvanceIfNeeded() {
      if (!playlistSuppressedByCadence) return;
      playlistSuppressedByCadence = false;
      const playlistManager = document.querySelector("yt-playlist-manager");
      setPlaylistAutoAdvanceFlag(playlistManager, true);
    }
    function markUserNavigationIntent() {
      userInitiatedNavUntil = Date.now() + 4e3;
      restorePlaylistAutoAdvanceIfNeeded();
    }
    function parseVideoIdFromHref(rawHref) {
      if (!rawHref) return "";
      try {
        const parsed = new URL(rawHref, location.origin);
        if (parsed.pathname.startsWith("/watch")) {
          return parsed.searchParams.get("v") || "";
        }
      } catch (_) {
      }
      return "";
    }
    function parseShortsIdFromHref2(rawHref) {
      return parseShortsIdFromHref(rawHref, location.origin);
    }
    function buildWatchUrlFromShortsHref2(rawHref) {
      return buildWatchUrlFromShortsHref(rawHref, location.origin);
    }
    function shouldConvertShorts() {
      return Boolean(hasReceivedConfig && config.enabled && config.convertShortsToWatch !== false);
    }
    function markShortsOriginVideoId(vid) {
      if (!vid || typeof vid !== "string") return;
      shortsOriginVideoIds.add(vid);
      try {
        const nextList = Array.from(shortsOriginVideoIds).slice(-120);
        sessionStorage.setItem(SHORTS_ORIGIN_STORAGE_KEY, JSON.stringify(nextList));
      } catch (_) {
      }
    }
    function isShortsOriginVideoId(vid) {
      if (!vid) return false;
      if (shortsOriginVideoIds.has(vid)) return true;
      try {
        const raw = sessionStorage.getItem(SHORTS_ORIGIN_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (typeof item === "string" && item) shortsOriginVideoIds.add(item);
            }
          }
        }
      } catch (_) {
      }
      return shortsOriginVideoIds.has(vid);
    }
    function getResolvedDefaultTheaterMode() {
      const raw = config && config.defaultTheaterMode;
      if (raw === "shorts" || raw === "always") return raw;
      return "off";
    }
    function syncTheaterVideoBoundary(vid) {
      const cleanVid = vid || "";
      if (cleanVid && cleanVid !== lastTheaterVideoId) {
        lastTheaterVideoId = cleanVid;
        manualTheaterOverrideVideoId = "";
        lastTheaterEvaluationKey = "";
        theaterRetryCount = 0;
        theaterRetryVideoId = cleanVid;
      }
    }
    function evaluateDefaultTheaterMode() {
      if (!isSupportedWatchPage()) return;
      const mode = getResolvedDefaultTheaterMode();
      if (!hasReceivedConfig || !config.enabled || mode === "off") return;
      const flexy = document.querySelector("ytd-watch-flexy");
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!flexy) return;
      if (flexy.hasAttribute("fullscreen") || document.fullscreenElement) return;
      const vid = getCurrentVideoId(player) || getUrlVideoId() || "";
      if (!vid) return;
      syncTheaterVideoBoundary(vid);
      if (manualTheaterOverrideVideoId && manualTheaterOverrideVideoId === vid) {
        return;
      }
      const adActive = isAdPlaying(player);
      const isShortsOrigin = isShortsOriginVideoId(vid);
      const hasDimensions = Boolean(
        video && Number.isFinite(video.videoWidth) && video.videoWidth > 0 && Number.isFinite(video.videoHeight) && video.videoHeight > 0
      );
      const isVerticalVideo = Boolean(
        !adActive && hasDimensions && video.videoHeight > video.videoWidth * 1.02
      );
      const isHorizontalVideo = Boolean(
        !adActive && hasDimensions && video.videoWidth > video.videoHeight
      );
      let desiredTheater = null;
      let evalReason = "";
      if (mode === "always") {
        desiredTheater = true;
        evalReason = "always";
      } else if (mode === "shorts") {
        if (isShortsOrigin || isVerticalVideo) {
          desiredTheater = true;
          evalReason = isShortsOrigin ? "shorts-origin" : "vertical-aspect";
        } else if (isHorizontalVideo) {
          desiredTheater = false;
          evalReason = "horizontal-restore";
        } else {
          return;
        }
      }
      if (desiredTheater === null) return;
      const evalKey = `${vid}|${mode}|${evalReason}`;
      const currentTheater = flexy.hasAttribute("theater");
      if (currentTheater === desiredTheater) {
        lastTheaterEvaluationKey = evalKey;
        theaterRetryCount = 0;
        return;
      }
      if (lastTheaterEvaluationKey === evalKey && theaterRetryCount >= 4) {
        return;
      }
      const sizeBtn = player && player.querySelector(".ytp-size-button") || document.querySelector("ytd-watch-flexy .ytp-size-button");
      if (!(sizeBtn instanceof HTMLElement)) return;
      if (Date.now() < programmaticTheaterToggleUntil) return;
      lastTheaterEvaluationKey = evalKey;
      theaterRetryCount = theaterRetryVideoId === vid ? theaterRetryCount + 1 : 1;
      theaterRetryVideoId = vid;
      programmaticTheaterToggleUntil = Date.now() + 450;
      try {
        sizeBtn.click();
      } catch (_) {
      }
    }
    function maybeRedirectCurrentShortsRoute() {
      if (!shouldConvertShorts()) return false;
      const watchTarget = buildWatchUrlFromShortsHref2(location.href);
      if (!watchTarget) return false;
      const shortsId = parseShortsIdFromHref2(location.href);
      if (shortsId) {
        markShortsOriginVideoId(shortsId);
      }
      location.replace(watchTarget);
      return true;
    }
    function getCanonicalAnchorHrefState(anchor) {
      return getCanonicalAnchorHrefStateFromAdapter(anchor);
    }
    function syncShortsLinksInDom(force = false, source = "direct") {
      if (!hasReceivedConfig) return;
      const now = Date.now();
      if (!force && now - lastShortsLinkSyncAt < 900) return;
      lastShortsLinkSyncAt = now;
      lastShortsFallbackSyncAt = now;
      schedulerStats.shortsSyncCount += 1;
      if (source === "observer") {
        schedulerStats.shortsObserverRuns += 1;
      } else if (source === "fallback") {
        schedulerStats.shortsFallbackRuns += 1;
      }
      if (shouldConvertShorts()) {
        const taggedAnchors = document.querySelectorAll(
          "a[data-cadence-watch-href], a[data-cadence-orig-shorts-href]"
        );
        for (const anchor of taggedAnchors) {
          const currentHref = anchor.getAttribute("href") || "";
          const rewrittenHref = anchor.getAttribute("data-cadence-watch-href") || "";
          if (rewrittenHref && currentHref && currentHref !== rewrittenHref) {
            anchor.removeAttribute("data-cadence-orig-shorts-href");
            anchor.removeAttribute("data-cadence-watch-href");
          }
        }
        const shortsAnchors = document.querySelectorAll('a[href*="/shorts/"]');
        for (const anchor of shortsAnchors) {
          const currentHref = anchor.getAttribute("href") || "";
          const watchHref = buildWatchUrlFromShortsHref2(currentHref);
          if (!watchHref) continue;
          anchor.setAttribute("data-cadence-orig-shorts-href", currentHref);
          anchor.setAttribute("data-cadence-watch-href", watchHref);
          anchor.setAttribute("href", watchHref);
        }
      } else {
        const rewrittenAnchors = document.querySelectorAll(
          "a[data-cadence-orig-shorts-href], a[data-cadence-watch-href]"
        );
        for (const anchor of rewrittenAnchors) {
          const currentHref = anchor.getAttribute("href") || "";
          const rewrittenHref = anchor.getAttribute("data-cadence-watch-href") || "";
          const origHref = anchor.getAttribute("data-cadence-orig-shorts-href") || "";
          if (origHref && (!rewrittenHref || currentHref === rewrittenHref)) {
            anchor.setAttribute("href", origHref);
          }
          anchor.removeAttribute("data-cadence-orig-shorts-href");
          anchor.removeAttribute("data-cadence-watch-href");
        }
      }
    }
    function scheduleDebouncedShortsSync() {
      if (bridgeCleanedUp || !hasReceivedConfig) return;
      if (shortsSyncDebounceTimer !== null) {
        clearTimeout(shortsSyncDebounceTimer);
      }
      shortsSyncDebounceTimer = setTimeout(() => {
        shortsSyncDebounceTimer = null;
        if (bridgeCleanedUp) return;
        syncShortsLinksInDom(true, "observer");
      }, 200);
    }
    function nodeMayNeedShortsSync(node, convertShorts) {
      if (!node || node.nodeType !== 1) return false;
      const selector = convertShorts ? 'a[href*="/shorts/"]' : "a[data-cadence-orig-shorts-href], a[data-cadence-watch-href]";
      if (typeof node.matches === "function" && node.matches(selector)) {
        if (convertShorts) {
          const href = node.getAttribute("href") || "";
          const rewritten = node.getAttribute("data-cadence-watch-href") || "";
          if (rewritten && href === rewritten) return false;
        }
        return true;
      }
      if (typeof node.querySelector === "function") {
        return Boolean(node.querySelector(selector));
      }
      return false;
    }
    function disconnectShortsLinkObserver() {
      if (shortsLinkObserver) {
        try {
          shortsLinkObserver.disconnect();
        } catch (_) {
        }
        shortsLinkObserver = null;
        shortsObservedRoot = null;
      }
      if (shortsSyncDebounceTimer !== null) {
        clearTimeout(shortsSyncDebounceTimer);
        shortsSyncDebounceTimer = null;
      }
    }
    function ensureShortsLinkObserver() {
      if (bridgeCleanedUp || typeof MutationObserver === "undefined") return;
      if (isSupportedWatchPage()) {
        disconnectShortsLinkObserver();
        return;
      }
      const root = document.querySelector("ytd-app") || document.body || document.documentElement;
      if (!root) return;
      if (shortsLinkObserver && shortsObservedRoot === root) return;
      disconnectShortsLinkObserver();
      shortsObservedRoot = root;
      shortsLinkObserver = new MutationObserver((mutations) => {
        if (bridgeCleanedUp || !hasReceivedConfig) return;
        const convertShorts = shouldConvertShorts();
        for (let i = 0; i < mutations.length; i += 1) {
          const m = mutations[i];
          if (!m) continue;
          if (m.type === "attributes") {
            const target = m.target;
            if (!target || target.nodeName !== "A") continue;
            const href = target.getAttribute("href") || "";
            const rewritten = target.getAttribute("data-cadence-watch-href") || "";
            if (rewritten && href === rewritten) continue;
            if (convertShorts) {
              if (href.includes("/shorts/")) {
                scheduleDebouncedShortsSync();
                return;
              }
            } else if (target.hasAttribute("data-cadence-orig-shorts-href") || target.hasAttribute("data-cadence-watch-href")) {
              scheduleDebouncedShortsSync();
              return;
            }
          } else if (m.type === "childList" && m.addedNodes && m.addedNodes.length > 0) {
            for (let j = 0; j < m.addedNodes.length; j += 1) {
              if (nodeMayNeedShortsSync(m.addedNodes[j], convertShorts)) {
                scheduleDebouncedShortsSync();
                return;
              }
            }
          }
        }
      });
      try {
        shortsLinkObserver.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["href"]
        });
      } catch (_) {
        shortsLinkObserver = null;
        shortsObservedRoot = null;
      }
    }
    function getUrlVideoId() {
      return parseVideoIdFromHref(location.href);
    }
    function isSupportedWatchPage() {
      return location.pathname.startsWith("/watch");
    }
    function extractCardPreviewHint(target) {
      const watchAnchor = target.closest(
        'a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href]'
      );
      if (!watchAnchor) return null;
      const anchorState = getCanonicalAnchorHrefState(watchAnchor);
      const rawHref = anchorState && anchorState.rawHref || "";
      const effectiveShortsHref = anchorState && anchorState.effectiveShortsHref || "";
      const videoId = parseVideoIdFromHref(rawHref) || parseShortsIdFromHref2(rawHref) || parseShortsIdFromHref2(effectiveShortsHref);
      if (!videoId) return null;
      const card = target.closest(
        "ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-playlist-panel-video-renderer, ytd-playlist-video-renderer, yt-lockup-view-model"
      );
      let handle = "";
      let channelId = "";
      let channelName = "";
      if (card) {
        const channelAnchors = card.querySelectorAll('a[href*="/@"], a[href*="/channel/UC"]');
        for (const chAnchor of channelAnchors) {
          const href = chAnchor.getAttribute("href") || "";
          if (href.includes("/watch") || href.includes("/shorts/")) continue;
          const hMatch = href.match(/\/(@[^/?#]+)/);
          if (hMatch && !handle) handle = hMatch[1].toLowerCase();
          const cMatch = href.match(/\/channel\/(UC[^/?#]+)/);
          if (cMatch && !channelId) channelId = cMatch[1];
          const txt = (chAnchor.textContent || "").trim();
          if (txt && !channelName) channelName = txt;
        }
        if (!channelName) {
          const nameEl = card.querySelector(
            "ytd-channel-name #text, .yt-content-metadata-view-model__metadata-row span"
          );
          if (nameEl) {
            const txt = (nameEl.textContent || "").trim();
            if (txt && !txt.includes("views") && !txt.includes("ago")) {
              channelName = txt;
            }
          }
        }
      }
      return {
        videoId,
        channelId,
        handle,
        channelName,
        expiresAt: Date.now() + 5e3
      };
    }
    function clearThumbnailClickRescue() {
      if (thumbnailClickRescueTimer) {
        clearTimeout(thumbnailClickRescueTimer);
        thumbnailClickRescueTimer = null;
      }
    }
    function resolveCardThumbnailWatchTarget(target, clientX, clientY) {
      if (!target || typeof target.closest !== "function") return null;
      const THUMB_AREA_SELECTOR = "ytd-thumbnail, yt-thumbnail-view-model, a#thumbnail, a.yt-lockup-view-model__content-image, ytd-playlist-thumbnail";
      const ACTION_BUTTON_SELECTOR = 'button, yt-icon-button, ytd-thumbnail-overlay-toggle-button-renderer, ytd-thumbnail-overlay-button-renderer, #hover-overlays, #menu, ytd-menu-renderer, .yt-spec-button-shape-next, [role="button"]:not(a)';
      let effectiveTarget = target;
      let thumbArea = effectiveTarget.closest(THUMB_AREA_SELECTOR);
      if (!thumbArea && Number.isFinite(clientX) && Number.isFinite(clientY) && typeof document.elementsFromPoint === "function" && effectiveTarget.closest(
        "ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer"
      )) {
        const stack = document.elementsFromPoint(clientX, clientY);
        for (const el of stack) {
          if (!(el instanceof Element)) continue;
          if (el.closest(
            "ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer"
          )) {
            continue;
          }
          const underThumb = el.closest(THUMB_AREA_SELECTOR);
          if (underThumb) {
            if (el.closest(ACTION_BUTTON_SELECTOR)) return null;
            effectiveTarget = el;
            thumbArea = underThumb;
            break;
          }
        }
      }
      if (!thumbArea) return null;
      if (effectiveTarget.closest(ACTION_BUTTON_SELECTOR)) {
        return null;
      }
      let anchor = effectiveTarget.closest(
        'a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href]'
      );
      if (!anchor) {
        const container = effectiveTarget.closest(
          "ytd-thumbnail, yt-thumbnail-view-model, ytd-playlist-thumbnail, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer, yt-lockup-view-model"
        ) || thumbArea;
        anchor = container.querySelector(
          'a#thumbnail[href*="/watch"], a#thumbnail[href*="/shorts/"], a.yt-lockup-view-model__content-image[href*="/watch"], a.yt-lockup-view-model__content-image[href*="/shorts/"], a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href]'
        );
      }
      if (!anchor) return null;
      const anchorState = getCanonicalAnchorHrefState(anchor);
      const rawHref = anchorState && anchorState.rawHref || "";
      const effectiveShortsHref = anchorState && anchorState.effectiveShortsHref || "";
      if (!rawHref && !effectiveShortsHref) return null;
      let destUrl = "";
      if (shouldConvertShorts() && effectiveShortsHref) {
        destUrl = buildWatchUrlFromShortsHref2(effectiveShortsHref) || "";
      }
      if (!destUrl && rawHref) {
        try {
          destUrl = new URL(rawHref, location.origin).href;
        } catch (_) {
          destUrl = "";
        }
      }
      if (!destUrl) return null;
      return { anchor, destUrl };
    }
    document.addEventListener(
      "pointerdown",
      (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;
        if (target.closest(
          '.ytp-next-button, .ytp-prev-button, ytd-playlist-panel-video-renderer, ytd-compact-video-renderer, a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href], .cadence-play-next-btn'
        )) {
          markUserNavigationIntent();
        }
        if (target.closest(".ytp-settings-button, .ytp-settings-menu, .ytp-panel-menu, .ytp-menuitem")) {
          recentNativeSpeedGestureUntil = Date.now() + 4500;
        }
        if (target.closest(".ytp-live-badge")) {
          explicitJumpToLiveUntil = Date.now() + 2800;
          recentBackwardSeekUntil = 0;
          pendingSeekTargetPlayheadSec = null;
          pendingSeekUntil = 0;
          liveHeadHysteresisBehind = false;
        }
        if (e.button === 0 && config.enabled && config.stopAfterVideoEnds && isSupportedWatchPage() && Date.now() > userInitiatedNavUntil && target.closest(".ytp-progress-bar, .ytp-progress-bar-container")) {
          const player = getMoviePlayer();
          const video = getMainVideo();
          if (video && !isAdPlaying(player) && !video.loop && !isLiveBroadcast(player, video)) {
            progressBarDragActive = true;
            const barEl = target.closest(".ytp-progress-bar") || player && player.querySelector(".ytp-progress-bar");
            const effectiveDur = resolveEffectiveVodDurationSec(player, video);
            if (barEl && effectiveDur !== null && effectiveDur > 2.5) {
              const rect = barEl.getBoundingClientRect();
              if (rect.width > 40) {
                const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                if (ratio * effectiveDur >= effectiveDur - 0.65) {
                  progressBarDragActive = false;
                  e.preventDefault();
                  e.stopPropagation();
                  triggerEndOfVideoStop(player, video, Math.max(0, effectiveDur - 0.55), true);
                  return;
                }
              }
            }
          }
        }
        if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
          const hint = extractCardPreviewHint(target);
          if (hint) {
            pendingCardHint = hint;
            if (!isSupportedWatchPage()) {
              postToContent("NAVIGATION_PREVIEW", hint);
              startFastDetectionBurst();
            }
          }
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    function handleProgressBarReleaseAtEnd(e) {
      const wasDraggingBar = progressBarDragActive;
      progressBarDragActive = false;
      if (e.button !== 0 || !config.enabled || !config.stopAfterVideoEnds || !isSupportedWatchPage() || Date.now() <= userInitiatedNavUntil) {
        return;
      }
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!player || !video || isAdPlaying(player) || video.loop || isLiveBroadcast(player, video)) {
        return;
      }
      if (!Number.isFinite(video.duration) || video.duration === Infinity) {
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      const isPlayerScrubbing = wasDraggingBar || player.classList.contains("ytp-progress-bar-drag") || player.classList.contains("ytp-scrubbing-mode") || Boolean(target && target.closest(".ytp-progress-bar, .ytp-progress-bar-container"));
      if (!isPlayerScrubbing) {
        return;
      }
      const barEl = player.querySelector(".ytp-progress-bar");
      const effectiveDur = resolveEffectiveVodDurationSec(player, video);
      if (!barEl || effectiveDur === null || effectiveDur <= 2.5) return;
      const rect = barEl.getBoundingClientRect();
      if (rect.width <= 40) return;
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      if (ratio * effectiveDur >= effectiveDur - 0.85) {
        triggerEndOfVideoStop(player, video, Math.max(0, effectiveDur - 0.55), true);
        setTimeout(() => {
          const pNow = getMoviePlayer();
          const vNow = getMainVideo();
          const durNow = resolveEffectiveVodDurationSec(pNow, vNow);
          if (vNow && durNow !== null && durNow > 2.5) {
            triggerEndOfVideoStop(pNow, vNow, Math.max(0, durNow - 0.55), true);
          }
        }, 45);
      }
    }
    document.addEventListener("pointerup", handleProgressBarReleaseAtEnd, {
      capture: true,
      signal: bridgeSignal
    });
    document.addEventListener("mouseup", handleProgressBarReleaseAtEnd, {
      capture: true,
      signal: bridgeSignal
    });
    document.addEventListener(
      "pointercancel",
      () => {
        progressBarDragActive = false;
      },
      { capture: true, signal: bridgeSignal }
    );
    document.addEventListener(
      "click",
      (e) => {
        const rawTarget = e.target instanceof Element ? e.target : null;
        if (e.isTrusted && Date.now() >= programmaticTheaterToggleUntil && rawTarget && rawTarget.closest(".ytp-size-button") && isSupportedWatchPage()) {
          const manualVid = getCurrentVideoId(getMoviePlayer()) || getUrlVideoId() || "";
          if (manualVid) {
            manualTheaterOverrideVideoId = manualVid;
          }
        }
        if (rawTarget && rawTarget.closest(".ytp-settings-button, .ytp-settings-menu, .ytp-panel-menu, .ytp-menuitem")) {
          recentNativeSpeedGestureUntil = Date.now() + 4500;
        }
        if (rawTarget && rawTarget.closest(".ytp-live-badge")) {
          const p = getMoviePlayer();
          const v = getMainVideo();
          if (v && isLiveBroadcast(p, v)) {
            const prevLiveRate = Number(v.playbackRate) || 1;
            trackTimeSavedTick(prevLiveRate, true);
            flushTimeSavedDelta();
          }
          explicitJumpToLiveUntil = Date.now() + 2800;
          recentBackwardSeekUntil = 0;
          pendingSeekTargetPlayheadSec = null;
          pendingSeekUntil = 0;
          liveHeadHysteresisBehind = false;
          if (v && v.playbackRate > 1.01) {
            applyLiveHeadRateClamp(p, v);
          }
          setTimeout(() => {
            const pNow = getMoviePlayer();
            const vNow = getMainVideo();
            if (vNow && isLiveBroadcast(pNow, vNow) && vNow.playbackRate > 1.01) {
              applyLiveHeadRateClamp(pNow, vNow);
            }
            emitTimeRemaining(true);
          }, 65);
          setTimeout(() => emitTimeRemaining(true), 240);
        }
        if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
          return;
        }
        const target = rawTarget;
        if (!target) return;
        if (shouldConvertShorts() && !target.closest("button, yt-icon-button, #menu, ytd-menu-renderer")) {
          const shortsAnchor = target.closest(
            'a[data-cadence-orig-shorts-href], a[href*="/shorts/"]'
          );
          if (shortsAnchor) {
            const shortsState = getCanonicalAnchorHrefState(shortsAnchor);
            const rawShortsHref = shortsState && shortsState.effectiveShortsHref || "";
            const convertedWatchUrl = buildWatchUrlFromShortsHref2(rawShortsHref);
            if (convertedWatchUrl) {
              e.preventDefault();
              e.stopPropagation();
              markUserNavigationIntent();
              const shortsId = parseShortsIdFromHref2(rawShortsHref);
              if (shortsId) {
                markShortsOriginVideoId(shortsId);
              }
              const hint2 = extractCardPreviewHint(target);
              if (hint2) {
                pendingCardHint = hint2;
                postToContent("NAVIGATION_PREVIEW", hint2);
              }
              if (location.pathname.startsWith("/shorts/")) {
                location.replace(convertedWatchUrl);
              } else {
                location.assign(convertedWatchUrl);
              }
              return;
            }
          }
        }
        const thumbWatchTarget = config.enabled && config.disableVideoPreviews !== false ? resolveCardThumbnailWatchTarget(target, e.clientX, e.clientY) : null;
        const hintSource = thumbWatchTarget && thumbWatchTarget.anchor || target;
        const hint = extractCardPreviewHint(hintSource);
        if (hint) {
          pendingCardHint = hint;
          postToContent("NAVIGATION_PREVIEW", hint);
          startFastDetectionBurst();
        }
        if (thumbWatchTarget && thumbWatchTarget.destUrl && thumbWatchTarget.destUrl !== location.href) {
          clearThumbnailClickRescue();
          const clickAt = Date.now();
          const clickFromHref = location.href;
          const rescueUrl = thumbWatchTarget.destUrl;
          const rescueHint = hint;
          thumbnailClickRescueTimer = setTimeout(() => {
            thumbnailClickRescueTimer = null;
            if (bridgeSignal.aborted) return;
            if (lastYtNavigateStartAt >= clickAt || location.href !== clickFromHref) return;
            markUserNavigationIntent();
            if (rescueHint) {
              pendingCardHint = rescueHint;
              postToContent("NAVIGATION_PREVIEW", rescueHint);
            }
            location.assign(rescueUrl);
          }, 120);
        }
        if (hint) {
          return;
        }
        const homeOrBrowseLink = target.closest(
          'a#logo, ytd-topbar-logo-renderer a, a[href="/"], a[href^="/feed/"], a[href^="/results"]'
        );
        if (homeOrBrowseLink) {
          setTimeout(() => {
            if (!isSupportedWatchPage()) {
              handleNonWatchRoute();
            }
          }, 0);
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.shiftKey && (e.key === "N" || e.key === "n" || e.key === "P" || e.key === "p")) {
          markUserNavigationIntent();
        }
        const activeEl = e.target;
        const isTyping = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement || Boolean(activeEl && activeEl.isContentEditable);
        if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && (e.key === "t" || e.key === "T") && isSupportedWatchPage()) {
          const manualVid = getCurrentVideoId(getMoviePlayer()) || getUrlVideoId() || "";
          if (manualVid) {
            manualTheaterOverrideVideoId = manualVid;
          }
        }
        if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && (e.key === "ArrowRight" || e.key === "l" || e.key === "L" || e.key === "End") && config.enabled && config.stopAfterVideoEnds && isSupportedWatchPage() && Date.now() > userInitiatedNavUntil) {
          const player = getMoviePlayer();
          const video = getMainVideo();
          if (video && !isAdPlaying(player) && !video.loop && !isLiveBroadcast(player, video)) {
            const effectiveDur = resolveEffectiveVodDurationSec(player, video);
            if (effectiveDur !== null && effectiveDur > 2.5) {
              let cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
              const streamCur = readPlayerStreamTimeSec(player);
              if (streamCur !== null && streamCur > cur) {
                cur = streamCur;
              }
              const keyDelta = e.key === "End" ? effectiveDur : e.key === "l" || e.key === "L" ? 10 : 5;
              if (cur + keyDelta >= effectiveDur - 0.65) {
                e.preventDefault();
                e.stopPropagation();
                triggerEndOfVideoStop(player, video, Math.max(0, effectiveDur - 0.55), true);
                return;
              }
            }
          }
        }
        if (e.shiftKey && (e.key === ">" || e.key === "<" || e.key === "." || e.key === ",")) {
          recentNativeSpeedGestureUntil = Date.now() + 2500;
          if (e.key === "<" || e.key === ",") {
            nonDvrSubOneRuleClamped = false;
          }
          if (!isTyping && config.enabled) {
            const player = getMoviePlayer();
            const video = getMainVideo();
            if (isAdPlaying(player)) {
              e.preventDefault();
              e.stopPropagation();
              if (video && Math.abs(video.playbackRate - 1) > 0.02) {
                applyLiveHeadRateClamp(player, video);
              }
              postToContent("AD_SPEED_BLOCKED", {
                videoId: getCurrentVideoId(player) || ""
              });
              emitTimeRemaining(true);
              return;
            }
            if ((e.key === ">" || e.key === ".") && video && isLiveBroadcast(player, video)) {
              const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
              if (dvr.isAtLiveHead && video.playbackRate >= 0.99) {
                setTimeout(() => {
                  const pNow = getMoviePlayer();
                  const vNow = getMainVideo();
                  if (vNow && isLiveBroadcast(pNow, vNow)) {
                    const dvrNow = measureLiveDvrState(pNow, vNow, getCurrentVideoId(pNow));
                    if (dvrNow.isAtLiveHead) {
                      applyLiveHeadRateClamp(pNow, vNow);
                      postToContent("LIVE_HEAD_SPEED_BLOCKED", {
                        videoId: getCurrentVideoId(pNow) || "",
                        attemptedSpeed: 1.25
                      });
                      emitTimeRemaining(true);
                    }
                  }
                }, 25);
              }
            }
          }
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    function getMoviePlayer() {
      return document.querySelector("ytd-watch-flexy #movie_player") || document.querySelector("#ytd-player #movie_player") || document.getElementById("movie_player");
    }
    function getMainVideo() {
      return document.querySelector("ytd-watch-flexy video.html5-main-video") || document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video.html5-main-video");
    }
    function isAdPlaying(player) {
      if (!player || !player.classList) return false;
      return player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");
    }
    function getCurrentVideoId(player) {
      const urlVid = getUrlVideoId();
      if (urlVid) return urlVid;
      const flexy = document.querySelector("ytd-watch-flexy");
      if (flexy && flexy.getAttribute("video-id")) {
        return flexy.getAttribute("video-id");
      }
      try {
        if (player && typeof player.getVideoData === "function") {
          const vd = player.getVideoData();
          if (vd && vd.video_id) return vd.video_id;
        }
      } catch (_) {
      }
      return "";
    }
    function getLiveBadgeElement(player) {
      const p = player || getMoviePlayer();
      const root = p || document;
      const badge = root.querySelector(".ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge");
      if (!(badge instanceof HTMLElement)) return null;
      if (badge.hasAttribute("hidden")) return null;
      try {
        const style = window.getComputedStyle(badge);
        if (style.display === "none" || style.visibility === "hidden") return null;
      } catch (_) {
      }
      return badge;
    }
    function isLiveBadgeAtHead(badge) {
      if (!badge) return false;
      if (badge.classList.contains("ytp-live-badge-is-livehead") || badge.classList.contains("ytp-livehead")) {
        return true;
      }
      return Boolean(
        (badge.disabled === true || badge.hasAttribute("disabled") || badge.getAttribute("aria-disabled") === "true") && !badge.hasAttribute("hidden") && badge.offsetParent !== null
      );
    }
    function isLiveBroadcast(player, video) {
      if (isAdPlaying(player)) return false;
      const p = player || getMoviePlayer();
      const v = video || getMainVideo();
      const vid = getCurrentVideoId(p) || getUrlVideoId() || "";
      const hasSettledFiniteDuration = Boolean(
        v && Number.isFinite(v.duration) && v.duration > 2.5 && v.duration !== Infinity
      );
      if (vid && replayedPostLiveVideoIds.has(vid) && hasSettledFiniteDuration) {
        return false;
      }
      let vdIsLive = null;
      let respIsLive = null;
      let isLiveNow = null;
      if (p) {
        try {
          if (typeof p.getVideoData === "function") {
            const vd = p.getVideoData();
            if (vd && (!vd.video_id || !vid || vd.video_id === vid) && typeof vd.isLive === "boolean") {
              vdIsLive = vd.isLive;
            }
          }
          if (typeof p.getPlayerResponse === "function") {
            const resp = p.getPlayerResponse();
            const details = resp && resp.videoDetails;
            if (details && (!details.videoId || !vid || details.videoId === vid)) {
              if (typeof details.isLive === "boolean") {
                respIsLive = details.isLive;
              }
              const liveMicro = resp.microformat && resp.microformat.playerMicroformatRenderer && resp.microformat.playerMicroformatRenderer.liveBroadcastDetails;
              if (liveMicro && typeof liveMicro.isLiveNow === "boolean") {
                isLiveNow = liveMicro.isLiveNow;
              }
            }
          }
        } catch (_) {
        }
        const hasLivePlayerClass = Boolean(
          p.classList && (p.classList.contains("ytp-live") || p.classList.contains("ytp-live-mode"))
        );
        const root = p || document;
        const liveTimeDisplay = root.querySelector(
          ".ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live"
        );
        const badge = root.querySelector(".ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge");
        const hasVisibleBadge = Boolean(
          badge instanceof HTMLElement && !badge.hasAttribute("hidden") && badge.offsetParent !== null
        );
        if (hasSettledFiniteDuration) {
          if (vid && endedPostLiveVideoIds.has(vid) && v && !v.ended && !hasVisibleBadge && !hasLivePlayerClass) {
            return false;
          }
          if (isLiveNow === false && !hasVisibleBadge && !hasLivePlayerClass && !liveTimeDisplay) {
            return false;
          }
        }
        if (vdIsLive !== null) {
          if (vdIsLive === true && isLiveNow === false && hasSettledFiniteDuration && !hasVisibleBadge) {
            return false;
          }
          return vdIsLive;
        }
        if (respIsLive !== null) {
          if (isLiveNow === false) {
            return false;
          }
          return respIsLive;
        }
        if (hasLivePlayerClass || liveTimeDisplay || hasVisibleBadge) {
          return true;
        }
      }
      if (v && (v.duration === Infinity || v.readyState >= 1 && !Number.isFinite(v.duration))) {
        return true;
      }
      return false;
    }
    function resetLiveTrackingState(videoId = "") {
      liveStateVideoId = videoId;
      liveHeadHysteresisBehind = false;
      wasAtLiveHead = false;
      liveAnchorVideoSec = null;
      liveAnchorWallMs = 0;
      pausedAtWallMs = 0;
      resumedAtWallMs = 0;
      lastObservedCurrentTime = null;
      lastObservedSeekableEnd = null;
      lastSeekableEndWallMs = 0;
      seekableEndAdvanceCount = 0;
      explicitJumpToLiveUntil = 0;
      recentBackwardSeekUntil = 0;
      pendingSeekTargetPlayheadSec = null;
      pendingSeekUntil = 0;
      psHasMseCeiling = false;
      lastCleanPsLagSec = null;
      lastCleanPsLagAt = 0;
      lastUiNegativeLagSec = null;
      lastUiNegativeLagAt = 0;
      catchupMaxLagSec = null;
      catchupActive = false;
      lastCatchupVideoSec = null;
      nearHeadWaitSinceMs = 0;
      lastAutoLiveSyncAt = 0;
      dvrRestoreAttempts = 0;
      nonDvrSlowActiveSince = 0;
      lastNonDvrSlowMediaTime = null;
      lastNonDvrSlowStreamTime = null;
      lastNonDvrSlowWallMs = 0;
      nonDvrSubOneRuleClamped = false;
    }
    function readPlayerStreamTimeSec(player, psOverride = null) {
      try {
        if (player && typeof player.getCurrentTime === "function") {
          const cur = Number(player.getCurrentTime());
          if (Number.isFinite(cur) && cur >= 0) {
            return cur;
          }
        }
      } catch (_) {
      }
      try {
        const ps = psOverride || (player && typeof player.getProgressState === "function" ? player.getProgressState() : null);
        if (ps && Number.isFinite(ps.current) && ps.current >= 0) {
          return ps.current;
        }
      } catch (_) {
      }
      return null;
    }
    function isLiveDvrSupported(player, video, currentVid = "") {
      try {
        if (player && typeof player.getPlayerResponse === "function") {
          const resp = player.getPlayerResponse();
          const details = resp && resp.videoDetails;
          if (details && (!currentVid || !details.videoId || details.videoId === currentVid)) {
            if (details.isLive === true && details.isLiveDvrEnabled === false) {
              return false;
            }
          }
        }
      } catch (_) {
      }
      try {
        if (player && typeof player.getProgressState === "function") {
          const ps = player.getProgressState();
          if (ps && ps.allowSeeking === false) {
            return false;
          }
          if (ps && Number.isFinite(ps.seekableStart) && Number.isFinite(ps.seekableEnd) && ps.seekableEnd >= ps.seekableStart && ps.seekableEnd - ps.seekableStart < 6 && (ps.seekableStart > 20 || video && Number.isFinite(video.currentTime) && video.currentTime > 15)) {
            return false;
          }
        }
      } catch (_) {
      }
      return true;
    }
    function seekPlayerToLiveEdge(player, video) {
      const badge = getLiveBadgeElement(player);
      let jumpedViaBadge = false;
      if (badge && !isLiveBadgeAtHead(badge)) {
        try {
          badge.click();
          jumpedViaBadge = true;
        } catch (_) {
        }
      }
      let soughtViaProgress = false;
      try {
        if (!psHasMseCeiling && player && typeof player.getProgressState === "function") {
          const ps = player.getProgressState();
          if (ps && Number.isFinite(ps.seekableEnd) && ps.seekableEnd > 0 && (!jumpedViaBadge || Number.isFinite(ps.current) && ps.seekableEnd - ps.current > 2)) {
            if (typeof player.seekTo === "function") {
              const safeStreamEdge = Math.max(0, ps.seekableEnd - 0.25);
              liveAnchorVideoSec = safeStreamEdge;
              liveAnchorWallMs = Date.now();
              player.seekTo(safeStreamEdge, true);
              soughtViaProgress = true;
            }
          }
        }
      } catch (_) {
      }
      if (!jumpedViaBadge && !soughtViaProgress && video) {
        if (liveAnchorWallMs > 0 && liveAnchorVideoSec !== null && player && typeof player.seekTo === "function") {
          const expectedEdge = liveAnchorVideoSec + Math.max(0, (Date.now() - liveAnchorWallMs) / 1e3);
          const safeEdge = Math.max(0, expectedEdge - 0.25);
          liveAnchorVideoSec = safeEdge;
          liveAnchorWallMs = Date.now();
          try {
            player.seekTo(safeEdge, true);
            soughtViaProgress = true;
          } catch (_) {
          }
        }
        if (!soughtViaProgress && video.buffered && video.buffered.length > 0) {
          try {
            const bufEnd = video.buffered.end(video.buffered.length - 1);
            if (Number.isFinite(bufEnd) && bufEnd > 0) {
              video.currentTime = Math.max(0, bufEnd - 0.25);
            }
          } catch (_) {
          }
        }
      }
    }
    function applyLiveHeadRateClamp(player, video, clampSubOne = false) {
      isApplyingProgrammatically = true;
      clearTimeout(programmaticTimer);
      lastAppliedSpeed = 1;
      try {
        if (player && typeof player.setPlaybackRate === "function") {
          const pr = typeof player.getPlaybackRate === "function" ? Number(player.getPlaybackRate()) : 1.5;
          if (!Number.isFinite(pr) || pr > 1.01 || clampSubOne && pr < 0.99) {
            player.setPlaybackRate(1);
          }
        }
      } catch (_) {
      }
      if (video && (video.playbackRate > 1.01 || clampSubOne && video.playbackRate < 0.99)) {
        video.playbackRate = 1;
      }
      programmaticTimer = setTimeout(() => {
        isApplyingProgrammatically = false;
      }, 350);
    }
    function handleNonDvrForcedCatchup(player, video) {
      const now = Date.now();
      if (now - lastNonDvrCatchupAt < 1500) return;
      lastNonDvrCatchupAt = now;
      nonDvrSlowActiveSince = 0;
      lastNonDvrSlowMediaTime = null;
      lastNonDvrSlowStreamTime = null;
      lastNonDvrSlowWallMs = 0;
      nonDvrSubOneRuleClamped = true;
      explicitJumpToLiveUntil = now + 2800;
      config.hasSessionOverride = false;
      config.targetSpeed = 1;
      window.__CADENCE_LAST_CONFIG__ = config;
      const wasPlayingBefore = Boolean(video && !video.paused);
      seekPlayerToLiveEdge(player, video);
      applyLiveHeadRateClamp(player, video, true);
      if (wasPlayingBefore && video && video.paused) {
        video.play().catch(() => {
        });
        try {
          if (player && typeof player.playVideo === "function") {
            player.playVideo();
          }
        } catch (_) {
        }
      }
      postToContent("NON_DVR_FORCED_CATCHUP", {
        videoId: getCurrentVideoId(player) || ""
      });
      emitTimeRemaining(true);
      setTimeout(() => emitTimeRemaining(true), 90);
    }
    function checkNonDvrSlowForcedCatchup(player, video) {
      if (!isSupportedWatchPage() || !config.enabled || !video) return;
      if (isAdPlaying(player) || !isLiveBroadcast(player, video)) {
        nonDvrSlowActiveSince = 0;
        lastNonDvrSlowMediaTime = null;
        lastNonDvrSlowStreamTime = null;
        lastNonDvrSlowWallMs = 0;
        return;
      }
      const vid = getCurrentVideoId(player) || "";
      if (isLiveDvrSupported(player, video, vid) !== false) {
        nonDvrSlowActiveSince = 0;
        lastNonDvrSlowMediaTime = null;
        lastNonDvrSlowStreamTime = null;
        lastNonDvrSlowWallMs = 0;
        return;
      }
      const now = Date.now();
      const curMedia = Number.isFinite(video.currentTime) ? video.currentTime : null;
      const curStream = readPlayerStreamTimeSec(player);
      const activeRate = Number(video.playbackRate) || 1;
      if (activeRate >= 0.99 || nonDvrSubOneRuleClamped) {
        nonDvrSlowActiveSince = 0;
        lastNonDvrSlowMediaTime = curMedia;
        lastNonDvrSlowStreamTime = curStream;
        lastNonDvrSlowWallMs = now;
        return;
      }
      if (nonDvrSlowActiveSince === 0) {
        nonDvrSlowActiveSince = now;
        lastNonDvrSlowMediaTime = curMedia;
        lastNonDvrSlowStreamTime = curStream;
        lastNonDvrSlowWallMs = now;
        return;
      }
      if (video.paused) {
        lastNonDvrSlowWallMs = now;
        return;
      }
      const activeElapsedMs = now - nonDvrSlowActiveSince;
      const dtWallSec = lastNonDvrSlowWallMs > 0 ? Math.max(0, (now - lastNonDvrSlowWallMs) / 1e3) : 0;
      if (activeElapsedMs > 1400 && dtWallSec < 6) {
        const mediaJumpedForward = curMedia !== null && lastNonDvrSlowMediaTime !== null && curMedia - lastNonDvrSlowMediaTime > Math.max(1.5, dtWallSec * 1.05 + 1.25);
        const streamJumpedForward = curStream !== null && lastNonDvrSlowStreamTime !== null && curStream - lastNonDvrSlowStreamTime > Math.max(1.8, dtWallSec * 1.05 + 1.5);
        if (mediaJumpedForward || streamJumpedForward) {
          handleNonDvrForcedCatchup(player, video);
          return;
        }
      }
      if (activeElapsedMs > 2e3 && curMedia !== null && video.buffered && video.buffered.length > 0) {
        try {
          const bufStart = video.buffered.start(0);
          if (Number.isFinite(bufStart) && bufStart > curMedia + 0.35) {
            handleNonDvrForcedCatchup(player, video);
            return;
          }
        } catch (_) {
        }
      }
      lastNonDvrSlowMediaTime = curMedia;
      lastNonDvrSlowStreamTime = curStream;
      lastNonDvrSlowWallMs = now;
    }
    function syncNativeLiveBadgeOnCatchup(player, video) {
      const now = Date.now();
      const prevRate = video ? Number(video.playbackRate) || 1 : 1;
      trackTimeSavedTick(prevRate, true);
      flushTimeSavedDelta();
      if (now < explicitJumpToLiveUntil || now - lastAutoLiveSyncAt < 3500) {
        applyLiveHeadRateClamp(player, video);
        return;
      }
      lastAutoLiveSyncAt = now;
      recentBackwardSeekUntil = 0;
      catchupMaxLagSec = null;
      catchupActive = false;
      lastCatchupVideoSec = null;
      nearHeadWaitSinceMs = 0;
      applyLiveHeadRateClamp(player, video);
      postToContent("LIVE_CAUGHT_UP", {
        videoId: getCurrentVideoId(player) || ""
      });
    }
    function readNegativeLiveTimeOffsetSec(player) {
      const root = player || document;
      const timeEl = root.querySelector(
        ".ytp-chrome-bottom .ytp-time-display.ytp-live .ytp-time-current, .ytp-time-display.ytp-live .ytp-time-current"
      );
      if (!(timeEl instanceof HTMLElement)) return null;
      try {
        const style = window.getComputedStyle(timeEl);
        if (style.display === "none" || style.visibility === "hidden") return null;
      } catch (_) {
      }
      const raw = (timeEl.textContent || "").trim();
      const match = raw.match(/^[-−]\s*(\d+):(\d{2})(?::(\d{2}))?$/);
      if (!match) return null;
      if (match[3] !== void 0) {
        return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      }
      return Number(match[1]) * 60 + Number(match[2]);
    }
    function measureLiveDvrState(player, video, currentVid) {
      const now = Date.now();
      if (currentVid && currentVid !== liveStateVideoId) {
        resetLiveTrackingState(currentVid);
      }
      const dvrSupported = isLiveDvrSupported(player, video, currentVid);
      const isPaused = Boolean(video && video.paused);
      const rawMediaTimeSec = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      const mediaDuration = video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      if (isPaused) {
        if (pausedAtWallMs === 0) {
          pausedAtWallMs = now;
        }
        seekableEndAdvanceCount = 0;
      } else if (pausedAtWallMs > 0) {
        resumedAtWallMs = now;
        pausedAtWallMs = 0;
      }
      if (video && video.ended || currentVid && heldAtEndVideoId === currentVid && endedPostLiveVideoIds.has(currentVid)) {
        catchupMaxLagSec = null;
        catchupActive = false;
        lastCatchupVideoSec = null;
        liveHeadHysteresisBehind = false;
        dvrRestoreAttempts = 0;
        lastLiveDvrDebug = {
          updatedAt: now,
          isAtLiveHead: true,
          dvrLagSec: 0,
          isDvrSupported: dvrSupported,
          badgeAtHead: null,
          psIsAtHead: null,
          cleanPsLag: null,
          uiNegSec: null,
          verifiedLagSec: 0,
          psHasMseCeiling,
          catchupActive: false,
          pinnedCeiling: false
        };
        return {
          isAtLiveHead: true,
          dvrLagSec: 0,
          isPaused: true,
          isDvrSupported: dvrSupported
        };
      }
      if (!dvrSupported) {
        catchupMaxLagSec = null;
        catchupActive = false;
        lastCatchupVideoSec = null;
        liveHeadHysteresisBehind = false;
        dvrRestoreAttempts = 0;
        lastLiveDvrDebug = {
          updatedAt: now,
          isAtLiveHead: true,
          dvrLagSec: 0,
          isDvrSupported: false,
          badgeAtHead: null,
          psIsAtHead: null,
          cleanPsLag: null,
          uiNegSec: null,
          verifiedLagSec: 0,
          psHasMseCeiling,
          catchupActive: false,
          pinnedCeiling: false
        };
        return {
          isAtLiveHead: true,
          dvrLagSec: 0,
          isPaused,
          isDvrSupported: false
        };
      }
      let maxBufferedEnd = null;
      if (video && video.buffered && video.buffered.length > 0) {
        try {
          const bEnd = video.buffered.end(video.buffered.length - 1);
          if (Number.isFinite(bEnd)) maxBufferedEnd = bEnd;
        } catch (_) {
        }
      }
      const badge = getLiveBadgeElement(player);
      const badgeAtHead = isLiveBadgeAtHead(badge);
      const uiNegSec = readNegativeLiveTimeOffsetSec(player);
      let ps = null;
      try {
        if (player && typeof player.getProgressState === "function") {
          ps = player.getProgressState();
        }
      } catch (_) {
      }
      const rawPlayerStreamSec = readPlayerStreamTimeSec(player, ps);
      let pendingSeekActive = false;
      if (pendingSeekTargetPlayheadSec !== null) {
        if (now >= pendingSeekUntil || rawPlayerStreamSec !== null && Math.abs(rawPlayerStreamSec - pendingSeekTargetPlayheadSec) <= 3.5) {
          pendingSeekTargetPlayheadSec = null;
          pendingSeekUntil = 0;
        } else {
          pendingSeekActive = true;
        }
      }
      const playheadSec = pendingSeekActive ? pendingSeekTargetPlayheadSec : rawPlayerStreamSec !== null ? rawPlayerStreamSec : rawMediaTimeSec;
      if (ps && Number.isFinite(ps.seekableEnd)) {
        if (!isPaused && lastObservedSeekableEnd !== null && ps.seekableEnd > lastObservedSeekableEnd + 0.25) {
          seekableEndAdvanceCount = Math.min(10, seekableEndAdvanceCount + 1);
          lastSeekableEndWallMs = now;
        }
        lastObservedSeekableEnd = ps.seekableEnd;
      }
      let preAnchorLagSec = null;
      if (liveAnchorWallMs > 0 && liveAnchorWallMs <= now && liveAnchorVideoSec !== null && playheadSec !== null) {
        const preExpectedLive = liveAnchorVideoSec + Math.max(0, (now - liveAnchorWallMs) / 1e3);
        preAnchorLagSec = Math.max(0, preExpectedLive - playheadSec);
      }
      const backwardSeeked = lastObservedCurrentTime !== null && playheadSec !== null && playheadSec < lastObservedCurrentTime - 1.25;
      const forwardSeekedNearHead = now >= recentBackwardSeekUntil && !pendingSeekActive && lastObservedCurrentTime !== null && playheadSec !== null && playheadSec - lastObservedCurrentTime > 4.5 && (preAnchorLagSec === null || preAnchorLagSec <= 12);
      if (playheadSec !== null) {
        lastObservedCurrentTime = playheadSec;
      }
      const psIsAtHead = !pendingSeekActive && ps && typeof ps.isAtLiveHead === "boolean" ? ps.isAtLiveHead : null;
      let cleanPsLag = null;
      let rawPsLagUninterpolated = null;
      let slidingDvrCapSec = null;
      const effectivePsCurrent = pendingSeekActive ? pendingSeekTargetPlayheadSec : ps && Number.isFinite(ps.current) ? ps.current : null;
      if (!psHasMseCeiling && ps && Number.isFinite(ps.seekableEnd) && effectivePsCurrent !== null && ps.seekableEnd >= effectivePsCurrent) {
        const rawPsLag = ps.seekableEnd - effectivePsCurrent;
        const matchesMseDurationCeiling = mediaDuration !== null && maxBufferedEnd !== null && mediaDuration - maxBufferedEnd > 300 && Math.abs(ps.seekableEnd - mediaDuration) < 30 || mediaDuration !== null && rawMediaTimeSec !== null && rawMediaTimeSec < 20 && Math.abs(rawPsLag - 3600) < 45 || uiNegSec !== null && Math.abs(rawPsLag - uiNegSec) > 300 || preAnchorLagSec !== null && seekableEndAdvanceCount < 2 && rawPsLag - preAnchorLagSec > 300;
        if (matchesMseDurationCeiling) {
          psHasMseCeiling = true;
        } else {
          rawPsLagUninterpolated = Math.max(0, rawPsLag);
          const segElapsedSec = !isPaused && rawPsLagUninterpolated > 10 && lastSeekableEndWallMs > 0 ? Math.min(4.5, Math.max(0, (now - lastSeekableEndWallMs) / 1e3)) : 0;
          cleanPsLag = rawPsLagUninterpolated + segElapsedSec;
          if (Number.isFinite(ps.seekableStart) && ps.seekableStart > 60 && ps.seekableEnd - ps.seekableStart >= 1800) {
            slidingDvrCapSec = ps.seekableEnd - ps.seekableStart;
          }
          if (!isPaused || lastCleanPsLagSec === null || Math.abs(cleanPsLag - lastCleanPsLagSec) > 2) {
            lastCleanPsLagSec = cleanPsLag;
            lastCleanPsLagAt = now;
          }
          if (liveAnchorWallMs === 0 && playheadSec !== null) {
            liveAnchorVideoSec = playheadSec + cleanPsLag;
            liveAnchorWallMs = now;
          }
        }
      }
      const isManualEdgeJump = now < explicitJumpToLiveUntil;
      const canTrustHeadSignal = !isPaused && now >= recentBackwardSeekUntil && !pendingSeekActive && (isManualEdgeJump || !liveHeadHysteresisBehind && (forwardSeekedNearHead || preAnchorLagSec === null || preAnchorLagSec <= 12 || seekableEndAdvanceCount >= 2 && cleanPsLag !== null && cleanPsLag <= 10) || liveHeadHysteresisBehind && (cleanPsLag === null || cleanPsLag <= 2.2) && (uiNegSec === null || uiNegSec <= 2) && (preAnchorLagSec === null || preAnchorLagSec <= 2.5));
      const hasContradictingLag = liveHeadHysteresisBehind ? cleanPsLag !== null && cleanPsLag > 2.2 || uiNegSec !== null && uiNegSec > 2 || preAnchorLagSec !== null && preAnchorLagSec > 2.5 : cleanPsLag !== null && cleanPsLag > 11 || uiNegSec !== null && uiNegSec > 11 || preAnchorLagSec !== null && preAnchorLagSec > 12;
      const headSignalActive = isManualEdgeJump ? badgeAtHead || psIsAtHead === true || cleanPsLag !== null && cleanPsLag <= 10 : psIsAtHead === true || psIsAtHead === null && badgeAtHead;
      const confirmedAtHead = canTrustHeadSignal && (isManualEdgeJump || !hasContradictingLag) && headSignalActive;
      if (confirmedAtHead) {
        const wasBehindOnConfirm = liveHeadHysteresisBehind;
        if (playheadSec !== null) {
          liveAnchorVideoSec = playheadSec;
          liveAnchorWallMs = now;
        }
        if (ps && Number.isFinite(ps.seekableEnd) && Number.isFinite(ps.current) && ps.seekableEnd - ps.current > 45) {
          psHasMseCeiling = true;
        }
        lastCleanPsLagSec = 0;
        lastCleanPsLagAt = now;
        lastUiNegativeLagSec = 0;
        lastUiNegativeLagAt = now;
        catchupMaxLagSec = null;
        catchupActive = false;
        lastCatchupVideoSec = null;
        nearHeadWaitSinceMs = 0;
        liveHeadHysteresisBehind = false;
        dvrRestoreAttempts = 0;
        if (wasBehindOnConfirm) {
          syncNativeLiveBadgeOnCatchup(player, video);
        }
        lastLiveDvrDebug = {
          updatedAt: now,
          isAtLiveHead: true,
          dvrLagSec: 0,
          isDvrSupported: dvrSupported,
          badgeAtHead,
          psIsAtHead,
          cleanPsLag,
          uiNegSec,
          verifiedLagSec: 0,
          psHasMseCeiling,
          catchupActive: false,
          pinnedCeiling: false
        };
        return {
          isAtLiveHead: true,
          dvrLagSec: 0,
          isPaused: false,
          isDvrSupported: dvrSupported
        };
      }
      if (uiNegSec !== null) {
        if (!isPaused || lastUiNegativeLagSec === null || Math.abs(uiNegSec - lastUiNegativeLagSec) > 2) {
          lastUiNegativeLagSec = uiNegSec;
          lastUiNegativeLagAt = now;
        }
        if (liveAnchorWallMs === 0 && playheadSec !== null) {
          liveAnchorVideoSec = playheadSec + uiNegSec;
          liveAnchorWallMs = now;
        }
      }
      const psManifestRefreshed = !isPaused && cleanPsLag !== null && (resumedAtWallMs === 0 || seekableEndAdvanceCount >= 2 || pendingSeekActive);
      let anchorLagSec = null;
      if (liveAnchorWallMs > 0 && liveAnchorVideoSec !== null && playheadSec !== null) {
        let expectedLiveVideoSec = liveAnchorVideoSec + Math.max(0, (now - liveAnchorWallMs) / 1e3);
        if (playheadSec > expectedLiveVideoSec + 1.5) {
          liveAnchorVideoSec = playheadSec;
          liveAnchorWallMs = now;
          expectedLiveVideoSec = playheadSec;
        } else if (psManifestRefreshed && Math.abs(expectedLiveVideoSec - playheadSec - cleanPsLag) > 5) {
          liveAnchorVideoSec = playheadSec + cleanPsLag;
          liveAnchorWallMs = now;
          expectedLiveVideoSec = liveAnchorVideoSec;
        } else if (!isPaused && cleanPsLag !== null && cleanPsLag > expectedLiveVideoSec - playheadSec + 5) {
          liveAnchorVideoSec = playheadSec + cleanPsLag;
          liveAnchorWallMs = now;
          expectedLiveVideoSec = liveAnchorVideoSec;
        } else if (slidingDvrCapSec !== null && expectedLiveVideoSec - playheadSec > slidingDvrCapSec) {
          expectedLiveVideoSec = playheadSec + slidingDvrCapSec;
          liveAnchorVideoSec = expectedLiveVideoSec;
          liveAnchorWallMs = now;
        }
        anchorLagSec = Math.max(0, expectedLiveVideoSec - playheadSec);
      }
      let verifiedLagSec = null;
      if (psManifestRefreshed) {
        verifiedLagSec = cleanPsLag;
      } else if (!isPaused && cleanPsLag !== null && (anchorLagSec === null || cleanPsLag >= anchorLagSec - 4)) {
        verifiedLagSec = cleanPsLag;
      } else if (anchorLagSec !== null) {
        verifiedLagSec = anchorLagSec;
      } else if (lastCleanPsLagSec !== null && lastCleanPsLagAt > 0) {
        verifiedLagSec = lastCleanPsLagSec + (isPaused ? Math.max(0, (now - lastCleanPsLagAt) / 1e3) : 0);
      } else if (lastUiNegativeLagSec !== null && lastUiNegativeLagAt > 0) {
        verifiedLagSec = lastUiNegativeLagSec + (isPaused ? Math.max(0, (now - lastUiNegativeLagAt) / 1e3) : 0);
      } else if (video && !Number.isFinite(video.duration) && rawMediaTimeSec !== null && video.seekable && video.seekable.length > 0) {
        try {
          const hlsEnd = video.seekable.end(video.seekable.length - 1);
          if (Number.isFinite(hlsEnd) && hlsEnd >= rawMediaTimeSec) {
            verifiedLagSec = Math.max(0, hlsEnd - rawMediaTimeSec);
            if (liveAnchorWallMs === 0 && playheadSec !== null) {
              liveAnchorVideoSec = playheadSec + verifiedLagSec;
              liveAnchorWallMs = now;
            }
          }
        } catch (_) {
        }
      }
      if (verifiedLagSec === null) {
        if (isPaused && pausedAtWallMs > 0) {
          const pausedDrift = Math.max(0, (now - pausedAtWallMs) / 1e3);
          if (playheadSec !== null && liveAnchorWallMs === 0) {
            liveAnchorVideoSec = playheadSec + pausedDrift;
            liveAnchorWallMs = now;
          }
          verifiedLagSec = pausedDrift;
        } else {
          catchupMaxLagSec = null;
          catchupActive = false;
          lastCatchupVideoSec = null;
          nearHeadWaitSinceMs = 0;
          liveHeadHysteresisBehind = false;
          return {
            isAtLiveHead: true,
            dvrLagSec: 0,
            isPaused,
            isDvrSupported: dvrSupported
          };
        }
      }
      const activeMediaRate = isApplyingProgrammatically ? lastAppliedSpeed : video ? Number(video.playbackRate) || 1 : 1;
      if (!isPaused && activeMediaRate > 1.01) {
        const largeBackwardJump = backwardSeeked || lastCatchupVideoSec !== null && playheadSec !== null && playheadSec < lastCatchupVideoSec - 1.25 || catchupMaxLagSec !== null && verifiedLagSec - catchupMaxLagSec > 18;
        catchupActive = true;
        if (catchupMaxLagSec === null || largeBackwardJump) {
          catchupMaxLagSec = verifiedLagSec;
        } else if (verifiedLagSec > catchupMaxLagSec) {
          verifiedLagSec = catchupMaxLagSec;
        } else {
          catchupMaxLagSec = verifiedLagSec;
        }
        if (playheadSec !== null) {
          lastCatchupVideoSec = playheadSec;
        }
      } else {
        catchupMaxLagSec = null;
        catchupActive = false;
        lastCatchupVideoSec = playheadSec;
      }
      const wasBehindBeforeTick = liveHeadHysteresisBehind;
      const rawNearHead = !isPaused && catchupActive && rawPsLagUninterpolated !== null && rawPsLagUninterpolated <= 2;
      const pinnedAtLiveBufferCeiling = !isPaused && catchupActive && maxBufferedEnd !== null && rawMediaTimeSec !== null && maxBufferedEnd - rawMediaTimeSec <= 0.45 && verifiedLagSec <= 5;
      if (liveHeadHysteresisBehind) {
        const exitDecision = evaluateLiveBehindExit({
          nowMs: now,
          isPaused,
          inBackwardSeekGrace: now < recentBackwardSeekUntil,
          pendingSeekActive,
          catchupActive,
          verifiedLagSec,
          rawNearHead,
          pinnedAtLiveBufferCeiling,
          psIsAtHead,
          badgeAtHead,
          nearHeadWaitSinceMs
        });
        nearHeadWaitSinceMs = exitDecision.nextNearHeadWaitSinceMs;
        if (exitDecision.shouldExit) {
          liveHeadHysteresisBehind = false;
        }
      } else {
        nearHeadWaitSinceMs = 0;
        if (now < recentBackwardSeekUntil || backwardSeeked && verifiedLagSec >= 3 || isPaused && verifiedLagSec >= 4 || verifiedLagSec >= 8.5) {
          liveHeadHysteresisBehind = true;
        }
      }
      if (wasBehindBeforeTick && !liveHeadHysteresisBehind && !isPaused) {
        syncNativeLiveBadgeOnCatchup(player, video);
        lastLiveDvrDebug = {
          updatedAt: now,
          isAtLiveHead: true,
          dvrLagSec: 0,
          isDvrSupported: dvrSupported,
          badgeAtHead,
          psIsAtHead,
          cleanPsLag,
          uiNegSec,
          verifiedLagSec,
          psHasMseCeiling,
          catchupActive,
          pinnedCeiling: pinnedAtLiveBufferCeiling
        };
        return {
          isAtLiveHead: true,
          dvrLagSec: 0,
          isPaused: false,
          isDvrSupported: dvrSupported
        };
      }
      lastLiveDvrDebug = {
        updatedAt: now,
        isAtLiveHead: !liveHeadHysteresisBehind,
        dvrLagSec: Math.round(verifiedLagSec),
        isDvrSupported: dvrSupported,
        badgeAtHead,
        psIsAtHead,
        cleanPsLag,
        uiNegSec,
        verifiedLagSec,
        psHasMseCeiling,
        catchupActive,
        pinnedCeiling: pinnedAtLiveBufferCeiling
      };
      return {
        isAtLiveHead: !liveHeadHysteresisBehind,
        dvrLagSec: Math.round(verifiedLagSec),
        isPaused,
        isDvrSupported: dvrSupported
      };
    }
    function maybeRestoreDvrCatchupSpeed() {
      if (!isSupportedWatchPage() || !config.enabled || isApplyingProgrammatically) return;
      const now = Date.now();
      if (now - lastDvrRestoreAt < 350 || dvrRestoreAttempts >= 5) return;
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!video || video.paused || isAdPlaying(player)) return;
      if (!isLiveBroadcast(player, video)) return;
      const target = Number(config.targetSpeed) || 1;
      if (Math.abs(target - 1) <= 0.02) return;
      const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
      let playerRateMismatch = false;
      try {
        if (target <= 2 && player && typeof player.getPlaybackRate === "function") {
          const pr = Number(player.getPlaybackRate());
          const avail = typeof player.getAvailablePlaybackRates === "function" ? player.getAvailablePlaybackRates() : null;
          if (Number.isFinite(pr) && Array.isArray(avail) && avail.some((r) => Number(r) > 1.05) && Math.abs(pr - target) > 0.2) {
            playerRateMismatch = true;
          }
        }
      } catch (_) {
      }
      if (!dvr.isAtLiveHead && (Math.abs(video.playbackRate - target) > 0.03 || playerRateMismatch)) {
        lastDvrRestoreAt = now;
        dvrRestoreAttempts += 1;
        applyPlaybackSpeed(target, false, true);
      }
    }
    function formatExactMinutesSecondsBridge(rawSec) {
      const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
      if (safeSec < 60) {
        return safeSec + "s";
      }
      const mins = Math.floor(safeSec / 60);
      const secs = safeSec % 60;
      if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0 ? hrs + "h " + remMins + "m" : hrs + "h";
      }
      return secs > 0 ? mins + "m " + String(secs).padStart(2, "0") + "s" : mins + "m";
    }
    function formatSteppedLiveDvrSavedBridge(rawSec) {
      const safeSec = Math.max(0, Number(rawSec) || 0);
      if (safeSec < 3) {
        return "";
      }
      if (safeSec < 5) {
        return "3s";
      }
      if (safeSec < 60) {
        return Math.floor(safeSec / 5) * 5 + "s";
      }
      const mins = Math.floor(safeSec / 60);
      if (mins < 60) {
        return mins + "m";
      }
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return remMins > 0 ? hrs + "h " + remMins + "m" : hrs + "h";
    }
    function computeBridgeLiveDvrSavedTimeModel(dvrSupported) {
      if (dvrSupported === false) {
        return { visible: false, tone: "neutral", text: "", title: "" };
      }
      const banked = Math.max(0, currentVideoTimeSavedSec);
      const durLabel = formatSteppedLiveDvrSavedBridge(banked);
      if (!durLabel) {
        return { visible: false, tone: "neutral", text: "", title: "" };
      }
      return {
        visible: true,
        tone: "saved",
        text: "Saved " + durLabel + " (DVR)",
        title: "Time saved catching up in Live DVR"
      };
    }
    function formatDisplaySpeedBridge(speed) {
      const num = Number(speed);
      if (!Number.isFinite(num)) return "1.0";
      return formatDisplaySpeed(num);
    }
    function computeBridgeSavedTimeModel(player, video, rate, rawDurationSec, rawRemainingSec) {
      if (isAdPlaying(player) || isLiveBroadcast(player, video) || rawDurationSec === null || !Number.isFinite(rawDurationSec) || rawDurationSec < 5) {
        resetSavedModelStability();
        lastSavedModelDebug = {
          mode: isAdPlaying(player) ? "ad" : isLiveBroadcast(player, video) ? "live" : "hidden",
          projectedSec: 0,
          rawTotalSec: Math.max(0, currentVideoTimeSavedSec),
          displayedSec: 0,
          deadbandHold: false,
          seeked: false
        };
        return { visible: false, tone: "neutral", text: "", title: "" };
      }
      if (rate < 0.99) {
        resetSavedModelStability();
        const realTotalSec = Math.round(rawDurationSec / rate);
        const diffSec = realTotalSec - rawDurationSec;
        lastSavedModelDebug = {
          mode: "slower",
          projectedSec: -diffSec,
          rawTotalSec: -diffSec,
          displayedSec: -diffSec,
          deadbandHold: false,
          seeked: false
        };
        return {
          visible: true,
          tone: "slower",
          text: "+" + formatExactMinutesSecondsBridge(diffSec),
          title: "Adds " + formatExactMinutesSecondsBridge(diffSec) + " to total duration at " + formatDisplaySpeedBridge(rate) + "\xD7"
        };
      }
      const rawRem = typeof rawRemainingSec === "number" && Number.isFinite(rawRemainingSec) ? rawRemainingSec : Math.max(0, rawDurationSec - (video ? video.currentTime : 0));
      const remainingProjectedFloat = rate > 1.005 ? rawRem * (rate - 1) / rate : 0;
      const rawTotal = Math.max(0, currentVideoTimeSavedSec) + remainingProjectedFloat;
      let totalSaved = Math.round(rawTotal);
      const vid = getCurrentVideoId(player) || "";
      const curVideoSec = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      const nowMs = Date.now();
      const sameVideo = savedModelStability.videoId === vid;
      const sameRate = Math.abs(rate - savedModelStability.rate) <= 0.01;
      const sameDuration = Math.abs(rawDurationSec - savedModelStability.durationSec) <= 1.5;
      let seeked = false;
      if (curVideoSec !== null && savedModelStability.lastVideoSec !== null) {
        const elapsedWall = savedModelStability.lastWallMs > 0 ? Math.max(0, (nowMs - savedModelStability.lastWallMs) / 1e3) : 0;
        const maxForward = Math.max(2, elapsedWall * rate + 2);
        if (curVideoSec < savedModelStability.lastVideoSec - 0.5 || curVideoSec - savedModelStability.lastVideoSec > maxForward) {
          seeked = true;
        }
      }
      let deadbandHold = false;
      if (rate > 1.005 && sameVideo && sameRate && sameDuration && !seeked && savedModelStability.lastDisplayedSec !== null && totalSaved < savedModelStability.lastDisplayedSec) {
        const dropFromDisplayed = savedModelStability.lastDisplayedSec - rawTotal;
        if (dropFromDisplayed < 1.5) {
          totalSaved = savedModelStability.lastDisplayedSec;
          deadbandHold = true;
        }
      }
      lastSavedModelDebug = {
        mode: totalSaved < 3 ? "neutral" : "saved",
        projectedSec: remainingProjectedFloat,
        rawTotalSec: rawTotal,
        displayedSec: totalSaved,
        deadbandHold,
        seeked
      };
      savedModelStability = {
        videoId: vid,
        rate,
        durationSec: rawDurationSec,
        lastVideoSec: curVideoSec,
        lastWallMs: nowMs,
        lastDisplayedSec: totalSaved
      };
      if (totalSaved < 3) {
        return {
          visible: true,
          tone: "neutral",
          text: "0s saved",
          title: "Increase speed above 1.0\xD7 to save time"
        };
      }
      return {
        visible: true,
        tone: "saved",
        text: "Saves " + formatExactMinutesSecondsBridge(totalSaved),
        title: "Estimated wall-clock time saved on this video"
      };
    }
    function emitTimeRemaining(force = false) {
      if (!isSupportedWatchPage()) return;
      if (!force && document.visibilityState === "hidden") return;
      const now = Date.now();
      if (!force && now - lastRemainingEmitAt < 950) return;
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!video) return;
      const videoId = getCurrentVideoId(player) || "";
      if (videoId) {
        ensurePerVideoSavedTimeBoundary(videoId);
      }
      const adActive = isAdPlaying(player);
      if (adActive) {
        const adSig = videoId + "|ad";
        if (!force && adSig === lastRemainingSignature) return;
        lastRemainingEmitAt = now;
        lastRemainingSignature = adSig;
        postToContent("TIME_REMAINING_UPDATE", {
          videoId,
          rawRemainingSec: null,
          rawDurationSec: null,
          bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
          savedTimeModel: { visible: false, tone: "neutral", text: "", title: "" },
          playbackRate: 1,
          isAd: true,
          isLive: false,
          isAtLiveHead: false,
          isDvrSupported: true,
          dvrLagSec: null,
          isPaused: Boolean(video.paused),
          hidden: true
        });
        return;
      }
      let playerRate = null;
      try {
        if (player && typeof player.getPlaybackRate === "function") {
          const pr = Number(player.getPlaybackRate());
          if (Number.isFinite(pr) && pr > 0) playerRate = pr;
        }
      } catch (_) {
      }
      const mediaRate = Math.max(0.25, Number(video.playbackRate) || 1);
      if (isLiveBroadcast(player, video)) {
        const dvr = measureLiveDvrState(player, video, videoId);
        let liveRate = 1;
        if (dvr.isAtLiveHead) {
          if ((!wasAtLiveHead || mediaRate > 1.01 || playerRate !== null && playerRate > 1.01) && config.enabled) {
            if (mediaRate > 1.01 || playerRate !== null && playerRate > 1.01) {
              applyLiveHeadRateClamp(player, video);
            }
          }
          if (dvr.isDvrSupported === false && nonDvrSubOneRuleClamped && mediaRate < 0.99 && config.enabled) {
            applyLiveHeadRateClamp(player, video, true);
            liveRate = 1;
          } else {
            liveRate = mediaRate < 0.99 ? mediaRate : 1;
          }
        } else {
          if (dvr.isPaused) {
            liveRate = config.enabled ? Number(config.targetSpeed) || playerRate || mediaRate : playerRate || mediaRate;
          } else if (isApplyingProgrammatically) {
            liveRate = lastAppliedSpeed;
          } else if (Math.abs(mediaRate - 1) > 0.02) {
            liveRate = mediaRate;
          } else if (playerRate !== null && Math.abs(playerRate - 1) > 0.02) {
            liveRate = playerRate;
          } else {
            liveRate = mediaRate;
          }
        }
        wasAtLiveHead = dvr.isAtLiveHead;
        const lagBucket = dvr.isAtLiveHead ? "0" : dvr.dvrLagSec < 60 ? "s" + dvr.dvrLagSec : "m" + Math.round(dvr.dvrLagSec / 60);
        const catchUpSec = !dvr.isAtLiveHead && liveRate > 1.02 ? Math.max(1, Math.round(dvr.dvrLagSec / (liveRate - 1))) : 0;
        const catchUpBucket = catchUpSec === 0 ? "0" : catchUpSec < 60 ? "s" + catchUpSec : "m" + Math.round(catchUpSec / 60);
        const liveSavedTimeModel = computeBridgeLiveDvrSavedTimeModel(dvr.isDvrSupported);
        const liveSig = [
          videoId,
          "live",
          dvr.isAtLiveHead ? "head" : "behind",
          dvr.isDvrSupported === false ? "nodvr" : "dvr",
          lagBucket,
          catchUpBucket,
          dvr.isPaused ? "p" : "r",
          liveRate.toFixed(2),
          liveSavedTimeModel.visible ? liveSavedTimeModel.text : "hidden"
        ].join("|");
        if (!force && liveSig === lastRemainingSignature) return;
        lastRemainingEmitAt = now;
        lastRemainingSignature = liveSig;
        postToContent("TIME_REMAINING_UPDATE", {
          videoId,
          rawRemainingSec: null,
          rawDurationSec: null,
          bankedSavedSec: Math.round(currentVideoTimeSavedSec * 1e3) / 1e3,
          savedTimeModel: liveSavedTimeModel,
          playbackRate: Math.round(liveRate * 100) / 100,
          isAd: false,
          isLive: true,
          isAtLiveHead: dvr.isAtLiveHead,
          isDvrSupported: dvr.isDvrSupported !== false,
          dvrLagSec: dvr.dvrLagSec,
          isPaused: dvr.isPaused,
          hidden: false
        });
        return;
      }
      wasAtLiveHead = false;
      const rate = mediaRate;
      const effectiveVodDur = resolveEffectiveVodDurationSec(player, video);
      const invalidDuration = effectiveVodDur === null || !Number.isFinite(effectiveVodDur) || effectiveVodDur <= 0;
      const rawDurationSec = invalidDuration ? null : effectiveVodDur;
      let vodCurSec = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      const vodStreamCurSec = readPlayerStreamTimeSec(player);
      if (vodStreamCurSec !== null && vodStreamCurSec > vodCurSec) {
        vodCurSec = vodStreamCurSec;
      }
      const isHeldCurrentVideo = Boolean(videoId && heldAtEndVideoId === videoId);
      const rawRemainingSec = invalidDuration ? null : isHeldCurrentVideo ? 0 : Math.max(0, rawDurationSec - vodCurSec);
      const realRemSec = rawRemainingSec === null ? null : Math.max(0, Math.round(rawRemainingSec / rate));
      const realBucket = realRemSec === null ? "na" : realRemSec < 60 ? "s" + realRemSec : "m" + Math.round(realRemSec / 60);
      const durBucket = rawDurationSec === null ? "na" : String(Math.round(rawDurationSec));
      const savedTimeModel = computeBridgeSavedTimeModel(
        player,
        video,
        rate,
        rawDurationSec,
        rawRemainingSec
      );
      const sig = [
        videoId,
        "vod",
        isHeldCurrentVideo ? "held" : "open",
        realBucket,
        durBucket,
        rate.toFixed(2),
        savedTimeModel.visible ? savedTimeModel.text : "hidden"
      ].join("|");
      if (!force && sig === lastRemainingSignature) return;
      lastRemainingEmitAt = now;
      lastRemainingSignature = sig;
      postToContent("TIME_REMAINING_UPDATE", {
        videoId,
        rawRemainingSec,
        rawDurationSec,
        bankedSavedSec: Math.round(currentVideoTimeSavedSec * 1e3) / 1e3,
        savedTimeModel,
        playbackRate: Math.round(rate * 100) / 100,
        isAd: false,
        isLive: false,
        isAtLiveHead: false,
        dvrLagSec: null,
        isPaused: Boolean(video.paused),
        hidden: invalidDuration
      });
    }
    function buildDebugHudSnapshot() {
      const now = Date.now();
      const player = getMoviePlayer();
      const video = getMainVideo();
      const vid = getCurrentVideoId(player) || getUrlVideoId() || "";
      const adActive = isAdPlaying(player);
      const liveActive = !adActive && Boolean(isLiveBroadcast(player, video));
      let vdIsLive = null;
      let isPremiere = false;
      let isLiveNow = null;
      let playerRate = null;
      let ps = null;
      try {
        if (player && typeof player.getPlaybackRate === "function") {
          const pr = Number(player.getPlaybackRate());
          if (Number.isFinite(pr)) playerRate = pr;
        }
      } catch (_) {
      }
      try {
        if (player && typeof player.getVideoData === "function") {
          const vd = player.getVideoData();
          if (vd) {
            if (typeof vd.isLive === "boolean") vdIsLive = vd.isLive;
            if (vd.isPremiere === true) isPremiere = true;
          }
        }
      } catch (_) {
      }
      try {
        if (player && typeof player.getPlayerResponse === "function") {
          const resp = player.getPlayerResponse();
          const details = resp && resp.videoDetails;
          const liveMicro = resp && resp.microformat && resp.microformat.playerMicroformatRenderer && resp.microformat.playerMicroformatRenderer.liveBroadcastDetails;
          if (liveMicro && typeof liveMicro.isLiveNow === "boolean") {
            isLiveNow = liveMicro.isLiveNow;
          }
          if (details && details.isLiveContent && !details.isLive && !isPremiere) {
            if (isLiveNow === true) isPremiere = true;
          }
        }
      } catch (_) {
      }
      try {
        if (player && typeof player.getProgressState === "function") {
          ps = player.getProgressState();
        }
      } catch (_) {
      }
      const badge = getLiveBadgeElement(player);
      const badgeAtHeadNow = isLiveBadgeAtHead(badge);
      if (badge) {
        const badgeText = (badge.textContent || "").trim().toLowerCase();
        if (badgeText.includes("premiere")) isPremiere = true;
      }
      const curMediaSec = video && Number.isFinite(video.currentTime) ? Math.round(video.currentTime * 1e3) / 1e3 : null;
      const curStreamRaw = readPlayerStreamTimeSec(player, ps);
      const curStreamSec = curStreamRaw !== null ? Math.round(curStreamRaw * 1e3) / 1e3 : null;
      const mediaDurRaw = video && Number.isFinite(video.duration) ? Math.round(video.duration * 1e3) / 1e3 : video ? String(video.duration) : null;
      const effectiveDur = liveActive ? null : resolveEffectiveVodDurationSec(player, video);
      const durationSec = effectiveDur !== null ? Math.round(effectiveDur * 1e3) / 1e3 : null;
      let bufferedAheadSec = null;
      if (video && curMediaSec !== null && video.buffered && video.buffered.length > 0) {
        try {
          for (let i = 0; i < video.buffered.length; i++) {
            const bStart = video.buffered.start(i);
            const bEnd = video.buffered.end(i);
            if (curMediaSec >= bStart - 0.1 && curMediaSec <= bEnd + 0.1) {
              bufferedAheadSec = Math.max(0, Math.round((bEnd - curMediaSec) * 1e3) / 1e3);
              break;
            }
          }
        } catch (_) {
        }
      }
      const mediaRate = video && Number.isFinite(video.playbackRate) ? Math.round(video.playbackRate * 1e3) / 1e3 : null;
      const liveDbg = lastLiveDvrDebug && now - lastLiveDvrDebug.updatedAt < 4e3 ? lastLiveDvrDebug : null;
      const dvrSupportedNow = liveActive ? liveDbg ? liveDbg.isDvrSupported : isLiveDvrSupported(player, video, vid) : null;
      let mode = "VOD";
      if (adActive) {
        mode = "AD";
      } else if (isPremiere && liveActive) {
        mode = "PREMIERE";
      } else if (liveActive) {
        if (dvrSupportedNow === false) mode = "LIVE-NODVR";
        else if (liveDbg && liveDbg.isAtLiveHead) mode = "LIVE-HEAD";
        else mode = "LIVE-DVR";
      }
      let projectedLiveSec = lastSavedModelDebug.projectedSec;
      let rawTotalLiveSec = lastSavedModelDebug.rawTotalSec;
      let displayedLiveSec = lastSavedModelDebug.displayedSec;
      let modelModeLive = lastSavedModelDebug.mode;
      if (adActive) {
        projectedLiveSec = 0;
        rawTotalLiveSec = Math.max(0, currentVideoTimeSavedSec);
        displayedLiveSec = 0;
        modelModeLive = "ad";
      } else if (liveActive) {
        const bankedNow = Math.max(0, currentVideoTimeSavedSec);
        projectedLiveSec = 0;
        rawTotalLiveSec = bankedNow;
        if (dvrSupportedNow === false) {
          displayedLiveSec = 0;
          modelModeLive = "live-nodvr";
        } else {
          const steppedLabel = formatSteppedLiveDvrSavedBridge(bankedNow);
          displayedLiveSec = bankedNow < 3 ? 0 : bankedNow < 5 ? 3 : bankedNow < 60 ? Math.floor(bankedNow / 5) * 5 : Math.floor(bankedNow / 60) * 60;
          modelModeLive = steppedLabel ? "live-dvr-saved" : "live";
        }
      } else if (durationSec !== null && mediaRate !== null) {
        const vodCur = curStreamSec !== null && curStreamSec > (curMediaSec || 0) ? curStreamSec : curMediaSec || 0;
        const heldNow = Boolean(vid && heldAtEndVideoId === vid);
        const remSec = heldNow ? 0 : Math.max(0, durationSec - vodCur);
        if (mediaRate > 1.005) {
          projectedLiveSec = remSec * (mediaRate - 1) / mediaRate;
          rawTotalLiveSec = Math.max(0, currentVideoTimeSavedSec) + projectedLiveSec;
        } else if (mediaRate < 0.99) {
          const diffSlow = Math.round(durationSec / mediaRate) - durationSec;
          projectedLiveSec = -diffSlow;
          rawTotalLiveSec = -diffSlow;
        } else {
          projectedLiveSec = 0;
          rawTotalLiveSec = Math.max(0, currentVideoTimeSavedSec);
        }
      }
      return {
        ts: now,
        videoId: vid,
        mode,
        paused: Boolean(video && video.paused),
        seeking: Boolean(video && video.seeking),
        ended: Boolean(video && video.ended),
        readyState: video ? video.readyState : null,
        heldAtEnd: Boolean(vid && heldAtEndVideoId === vid),
        mediaRate,
        playerRate,
        targetSpeed: Number(config.targetSpeed) || 1,
        lastAppliedSpeed,
        curMediaSec,
        curStreamSec,
        durationSec,
        mediaDurRaw,
        bufferedAheadSec,
        saved: {
          bankedSec: Math.round(currentVideoTimeSavedSec * 1e3) / 1e3,
          unflushedSec: Math.round(unflushedTimeSavedDeltaSec * 1e3) / 1e3,
          projectedSec: Math.round(projectedLiveSec * 1e3) / 1e3,
          rawTotalSec: Math.round(rawTotalLiveSec * 1e3) / 1e3,
          displayedSec: displayedLiveSec,
          deadbandHold: liveActive ? false : lastSavedModelDebug.deadbandHold,
          modelMode: modelModeLive
        },
        tick: {
          status: lastTickDebugState.status,
          dtWallSec: Math.round(lastTickDebugState.dtWallSec * 1e3) / 1e3,
          dtVideoSec: Math.round(lastTickDebugState.dtVideoSec * 1e3) / 1e3,
          cappedDtVideoSec: Math.round(lastTickDebugState.cappedDtVideoSec * 1e3) / 1e3,
          effectiveRate: Math.round(lastTickDebugState.effectiveRate * 1e3) / 1e3,
          deltaSec: Math.round(lastTickDebugState.deltaSec * 1e4) / 1e4
        },
        live: {
          isLive: liveActive,
          isPremiere,
          vdIsLive,
          isLiveNow,
          dvrSupported: dvrSupportedNow,
          isAtLiveHead: liveDbg ? liveDbg.isAtLiveHead : null,
          dvrLagSec: liveDbg ? liveDbg.dvrLagSec : null,
          verifiedLagSec: liveDbg && typeof liveDbg.verifiedLagSec === "number" ? Math.round(liveDbg.verifiedLagSec * 100) / 100 : null,
          cleanPsLag: liveDbg && typeof liveDbg.cleanPsLag === "number" ? Math.round(liveDbg.cleanPsLag * 100) / 100 : null,
          uiNegSec: liveDbg ? liveDbg.uiNegSec : null,
          badgeAtHead: Boolean(badge && badgeAtHeadNow),
          psIsAtHead: ps && typeof ps.isAtLiveHead === "boolean" ? ps.isAtLiveHead : null,
          psCurrent: ps && Number.isFinite(ps.current) ? Math.round(ps.current * 100) / 100 : null,
          psSeekableEnd: ps && Number.isFinite(ps.seekableEnd) ? Math.round(ps.seekableEnd * 100) / 100 : null,
          psHasMseCeiling,
          catchupActive,
          pinnedCeiling: Boolean(liveDbg && liveDbg.pinnedCeiling)
        },
        scheduler: (() => {
          const liveSched = resolveSchedulerState();
          schedulerStats.tier = liveSched.tier;
          schedulerStats.cadenceMs = liveSched.cadenceMs;
          return {
            tier: schedulerStats.tier,
            cadenceMs: schedulerStats.cadenceMs,
            tickCount: schedulerStats.tickCount,
            lastWakeReason: schedulerStats.lastWakeReason,
            shortsSyncCount: schedulerStats.shortsSyncCount,
            shortsObserverRuns: schedulerStats.shortsObserverRuns,
            shortsFallbackRuns: schedulerStats.shortsFallbackRuns
          };
        })()
      };
    }
    function emitDebugHudTick() {
      if (!config.debugHudEnabled || !isSupportedWatchPage()) return;
      try {
        postToContent("DEBUG_HUD_TICK", buildDebugHudSnapshot());
      } catch (_) {
      }
    }
    function extractChannelMetadata() {
      if (!isSupportedWatchPage()) {
        return null;
      }
      const player = getMoviePlayer();
      const adActive = isAdPlaying(player);
      const urlVideoId = getUrlVideoId();
      let videoId = urlVideoId;
      let channelId = "";
      let channelName = "";
      let handle = "";
      let title = "";
      try {
        if (player && typeof player.getPlayerResponse === "function") {
          const resp = player.getPlayerResponse();
          const details = resp && resp.videoDetails;
          if (details && details.videoId && (!urlVideoId || details.videoId === urlVideoId)) {
            videoId = details.videoId;
            channelId = details.channelId || "";
            channelName = details.author || "";
            title = details.title || "";
          }
        }
        if ((!channelName || !videoId) && player && typeof player.getVideoData === "function") {
          const vd = player.getVideoData();
          if (vd && vd.video_id && (!urlVideoId || vd.video_id === urlVideoId)) {
            videoId = vd.video_id;
            channelName = channelName || vd.author || "";
            title = title || vd.title || "";
          }
        }
      } catch (_) {
      }
      const flexy = document.querySelector("ytd-watch-flexy");
      const flexyVideoId = flexy ? flexy.getAttribute("video-id") || "" : "";
      const domMatchesUrlVideo = !urlVideoId || flexyVideoId && flexyVideoId === urlVideoId;
      if (domMatchesUrlVideo) {
        if (!videoId && flexyVideoId) {
          videoId = flexyVideoId;
        }
        const ownerLink = document.querySelector("ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]") || document.querySelector("ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]") || document.querySelector("ytd-watch-metadata #owner ytd-channel-name a[href]");
        if (ownerLink) {
          const href = ownerLink.getAttribute("href") || "";
          const handleMatch = href.match(/\/(@[^/?#]+)/);
          if (handleMatch) handle = handleMatch[1].toLowerCase();
          const chMatch = href.match(/\/channel\/(UC[^/?#]+)/);
          if (chMatch && !channelId) channelId = chMatch[1];
          const domText = (ownerLink.textContent || "").trim();
          if (domText && !adActive) channelName = domText;
        }
        if (!channelId && flexy) {
          const metaCh = flexy.querySelector('meta[itemprop="channelId"]');
          if (metaCh) channelId = metaCh.getAttribute("content") || "";
        }
        if (!channelName && flexy) {
          const authorLink = flexy.querySelector('span[itemprop="author"] link[itemprop="name"]');
          if (authorLink) channelName = authorLink.getAttribute("content") || "";
        }
      }
      let isPreview = false;
      if (videoId && !channelName && !channelId && !handle && pendingCardHint && pendingCardHint.videoId === videoId && pendingCardHint.expiresAt > Date.now() && (pendingCardHint.channelName || pendingCardHint.handle || pendingCardHint.channelId)) {
        channelId = pendingCardHint.channelId || "";
        handle = pendingCardHint.handle || "";
        channelName = pendingCardHint.channelName || pendingCardHint.handle || "";
        isPreview = true;
      }
      if (!videoId || !channelName && !channelId && !handle) {
        return null;
      }
      const video = getMainVideo();
      const liveNow = Boolean(!adActive && video && isLiveBroadcast(player, video));
      return {
        videoId,
        channelId,
        channelName: channelName || handle,
        handle,
        title,
        isAd: adActive,
        isLive: liveNow,
        isPreview,
        currentRate: video ? Number(video.playbackRate.toFixed(2)) : 1,
        hasPlaylist: new URLSearchParams(location.search).has("list"),
        listId: new URLSearchParams(location.search).get("list") || ""
      };
    }
    function applyPlaybackSpeed(speed, forceResetOnBrowse = false, fromDvrRestore = false) {
      let numericSpeed = Math.min(4, Math.max(0.25, Math.round(Number(speed) * 100) / 100 || 1));
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!forceResetOnBrowse && isAdPlaying(player)) return;
      const prevTickRate = video ? Number(video.playbackRate) || 1 : null;
      const liveActive = !forceResetOnBrowse && Boolean(video && isLiveBroadcast(player, video));
      let liveDvrState = null;
      if (liveActive) {
        liveDvrState = measureLiveDvrState(player, video, getCurrentVideoId(player));
        if (!config.hasSessionOverride && Math.abs(numericSpeed - 1) > 0.01) {
          numericSpeed = 1;
        }
        if (liveDvrState.isAtLiveHead && numericSpeed > 1.01) {
          numericSpeed = 1;
        }
        if (liveDvrState.isDvrSupported === false && numericSpeed < 0.99 && nonDvrSubOneRuleClamped) {
          numericSpeed = 1;
        }
        if (liveDvrState.isDvrSupported === false) {
          if (numericSpeed < 0.99) {
            if (nonDvrSlowActiveSince === 0) {
              nonDvrSlowActiveSince = Date.now();
            }
            lastNonDvrSlowMediaTime = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
            lastNonDvrSlowStreamTime = readPlayerStreamTimeSec(player);
            lastNonDvrSlowWallMs = Date.now();
          } else {
            nonDvrSlowActiveSince = 0;
            lastNonDvrSlowMediaTime = null;
            lastNonDvrSlowStreamTime = null;
            lastNonDvrSlowWallMs = 0;
          }
        }
      }
      if (!fromDvrRestore) {
        dvrRestoreAttempts = 0;
      }
      if (!forceResetOnBrowse && !isAdPlaying(player) && prevTickRate !== null && Math.abs(prevTickRate - numericSpeed) > 0.01) {
        trackTimeSavedTick(prevTickRate);
      }
      isApplyingProgrammatically = true;
      clearTimeout(programmaticTimer);
      clearTimeout(postSpeedVerifyTimer);
      lastAppliedSpeed = numericSpeed;
      try {
        if (player && typeof player.setPlaybackRate === "function") {
          const avail = typeof player.getAvailablePlaybackRates === "function" ? player.getAvailablePlaybackRates() : null;
          if (Array.isArray(avail) && avail.length > 0) {
            const exactAvail = avail.find((r) => Math.abs(Number(r) - numericSpeed) < 0.01);
            if (exactAvail !== void 0) {
              player.setPlaybackRate(Number(exactAvail));
            } else if (liveActive) {
              const closestAvail = avail.reduce(
                (best, curr) => Math.abs(Number(curr) - numericSpeed) < Math.abs(Number(best) - numericSpeed) ? curr : best
              );
              if (!(numericSpeed < 0.99 && Number(closestAvail) >= 0.99)) {
                player.setPlaybackRate(Number(closestAvail));
              }
            }
          } else if (numericSpeed >= 0.25 && numericSpeed <= 2 && Math.abs(Math.round(numericSpeed * 4) - numericSpeed * 4) < 1e-3) {
            if (!(liveActive && liveDvrState && liveDvrState.isDvrSupported === false && numericSpeed < 0.99)) {
              player.setPlaybackRate(numericSpeed);
            }
          }
        }
      } catch (_) {
      }
      if (video && Math.abs(video.playbackRate - numericSpeed) > 8e-3) {
        video.playbackRate = numericSpeed;
      }
      if (!forceResetOnBrowse) {
        emitTimeRemaining(true);
        postSpeedVerifyTimer = setTimeout(() => {
          const vNow = getMainVideo();
          const pNow = getMoviePlayer();
          if (vNow && !isAdPlaying(pNow)) {
            const nowLive = isLiveBroadcast(pNow, vNow);
            const nowDvr = nowLive ? measureLiveDvrState(pNow, vNow, getCurrentVideoId(pNow)) : null;
            const allowLiveRateEnforce = !nowLive || config.hasSessionOverride && (nowDvr && !nowDvr.isAtLiveHead || numericSpeed < 0.99 && !nonDvrSubOneRuleClamped);
            if (allowLiveRateEnforce && !vNow.paused) {
              if (Math.abs(vNow.playbackRate - numericSpeed) > 0.025) {
                vNow.playbackRate = numericSpeed;
              }
            }
            emitTimeRemaining(true);
          }
        }, 90);
      }
      programmaticTimer = setTimeout(() => {
        isApplyingProgrammatically = false;
      }, 350);
    }
    function stopFastDetectionBurst() {
      if (fastBurstInterval) {
        clearInterval(fastBurstInterval);
        fastBurstInterval = null;
      }
    }
    function handleNonWatchRoute() {
      stopFastDetectionBurst();
      resetCurrentVideoTimeSaved();
      currentSavedTrackingVideoId = "";
      heldAtEndVideoId = null;
      window.__CADENCE_HELD_VIDEO_ID__ = null;
      manualHoldUntil = 0;
      manualStopBannerVideoId = null;
      earlyEndCardActiveVideoId = null;
      earlyEndCardDismissedVideoId = null;
      endedPostLiveVideoIds.clear();
      replayedPostLiveVideoIds.clear();
      lastRemainingEmitAt = 0;
      lastRemainingSignature = "";
      wasAdPlaying = false;
      resetLiveTrackingState("");
      const defaultSpd = Number(config.defaultSpeed) || 1;
      config.targetSpeed = defaultSpd;
      window.__CADENCE_LAST_CONFIG__ = config;
      applyPlaybackSpeed(defaultSpd, true);
      if (wasOnWatchPage || lastDetectedKey !== "" || lockedVideoId !== "") {
        wasOnWatchPage = false;
        lastDetectedKey = "";
        lockedVideoId = "";
        postToContent("LEFT_WATCH_PAGE", { pathname: location.pathname });
      }
    }
    function startFastDetectionBurst() {
      stopFastDetectionBurst();
      let ticks = 0;
      fastBurstInterval = setInterval(() => {
        ticks += 1;
        if (!isSupportedWatchPage()) {
          if (ticks >= 8) {
            handleNonWatchRoute();
          }
          return;
        }
        broadcastChannelMetadata(false);
        const urlVid = getUrlVideoId();
        if (urlVid && lockedVideoId === urlVid || ticks >= 65) {
          stopFastDetectionBurst();
        }
      }, 40);
    }
    function resolveEffectiveVodDurationSec(player, video, allowEndedPostLive = false) {
      if (!video) return null;
      if (!allowEndedPostLive && isLiveBroadcast(player, video)) return null;
      if (!Number.isFinite(video.duration) || video.duration === Infinity) return null;
      const candidates = [];
      if (Number.isFinite(video.duration) && video.duration > 0) {
        candidates.push(video.duration);
      }
      try {
        if (player && typeof player.getDuration === "function") {
          const pDur = Number(player.getDuration());
          if (Number.isFinite(pDur) && pDur > 0) {
            candidates.push(pDur);
          }
        }
      } catch (_) {
      }
      try {
        if (player && typeof player.getProgressState === "function") {
          const ps = player.getProgressState();
          if (ps && Number.isFinite(ps.duration) && ps.duration > 0) {
            candidates.push(ps.duration);
          }
        }
      } catch (_) {
      }
      if (candidates.length === 0) return null;
      return Math.min(...candidates);
    }
    const watchLaterStatusByVideo = /* @__PURE__ */ new Map();
    const removedWatchLaterVideoIds = /* @__PURE__ */ new Set();
    let watchLaterInFlightVideoId = "";
    function isWatchLaterRouteOrPanel() {
      try {
        if (new URLSearchParams(location.search).get("list") === "WL") {
          return true;
        }
        const panel = document.querySelector(
          "ytd-watch-flexy ytd-playlist-panel-renderer:not([hidden]), ytd-playlist-panel-renderer#playlist:not([hidden])"
        );
        if (panel && panel.offsetParent !== null) {
          const wlLink = panel.querySelector('a[href*="list=WL"]');
          if (wlLink) return true;
        }
      } catch (_) {
      }
      return false;
    }
    function readCookieValue(name) {
      try {
        const target = name + "=";
        const parts = document.cookie ? document.cookie.split(";") : [];
        for (let i = 0; i < parts.length; i++) {
          const trimmed = parts[i].trim();
          if (trimmed.startsWith(target)) {
            return decodeURIComponent(trimmed.slice(target.length));
          }
        }
      } catch (_) {
      }
      return "";
    }
    function getYtcfgValue(key) {
      try {
        const cfg = window.ytcfg;
        if (!cfg) return void 0;
        if (typeof cfg.get === "function") {
          return cfg.get(key);
        }
        if (cfg.data_ && typeof cfg.data_ === "object") {
          return cfg.data_[key];
        }
      } catch (_) {
      }
      return void 0;
    }
    async function sha1Hex(input) {
      if (!window.crypto || !window.crypto.subtle) return "";
      const encoded = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest("SHA-1", encoded);
      const bytes = new Uint8Array(digest);
      let hex = "";
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, "0");
      }
      return hex;
    }
    async function buildYouTubeSessionRequestMeta() {
      const loggedIn = getYtcfgValue("LOGGED_IN");
      if (loggedIn === false) {
        return null;
      }
      const primarySid = readCookieValue("SAPISID") || readCookieValue("__Secure-3PAPISID") || readCookieValue("__Secure-1PAPISID");
      if (!primarySid) {
        return null;
      }
      const origin = location.origin || "https://www.youtube.com";
      const ts = Math.floor(Date.now() / 1e3);
      const hash = await sha1Hex(ts + " " + primarySid + " " + origin);
      if (!hash) {
        return null;
      }
      const apiKey = getYtcfgValue("INNERTUBE_API_KEY") || "";
      const context = getYtcfgValue("INNERTUBE_CONTEXT");
      if (!context || typeof context !== "object") {
        return null;
      }
      const sessionIndex = getYtcfgValue("SESSION_INDEX");
      const visitorData = getYtcfgValue("VISITOR_DATA");
      const delegatedSessionId = getYtcfgValue("DELEGATED_SESSION_ID");
      const headers = {
        "Content-Type": "application/json",
        Authorization: "SAPISIDHASH " + ts + "_" + hash,
        "X-Origin": origin,
        "X-Goog-AuthUser": sessionIndex !== void 0 && sessionIndex !== null ? String(sessionIndex) : "0"
      };
      if (visitorData) {
        headers["X-Goog-Visitor-Id"] = String(visitorData);
      }
      if (delegatedSessionId) {
        headers["X-Goog-PageId"] = String(delegatedSessionId);
      }
      return { apiKey, context, headers };
    }
    function findWatchLaterOptionState(rootObj) {
      if (!rootObj || typeof rootObj !== "object") return null;
      const queue = [rootObj];
      const visited = /* @__PURE__ */ new WeakSet();
      let inspected = 0;
      while (queue.length > 0 && inspected < 2500) {
        const cur = queue.shift();
        if (!cur || typeof cur !== "object" || visited.has(cur)) continue;
        visited.add(cur);
        inspected += 1;
        if (!Array.isArray(cur) && (cur.playlistId === "WL" || cur.listId === "WL") && (typeof cur.containsSelectedVideos === "string" || typeof cur.toggled === "boolean" || typeof cur.selected === "boolean" || typeof cur.isSelected === "boolean")) {
          return Boolean(
            cur.containsSelectedVideos === "ALL" || cur.containsSelectedVideos === "SOME" || cur.toggled === true || cur.selected === true || cur.isSelected === true
          );
        }
        if (Array.isArray(cur)) {
          for (let i = 0; i < cur.length; i++) {
            if (cur[i] && typeof cur[i] === "object") {
              queue.push(cur[i]);
            }
          }
        } else {
          const keys = Object.keys(cur);
          for (let i = 0; i < keys.length; i++) {
            const val = cur[keys[i]];
            if (val && typeof val === "object") {
              queue.push(val);
            }
          }
        }
      }
      return null;
    }
    async function checkWatchLaterMembershipOnEnd(videoId) {
      if (!videoId || videoId === "active" || config.showWatchLaterRemoveAction === false) {
        return;
      }
      if (removedWatchLaterVideoIds.has(videoId)) {
        postToContent("WATCH_LATER_STATUS", {
          videoId,
          inWatchLater: false,
          removed: true,
          error: false
        });
        return;
      }
      if (isWatchLaterRouteOrPanel()) {
        watchLaterStatusByVideo.set(videoId, { inWatchLater: true, removed: false });
        postToContent("WATCH_LATER_STATUS", {
          videoId,
          inWatchLater: true,
          removed: false,
          error: false
        });
        return;
      }
      const cached = watchLaterStatusByVideo.get(videoId);
      if (cached) {
        postToContent("WATCH_LATER_STATUS", {
          videoId,
          inWatchLater: Boolean(cached.inWatchLater),
          removed: Boolean(cached.removed),
          error: false
        });
        return;
      }
      if (watchLaterInFlightVideoId === videoId) return;
      watchLaterInFlightVideoId = videoId;
      try {
        const reqMeta = await buildYouTubeSessionRequestMeta();
        if (!reqMeta) {
          return;
        }
        const endpoint = "/youtubei/v1/playlist/get_add_to_playlist" + (reqMeta.apiKey ? "?key=" + encodeURIComponent(reqMeta.apiKey) + "&prettyPrint=false" : "?prettyPrint=false");
        const resp = await fetch(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: reqMeta.headers,
          body: JSON.stringify({
            context: reqMeta.context,
            videoIds: [videoId]
          })
        });
        if (!resp.ok) return;
        const data = await resp.json();
        const optionState = findWatchLaterOptionState(data);
        const inWatchLater = optionState === true;
        watchLaterStatusByVideo.set(videoId, { inWatchLater, removed: false });
        if (getCurrentVideoId(getMoviePlayer()) === videoId && (heldAtEndVideoId === videoId || earlyEndCardActiveVideoId === videoId || manualStopBannerVideoId === videoId)) {
          postToContent("WATCH_LATER_STATUS", {
            videoId,
            inWatchLater,
            removed: false,
            error: false
          });
        }
      } catch (_) {
      } finally {
        if (watchLaterInFlightVideoId === videoId) {
          watchLaterInFlightVideoId = "";
        }
      }
    }
    async function removeVideoFromWatchLater(videoId) {
      const targetId = videoId || getCurrentVideoId(getMoviePlayer()) || "";
      if (!targetId || targetId === "active") {
        postToContent("WATCH_LATER_STATUS", {
          videoId: targetId,
          inWatchLater: true,
          removed: false,
          error: true
        });
        return;
      }
      try {
        const reqMeta = await buildYouTubeSessionRequestMeta();
        if (!reqMeta) {
          postToContent("WATCH_LATER_STATUS", {
            videoId: targetId,
            inWatchLater: true,
            removed: false,
            error: true
          });
          return;
        }
        const endpoint = "/youtubei/v1/browse/edit_playlist" + (reqMeta.apiKey ? "?key=" + encodeURIComponent(reqMeta.apiKey) + "&prettyPrint=false" : "?prettyPrint=false");
        const resp = await fetch(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: reqMeta.headers,
          body: JSON.stringify({
            context: reqMeta.context,
            playlistId: "WL",
            actions: [
              {
                action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID",
                removedVideoId: targetId
              }
            ]
          })
        });
        if (!resp.ok) {
          throw new Error("HTTP " + resp.status);
        }
        const data = await resp.json().catch(() => ({}));
        if (data && data.status === "STATUS_FAILED") {
          throw new Error("YouTube rejected playlist edit");
        }
        removedWatchLaterVideoIds.add(targetId);
        watchLaterStatusByVideo.set(targetId, { inWatchLater: false, removed: true });
        postToContent("WATCH_LATER_STATUS", {
          videoId: targetId,
          inWatchLater: false,
          removed: true,
          error: false
        });
      } catch (_) {
        postToContent("WATCH_LATER_STATUS", {
          videoId: targetId,
          inWatchLater: true,
          removed: false,
          error: true
        });
      }
    }
    function navigateToYouTubeHome() {
      markUserNavigationIntent();
      heldAtEndVideoId = null;
      window.__CADENCE_HELD_VIDEO_ID__ = null;
      manualStopBannerVideoId = null;
      const homeLogo = document.querySelector(
        'ytd-topbar-logo-renderer a#logo, a#logo[href="/"], ytd-masthead a[title="YouTube Home"]'
      );
      if (homeLogo instanceof HTMLElement) {
        try {
          homeLogo.click();
          setTimeout(() => {
            if (location.pathname !== "/") {
              location.assign("https://www.youtube.com/");
            }
          }, 180);
          return;
        } catch (_) {
        }
      }
      location.assign("https://www.youtube.com/");
    }
    function hasActivePlaylistContext() {
      if (new URLSearchParams(location.search).has("list")) return true;
      const playlistPanel = document.querySelector(
        "ytd-watch-flexy ytd-playlist-panel-renderer:not([hidden]), ytd-playlist-panel-renderer#playlist:not([hidden])"
      );
      return Boolean(playlistPanel && playlistPanel.offsetParent !== null);
    }
    function suppressNativeAutoplayAndPlaylist(forceForManual = false) {
      if (!config.enabled || !config.stopAfterVideoEnds && !forceForManual) {
        restorePlaylistAutoAdvanceIfNeeded();
        return;
      }
      const player = getMoviePlayer();
      try {
        if (player && typeof player.setAutonavState === "function") {
          player.setAutonavState(1);
        }
      } catch (_) {
      }
      const toggleBtn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
      if (toggleBtn instanceof HTMLElement) {
        toggleBtn.click();
      }
      const cancelEndscreenBtn = document.querySelector(
        ".ytp-autonav-endscreen-upnext-cancel-button, .ytp-upnext-cancel-button"
      );
      if (cancelEndscreenBtn instanceof HTMLElement && cancelEndscreenBtn.offsetParent !== null) {
        cancelEndscreenBtn.click();
      }
      const playlistManager = document.querySelector("yt-playlist-manager");
      if (playlistManager && Date.now() > userInitiatedNavUntil) {
        setPlaylistAutoAdvanceFlag(playlistManager, false);
        playlistSuppressedByCadence = true;
      }
    }
    function resolveImmediateWatchLaterStatus(currentVideoId) {
      const wlEnabled = config.showWatchLaterRemoveAction !== false;
      const wlRemoved = Boolean(currentVideoId && removedWatchLaterVideoIds.has(currentVideoId));
      const wlRoute = wlEnabled && isWatchLaterRouteOrPanel();
      const wlCached = currentVideoId ? watchLaterStatusByVideo.get(currentVideoId) : null;
      const immediateInWl = Boolean(
        wlEnabled && !wlRemoved && (wlRoute || wlCached && wlCached.inWatchLater)
      );
      return { wlEnabled, wlRemoved, wlRoute, immediateInWl };
    }
    function hasVisibleYouTubeEndCards(player, video) {
      if (!player || !video || !config.enabled || !config.showEndBannerOnEndCards) return false;
      if (!isSupportedWatchPage() || isAdPlaying(player) || isLiveBroadcast(player, video)) return false;
      const dur = resolveEffectiveVodDurationSec(player, video);
      if (dur === null || !Number.isFinite(dur) || dur <= 6) return false;
      const mediaCur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      const remaining = dur - mediaCur;
      if (mediaCur < 1.5 || remaining > 30) return false;
      const cards = player.querySelectorAll(".ytp-ce-element");
      if (!cards || cards.length === 0) return false;
      for (let i = 0; i < cards.length; i++) {
        const el = cards[i];
        if (!(el instanceof HTMLElement)) continue;
        if (el.hasAttribute("hidden") || el.classList.contains("ytp-ce-element-shadow")) continue;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") <= 0.05) {
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width >= 24 && rect.height >= 24) {
          return true;
        }
      }
      return false;
    }
    function checkEarlyEndCardState() {
      if (!isSupportedWatchPage()) return;
      const player = getMoviePlayer();
      const video = getMainVideo();
      const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || "active";
      if (!config.enabled || !config.showEndBannerOnEndCards || !player || !video || isAdPlaying(player) || heldAtEndVideoId === currentVideoId || Date.now() <= manualHoldUntil) {
        if (earlyEndCardActiveVideoId && (!config.enabled || !config.showEndBannerOnEndCards) && heldAtEndVideoId !== currentVideoId && Date.now() > manualHoldUntil) {
          const prevVid = earlyEndCardActiveVideoId;
          earlyEndCardActiveVideoId = null;
          postToContent("END_CARDS_HIDDEN", { videoId: prevVid });
        }
        return;
      }
      const cardsVisible = hasVisibleYouTubeEndCards(player, video);
      if (cardsVisible) {
        if (earlyEndCardDismissedVideoId === currentVideoId) return;
        if (earlyEndCardActiveVideoId !== currentVideoId) {
          earlyEndCardActiveVideoId = currentVideoId;
          const wl = resolveImmediateWatchLaterStatus(currentVideoId);
          postToContent("PLAYBACK_STOPPED", {
            videoId: currentVideoId,
            hasPlaylist: hasActivePlaylistContext(),
            bankedSavedSec: 0,
            isLiveEnded: false,
            stopReason: "endcards",
            inWatchLater: wl.immediateInWl,
            watchLaterRemoved: wl.wlRemoved
          });
          if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId !== "active") {
            checkWatchLaterMembershipOnEnd(currentVideoId);
          }
        }
      } else if (earlyEndCardActiveVideoId === currentVideoId) {
        earlyEndCardActiveVideoId = null;
        postToContent("END_CARDS_HIDDEN", { videoId: currentVideoId });
      }
    }
    function triggerManualAutoStop() {
      if (!config.enabled || !isSupportedWatchPage()) return false;
      const player = getMoviePlayer();
      const video = getMainVideo();
      const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || "active";
      if (!video) return false;
      if (isAdPlaying(player)) {
        postToContent("AD_STOP_BLOCKED", { videoId: currentVideoId });
        emitTimeRemaining(true);
        return false;
      }
      const activeRate = Number(video.playbackRate) || 1;
      trackTimeSavedTick(activeRate, true);
      flushTimeSavedDelta();
      manualHoldUntil = Date.now() + 1200;
      manualStopBannerVideoId = currentVideoId;
      earlyEndCardActiveVideoId = null;
      if (!isLiveBroadcast(player, video)) {
        const dur = resolveEffectiveVodDurationSec(player, video);
        const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
        if (dur !== null && Number.isFinite(dur) && dur - cur <= 2.5) {
          heldAtEndVideoId = currentVideoId;
          window.__CADENCE_HELD_VIDEO_ID__ = currentVideoId;
        }
      }
      suppressNativeAutoplayAndPlaylist(true);
      try {
        if (player && typeof player.pauseVideo === "function") {
          player.pauseVideo();
        }
      } catch (_) {
      }
      try {
        video.pause();
      } catch (_) {
      }
      const enforceManualHoldSweep = () => {
        if (Date.now() <= manualHoldUntil && Date.now() > userInitiatedNavUntil && Date.now() > replayGraceUntil) {
          suppressNativeAutoplayAndPlaylist(true);
          const pLater = getMoviePlayer();
          const vLater = getMainVideo();
          try {
            if (pLater && typeof pLater.pauseVideo === "function") {
              pLater.pauseVideo();
            }
          } catch (_) {
          }
          if (vLater && !vLater.paused) {
            try {
              vLater.pause();
            } catch (_) {
            }
          }
          emitTimeRemaining(true);
        }
      };
      setTimeout(enforceManualHoldSweep, 60);
      setTimeout(enforceManualHoldSweep, 240);
      const wl = resolveImmediateWatchLaterStatus(currentVideoId);
      postToContent("PLAYBACK_STOPPED", {
        videoId: currentVideoId,
        hasPlaylist: hasActivePlaylistContext(),
        bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
        isLiveEnded: false,
        stopReason: "manual",
        inWatchLater: wl.immediateInWl,
        watchLaterRemoved: wl.wlRemoved
      });
      if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId !== "active") {
        checkWatchLaterMembershipOnEnd(currentVideoId);
      }
      emitTimeRemaining(true);
      return true;
    }
    function resumePlaybackFromManualStop() {
      if (!isSupportedWatchPage()) return false;
      const player = getMoviePlayer();
      const video = getMainVideo();
      const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || "active";
      if (!video) return false;
      if (isAdPlaying(player)) {
        emitTimeRemaining(true);
        return false;
      }
      manualHoldUntil = 0;
      manualStopBannerVideoId = null;
      if (!isLiveBroadcast(player, video)) {
        const dur = resolveEffectiveVodDurationSec(player, video);
        const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
        if (video.ended || dur !== null && Number.isFinite(dur) && dur > 1.5 && dur - cur <= 1) {
          resetCurrentVideoTimeSaved();
          replayGraceUntil = Date.now() + 1400;
          heldAtEndVideoId = null;
          window.__CADENCE_HELD_VIDEO_ID__ = null;
          lastRemainingSignature = "";
          try {
            if (player && typeof player.seekTo === "function") {
              player.seekTo(0, true);
            }
          } catch (_) {
          }
          try {
            video.currentTime = 0;
          } catch (_) {
          }
        }
      }
      if (heldAtEndVideoId === currentVideoId) {
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
      }
      if (!config.stopAfterVideoEnds) {
        restorePlaylistAutoAdvanceIfNeeded();
      }
      try {
        video.play().catch(() => {
        });
      } catch (_) {
      }
      try {
        if (player && typeof player.playVideo === "function") {
          player.playVideo();
        }
      } catch (_) {
      }
      enforceConfiguredSpeedNow();
      emitTimeRemaining(true);
      setTimeout(() => emitTimeRemaining(true), 80);
      return true;
    }
    function triggerEndOfVideoStop(player, video, seekNearEndTarget = null, forceBanner = false, options = {}) {
      const allowUnsettledEnded = Boolean(options && options.allowUnsettledEnded);
      const isEndedLiveOrPremiere = Boolean(options && options.isEndedLiveOrPremiere);
      if (!config.enabled || !config.stopAfterVideoEnds || !isSupportedWatchPage()) return false;
      if (!video || isAdPlaying(player) || video.loop) return false;
      if (!allowUnsettledEnded) {
        if (isLiveBroadcast(player, video)) return false;
        if (!Number.isFinite(video.duration) || video.duration === Infinity) return false;
      }
      if (Date.now() <= userInitiatedNavUntil || Date.now() <= replayGraceUntil) return false;
      const currentVideoId = getCurrentVideoId(player) || "active";
      const alreadyHeld = heldAtEndVideoId === currentVideoId;
      heldAtEndVideoId = currentVideoId;
      window.__CADENCE_HELD_VIDEO_ID__ = currentVideoId;
      manualStopBannerVideoId = null;
      earlyEndCardActiveVideoId = null;
      suppressNativeAutoplayAndPlaylist();
      try {
        if (player && typeof player.pauseVideo === "function") {
          player.pauseVideo();
        }
      } catch (_) {
      }
      try {
        video.pause();
      } catch (_) {
      }
      if (typeof seekNearEndTarget === "number" && Number.isFinite(seekNearEndTarget) && seekNearEndTarget >= 0) {
        try {
          if (player && typeof player.seekTo === "function") {
            player.seekTo(seekNearEndTarget, true);
          } else {
            video.currentTime = seekNearEndTarget;
          }
        } catch (_) {
          try {
            video.currentTime = seekNearEndTarget;
          } catch (__) {
          }
        }
        try {
          if (player && typeof player.pauseVideo === "function") {
            player.pauseVideo();
          }
        } catch (_) {
        }
        try {
          video.pause();
        } catch (_) {
        }
      }
      const enforceHoldSweep = () => {
        if (heldAtEndVideoId === currentVideoId && Date.now() > userInitiatedNavUntil && Date.now() > replayGraceUntil) {
          suppressNativeAutoplayAndPlaylist();
          const pLater = getMoviePlayer();
          const vLater = getMainVideo();
          try {
            if (pLater && typeof pLater.pauseVideo === "function") {
              pLater.pauseVideo();
            }
          } catch (_) {
          }
          if (vLater && !vLater.paused) {
            try {
              vLater.pause();
            } catch (_) {
            }
          }
          emitTimeRemaining(true);
        }
      };
      if (typeof seekNearEndTarget === "number" && Number.isFinite(seekNearEndTarget) && seekNearEndTarget >= 0 || allowUnsettledEnded || isEndedLiveOrPremiere) {
        setTimeout(enforceHoldSweep, 60);
        setTimeout(enforceHoldSweep, 240);
        setTimeout(enforceHoldSweep, 650);
      }
      flushTimeSavedDelta();
      const wl = resolveImmediateWatchLaterStatus(currentVideoId);
      if (!alreadyHeld || forceBanner) {
        postToContent("PLAYBACK_STOPPED", {
          videoId: currentVideoId,
          hasPlaylist: hasActivePlaylistContext(),
          bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
          isLiveEnded: isEndedLiveOrPremiere,
          stopReason: "auto",
          inWatchLater: wl.immediateInWl,
          watchLaterRemoved: wl.wlRemoved
        });
      }
      if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId && currentVideoId !== "active") {
        checkWatchLaterMembershipOnEnd(currentVideoId);
      }
      emitTimeRemaining(true);
      return true;
    }
    function checkNearVideoEnd(fromSeekEvent = false) {
      if (!config.enabled || !config.stopAfterVideoEnds || !isSupportedWatchPage()) return;
      if (Date.now() <= replayGraceUntil || Date.now() <= manualHoldUntil) return;
      const player = getMoviePlayer();
      const video = getMainVideo();
      if (!video || isAdPlaying(player) || video.loop || isLiveBroadcast(player, video)) return;
      const duration = resolveEffectiveVodDurationSec(player, video);
      if (duration === null || !Number.isFinite(duration) || duration <= 2.5) return;
      const mediaCur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      const streamCur = readPlayerStreamTimeSec(player);
      const alignedStreamCur = streamCur !== null && Math.abs(streamCur - mediaCur) <= 2.5 ? streamCur : null;
      let scrubBarCur = null;
      if (fromSeekEvent && player && (progressBarDragActive || player.classList.contains("ytp-progress-bar-drag") || player.classList.contains("ytp-scrubbing-mode"))) {
        const barEl = player.querySelector(".ytp-progress-bar");
        if (barEl) {
          const ariaNow = Number(barEl.getAttribute("aria-valuenow"));
          const ariaMax = Number(barEl.getAttribute("aria-valuemax"));
          if (Number.isFinite(ariaNow) && Number.isFinite(ariaMax) && ariaMax > 2.5 && Math.abs(ariaMax - duration) <= 5) {
            scrubBarCur = ariaNow;
          }
        }
      }
      const activeCur = Math.max(
        mediaCur,
        alignedStreamCur !== null ? alignedStreamCur : 0,
        scrubBarCur !== null ? scrubBarCur : 0
      );
      const remaining = duration - activeCur;
      const currentVideoId = getCurrentVideoId(player) || "active";
      if (remaining > 2.5 && heldAtEndVideoId === currentVideoId) {
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
      }
      const threshold = Math.max(0.4, 0.32 * (video.playbackRate || 1));
      if ((fromSeekEvent ? remaining <= 0.85 : !video.paused && remaining <= threshold) && heldAtEndVideoId !== currentVideoId && Date.now() > userInitiatedNavUntil) {
        const clampTarget = remaining <= 0.12 ? Math.max(0, duration - 0.55) : null;
        triggerEndOfVideoStop(player, video, clampTarget, Boolean(fromSeekEvent));
      }
    }
    function enforceConfiguredSpeedNow() {
      if (!isSupportedWatchPage()) return;
      if (config.enabled && (config.perChannelSpeedEnabled || config.hasSessionOverride)) {
        const player = getMoviePlayer();
        const video = getMainVideo();
        if (video && isLiveBroadcast(player, video)) {
          const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
          if (!config.hasSessionOverride && Math.abs((Number(config.targetSpeed) || 1) - 1) > 0.01) {
            applyLiveHeadRateClamp(player, video, true);
            emitTimeRemaining(true);
            return;
          }
          if (dvr.isAtLiveHead && Number(config.targetSpeed) > 1.01) {
            applyLiveHeadRateClamp(player, video);
            emitTimeRemaining(true);
            return;
          }
          if (dvr.isDvrSupported === false && Number(config.targetSpeed) < 0.99 && nonDvrSubOneRuleClamped) {
            applyLiveHeadRateClamp(player, video, true);
            emitTimeRemaining(true);
            return;
          }
        }
        applyPlaybackSpeed(config.targetSpeed);
      }
    }
    function checkAdTransition() {
      if (!isSupportedWatchPage()) {
        wasAdPlaying = false;
        return;
      }
      const player = getMoviePlayer();
      if (!player) return;
      const adNow = isAdPlaying(player);
      if (adNow && !wasAdPlaying) {
        trackTimeSavedTick();
        flushTimeSavedDelta();
        wasAdPlaying = true;
        lastDetectedKey = "";
        const video = getMainVideo();
        resetSavedTickBaseline(video, 1);
        if (video && Math.abs(video.playbackRate - 1) > 0.02) {
          applyLiveHeadRateClamp(player, video);
        }
        postToContent("AD_STATE_CHANGE", {
          videoId: getCurrentVideoId(player) || "",
          isAd: true
        });
        emitTimeRemaining(true);
      } else if (!adNow && wasAdPlaying) {
        wasAdPlaying = false;
        lastDetectedKey = "";
        dvrRestoreAttempts = 0;
        resetSavedTickBaseline(getMainVideo());
        postToContent("AD_STATE_CHANGE", {
          videoId: getCurrentVideoId(player) || "",
          isAd: false
        });
        broadcastChannelMetadata(true);
        enforceConfiguredSpeedNow();
        emitTimeRemaining(true);
        setTimeout(() => {
          if (isSupportedWatchPage() && !isAdPlaying(getMoviePlayer())) {
            enforceConfiguredSpeedNow();
            emitTimeRemaining(true);
          }
        }, 120);
        setTimeout(() => {
          if (isSupportedWatchPage() && !isAdPlaying(getMoviePlayer())) {
            enforceConfiguredSpeedNow();
            emitTimeRemaining(true);
          }
        }, 400);
      }
    }
    function bindPlayerClassObserver() {
      const player = getMoviePlayer();
      if (!player || player === observedPlayerEl) return;
      if (playerClassObserver) {
        try {
          playerClassObserver.disconnect();
        } catch (_) {
        }
      }
      observedPlayerEl = player;
      playerClassObserver = new MutationObserver(() => {
        checkAdTransition();
        requestSchedulerWake("player-class");
      });
      playerClassObserver.observe(player, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
    function bindVideoListeners() {
      bindPlayerClassObserver();
      const video = getMainVideo();
      if (!video || video.__cadenceBridgeId === bridgeInstanceId) return;
      video.__cadenceBridgeId = bridgeInstanceId;
      video.addEventListener(
        "timeupdate",
        () => {
          trackTimeSavedTick();
          checkAdTransition();
          checkNearVideoEnd();
          checkEarlyEndCardState();
          checkNonDvrSlowForcedCatchup(getMoviePlayer(), video);
          emitTimeRemaining(false);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "seeking",
        () => {
          manualHoldUntil = 0;
          flushTimeSavedDelta();
          resetSavedTickBaseline(video);
          checkNearVideoEnd(true);
          checkEarlyEndCardState();
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "seeked",
        () => {
          resetSavedTickBaseline(video);
          const pNow = getMoviePlayer();
          const seekVid = getCurrentVideoId(pNow) || getUrlVideoId() || "";
          const hasFinitePostLive = Boolean(
            Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
          );
          if (seekVid && endedPostLiveVideoIds.has(seekVid) && hasFinitePostLive && video.duration - (Number.isFinite(video.currentTime) ? video.currentTime : 0) > 2.5) {
            replayedPostLiveVideoIds.add(seekVid);
            if (heldAtEndVideoId === seekVid) {
              heldAtEndVideoId = null;
              window.__CADENCE_HELD_VIDEO_ID__ = null;
            }
            resetLiveTrackingState("");
            enforceConfiguredSpeedNow();
          }
          const streamNow = readPlayerStreamTimeSec(pNow);
          if (pendingSeekTargetPlayheadSec !== null && streamNow !== null && Math.abs(streamNow - pendingSeekTargetPlayheadSec) <= 4) {
            pendingSeekTargetPlayheadSec = null;
            pendingSeekUntil = 0;
          }
          dvrRestoreAttempts = 0;
          checkNearVideoEnd(true);
          checkEarlyEndCardState();
          checkNonDvrSlowForcedCatchup(pNow, video);
          maybeRestoreDvrCatchupSpeed();
          emitTimeRemaining(true);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "ended",
        () => {
          const pNow = getMoviePlayer();
          if (!video || isAdPlaying(pNow) || video.loop) return;
          const vid = getCurrentVideoId(pNow) || getUrlVideoId() || "active";
          const wasLiveOrPremiere = isLiveBroadcast(pNow, video) || Boolean(liveStateVideoId && liveStateVideoId === vid);
          if (wasLiveOrPremiere) {
            const prevRate = Number(video.playbackRate) || 1;
            trackTimeSavedTick(prevRate, true);
            flushTimeSavedDelta();
            if (vid && vid !== "active") {
              endedPostLiveVideoIds.add(vid);
            }
            suppressNativeAutoplayAndPlaylist();
          }
          const effectiveDur = resolveEffectiveVodDurationSec(pNow, video, true);
          const hasFiniteDur = effectiveDur !== null && effectiveDur > 2.5 && Number.isFinite(video.duration) && video.duration !== Infinity;
          triggerEndOfVideoStop(
            pNow,
            video,
            hasFiniteDur ? Math.max(0, effectiveDur - 0.55) : null,
            true,
            {
              allowUnsettledEnded: true,
              isEndedLiveOrPremiere: wasLiveOrPremiere
            }
          );
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "pause",
        () => {
          flushTimeSavedDelta();
          checkNearVideoEnd(true);
          checkEarlyEndCardState();
          emitTimeRemaining(true);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "durationchange",
        () => {
          const pNow = getMoviePlayer();
          const vid = getCurrentVideoId(pNow) || getUrlVideoId() || "";
          const hasFiniteDur = Boolean(
            Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
          );
          if (hasFiniteDur && vid && endedPostLiveVideoIds.has(vid)) {
            if (heldAtEndVideoId === vid) {
              suppressNativeAutoplayAndPlaylist();
            } else if (!video.ended && video.duration - (Number(video.currentTime) || 0) > 2.5) {
              replayedPostLiveVideoIds.add(vid);
              resetLiveTrackingState("");
              enforceConfiguredSpeedNow();
            }
          }
          emitTimeRemaining(true);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "loadedmetadata",
        () => {
          evaluateDefaultTheaterMode();
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "resize",
        () => {
          evaluateDefaultTheaterMode();
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "loadstart",
        () => {
          heldAtEndVideoId = null;
          window.__CADENCE_HELD_VIDEO_ID__ = null;
          manualHoldUntil = 0;
          manualStopBannerVideoId = null;
          earlyEndCardActiveVideoId = null;
          earlyEndCardDismissedVideoId = null;
          lastRemainingSignature = "";
          if (!isSupportedWatchPage()) {
            handleNonWatchRoute();
            return;
          }
          const urlVid = getUrlVideoId();
          if (urlVid) {
            for (const id of endedPostLiveVideoIds) {
              if (id !== urlVid) endedPostLiveVideoIds.delete(id);
            }
            for (const id of replayedPostLiveVideoIds) {
              if (id !== urlVid) replayedPostLiveVideoIds.delete(id);
            }
          }
          if (urlVid && urlVid !== liveStateVideoId) {
            resetLiveTrackingState(urlVid);
          }
          if (urlVid && urlVid !== lockedVideoId) {
            resetCurrentVideoTimeSaved();
            const hasMatchingHint = pendingCardHint && pendingCardHint.videoId === urlVid && pendingCardHint.expiresAt > Date.now();
            if (!hasMatchingHint) {
              config.targetSpeed = Number(config.defaultSpeed) || 1;
              window.__CADENCE_LAST_CONFIG__ = config;
            }
          }
          enforceConfiguredSpeedNow();
          broadcastChannelMetadata(false);
          startFastDetectionBurst();
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "loadedmetadata",
        () => {
          heldAtEndVideoId = null;
          window.__CADENCE_HELD_VIDEO_ID__ = null;
          broadcastChannelMetadata(true);
          enforceConfiguredSpeedNow();
          emitTimeRemaining(true);
          setTimeout(enforceConfiguredSpeedNow, 30);
          suppressNativeAutoplayAndPlaylist();
        },
        { signal: bridgeSignal }
      );
      video.addEventListener("loadeddata", enforceConfiguredSpeedNow, { signal: bridgeSignal });
      video.addEventListener("canplay", enforceConfiguredSpeedNow, { signal: bridgeSignal });
      video.addEventListener(
        "play",
        () => {
          manualHoldUntil = 0;
          dvrRestoreAttempts = 0;
          const pNow = getMoviePlayer();
          const vid = getCurrentVideoId(pNow) || getUrlVideoId() || "";
          const hasFinitePostLive = Boolean(
            Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
          );
          if (vid && endedPostLiveVideoIds.has(vid) && hasFinitePostLive && video.duration - (Number.isFinite(video.currentTime) ? video.currentTime : 0) > 2.5) {
            replayedPostLiveVideoIds.add(vid);
            if (heldAtEndVideoId === vid) {
              heldAtEndVideoId = null;
              window.__CADENCE_HELD_VIDEO_ID__ = null;
            }
            resetLiveTrackingState("");
          }
          suppressNativeAutoplayAndPlaylist();
          enforceConfiguredSpeedNow();
          maybeRestoreDvrCatchupSpeed();
          emitTimeRemaining(true);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "playing",
        () => {
          enforceConfiguredSpeedNow();
          maybeRestoreDvrCatchupSpeed();
          emitTimeRemaining(false);
        },
        { signal: bridgeSignal }
      );
      video.addEventListener(
        "ratechange",
        () => {
          if (!isSupportedWatchPage()) return;
          const player = getMoviePlayer();
          if (isApplyingProgrammatically) return;
          const newRate = Math.round(video.playbackRate * 100) / 100;
          if (isAdPlaying(player)) {
            if (Math.abs(newRate - 1) > 0.02 && config.enabled) {
              applyLiveHeadRateClamp(player, video);
              if (Date.now() <= recentNativeSpeedGestureUntil) {
                postToContent("AD_SPEED_BLOCKED", {
                  videoId: getCurrentVideoId(player) || "",
                  attemptedSpeed: newRate
                });
              }
            }
            emitTimeRemaining(true);
            return;
          }
          if (isLiveBroadcast(player, video)) {
            const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
            if (dvr.isAtLiveHead && newRate > 1.01 && config.enabled) {
              applyLiveHeadRateClamp(player, video);
              postToContent("LIVE_HEAD_SPEED_BLOCKED", {
                videoId: getCurrentVideoId(player) || "",
                attemptedSpeed: newRate
              });
              emitTimeRemaining(true);
              return;
            }
            if (dvr.isDvrSupported === false) {
              if (Date.now() <= recentNativeSpeedGestureUntil && newRate < 0.99) {
                nonDvrSubOneRuleClamped = false;
                nonDvrSlowActiveSince = Date.now();
                lastNonDvrSlowMediaTime = Number.isFinite(video.currentTime) ? video.currentTime : null;
                lastNonDvrSlowStreamTime = readPlayerStreamTimeSec(player);
                lastNonDvrSlowWallMs = Date.now();
              } else if (Math.abs(newRate - 1) <= 0.03 && Date.now() > recentNativeSpeedGestureUntil && nonDvrSlowActiveSince > 0) {
                if (Date.now() - nonDvrSlowActiveSince > 1200) {
                  handleNonDvrForcedCatchup(player, video);
                  return;
                }
                const targetSpd = Number(config.targetSpeed) || 1;
                if (config.enabled && targetSpd < 0.99 && !nonDvrSubOneRuleClamped) {
                  setTimeout(() => applyPlaybackSpeed(targetSpd), 60);
                }
                emitTimeRemaining(true);
                return;
              }
            }
            if (Math.abs(newRate - 1) < 0.025 && Date.now() > recentNativeSpeedGestureUntil) {
              emitTimeRemaining(true);
              if (!dvr.isAtLiveHead && config.enabled && Math.abs((Number(config.targetSpeed) || 1) - 1) > 0.025) {
                setTimeout(maybeRestoreDvrCatchupSpeed, 120);
              }
              return;
            }
          }
          emitTimeRemaining(true);
          if (Math.abs(newRate - lastAppliedSpeed) >= 0.025) {
            lastAppliedSpeed = newRate;
            const meta = extractChannelMetadata();
            if (meta && !meta.isPreview) {
              postToContent("MANUAL_RATE_CHANGE", { ...meta, speed: newRate });
            } else {
              const fallbackVideoId = getCurrentVideoId(player) || "";
              if (fallbackVideoId) {
                postToContent("MANUAL_RATE_CHANGE", {
                  videoId: fallbackVideoId,
                  speed: newRate
                });
              }
            }
          }
        },
        { signal: bridgeSignal }
      );
    }
    function broadcastChannelMetadata(force = false) {
      bindVideoListeners();
      checkAdTransition();
      if (!isSupportedWatchPage()) {
        handleNonWatchRoute();
        return;
      }
      wasOnWatchPage = true;
      suppressNativeAutoplayAndPlaylist();
      const meta = extractChannelMetadata();
      if (!meta) return;
      if (meta.videoId) {
        ensurePerVideoSavedTimeBoundary(meta.videoId);
      }
      if (!meta.isPreview) {
        lockedVideoId = meta.videoId;
      }
      const key = [
        meta.videoId,
        meta.channelId,
        meta.handle,
        meta.channelName,
        meta.isAd,
        meta.isPreview ? "preview" : "verified"
      ].join("|");
      if (force || key !== lastDetectedKey) {
        lastDetectedKey = key;
        postToContent("VIDEO_DETECTED", meta);
        emitTimeRemaining(true);
      }
    }
    window.addEventListener(
      "message",
      (event) => {
        if (event.source !== window || !event.data || event.data.source !== "CADENCE_ISOLATED_CONTENT") {
          return;
        }
        const { type, payload = {} } = event.data;
        if (type === "CONFIG_UPDATE") {
          const prevTheaterMode = getResolvedDefaultTheaterMode();
          hasReceivedConfig = true;
          config = { ...config, ...payload };
          window.__CADENCE_LAST_CONFIG__ = config;
          if (prevTheaterMode !== getResolvedDefaultTheaterMode()) {
            manualTheaterOverrideVideoId = "";
            lastTheaterEvaluationKey = "";
            theaterRetryCount = 0;
          }
          if (maybeRedirectCurrentShortsRoute()) {
            return;
          }
          syncShortsLinksInDom(true, "config");
          ensureShortsLinkObserver();
          suppressInlinePreviewPlayerIfNeeded();
          suppressNativeAutoplayAndPlaylist();
          checkEarlyEndCardState();
          evaluateDefaultTheaterMode();
          if (!isSupportedWatchPage()) {
            applyPlaybackSpeed(config.defaultSpeed || 1, true);
          } else if (config.enabled && (config.perChannelSpeedEnabled || config.hasSessionOverride) && typeof payload.targetSpeed === "number") {
            applyPlaybackSpeed(payload.targetSpeed);
          }
          requestSchedulerWake("config");
        } else if (type === "COMMAND") {
          if (payload.action === "SET_SPEED") {
            const requestedSpeed = Number(payload.speed) || 1;
            const player = getMoviePlayer();
            const video = getMainVideo();
            if (isAdPlaying(player)) {
              if (payload.fromUserGesture && config.enabled) {
                postToContent("AD_SPEED_BLOCKED", {
                  videoId: getCurrentVideoId(player) || "",
                  attemptedSpeed: requestedSpeed
                });
                emitTimeRemaining(true);
                return;
              }
              config.targetSpeed = requestedSpeed;
              window.__CADENCE_LAST_CONFIG__ = config;
              return;
            }
            if (payload.fromUserGesture && requestedSpeed > 1.01 && video && isLiveBroadcast(player, video)) {
              const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
              if (dvr.isAtLiveHead) {
                config.targetSpeed = 1;
                window.__CADENCE_LAST_CONFIG__ = config;
                applyLiveHeadRateClamp(player, video);
                postToContent("LIVE_HEAD_SPEED_BLOCKED", {
                  videoId: getCurrentVideoId(player) || "",
                  attemptedSpeed: requestedSpeed
                });
                emitTimeRemaining(true);
                return;
              }
            }
            if (payload.fromUserGesture) {
              nonDvrSubOneRuleClamped = false;
            }
            config.targetSpeed = payload.speed;
            window.__CADENCE_LAST_CONFIG__ = config;
            applyPlaybackSpeed(payload.speed);
          } else if (payload.action === "SEEK_BY_SECONDS") {
            const deltaSec = Number(payload.deltaSec) || 0;
            if (!deltaSec) return;
            const player = getMoviePlayer();
            const video = getMainVideo();
            if (!video) return;
            const vid = getCurrentVideoId(player) || "";
            if (isAdPlaying(player)) {
              if (config.enabled) {
                postToContent("AD_SKIP_BLOCKED", { videoId: vid, deltaSec });
                emitTimeRemaining(true);
              }
              return;
            }
            const hasFinitePostLiveDur = Boolean(
              video && Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
            );
            if (deltaSec < 0 && vid && hasFinitePostLiveDur && (endedPostLiveVideoIds.has(vid) || heldAtEndVideoId === vid)) {
              endedPostLiveVideoIds.add(vid);
              replayedPostLiveVideoIds.add(vid);
              heldAtEndVideoId = null;
              window.__CADENCE_HELD_VIDEO_ID__ = null;
              resetLiveTrackingState("");
              enforceConfiguredSpeedNow();
            }
            if (isLiveBroadcast(player, video)) {
              const dvr = measureLiveDvrState(player, video, vid);
              if (dvr.isDvrSupported === false) {
                postToContent("LIVE_DVR_UNAVAILABLE", { videoId: vid, deltaSec });
                emitTimeRemaining(true);
                return;
              }
              if (dvr.isAtLiveHead && deltaSec > 0) {
                postToContent("LIVE_HEAD_SKIP_BLOCKED", { videoId: vid, deltaSec });
                emitTimeRemaining(true);
                return;
              }
              if (!dvr.isAtLiveHead && deltaSec > 0 && dvr.dvrLagSec - deltaSec <= 2) {
                const prevLiveRate = video ? Number(video.playbackRate) || 1 : 1;
                trackTimeSavedTick(prevLiveRate, true);
                flushTimeSavedDelta();
                const nowJump = Date.now();
                explicitJumpToLiveUntil = nowJump + 2800;
                recentBackwardSeekUntil = 0;
                pendingSeekTargetPlayheadSec = null;
                pendingSeekUntil = 0;
                seekPlayerToLiveEdge(player, video);
                applyLiveHeadRateClamp(player, video);
                liveHeadHysteresisBehind = false;
                catchupMaxLagSec = null;
                catchupActive = false;
                lastCatchupVideoSec = null;
                postToContent("LIVE_CAUGHT_UP", { videoId: vid, fromSeek: true });
                emitTimeRemaining(true);
                setTimeout(() => emitTimeRemaining(true), 80);
                return;
              }
              let ps = null;
              try {
                if (player && typeof player.getProgressState === "function") {
                  ps = player.getProgressState();
                }
              } catch (_) {
              }
              const nowSeek = Date.now();
              const playerStreamSec = readPlayerStreamTimeSec(player, ps);
              const baseStreamSec = pendingSeekTargetPlayheadSec !== null && nowSeek < pendingSeekUntil ? pendingSeekTargetPlayheadSec : playerStreamSec;
              if (player && typeof player.seekTo === "function" && baseStreamSec !== null) {
                const minSeek = ps && Number.isFinite(ps.seekableStart) && ps.seekableStart >= 0 && ps.seekableStart <= baseStreamSec + 2 ? ps.seekableStart : 0;
                let nextStreamSec = Math.max(minSeek, baseStreamSec + deltaSec);
                if (deltaSec > 0 && !psHasMseCeiling && ps && Number.isFinite(ps.seekableEnd) && ps.seekableEnd > baseStreamSec + 1) {
                  nextStreamSec = Math.min(Math.max(minSeek, ps.seekableEnd - 0.5), nextStreamSec);
                }
                if (deltaSec < 0) {
                  if (liveAnchorWallMs === 0 || dvr.isAtLiveHead) {
                    liveAnchorVideoSec = baseStreamSec;
                    liveAnchorWallMs = nowSeek;
                  }
                  recentBackwardSeekUntil = nowSeek + 5e3;
                  explicitJumpToLiveUntil = 0;
                  liveHeadHysteresisBehind = true;
                  catchupMaxLagSec = null;
                } else if (catchupMaxLagSec !== null) {
                  catchupMaxLagSec = Math.max(0, catchupMaxLagSec - deltaSec);
                }
                pendingSeekTargetPlayheadSec = nextStreamSec;
                pendingSeekUntil = nowSeek + 2200;
                lastObservedCurrentTime = nextStreamSec;
                try {
                  player.seekTo(nextStreamSec, true);
                } catch (_) {
                }
              } else {
                const rawCur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
                let minMedia = 0;
                let maxMedia = null;
                if (video.seekable && video.seekable.length > 0) {
                  try {
                    const s0 = video.seekable.start(0);
                    const sEnd = video.seekable.end(video.seekable.length - 1);
                    if (Number.isFinite(s0) && s0 >= 0 && s0 <= rawCur + 2) minMedia = s0;
                    if (!Number.isFinite(video.duration) && Number.isFinite(sEnd) && sEnd >= rawCur) {
                      maxMedia = sEnd;
                    }
                  } catch (_) {
                  }
                }
                let nextMedia = Math.max(minMedia, rawCur + deltaSec);
                if (deltaSec > 0 && maxMedia !== null) {
                  nextMedia = Math.min(Math.max(minMedia, maxMedia - 0.5), nextMedia);
                }
                if (deltaSec < 0) {
                  if (liveAnchorWallMs === 0 || dvr.isAtLiveHead) {
                    liveAnchorVideoSec = rawCur;
                    liveAnchorWallMs = nowSeek;
                  }
                  recentBackwardSeekUntil = nowSeek + 5e3;
                  explicitJumpToLiveUntil = 0;
                  liveHeadHysteresisBehind = true;
                  catchupMaxLagSec = null;
                }
                video.currentTime = nextMedia;
                lastObservedCurrentTime = nextMedia;
              }
              dvrRestoreAttempts = 0;
              if (deltaSec < 0) {
                setTimeout(maybeRestoreDvrCatchupSpeed, 90);
                setTimeout(maybeRestoreDvrCatchupSpeed, 260);
              }
              emitTimeRemaining(true);
              setTimeout(() => emitTimeRemaining(true), 90);
              setTimeout(() => emitTimeRemaining(true), 280);
              return;
            }
            let cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
            const vodStreamCur = readPlayerStreamTimeSec(player);
            if (vodStreamCur !== null && player && typeof player.seekTo === "function") {
              cur = vodStreamCur;
            }
            const dur = resolveEffectiveVodDurationSec(player, video);
            if (deltaSec < 0) {
              heldAtEndVideoId = null;
              window.__CADENCE_HELD_VIDEO_ID__ = null;
            }
            if (deltaSec > 0 && config.enabled && config.stopAfterVideoEnds && dur !== null && dur > 1.5 && cur + deltaSec >= dur - 0.65) {
              triggerEndOfVideoStop(player, video, Math.max(0, dur - 0.55), true);
              return;
            }
            let targetTime = Math.max(0, cur + deltaSec);
            if (dur !== null) {
              targetTime = Math.min(dur, targetTime);
            }
            try {
              if (player && typeof player.seekTo === "function") {
                player.seekTo(targetTime, true);
              } else {
                video.currentTime = targetTime;
              }
            } catch (_) {
              video.currentTime = targetTime;
            }
            emitTimeRemaining(true);
            setTimeout(() => emitTimeRemaining(true), 80);
          } else if (payload.action === "REPLAY_VIDEO") {
            const video = getMainVideo();
            const player = getMoviePlayer();
            const replayVid = getCurrentVideoId(player) || getUrlVideoId();
            if (replayVid && !removedWatchLaterVideoIds.has(replayVid)) {
              watchLaterStatusByVideo.delete(replayVid);
            }
            if (replayVid && (endedPostLiveVideoIds.has(replayVid) || liveStateVideoId === replayVid || isLiveBroadcast(player, video))) {
              endedPostLiveVideoIds.add(replayVid);
              replayedPostLiveVideoIds.add(replayVid);
              resetLiveTrackingState("");
            }
            resetCurrentVideoTimeSaved();
            replayGraceUntil = Date.now() + 1400;
            heldAtEndVideoId = null;
            window.__CADENCE_HELD_VIDEO_ID__ = null;
            manualHoldUntil = 0;
            manualStopBannerVideoId = null;
            earlyEndCardActiveVideoId = null;
            earlyEndCardDismissedVideoId = null;
            lastRemainingSignature = "";
            let replayStartSec = 0;
            try {
              if (video && !Number.isFinite(video.duration) && player && typeof player.getProgressState === "function") {
                const ps = player.getProgressState();
                if (ps && Number.isFinite(ps.seekableStart) && ps.seekableStart > 2) {
                  replayStartSec = ps.seekableStart;
                }
              }
            } catch (_) {
            }
            try {
              if (player && typeof player.seekTo === "function") {
                player.seekTo(replayStartSec, true);
              }
            } catch (_) {
            }
            if (video) {
              try {
                video.currentTime = replayStartSec;
              } catch (_) {
              }
              video.play().catch(() => {
              });
            }
            try {
              if (player && typeof player.playVideo === "function") {
                player.playVideo();
              }
            } catch (_) {
            }
            enforceConfiguredSpeedNow();
            emitTimeRemaining(true);
            setTimeout(() => {
              const pLater = getMoviePlayer();
              const vLater = getMainVideo();
              if (vLater && vLater.currentTime > replayStartSec + 3) {
                try {
                  if (pLater && typeof pLater.seekTo === "function") {
                    pLater.seekTo(replayStartSec, true);
                  }
                } catch (_) {
                }
                try {
                  vLater.currentTime = replayStartSec;
                } catch (_) {
                }
              }
              if (vLater && vLater.paused) {
                vLater.play().catch(() => {
                });
                try {
                  if (pLater && typeof pLater.playVideo === "function") {
                    pLater.playVideo();
                  }
                } catch (_) {
                }
              }
              enforceConfiguredSpeedNow();
              emitTimeRemaining(true);
            }, 90);
            setTimeout(() => {
              enforceConfiguredSpeedNow();
              emitTimeRemaining(true);
            }, 320);
          } else if (payload.action === "PLAY_NEXT_MANUAL") {
            markUserNavigationIntent();
            const player = getMoviePlayer();
            if (player && typeof player.nextVideo === "function") {
              player.nextVideo();
            } else {
              const nextBtn = document.querySelector(".ytp-next-button");
              if (nextBtn instanceof HTMLElement) nextBtn.click();
            }
          } else if (payload.action === "JUMP_TO_LIVE") {
            const player = getMoviePlayer();
            const video = getMainVideo();
            const vid = getCurrentVideoId(player) || "";
            if (video && isLiveBroadcast(player, video)) {
              const prevLiveRate = Number(video.playbackRate) || 1;
              trackTimeSavedTick(prevLiveRate, true);
              flushTimeSavedDelta();
            }
            const shouldClampSubOne = Boolean(payload.clampSubOne) || isLiveDvrSupported(player, video, vid) === false;
            explicitJumpToLiveUntil = Date.now() + 2800;
            recentBackwardSeekUntil = 0;
            pendingSeekTargetPlayheadSec = null;
            pendingSeekUntil = 0;
            if (shouldClampSubOne) {
              nonDvrSlowActiveSince = 0;
              lastNonDvrSlowMediaTime = null;
              lastNonDvrSlowStreamTime = null;
              lastNonDvrSlowWallMs = 0;
              nonDvrSubOneRuleClamped = true;
              config.hasSessionOverride = false;
              config.targetSpeed = 1;
              window.__CADENCE_LAST_CONFIG__ = config;
            }
            seekPlayerToLiveEdge(player, video);
            if (video) {
              if (video.playbackRate > 1.01 || shouldClampSubOne && video.playbackRate < 0.99) {
                applyLiveHeadRateClamp(player, video, shouldClampSubOne);
              }
              if (video.paused) {
                video.play().catch(() => {
                });
                try {
                  if (player && typeof player.playVideo === "function") {
                    player.playVideo();
                  }
                } catch (_) {
                }
              }
            }
            liveHeadHysteresisBehind = false;
            catchupMaxLagSec = null;
            catchupActive = false;
            lastCatchupVideoSec = null;
            emitTimeRemaining(true);
            setTimeout(() => emitTimeRemaining(true), 80);
          } else if (payload.action === "REMOVE_FROM_WATCH_LATER") {
            removeVideoFromWatchLater(payload.videoId || "");
          } else if (payload.action === "MANUAL_AUTO_STOP") {
            triggerManualAutoStop();
          } else if (payload.action === "RESUME_PLAYBACK") {
            resumePlaybackFromManualStop();
          } else if (payload.action === "DISMISS_EARLY_ENDCARDS") {
            const dVid = payload && payload.videoId || getCurrentVideoId(getMoviePlayer()) || getUrlVideoId() || "active";
            earlyEndCardDismissedVideoId = dVid;
            if (earlyEndCardActiveVideoId === dVid) {
              earlyEndCardActiveVideoId = null;
            }
          } else if (payload.action === "GO_TO_YOUTUBE_HOME") {
            navigateToYouTubeHome();
          } else if (payload.action === "FORCE_DETECT") {
            broadcastChannelMetadata(true);
            emitTimeRemaining(true);
            if (config.debugHudEnabled) {
              emitDebugHudTick();
            }
            requestSchedulerWake("command-speed");
          } else if (payload.action === "SET_DEBUG_HUD") {
            config.debugHudEnabled = Boolean(payload.enabled);
            window.__CADENCE_LAST_CONFIG__ = config;
            if (config.debugHudEnabled) {
              emitDebugHudTick();
            }
            requestSchedulerWake("hud-toggle");
          }
        }
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "yt-navigate-start",
      (e) => {
        lastYtNavigateStartAt = Date.now();
        clearThumbnailClickRescue();
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
        manualHoldUntil = 0;
        manualStopBannerVideoId = null;
        earlyEndCardActiveVideoId = null;
        earlyEndCardDismissedVideoId = null;
        lastRemainingSignature = "";
        const destUrl = e && e.detail && e.detail.url || "";
        if (shouldConvertShorts() && destUrl) {
          const redirectedWatch = buildWatchUrlFromShortsHref2(destUrl);
          if (redirectedWatch) {
            const shortsId = parseShortsIdFromHref2(destUrl);
            if (shortsId) {
              markShortsOriginVideoId(shortsId);
            }
            location.replace(redirectedWatch);
            return;
          }
        }
        const destVid = parseVideoIdFromHref(destUrl) || getUrlVideoId();
        syncTheaterVideoBoundary(destVid);
        if (destUrl && !destUrl.startsWith("/watch")) {
          handleNonWatchRoute();
          return;
        }
        if (destVid && destVid !== lockedVideoId) {
          const hasMatchingHint = pendingCardHint && pendingCardHint.videoId === destVid && pendingCardHint.expiresAt > Date.now();
          if (!hasMatchingHint) {
            config.targetSpeed = Number(config.defaultSpeed) || 1;
            window.__CADENCE_LAST_CONFIG__ = config;
            applyPlaybackSpeed(config.targetSpeed);
          }
        }
        startFastDetectionBurst();
        requestSchedulerWake("nav-start");
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "yt-navigate-finish",
      () => {
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
        manualHoldUntil = 0;
        manualStopBannerVideoId = null;
        earlyEndCardActiveVideoId = null;
        earlyEndCardDismissedVideoId = null;
        const navVid = getUrlVideoId();
        syncTheaterVideoBoundary(navVid);
        if (navVid && !removedWatchLaterVideoIds.has(navVid)) {
          watchLaterStatusByVideo.delete(navVid);
        }
        resetCurrentVideoTimeSaved();
        if (maybeRedirectCurrentShortsRoute()) return;
        syncShortsLinksInDom(true, "nav");
        ensureShortsLinkObserver();
        if (!isSupportedWatchPage()) {
          handleNonWatchRoute();
          requestSchedulerWake("nav-finish-browse");
          return;
        }
        broadcastChannelMetadata(true);
        evaluateDefaultTheaterMode();
        startFastDetectionBurst();
        requestSchedulerWake("nav-finish");
        setTimeout(() => broadcastChannelMetadata(false), 120);
        setTimeout(() => broadcastChannelMetadata(false), 500);
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "yt-page-data-updated",
      () => {
        if (maybeRedirectCurrentShortsRoute()) return;
        syncShortsLinksInDom(true, "page-data");
        ensureShortsLinkObserver();
        if (!isSupportedWatchPage()) {
          handleNonWatchRoute();
          requestSchedulerWake("page-data-browse");
          return;
        }
        broadcastChannelMetadata(true);
        evaluateDefaultTheaterMode();
        requestSchedulerWake("page-data");
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "popstate",
      () => {
        if (maybeRedirectCurrentShortsRoute()) return;
        if (!isSupportedWatchPage()) {
          handleNonWatchRoute();
        } else {
          startFastDetectionBurst();
          evaluateDefaultTheaterMode();
        }
        requestSchedulerWake("popstate");
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "pageshow",
      () => {
        if (maybeRedirectCurrentShortsRoute()) return;
        if (!isSupportedWatchPage()) {
          handleNonWatchRoute();
        }
        requestSchedulerWake("pageshow");
      },
      { signal: bridgeSignal }
    );
    document.addEventListener(
      "play",
      (event) => {
        const target = event && event.target;
        if (target && target.nodeName === "VIDEO") {
          if (config.enabled && config.disableVideoPreviews !== false && isPreviewVideoElement(target)) {
            stopPreviewVideoElement(target);
            return;
          }
          if (target === getMainVideo()) {
            requestSchedulerWake("play");
          }
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    document.addEventListener(
      "playing",
      (event) => {
        const target = event && event.target;
        if (target && target.nodeName === "VIDEO") {
          if (config.enabled && config.disableVideoPreviews !== false && isPreviewVideoElement(target)) {
            stopPreviewVideoElement(target);
            return;
          }
          if (target === getMainVideo()) {
            requestSchedulerWake("playing");
          }
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    ["pause", "ended", "seeking", "seeked", "ratechange"].forEach((evtName) => {
      document.addEventListener(
        evtName,
        (event) => {
          const target = event && event.target;
          if (target && target.nodeName === "VIDEO" && target === getMainVideo()) {
            requestSchedulerWake(evtName);
          }
        },
        { capture: true, signal: bridgeSignal }
      );
    });
    document.addEventListener(
      "timeupdate",
      (event) => {
        if (!isSupportedWatchPage()) return;
        const target = event && event.target;
        if (!target || target.nodeName !== "VIDEO" || target !== getMainVideo()) return;
        if (!document.hidden && schedulerStats.cadenceMs <= 250) return;
        const dur = Number(target.duration);
        const cur = Number(target.currentTime);
        if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(cur)) return;
        const rate = Math.max(0.25, Number(target.playbackRate) || 1);
        const wakeWindowSec = Math.max(6, rate * 2.5);
        if (dur - cur <= wakeWindowSec) {
          const now = Date.now();
          if (now - lastTimeupdateWakeAt >= 180) {
            lastTimeupdateWakeAt = now;
            requestSchedulerWake("near-end");
          }
        }
      },
      { capture: true, signal: bridgeSignal }
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "visible" && isSupportedWatchPage()) {
          emitTimeRemaining(true);
        }
        requestSchedulerWake(document.hidden ? "hidden" : "visible");
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "focus",
      () => {
        if (isSupportedWatchPage()) {
          emitTimeRemaining(true);
        }
        requestSchedulerWake("focus");
      },
      { signal: bridgeSignal }
    );
    function resolveSchedulerState() {
      if (!isSupportedWatchPage()) {
        return document.hidden ? { tier: "HIDDEN_BROWSE", cadenceMs: 2e3 } : { tier: "BROWSE", cadenceMs: 1500 };
      }
      const player = getMoviePlayer();
      const video = getMainVideo();
      const adActive = isAdPlaying(player);
      const isPausedOrEnded = !video || video.paused || video.ended;
      if (document.hidden) {
        return isPausedOrEnded ? { tier: "HIDDEN_PAUSED", cadenceMs: 2e3 } : { tier: "HIDDEN_PLAYING", cadenceMs: 1e3 };
      }
      if (adActive) {
        return { tier: "WATCH_AD", cadenceMs: 600 };
      }
      if (isPausedOrEnded) {
        return { tier: "WATCH_PAUSED", cadenceMs: 600 };
      }
      return { tier: "WATCH_ACTIVE", cadenceMs: 250 };
    }
    function clearHeartbeatTimer() {
      if (heartbeatTimer !== null) {
        clearTimeout(heartbeatTimer);
        heartbeatTimer = null;
      }
    }
    function scheduleNextHeartbeat(delayMsOverride = null) {
      if (bridgeCleanedUp) return;
      clearHeartbeatTimer();
      const nextState = resolveSchedulerState();
      schedulerStats.tier = nextState.tier;
      schedulerStats.cadenceMs = nextState.cadenceMs;
      const delay = typeof delayMsOverride === "number" && Number.isFinite(delayMsOverride) ? Math.max(0, Math.floor(delayMsOverride)) : nextState.cadenceMs;
      heartbeatTimer = setTimeout(() => {
        heartbeatTimer = null;
        runHeartbeatTick("timer");
      }, delay);
    }
    function requestSchedulerWake(reason = "wake") {
      if (bridgeCleanedUp) return;
      schedulerStats.lastWakeReason = String(reason || "wake");
      scheduleNextHeartbeat(0);
    }
    function runHeartbeatTick(triggerReason = "timer") {
      if (bridgeCleanedUp) return;
      const now = Date.now();
      schedulerStats.tickCount += 1;
      schedulerStats.lastTickAt = now;
      if (triggerReason && triggerReason !== "timer") {
        schedulerStats.lastWakeReason = triggerReason;
      }
      if (maybeRedirectCurrentShortsRoute()) {
        scheduleNextHeartbeat();
        return;
      }
      ensureShortsLinkObserver();
      const shortsPolicy = resolveShortsSyncPolicy({
        isWatchPage: isSupportedWatchPage(),
        observerAttached: Boolean(shortsLinkObserver),
        hasReceivedConfig,
        msSinceLastFallback: now - lastShortsFallbackSyncAt
      });
      if (shortsPolicy.runFallback) {
        syncShortsLinksInDom(true, "fallback");
      }
      suppressInlinePreviewPlayerIfNeeded();
      if (!isSupportedWatchPage()) {
        if (wasOnWatchPage || lastDetectedKey !== "" || lockedVideoId !== "" || heldAtEndVideoId || earlyEndCardActiveVideoId) {
          handleNonWatchRoute();
        }
        scheduleNextHeartbeat();
        return;
      }
      trackTimeSavedTick();
      checkAdTransition();
      broadcastChannelMetadata(false);
      checkNearVideoEnd();
      checkEarlyEndCardState();
      evaluateDefaultTheaterMode();
      checkNonDvrSlowForcedCatchup(getMoviePlayer(), getMainVideo());
      maybeRestoreDvrCatchupSpeed();
      emitTimeRemaining(false);
      if (config.debugHudEnabled) {
        emitDebugHudTick();
      }
      scheduleNextHeartbeat();
    }
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "hidden") {
          flushTimeSavedDelta();
        }
      },
      { signal: bridgeSignal }
    );
    window.addEventListener(
      "beforeunload",
      () => {
        flushTimeSavedDelta();
      },
      { signal: bridgeSignal }
    );
    window.__CADENCE_PAGE_BRIDGE_CLEANUP__ = () => {
      bridgeCleanedUp = true;
      try {
        flushTimeSavedDelta();
      } catch (_) {
      }
      try {
        bridgeController.abort();
      } catch (_) {
      }
      if (playerClassObserver) {
        try {
          playerClassObserver.disconnect();
        } catch (_) {
        }
        playerClassObserver = null;
        observedPlayerEl = null;
      }
      disconnectShortsLinkObserver();
      stopFastDetectionBurst();
      clearHeartbeatTimer();
      clearTimeout(programmaticTimer);
      clearTimeout(postSpeedVerifyTimer);
    };
    if (!maybeRedirectCurrentShortsRoute()) {
      syncShortsLinksInDom(true, "init");
      ensureShortsLinkObserver();
      broadcastChannelMetadata(true);
    }
    scheduleNextHeartbeat();
  })();
})();
