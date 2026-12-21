(() => {
  // src/extension/shared/html.ts
  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // src/extension/content/html.ts
  var WARNING_ICON_SVG = '<svg class="cadence-toast-warn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.25L14.25 13.25H1.75L8 2.25Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5V9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.5" r="0.75" fill="currentColor"/></svg>';
  var CADENCE_EMBLEM_SVG = '<svg class="cadence-brand-emblem" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#0F172A" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><path d="M7.1 4.1L14.3 8.2L7.1 12.3V4.1Z" fill="#EF4444"/><rect x="3.5" y="14.2" width="13" height="2.4" rx="1.2" fill="#F8FAFC"/><path d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z" fill="#DC2626"/></svg>';
  var REPLAY_ICON_SVG = '<svg class="cadence-seek-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';
  var SKIP_ICON_SVG = '<svg class="cadence-seek-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>';
  var STOP_ICON_SVG = '<svg class="cadence-stop-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.6"/></svg>';
  var PLAY_RESUME_ICON_SVG = '<svg class="cadence-stop-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><polygon points="4.2,3.1 12.6,8 4.2,12.9"/></svg>';
  var NEXT_ICON_SVG = '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="4.2,4.5 12.6,10 4.2,15.5"/><line x1="15.5" y1="4.8" x2="15.5" y2="15.2"/></svg>';
  var HOME_ICON_SVG = '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5L10 3.5L17 9.5"/><path d="M5.2 8.2V16.5H14.8V8.2"/></svg>';
  var WL_REMOVE_ICON_SVG = '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" aria-hidden="true"><path d="M5 3.5H15V16.75L10 13.4L5 16.75V3.5Z"/><path d="M7.5 8.25H12.5" stroke-linecap="round"/></svg>';
  var CHECK_ICON_SVG = '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5L8.2 14.2L15.5 6.2"/></svg>';
  var CLOSE_ICON_SVG = '<svg class="cadence-dismiss-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4L12 12"/><path d="M12 4L4 12"/></svg>';
  var CHEVRON_UP_ICON_SVG = '<svg class="cadence-collapse-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10L8 6L12 10"/></svg>';
  var CHEVRON_DOWN_ICON_SVG = '<svg class="cadence-collapse-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6L8 10L12 6"/></svg>';

  // src/extension/shared/speed.ts
  function normalizeText(str) {
    return (str || "").trim().toLowerCase();
  }
  function formatDisplaySpeed(speed) {
    return Number(speed).toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1");
  }
  function formatCompactSpeed(speed) {
    return String(Math.round((Number(speed) || 1) * 100) / 100);
  }
  function clampSpeed(val) {
    return Math.round(Math.min(4, Math.max(0.25, Number(val) || 1)) * 100) / 100;
  }
  function findMatchingRuleInList(rules, meta) {
    if (!meta) return null;
    const chId = meta.channelId || "";
    const handle = normalizeText(meta.handle);
    const name = normalizeText(meta.channelName);
    return rules.find((r) => Boolean(chId && r.channelId && r.channelId === chId)) || rules.find((r) => Boolean(handle && normalizeText(r.handle) === handle)) || rules.find((r) => Boolean(name && normalizeText(r.channelName) === name)) || null;
  }
  function resolveSpeedFromRule(rule, presets, defaultSpeed) {
    if (!rule) return Number(defaultSpeed) || 1;
    if (rule.presetId === "custom") return Number(rule.customSpeed) || 1;
    const preset = presets.find((p) => p.id === rule.presetId);
    return preset ? Number(preset.speed) : Number(rule.customSpeed) || 1;
  }
  function computeClampedEffectiveSpeed(input) {
    if (!input.enabled) return 1;
    if (input.isLiveAtHead && input.configuredSpeed > 1.01) {
      return 1;
    }
    if (input.isLive && input.isDvrSupported === false && input.configuredSpeed < 0.99 && input.isNonDvrClampedForVideo && !input.hasSessionOverride) {
      return 1;
    }
    return input.configuredSpeed;
  }

  // src/extension/content/index.ts
  (() => {
    function isExtensionContextValid() {
      try {
        return Boolean(
          typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.id === "string" && chrome.runtime.id.length > 0
        );
      } catch (_) {
        return false;
      }
    }
    if (!isExtensionContextValid()) return;
    const runtimeId = chrome.runtime.id;
    if (window.__CADENCE_ACTIVE_RUNTIME_ID__ === runtimeId && typeof window.__CADENCE_CONTENT_PING__ === "function") {
      try {
        window.__CADENCE_CONTENT_PING__();
        return;
      } catch (_) {
      }
    }
    if (typeof window.__CADENCE_CONTENT_TEARDOWN__ === "function") {
      try {
        window.__CADENCE_CONTENT_TEARDOWN__();
      } catch (_) {
      }
    }
    const INSTANCE_TOKEN = "cadence-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    const lifecycleController = new AbortController();
    const lifecycleSignal = lifecycleController.signal;
    let isDestroyed = false;
    let state = {
      settings: {"enabled":true,"perChannelSpeedEnabled":true,"defaultSpeed":1,"stopAfterVideoEnds":true,"showInPageControlBar":true,"showSpeedToast":true,"convertShortsToWatch":true,"disableVideoPreviews":true,"showWatchLaterRemoveAction":true,"showEndBannerOnEndCards":false,"defaultTheaterMode":"off","watchBarCollapsed":false,"popupTimeSavedDisplay":"daily","barTimeSavedDisplay":"daily","settingsSchemaVersion":10},
      presets: [{"id":"music","label":"Music & Performance","description":"Preserves natural pitch, rhythm, and studio mix timing.","speed":1},{"id":"educational","label":"Educational & Explainer","description":"Brisk comprehension pace for tutorials, science, and essays.","speed":1.5},{"id":"podcast","label":"Podcast & Lecture","description":"High-efficiency cadence for long-form conversations and seminars.","speed":2}],
      rules: [],
      totalTimeSavedSec: 0,
      savedTimeByDay: {},
      pendingUpdateNoticeVersion: ""
    };
    let currentChannel = null;
    let activeSpeed = 1;
    let sessionOverride = {
      videoId: null,
      speed: null
    };
    let remainingState = {
      videoId: null,
      rawRemainingSec: null,
      rawDurationSec: null,
      bankedSavedSec: 0,
      savedTimeModel: { visible: false, tone: "neutral", text: "", title: "" },
      playbackRate: null,
      isAd: false,
      isLive: false,
      isAtLiveHead: false,
      isDvrSupported: true,
      dvrLagSec: null,
      isPaused: false,
      hidden: true
    };
    let lastToastedVideoId = null;
    let nonDvrClampedVideoId = null;
    let toastTimeout = null;
    let barToastTimeout = null;
    let barToastVisible = false;
    let barToastReason = null;
    let barMountRetryTimer = null;
    let barMountAttempts = 0;
    let barResizeObserver = null;
    let barResizeRafId = null;
    let stoppedBannerResizeObserver = null;
    let stoppedBannerResizeRafId = null;
    let resizeCoalescedFrames = 0;
    let domStats = {
      barBuilt: 0,
      barPatched: 0,
      barSkipped: 0,
      bannerBuilt: 0,
      bannerPatched: 0,
      bannerSkipped: 0
    };
    let bannerProtectedUntil = 0;
    let stoppedBannerVideoId = null;
    let activeStoppedBannerReason = null;
    let bannerCopyFadeToken = 0;
    let bannerCopyFadeTimer = null;
    let watchLaterState = {
      videoId: null,
      status: "idle"
    };
    const CADENCE_EXT_VERSION = "1.8.2";
    const RELEASE_NOTES = [{"version":"1.8.2","date":"Dec 20, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR catch-up fix, faster Watch Bar patching, smarter Shorts sync & modularized builds.","highlights":[{"title":"Live DVR Catch-Up Completion (#53)","detail":"Kept catch-up active until YouTube confirms live head (with buffer-pin and 15s safety guards) instead of stopping slightly behind live."},{"title":"Smoother Watch Bar & Adaptive Scheduling","detail":"Switched to incremental DOM patching, batched rAF layout reads, adaptive heartbeat tiers, and disconnected the Shorts observer on /watch pages."},{"title":"Modular Build Pipeline & Unit Tests","detail":"Bundled readable MV3 extension scripts via esbuild at build time with automated unit tests and versioned release ZIP archives."}]},{"version":"1.8.1","date":"Dec 17, 2026","tier":"patch","notify":false,"bannerSummary":"Thumbnail click rescue, global video preview blocking & recycled Shorts card link fix.","highlights":[{"title":"Disable Video Previews Fixes","detail":"Fixed blocked thumbnail clicks when YouTube video previews are active and applied blocking across creator feeds."},{"title":"Recycled Shorts Link Protection","detail":"Validated converted Shorts hrefs during sweeps and clicks so recycled YouTube cards always open the clicked video."},{"title":"Security & Privacy Hardening","detail":"Escaped Watch Bar HTML attribute tooltips and clarified same-origin Watch Later requests in PRIVACY.md."}]},{"version":"1.8.0","date":"Dec 13, 2026","tier":"feature","notify":true,"bannerSummary":"Collapsible Watch Bar, Theater Mode Options, 1-Click Watch Later Removal & Time Saved Charts.","highlights":[{"title":"Collapsible Watch Bar","detail":"Shrink to a sleek single-row bar with speed, ±10s skip, and stop controls still anchored."},{"title":"Theater Mode Options","detail":"Automatically open videos in Theater Mode (Off · Shorts Only · Always)."},{"title":"1-Click Watch Later Removal","detail":"Remove watched videos right from the End-of-Video bar when detected in Watch Later."},{"title":"Time Saved Charts & Polish","detail":"Added Watch Bar analytics deep-links, manual-stop Watch Later fixes, and unified typography."}]},{"version":"1.7.3","date":"Dec 5, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR saved-time tracking, 1.0× default live lock & Premiere Replay-as-VOD fixes.","highlights":[{"title":"Live DVR Saved-Time Tracking","detail":"Accumulates time saved during active Live DVR catch-up with reliable session tail flushes."},{"title":"Live Streams Default to 1.0×","detail":"Active live streams and Live DVR rewinds open cleanly at 1.0× while VODs use Channel Rules and defaults."},{"title":"Diagnostic HUD & Premiere Fixes","detail":"Shift+Click the Watch Bar logo for live telemetry and seamless Premiere to Replay VOD handoff."}]},{"version":"1.7.2","date":"Nov 21, 2026","tier":"patch","notify":false,"bannerSummary":"Stabilized per-video savings readout, Popup analytics link & Firefox manifest update.","highlights":[{"title":"Stabilized Saves Readout","detail":"Eliminated 1-second ping-pong flicker on per-video saved-time counters during steady playback."},{"title":"Popup Analytics Deep-Link","detail":"Click the emerald Saved readout in the Toolbar Popup footer to jump straight to Panel 02 charts."},{"title":"Firefox Manifest Compliance","detail":"Shortened the Firefox display name to satisfy Mozilla Add-ons listing length requirements."}]},{"version":"1.7.1","date":"Nov 19, 2026","tier":"patch","notify":false,"bannerSummary":"Daily & monthly Time Saved charts, collapsible Options panels & dual readout settings.","highlights":[{"title":"Historical Time Saved Analytics","detail":"Added local daily tracking powering Weekly, 4-Week, Monthly Trend, and 12-Week Consistency views."},{"title":"4-Panel Collapsible Options","detail":"Streamlined Options into compact collapsible panels with live summaries and Expand All."},{"title":"Configurable Saved-Time Readouts","detail":"Set Daily, Total, or Off saved-time display independently for the Toolbar Popup and Watch Bar."}]},{"version":"1.7.0","date":"Nov 18, 2026","tier":"feature","notify":true,"bannerSummary":"Cadence visual re-brand, 45%-progress emblem & refined End-of-Video action hierarchy.","highlights":[{"title":"45%-Progress Cadence Emblem","detail":"Updated extension icons, Popup, Options, and Watch Bar with the signature red play and progress emblem."},{"title":"Crimson Accent Rules & Lockups","detail":"Added 2.5px gradient accent rules and muted YOUTUBE AT YOUR SPEED brand lockups across surfaces."},{"title":"End-of-Video Action Hierarchy","detail":"Promoted YouTube Home alongside neutral Replay/Play Next and coral-outlined Watch Later removal."}]},{"version":"1.6.0 - 1.6.2","date":"Nov 17, 2026","tier":"feature","notify":true,"bannerSummary":"Watch Later cleanup, Disable Video Previews, tracking start dates & Firefox MV3 build.","highlights":[{"title":"End-of-Video Watch Later Cleanup","detail":"Added 1-click YouTube Home navigation and Watch Later removal inside the stopped-playback overlay."},{"title":"Disable Video Previews Toggle","detail":"Added a feed control in Popup and Options to silence distracting hover previews across YouTube."},{"title":"Firefox MV3 & Tracking Dates","detail":"Introduced Firefox Manifest V3 packaging alongside Time Saved since timestamp tracking."}]},{"version":"1.5.1","date":"Nov 1, 2026","tier":"patch","notify":false,"bannerSummary":"Slowed playback support on non-DVR live streams with automatic catch-up reset.","highlights":[{"title":"Non-DVR Live Slowdown Support","detail":"Allowed <1.0× playback speeds on rewind-disabled live streams with an inline Row 1 warning."},{"title":"Automatic Live Catch-Up Reset","detail":"Resets cleanly back to 1.0× when playback reaches the live edge or when clicking the Row 1 notice."}]},{"version":"1.5.0","date":"Oct 31, 2026","tier":"feature","notify":true,"bannerSummary":"Minimal permissions, clean zero-rule fresh installs & 1-click Watch Bar rules.","highlights":[{"title":"Least-Privilege Permissions","detail":"Dropped tabs and activeTab permissions to remove browsing-history warnings on install."},{"title":"Clean Zero-Rule Fresh Installs","detail":"New installs start with zero pre-seeded channel rules while upgrading existing user rules safely."},{"title":"Explicit 1-Click Watch Bar Rules","detail":"Replaced background auto-remember mode with the explicit Watch Bar Rule slot so manual changes stay scoped."}]}];
    function findReleaseNote(ver) {
      const clean = String(ver || "").trim();
      if (!clean) return null;
      const exact = RELEASE_NOTES.find((n) => n.version === clean);
      if (exact) return exact;
      const match = clean.match(/(\d+)\.(\d+)\.(\d+)/);
      if (!match) return null;
      const targetPrefix = match[1] + "." + match[2] + "." + match[3];
      return RELEASE_NOTES.find((n) => String(n.version || "").indexOf(targetPrefix) === 0) || null;
    }
    let debugHudEnabled = false;
    try {
      debugHudEnabled = sessionStorage.getItem("cadence_debug_hud") === "1";
    } catch (_) {
    }
    let latestBridgeDebugSnapshot = null;
    let debugHudCopyResetTimer = null;
    function syncPreviewBlockerStyle() {
      const block = Boolean(state.settings && state.settings.enabled && state.settings.disableVideoPreviews !== false);
      let style = document.getElementById("cadence-preview-blocker-style");
      if (block) {
        if (!style) {
          style = document.createElement("style");
          style.id = "cadence-preview-blocker-style";
          style.textContent = 'ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer, .ytdVideoPreviewLoaderVideoPreviewContainer.ytdVideoPreviewLoaderActive, .ytdVideoPreviewLoaderVideoPreviewContainer video, ytd-video-preview-loader video, #preview > ytd-video-preview, #inline-preview-player, #video-preview-container, ytd-moving-thumbnail-renderer, yt-animated-thumbnail-view-model, ytd-thumbnail-overlay-loading-preview-renderer, ytd-thumbnail #mouseover-overlay, yt-thumbnail-view-model #mouseover-overlay, yt-thumbnail-hover-overlay-view-model, ytd-thumbnail img[src*="an_webp"], yt-thumbnail-view-model img[src*="an_webp"], yt-image img[src*="an_webp"], ytd-moving-thumbnail-renderer img[src*="an_webp"], yt-animated-thumbnail-view-model img[src*="an_webp"], yt-thumbnail-hover-overlay-view-model img[src*="an_webp"], #mouseover-overlay img[src*="an_webp"], ytd-rich-grid-media img[src*="an_webp"], ytd-grid-video-renderer img[src*="an_webp"], yt-lockup-view-model img[src*="an_webp"], ytd-video-renderer img[src*="an_webp"], ytd-compact-video-renderer img[src*="an_webp"] { display: none !important; pointer-events: none !important; opacity: 0 !important; visibility: hidden !important; }';
          (document.head || document.documentElement).appendChild(style);
        }
      } else if (style) {
        style.remove();
      }
    }
    function disconnectBarResizeObserver() {
      if (barResizeRafId !== null) {
        cancelAnimationFrame(barResizeRafId);
        barResizeRafId = null;
      }
      if (barResizeObserver) {
        try {
          barResizeObserver.disconnect();
        } catch (_) {
        }
        barResizeObserver = null;
      }
    }
    function disconnectStoppedBannerResizeObserver() {
      if (stoppedBannerResizeRafId !== null) {
        cancelAnimationFrame(stoppedBannerResizeRafId);
        stoppedBannerResizeRafId = null;
      }
      if (stoppedBannerResizeObserver) {
        try {
          stoppedBannerResizeObserver.disconnect();
        } catch (_) {
        }
        stoppedBannerResizeObserver = null;
      }
    }
    function clearBarMountRetry() {
      if (barMountRetryTimer) {
        clearTimeout(barMountRetryTimer);
        barMountRetryTimer = null;
      }
      barMountAttempts = 0;
    }
    function hideBarToast(removeDom = false) {
      if (barToastTimeout) {
        clearTimeout(barToastTimeout);
        barToastTimeout = null;
      }
      barToastVisible = false;
      barToastReason = null;
      const existingToast = document.getElementById("cadence-bar-toast");
      if (existingToast) {
        if (removeDom) {
          existingToast.remove();
        } else {
          existingToast.classList.remove("cadence-visible");
        }
      }
    }
    function removeDebugHud(clearPreference = false) {
      if (clearPreference) {
        debugHudEnabled = false;
        try {
          sessionStorage.removeItem("cadence_debug_hud");
        } catch (_) {
        }
      }
      clearTimeout(debugHudCopyResetTimer);
      debugHudCopyResetTimer = null;
      const existingHud = document.getElementById("cadence-debug-hud");
      if (existingHud) existingHud.remove();
    }
    function formatHudSec(val, decimals = 2) {
      if (typeof val !== "number" || !Number.isFinite(val)) return "\u2014";
      return val.toFixed(decimals) + "s";
    }
    function formatHudFlag(val, trueLabel = "T", falseLabel = "F") {
      if (val === null || val === void 0) return "\u2014";
      return val ? trueLabel : falseLabel;
    }
    function copyTextToClipboardWithFallback(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(text).catch(() => copyTextViaTextarea(text));
      }
      return copyTextViaTextarea(text);
    }
    function copyTextViaTextarea(text) {
      return new Promise((resolve, reject) => {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.left = "-9999px";
          ta.style.top = "-9999px";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand("copy");
          ta.remove();
          if (ok) resolve();
          else reject(new Error("copy_failed"));
        } catch (err) {
          reject(err);
        }
      });
    }
    function buildFullDebugSnapshotPayload() {
      const ch = currentChannel;
      const matchedRule = ch ? findMatchingRule(ch) : null;
      const effectiveSpeed = ch ? getEffectiveSpeedForChannel(ch) : null;
      const todayKey = getLocalDateKey();
      const byDay = state.savedTimeByDay && typeof state.savedTimeByDay === "object" ? state.savedTimeByDay : {};
      return {
        capturedAt: (/* @__PURE__ */ new Date()).toISOString(),
        extensionVersion: CADENCE_EXT_VERSION,
        url: location.href,
        videoId: latestBridgeDebugSnapshot && latestBridgeDebugSnapshot.videoId || ch && ch.videoId || "",
        bridge: latestBridgeDebugSnapshot || null,
        content: {
          activeSpeed,
          effectiveSpeed,
          baselineSpeed: ch ? getBaselineSpeedForChannel(ch) : null,
          sessionOverride: ch && hasActiveSessionOverride(ch.videoId) ? sessionOverride.speed : null,
          ruleSpeed: matchedRule ? resolveSpeedForRule(matchedRule) : null,
          todaySavedSec: Math.max(0, Math.floor(Number(byDay[todayKey]) || 0)),
          totalSavedSec: Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0)),
          barSavedText: remainingState.savedTimeModel && remainingState.savedTimeModel.text || "",
          barSlotMode: computeDurationSlotModel().mode,
          resizeCoalescedFrames,
          domStats: { ...domStats }
        }
      };
    }
    function ensureDebugHudDom() {
      if (!debugHudEnabled || !isWatchLocation() || isDestroyed || !isExtensionContextValid()) {
        return null;
      }
      const player = getWatchPlayerElement();
      if (!player) return null;
      let hud = document.getElementById("cadence-debug-hud");
      if (hud && (hud.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN || hud.parentElement !== player)) {
        hud.remove();
        hud = null;
      }
      if (!hud) {
        hud = document.createElement("div");
        hud.id = "cadence-debug-hud";
        hud.className = "cadence-debug-hud";
        hud.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
        const blockPlayerEvent = (e) => {
          e.stopPropagation();
        };
        ["pointerdown", "mousedown", "mouseup", "dblclick"].forEach((evt) => {
          hud.addEventListener(evt, blockPlayerEvent, { signal: lifecycleSignal });
        });
        hud.addEventListener(
          "click",
          (e) => {
            e.stopPropagation();
          },
          { signal: lifecycleSignal }
        );
        hud.innerHTML = `
        <div class="cadence-hud-header">
          <div class="cadence-hud-title">
            <span class="cadence-hud-dot" aria-hidden="true"></span>
            <span>CADENCE // STATS FOR NERDS</span>
          </div>
          <div class="cadence-hud-actions">
            <button type="button" class="cadence-hud-btn cadence-hud-copy" title="Copy full telemetry snapshot JSON">Copy Snapshot</button>
            <button type="button" class="cadence-hud-btn cadence-hud-close" title="Close Stats for Nerds (or Shift+Click brand)" aria-label="Close">\xD7</button>
          </div>
        </div>
        <div class="cadence-hud-body">
          <div class="cadence-hud-sec">VIDEO &amp; PLAYBACK</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Video / Mode</span><span class="cadence-hud-v" data-hud="videoMode">\u2014</span>
            <span class="cadence-hud-k">Speeds (M/P/T)</span><span class="cadence-hud-v" data-hud="speeds">\u2014</span>
            <span class="cadence-hud-k">Playhead / Dur</span><span class="cadence-hud-v" data-hud="playhead">\u2014</span>
            <span class="cadence-hud-k">Buf Ahead / State</span><span class="cadence-hud-v" data-hud="buffer">\u2014</span>
          </div>
          <div class="cadence-hud-sec">SAVED TIME ENGINE (#32)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Banked / Unflush</span><span class="cadence-hud-v" data-hud="banked">\u2014</span>
            <span class="cadence-hud-k">Projected / Raw</span><span class="cadence-hud-v" data-hud="projected">\u2014</span>
            <span class="cadence-hud-k">Displayed / Band</span><span class="cadence-hud-v" data-hud="displayed">\u2014</span>
            <span class="cadence-hud-k">Day / Total Saved</span><span class="cadence-hud-v" data-hud="totals">\u2014</span>
          </div>
          <div class="cadence-hud-sec">TICK &amp; STALL GUARD</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Tick Status</span><span class="cadence-hud-v" data-hud="tickStatus">\u2014</span>
            <span class="cadence-hud-k">dtWall / dtVideo</span><span class="cadence-hud-v" data-hud="tickDt">\u2014</span>
            <span class="cadence-hud-k">CapVid / +Bank</span><span class="cadence-hud-v" data-hud="tickCap">\u2014</span>
          </div>
          <div class="cadence-hud-sec">LIVE &amp; PREMIERE (#35 / #39)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Live / Prem / DVR</span><span class="cadence-hud-v" data-hud="liveFlags">\u2014</span>
            <span class="cadence-hud-k">Head / Badge / PS</span><span class="cadence-hud-v" data-hud="liveHead">\u2014</span>
            <span class="cadence-hud-k">Lag (DVR/PS/UI)</span><span class="cadence-hud-v" data-hud="liveLag">\u2014</span>
            <span class="cadence-hud-k">HeldEnd / MSECap</span><span class="cadence-hud-v" data-hud="liveEnd">\u2014</span>
          </div>
          <div class="cadence-hud-sec">SCHEDULER (PHASE 2)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Tier / Cadence</span><span class="cadence-hud-v" data-hud="schedTier">\u2014</span>
            <span class="cadence-hud-k">Ticks / Wake</span><span class="cadence-hud-v" data-hud="schedTicks">\u2014</span>
            <span class="cadence-hud-k">Shorts (O/F/Tot)</span><span class="cadence-hud-v" data-hud="schedShorts">\u2014</span>
            <span class="cadence-hud-k">Resize rAF</span><span class="cadence-hud-v" data-hud="schedRaf">\u2014</span>
          </div>
          <div class="cadence-hud-sec">DOM (PHASE 3)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Bar (B/P/S)</span><span class="cadence-hud-v" data-hud="domBar">\u2014</span>
            <span class="cadence-hud-k">Banner (B/P/S)</span><span class="cadence-hud-v" data-hud="domBanner">\u2014</span>
          </div>
        </div>
      `;
        const copyBtn = hud.querySelector(".cadence-hud-copy");
        if (copyBtn) {
          copyBtn.addEventListener(
            "click",
            (e) => {
              e.preventDefault();
              e.stopPropagation();
              const json = JSON.stringify(buildFullDebugSnapshotPayload(), null, 2);
              copyTextToClipboardWithFallback(json).then(() => {
                copyBtn.textContent = "Copied!";
                copyBtn.classList.add("is-copied");
                clearTimeout(debugHudCopyResetTimer);
                debugHudCopyResetTimer = setTimeout(() => {
                  copyBtn.textContent = "Copy Snapshot";
                  copyBtn.classList.remove("is-copied");
                }, 1600);
              }).catch(() => {
                copyBtn.textContent = "Copy Failed";
                clearTimeout(debugHudCopyResetTimer);
                debugHudCopyResetTimer = setTimeout(() => {
                  copyBtn.textContent = "Copy Snapshot";
                }, 1600);
              });
            },
            { signal: lifecycleSignal }
          );
        }
        const closeBtn = hud.querySelector(".cadence-hud-close");
        if (closeBtn) {
          closeBtn.addEventListener(
            "click",
            (e) => {
              e.preventDefault();
              e.stopPropagation();
              setDebugHudEnabled(false);
            },
            { signal: lifecycleSignal }
          );
        }
        player.appendChild(hud);
      }
      return hud;
    }
    function setHudField(hud, key, text, tone = "") {
      const el = hud.querySelector(`[data-hud="${key}"]`);
      if (!el) return;
      if (el.textContent !== text) el.textContent = text;
      if (tone) {
        el.className = "cadence-hud-v is-" + tone;
      } else if (el.className !== "cadence-hud-v") {
        el.className = "cadence-hud-v";
      }
    }
    function updateDebugHud() {
      if (!debugHudEnabled || !isWatchLocation()) return;
      const hud = ensureDebugHudDom();
      if (!hud) return;
      const b = latestBridgeDebugSnapshot;
      const ch = currentChannel;
      const todayKey = getLocalDateKey();
      const byDay = state.savedTimeByDay && typeof state.savedTimeByDay === "object" ? state.savedTimeByDay : {};
      const todaySec = Math.max(0, Math.floor(Number(byDay[todayKey]) || 0));
      const totalSec = Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0));
      if (!b) {
        setHudField(hud, "videoMode", (ch && ch.videoId || "\u2014") + " \xB7 waiting bridge...");
        setHudField(hud, "totals", formatCompactDuration(todaySec) + " / " + formatCompactDuration(totalSec));
        return;
      }
      const playState = b.paused ? "PAUSED" : b.seeking ? "SEEK" : b.ended ? "ENDED" : "PLAY";
      const modeTone = b.mode === "AD" ? "warn" : b.mode.startsWith("LIVE") || b.mode === "PREMIERE" ? "alert" : "ok";
      setHudField(hud, "videoMode", `${b.videoId || "\u2014"} \xB7 ${b.mode} (${playState})`, modeTone);
      const mRate = typeof b.mediaRate === "number" ? b.mediaRate.toFixed(2) + "x" : "\u2014";
      const pRate = typeof b.playerRate === "number" ? b.playerRate.toFixed(2) + "x" : "\u2014";
      const tRate = typeof b.targetSpeed === "number" ? b.targetSpeed.toFixed(2) + "x" : "\u2014";
      setHudField(hud, "speeds", `${mRate} / ${pRate} / ${tRate}`);
      const headText = b.curStreamSec !== null && b.curStreamSec !== b.curMediaSec ? `${formatHudSec(b.curMediaSec, 1)} (str ${formatHudSec(b.curStreamSec, 1)})` : formatHudSec(b.curMediaSec, 2);
      const durText = b.durationSec !== null ? formatHudSec(b.durationSec, 1) : String(b.mediaDurRaw ?? "\u2014");
      setHudField(hud, "playhead", `${headText} / ${durText}`);
      const bufText = b.bufferedAheadSec !== null ? formatHudSec(b.bufferedAheadSec, 2) : "\u2014";
      setHudField(
        hud,
        "buffer",
        `${bufText} \xB7 rdy=${b.readyState ?? "\u2014"} \xB7 ${playState}`,
        b.bufferedAheadSec !== null && b.bufferedAheadSec < 1 && !b.paused ? "warn" : ""
      );
      const sv = b.saved || {};
      setHudField(hud, "banked", `${formatHudSec(sv.bankedSec, 2)} / ${formatHudSec(sv.unflushedSec, 2)}`);
      setHudField(hud, "projected", `${formatHudSec(sv.projectedSec, 2)} / ${formatHudSec(sv.rawTotalSec, 2)}`);
      const barSavedLabel = remainingState.savedTimeModel && remainingState.savedTimeModel.text || sv.modelMode || "\u2014";
      setHudField(
        hud,
        "displayed",
        `${typeof sv.displayedSec === "number" ? sv.displayedSec + "s" : "\u2014"} \xB7 db=${sv.deadbandHold ? "HOLD" : "off"} (${barSavedLabel})`,
        sv.deadbandHold ? "warn" : ""
      );
      setHudField(hud, "totals", `${formatCompactDuration(todaySec)} / ${formatCompactDuration(totalSec)}`);
      const tk = b.tick || {};
      const tickTone = tk.status === "OK" ? "ok" : tk.status === "CAPPED" || tk.status === "STALL" || tk.status === "THROTTLE" || tk.status === "JUMP_SKIP" ? "warn" : "dim";
      setHudField(
        hud,
        "tickStatus",
        `[${tk.status || "\u2014"}] @ ${typeof tk.effectiveRate === "number" ? tk.effectiveRate.toFixed(2) + "x" : "\u2014"}`,
        tickTone
      );
      setHudField(hud, "tickDt", `${formatHudSec(tk.dtWallSec, 3)} / ${formatHudSec(tk.dtVideoSec, 3)}`);
      setHudField(
        hud,
        "tickCap",
        `${formatHudSec(tk.cappedDtVideoSec, 3)} / +${typeof tk.deltaSec === "number" ? tk.deltaSec.toFixed(3) + "s" : "\u2014"}`
      );
      const lv = b.live || {};
      setHudField(
        hud,
        "liveFlags",
        `isLive=${formatHudFlag(lv.vdIsLive)} now=${formatHudFlag(lv.isLiveNow)} prem=${formatHudFlag(lv.isPremiere)} dvr=${formatHudFlag(lv.dvrSupported)}`
      );
      setHudField(
        hud,
        "liveHead",
        `atHead=${formatHudFlag(lv.isAtLiveHead)} bdg=${formatHudFlag(lv.badgeAtHead)} ps=${formatHudFlag(lv.psIsAtHead)}`
      );
      setHudField(
        hud,
        "liveLag",
        `dvr=${formatHudSec(lv.verifiedLagSec, 1)} ps=${formatHudSec(lv.cleanPsLag, 1)} ui=${formatHudSec(lv.uiNegSec, 0)}`
      );
      setHudField(
        hud,
        "liveEnd",
        `heldEnd=${b.heldAtEnd ? "YES" : "no"} \xB7 mseCap=${lv.psHasMseCeiling ? "YES" : "no"} \xB7 pin=${lv.pinnedCeiling ? "YES" : "no"}`,
        b.heldAtEnd ? "alert" : ""
      );
      const sc = b.scheduler || {};
      const tierTone = sc.tier === "WATCH_ACTIVE" ? "ok" : sc.tier === "WATCH_PAUSED" || sc.tier === "WATCH_AD" || sc.tier === "HIDDEN_PLAYING" ? "warn" : "dim";
      setHudField(
        hud,
        "schedTier",
        `${sc.tier || "\u2014"} \xB7 ${typeof sc.cadenceMs === "number" ? sc.cadenceMs + "ms" : "\u2014"}`,
        tierTone
      );
      setHudField(
        hud,
        "schedTicks",
        `#${typeof sc.tickCount === "number" ? sc.tickCount : "\u2014"} \xB7 ${sc.lastWakeReason || "\u2014"}`
      );
      setHudField(
        hud,
        "schedShorts",
        `${sc.shortsObserverRuns ?? "\u2014"} / ${sc.shortsFallbackRuns ?? "\u2014"} / ${sc.shortsSyncCount ?? "\u2014"}`
      );
      setHudField(hud, "schedRaf", `${resizeCoalescedFrames} frames`);
      setHudField(
        hud,
        "domBar",
        `${domStats.barBuilt} / ${domStats.barPatched} / ${domStats.barSkipped}`
      );
      setHudField(
        hud,
        "domBanner",
        `${domStats.bannerBuilt} / ${domStats.bannerPatched} / ${domStats.bannerSkipped}`
      );
    }
    function setDebugHudEnabled(nextEnabled) {
      debugHudEnabled = Boolean(nextEnabled);
      try {
        if (debugHudEnabled) {
          sessionStorage.setItem("cadence_debug_hud", "1");
        } else {
          sessionStorage.removeItem("cadence_debug_hud");
        }
      } catch (_) {
      }
      postToBridge("COMMAND", { action: "SET_DEBUG_HUD", enabled: debugHudEnabled });
      if (debugHudEnabled) {
        ensureDebugHudDom();
        updateDebugHud();
      } else {
        removeDebugHud(false);
      }
    }
    function toggleDebugHud() {
      setDebugHudEnabled(!debugHudEnabled);
    }
    function teardownInstance() {
      if (isDestroyed) return;
      isDestroyed = true;
      clearTimeout(toastTimeout);
      if (bannerCopyFadeTimer !== null) {
        clearTimeout(bannerCopyFadeTimer);
        bannerCopyFadeTimer = null;
      }
      bannerCopyFadeToken += 1;
      hideBarToast(true);
      removeDebugHud(false);
      clearBarMountRetry();
      disconnectBarResizeObserver();
      disconnectStoppedBannerResizeObserver();
      try {
        lifecycleController.abort();
      } catch (_) {
      }
    }
    window.__CADENCE_ACTIVE_RUNTIME_ID__ = runtimeId;
    window.__CADENCE_CONTENT_TEARDOWN__ = teardownInstance;
    function safeSendMessage(payload) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      try {
        const maybePromise = chrome.runtime.sendMessage(payload);
        if (maybePromise && typeof maybePromise.catch === "function") {
          maybePromise.catch(() => {
          });
        }
      } catch (_) {
        teardownInstance();
      }
    }
    async function safeStorageGet(keys) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return null;
      }
      try {
        return await chrome.storage.local.get(keys);
      } catch (_) {
        teardownInstance();
        return null;
      }
    }
    async function safeStorageSet(items) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return false;
      }
      try {
        await chrome.storage.local.set(items);
        return true;
      } catch (_) {
        teardownInstance();
        return false;
      }
    }
    function buildDurationSizerText(text) {
      if (!text) return "";
      return String(text).replace(/@\s*[\d.]+×$/, "@ 8.88\xD7").replace(/\b\d([sm])\b/g, "88$1").replace(/\d/g, "8");
    }
    function formatCompactDuration(rawSec) {
      const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
      if (safeSec < 60) {
        return `${safeSec}s`;
      }
      const totalMins = Math.max(1, Math.round(safeSec / 60));
      if (totalMins < 60) {
        return `${totalMins}m`;
      }
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    }
    function getLocalDateKey(date = /* @__PURE__ */ new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    function computeGlobalBarSavedModel() {
      const mode = state.settings && state.settings.barTimeSavedDisplay || "daily";
      if (mode === "off") {
        return { visible: false, text: "", title: "" };
      }
      if (mode === "total") {
        const totalSec = Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0));
        return {
          visible: true,
          text: `Saved ${formatCompactDuration(totalSec)}`,
          title: "Lifetime time saved \u2014 Click to open analytics"
        };
      }
      const todayKey = getLocalDateKey();
      const byDay = state.savedTimeByDay && typeof state.savedTimeByDay === "object" ? state.savedTimeByDay : {};
      const todaySec = Math.max(0, Math.floor(Number(byDay[todayKey]) || 0));
      return {
        visible: true,
        text: `Saved ${formatCompactDuration(todaySec)} today`,
        title: "Daily time saved today \u2014 Click to open analytics"
      };
    }
    function formatSteppedLiveDvrSaved(rawSec) {
      const safeSec = Math.max(0, Number(rawSec) || 0);
      if (safeSec < 3) {
        return "";
      }
      if (safeSec < 5) {
        return "3s";
      }
      if (safeSec < 60) {
        return `${Math.floor(safeSec / 5) * 5}s`;
      }
      const mins = Math.floor(safeSec / 60);
      if (mins < 60) {
        return `${mins}m`;
      }
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
    }
    function formatExactMinutesSeconds(rawSec) {
      const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
      if (safeSec < 60) {
        return `${safeSec}s`;
      }
      const mins = Math.floor(safeSec / 60);
      const secs = safeSec % 60;
      if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
      }
      return secs > 0 ? `${mins}m ${String(secs).padStart(2, "0")}s` : `${mins}m`;
    }
    function formatRemainingReadout(rawRemainingSec, speed) {
      if (typeof rawRemainingSec !== "number" || !Number.isFinite(rawRemainingSec) || rawRemainingSec < 0) {
        return "";
      }
      const safeRate = Math.max(0.25, Number(speed) || 1);
      const totalSec = Math.max(0, Math.round(rawRemainingSec / safeRate));
      return `${formatCompactDuration(totalSec)} left`;
    }
    function isWatchLocation() {
      return location.pathname.startsWith("/watch");
    }
    function maybeRedirectShortsInContent() {
      if (!state.settings || state.settings.enabled === false || state.settings.convertShortsToWatch === false) {
        return false;
      }
      const m = location.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,})/);
      if (!m || !m[1]) return false;
      try {
        const storageKey = "cadence_shorts_origin_ids_v1";
        const existingRaw = sessionStorage.getItem(storageKey);
        const parsed = existingRaw ? JSON.parse(existingRaw) : [];
        const nextList = Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string" && id) : [];
        if (!nextList.includes(m[1])) {
          nextList.push(m[1]);
        }
        sessionStorage.setItem(storageKey, JSON.stringify(nextList.slice(-120)));
      } catch (_) {
      }
      const params = new URLSearchParams(location.search);
      params.set("v", m[1]);
      params.delete("feature");
      location.replace("/watch?" + params.toString() + (location.hash || ""));
      return true;
    }
    function postToBridge(type, payload) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      window.postMessage(
        {
          source: "CADENCE_ISOLATED_CONTENT",
          type,
          payload
        },
        "*"
      );
    }
    window.__CADENCE_CONTENT_PING__ = () => {
      if (!isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (maybeRedirectShortsInContent()) return;
      postToBridge("COMMAND", { action: "FORCE_DETECT" });
    };
    function extractDomChannelFallback() {
      if (!isWatchLocation()) {
        return null;
      }
      const urlVideoId = new URLSearchParams(location.search).get("v") || "";
      const flexy = document.querySelector("ytd-watch-flexy");
      const flexyVideoId = flexy ? flexy.getAttribute("video-id") || "" : "";
      if (urlVideoId && flexyVideoId && flexyVideoId !== urlVideoId) {
        return null;
      }
      const videoId = urlVideoId || flexyVideoId;
      const ownerLink = document.querySelector("ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]") || document.querySelector("ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]") || document.querySelector("ytd-watch-metadata #owner ytd-channel-name a[href]");
      let channelName = "";
      let handle = "";
      let channelId = "";
      if (ownerLink) {
        const href = ownerLink.getAttribute("href") || "";
        const handleMatch = href.match(/\/(@[^/?#]+)/);
        if (handleMatch) handle = handleMatch[1].toLowerCase();
        const chMatch = href.match(/\/channel\/(UC[^/?#]+)/);
        if (chMatch) channelId = chMatch[1];
        channelName = (ownerLink.textContent || "").trim();
      }
      if (!channelId && flexy) {
        const metaCh = flexy.querySelector('meta[itemprop="channelId"]');
        if (metaCh) channelId = metaCh.getAttribute("content") || "";
      }
      if (!channelName && flexy) {
        const authorMeta = flexy.querySelector('span[itemprop="author"] link[itemprop="name"]');
        if (authorMeta) channelName = authorMeta.getAttribute("content") || "";
      }
      if (!videoId || !channelName && !handle && !channelId) {
        return null;
      }
      return {
        videoId,
        channelId,
        channelName: channelName || handle,
        handle,
        isAd: false,
        hasPlaylist: new URLSearchParams(location.search).has("list")
      };
    }
    function findMatchingRule(meta) {
      return findMatchingRuleInList(state.rules, meta);
    }
    function resolveSpeedForRule(rule) {
      return resolveSpeedFromRule(rule, state.presets, state.settings.defaultSpeed);
    }
    function getBaselineSpeedForChannel(meta) {
      if (!state.settings.enabled || !state.settings.perChannelSpeedEnabled) {
        return 1;
      }
      const rule = findMatchingRule(meta);
      return resolveSpeedForRule(rule);
    }
    function hasActiveSessionOverride(videoId) {
      return Boolean(
        videoId && sessionOverride.videoId === videoId && typeof sessionOverride.speed === "number"
      );
    }
    function getWatchPlayerElement() {
      return document.querySelector("ytd-watch-flexy #movie_player") || document.querySelector("#ytd-player #movie_player") || document.getElementById("movie_player");
    }
    function isCurrentAdActive() {
      if (!isWatchLocation()) return false;
      if (remainingState.isAd || currentChannel && currentChannel.isAd) return true;
      const player = getWatchPlayerElement();
      return Boolean(
        player && player.classList && (player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting"))
      );
    }
    function isLiveStreamForChannel(meta) {
      if (isCurrentAdActive()) return false;
      if (remainingState.isLive) {
        if (!meta || !meta.videoId || !remainingState.videoId || meta.videoId === remainingState.videoId) {
          return true;
        }
      }
      if (meta && meta.isLive) return true;
      return isAnyLiveStreamActive();
    }
    function getActiveBaselineSpeedForChannel(meta) {
      if (isLiveStreamForChannel(meta)) {
        return 1;
      }
      return getBaselineSpeedForChannel(meta);
    }
    function clearSessionOverrideIfMatchesBaseline(meta) {
      if (!meta || meta.isAd || isCurrentAdActive() || !hasActiveSessionOverride(meta.videoId)) {
        return false;
      }
      const baseline = getActiveBaselineSpeedForChannel(meta);
      if (Math.abs(sessionOverride.speed - baseline) < 0.015) {
        sessionOverride = { videoId: null, speed: null };
        return true;
      }
      return false;
    }
    function isDomLiveHeadFallback() {
      if (!isWatchLocation()) return false;
      const player = getWatchPlayerElement();
      if (!player || !player.classList) {
        return false;
      }
      if (player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting")) {
        return false;
      }
      if (!player.classList.contains("ytp-live") && !player.classList.contains("ytp-live-mode") && !player.querySelector(".ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live")) {
        return false;
      }
      const video = player.querySelector("video.html5-main-video") || document.querySelector("ytd-watch-flexy video.html5-main-video");
      if (video && video.paused) return false;
      const curTimeEl = player.querySelector(".ytp-time-display .ytp-time-current");
      if (curTimeEl) {
        const rawTxt = (curTimeEl.textContent || "").trim();
        if (/^[-−]\s*\d+:\d{2}/.test(rawTxt)) {
          return false;
        }
      }
      const badge = player.querySelector(".ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge");
      if (badge instanceof HTMLElement && !badge.hasAttribute("hidden") && badge.offsetParent !== null) {
        return Boolean(
          badge.classList.contains("ytp-live-badge-is-livehead") || badge.classList.contains("ytp-livehead") || badge.disabled === true || badge.hasAttribute("disabled") || badge.getAttribute("aria-disabled") === "true"
        );
      }
      return false;
    }
    function isLiveAtHeadForChannel(meta) {
      if (remainingState.isLive) {
        if (!remainingState.isAtLiveHead) return false;
        if (meta && meta.videoId && remainingState.videoId && meta.videoId !== remainingState.videoId) {
          return false;
        }
        return true;
      }
      if (remainingState.hidden || isAnyLiveStreamActive()) {
        return isDomLiveHeadFallback();
      }
      return false;
    }
    function isAnyLiveStreamActive() {
      if (remainingState.isLive) return true;
      const player = getWatchPlayerElement();
      if (!player) return false;
      if (player.classList && (player.classList.contains("ytp-live") || player.classList.contains("ytp-live-mode"))) {
        return true;
      }
      const liveTime = player.querySelector(
        ".ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live"
      );
      if (liveTime) return true;
      const liveBadge = player.querySelector(".ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge");
      if (liveBadge instanceof HTMLElement && !liveBadge.hasAttribute("hidden") && liveBadge.offsetParent !== null) {
        return true;
      }
      const video = player.querySelector("video.html5-main-video");
      if (video && video.duration === Infinity) return true;
      return false;
    }
    function getConfiguredSpeedForChannel(meta) {
      if (!state.settings.enabled) return 1;
      clearSessionOverrideIfMatchesBaseline(meta);
      if (meta && hasActiveSessionOverride(meta.videoId)) {
        return sessionOverride.speed;
      }
      return getActiveBaselineSpeedForChannel(meta);
    }
    function getEffectiveSpeedForChannel(meta) {
      if (!state.settings.enabled) return 1;
      clearSessionOverrideIfMatchesBaseline(meta);
      const hasSession = Boolean(meta && hasActiveSessionOverride(meta.videoId));
      const configured = hasSession ? sessionOverride.speed : getActiveBaselineSpeedForChannel(meta);
      return computeClampedEffectiveSpeed({
        enabled: state.settings.enabled,
        configuredSpeed: configured,
        isLiveAtHead: isLiveAtHeadForChannel(meta),
        isLive: Boolean(remainingState.isLive),
        isDvrSupported: remainingState.isDvrSupported,
        hasSessionOverride: hasSession,
        isNonDvrClampedForVideo: Boolean(meta && nonDvrClampedVideoId === meta.videoId)
      });
    }
    function computeDurationSlotModel() {
      if (!currentChannel || isCurrentAdActive() || remainingState.hidden) {
        return { visible: false, mode: "hidden", text: "", title: "", clickable: false };
      }
      if (remainingState.videoId && currentChannel.videoId && remainingState.videoId !== currentChannel.videoId) {
        return { visible: false, mode: "hidden", text: "", title: "", clickable: false };
      }
      if (remainingState.isLive) {
        const effectiveSpeed2 = getEffectiveSpeedForChannel(currentChannel);
        const liveRate = state.settings.enabled ? effectiveSpeed2 : typeof remainingState.playbackRate === "number" && remainingState.playbackRate > 0 ? remainingState.playbackRate : 1;
        if (remainingState.isDvrSupported === false && liveRate < 0.99) {
          return {
            visible: true,
            mode: "live-nodvr-slow",
            text: "Rewind unavailable on this live stream",
            title: "Rewind disabled by stream \u2014 slowed playback resets to 1.0\xD7 on catch-up (click to sync now)",
            clickable: true
          };
        }
        if (remainingState.isAtLiveHead) {
          return {
            visible: true,
            mode: "live-head",
            text: "Live",
            title: remainingState.isDvrSupported === false ? "Live stream \u2014 rewind disabled by creator" : "Live stream \u2014 synced at live edge",
            clickable: false
          };
        }
        const lagSec = Math.max(1, Number(remainingState.dvrLagSec) || 0);
        const lagLabel = formatCompactDuration(lagSec);
        if (!remainingState.isPaused && liveRate > 1.02) {
          const catchUpSec = Math.max(1, Math.round(lagSec / (liveRate - 1)));
          const catchUpLabel = formatCompactDuration(catchUpSec);
          return {
            visible: true,
            mode: "live-catchup",
            text: `\u2212${lagLabel} \xB7 Live in ${catchUpLabel}`,
            title: `Catching up at ${formatDisplaySpeed(liveRate)}\xD7 \u2014 Click to jump to live edge`,
            clickable: true
          };
        }
        return {
          visible: true,
          mode: "live-behind",
          text: `${lagLabel} behind Live`,
          title: "Behind live \u2014 speed up (> 1.0\xD7) to catch up, or click to jump to live edge",
          clickable: true
        };
      }
      if (typeof remainingState.rawRemainingSec !== "number") {
        return { visible: false, mode: "hidden", text: "", title: "", clickable: false };
      }
      const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
      const vodText = formatRemainingReadout(remainingState.rawRemainingSec, effectiveSpeed);
      if (!vodText) {
        return { visible: false, mode: "hidden", text: "", title: "", clickable: false };
      }
      return {
        visible: true,
        mode: "vod",
        text: vodText,
        title: "Estimated time remaining at active speed",
        clickable: false
      };
    }
    function computeSavedTimeModel() {
      if (!currentChannel || isCurrentAdActive() || remainingState.hidden) {
        return { visible: false, tone: "neutral", text: "", title: "" };
      }
      if (remainingState.videoId && currentChannel.videoId && remainingState.videoId !== currentChannel.videoId) {
        return { visible: false, tone: "neutral", text: "", title: "" };
      }
      if (remainingState.isLive || isAnyLiveStreamActive()) {
        if (remainingState.isDvrSupported === false) {
          return { visible: false, tone: "neutral", text: "", title: "" };
        }
        if (remainingState.savedTimeModel && remainingState.savedTimeModel.visible !== void 0) {
          return remainingState.savedTimeModel;
        }
        const banked2 = Math.max(0, Number(remainingState.bankedSavedSec) || 0);
        const durLabel = formatSteppedLiveDvrSaved(banked2);
        if (!durLabel) {
          return { visible: false, tone: "neutral", text: "", title: "" };
        }
        return {
          visible: true,
          tone: "saved",
          text: `Saved ${durLabel} (DVR)`,
          title: "Time saved catching up in Live DVR"
        };
      }
      const effectiveSpeed = Math.max(0.25, getEffectiveSpeedForChannel(currentChannel) || 1);
      if (remainingState.savedTimeModel && remainingState.savedTimeModel.visible !== void 0 && (remainingState.playbackRate === null || Math.abs(remainingState.playbackRate - effectiveSpeed) < 0.02)) {
        return remainingState.savedTimeModel;
      }
      const durationSec = typeof remainingState.rawDurationSec === "number" && Number.isFinite(remainingState.rawDurationSec) && remainingState.rawDurationSec > 0 ? remainingState.rawDurationSec : null;
      if (durationSec === null || durationSec < 5) {
        return remainingState.savedTimeModel || { visible: false, tone: "neutral", text: "", title: "" };
      }
      if (effectiveSpeed < 0.99) {
        const realTotalSec = Math.round(durationSec / effectiveSpeed);
        const diffSec = realTotalSec - durationSec;
        return {
          visible: true,
          tone: "slower",
          text: `+${formatExactMinutesSeconds(diffSec)}`,
          title: `Adds ${formatExactMinutesSeconds(diffSec)} to total duration at ${formatDisplaySpeed(effectiveSpeed)}\xD7`
        };
      }
      const banked = Math.max(0, Number(remainingState.bankedSavedSec) || 0);
      const rawRem = typeof remainingState.rawRemainingSec === "number" && Number.isFinite(remainingState.rawRemainingSec) ? remainingState.rawRemainingSec : durationSec;
      const remainingProjectedFloat = effectiveSpeed > 1.005 ? rawRem * (effectiveSpeed - 1) / effectiveSpeed : 0;
      const totalSaved = Math.round(banked + remainingProjectedFloat);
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
        text: `Saves ${formatExactMinutesSeconds(totalSaved)}`,
        title: "Estimated wall-clock time saved on this video"
      };
    }
    function syncCompactBarLayout(bar) {
      if (!bar || !bar.classList.contains("is-collapsed")) return;
      const compactRow = bar.querySelector(".cadence-row-compact");
      const compactLeft = bar.querySelector(".cadence-compact-left");
      const brandBtn = bar.querySelector(".cadence-brand-btn");
      const savedEl = bar.querySelector(".cadence-saved-time");
      const adNoteEl = bar.querySelector(".cadence-ad-paused-note");
      if (!compactRow || !brandBtn) return;
      const availableWidth = compactRow.clientWidth;
      if (availableWidth <= 0) return;
      const hasSavedVisible = Boolean(savedEl && savedEl.style.display !== "none");
      let chosenTier = 4;
      const applyTierClasses = (tier) => {
        bar.classList.toggle("is-compact-saved-hidden", tier >= 1);
        bar.classList.toggle("is-compact-abbreviated", tier >= 2);
        brandBtn.classList.toggle("is-tagline-collapsed", tier >= 3);
        compactRow.classList.toggle("is-stop-compact", tier >= 4);
        bar.classList.toggle("is-compact-emblem-only", tier >= 4);
      };
      for (let tier = 0; tier <= 4; tier++) {
        if (tier === 1 && !hasSavedVisible) continue;
        applyTierClasses(tier);
        const leftOverflow = Boolean(
          compactLeft && compactLeft.scrollWidth > compactLeft.clientWidth + 1
        );
        const adNoteVisible = Boolean(adNoteEl && adNoteEl.style.display !== "none");
        const adOverflow = Boolean(
          adNoteVisible && adNoteEl.scrollWidth > adNoteEl.clientWidth + 1
        );
        const rowOverflow = compactRow.scrollWidth > availableWidth + 1;
        if (!leftOverflow && !adOverflow && !rowOverflow) {
          chosenTier = tier;
          break;
        }
      }
      applyTierClasses(chosenTier);
    }
    function syncExpandedBarLayoutsBatched(bar) {
      if (!bar || bar.classList.contains("is-collapsed")) return;
      const rowTop = bar.querySelector(".cadence-row-top");
      const leftTopEl = bar.querySelector(".cadence-row-top-left");
      const brandBtn = bar.querySelector(".cadence-brand-btn");
      const collapseBtn = bar.querySelector(".cadence-collapse-btn");
      const brandSizerEl = bar.querySelector(".cadence-brand-sizer");
      const rowMid = bar.querySelector(".cadence-row-mid");
      const btnsEl = bar.querySelector(".cadence-bar-buttons");
      const seekGroup = bar.querySelector(".cadence-seek-group");
      const stopSizer = bar.querySelector(".cadence-manual-stop-sizer");
      const rowBot = bar.querySelector(".cadence-row-bot");
      const fineGroup = bar.querySelector(".cadence-fine-group");
      const ruleSlot = bar.querySelector(".cadence-rule-slot");
      const globalWrap = bar.querySelector(".cadence-bar-global-saved-wrap");
      const globalSizer = bar.querySelector(".cadence-global-saved-sizer");
      const globalSavedModel = computeGlobalBarSavedModel();
      let nextBrandCollapsed = null;
      if (rowTop && leftTopEl && brandBtn) {
        const availableWidth = rowTop.clientWidth;
        if (availableWidth > 0) {
          const leftWidth = Math.ceil(leftTopEl.getBoundingClientRect().width);
          const fullBrandWidth = Math.ceil(
            brandSizerEl && brandSizerEl.getBoundingClientRect().width || 206
          );
          const collapseWidth = collapseBtn ? Math.ceil(collapseBtn.getBoundingClientRect().width) + 6 : 28;
          nextBrandCollapsed = leftWidth + fullBrandWidth + collapseWidth + 16 > availableWidth;
        }
      }
      let nextStopCompact = null;
      if (rowMid && btnsEl && seekGroup) {
        const availableWidth = rowMid.clientWidth;
        if (availableWidth > 0) {
          const btnsWidth = Math.ceil(btnsEl.getBoundingClientRect().width);
          const isCurrentlyCompact = rowMid.classList.contains("is-stop-compact");
          const curSeekWidth = Math.ceil(seekGroup.getBoundingClientRect().width);
          const extraLabelWidth = Math.ceil(
            stopSizer && stopSizer.getBoundingClientRect().width || 30
          );
          const fullSeekWidth = isCurrentlyCompact ? curSeekWidth + extraLabelWidth : curSeekWidth;
          nextStopCompact = btnsWidth + fullSeekWidth + 10 > availableWidth;
        }
      }
      let nextGlobalSavedHidden = null;
      if (rowBot && fineGroup && ruleSlot) {
        if (!globalSavedModel.visible || !globalWrap) {
          nextGlobalSavedHidden = false;
        } else {
          const availableWidth = rowBot.clientWidth;
          if (availableWidth > 0) {
            const leftWidth = Math.ceil(fineGroup.getBoundingClientRect().width);
            const ruleWidth = Math.ceil(ruleSlot.getBoundingClientRect().width);
            const sizerWidth = Math.ceil(
              globalSizer && globalSizer.getBoundingClientRect().width || 110
            );
            nextGlobalSavedHidden = leftWidth + ruleWidth + sizerWidth + 24 > availableWidth;
          }
        }
      }
      if (nextBrandCollapsed !== null && brandBtn) {
        brandBtn.classList.toggle("is-tagline-collapsed", nextBrandCollapsed);
      }
      if (nextStopCompact !== null && rowMid) {
        rowMid.classList.toggle("is-stop-compact", nextStopCompact);
      }
      if (nextGlobalSavedHidden !== null && rowBot) {
        rowBot.classList.toggle("is-global-saved-hidden", nextGlobalSavedHidden);
      }
    }
    function scheduleBarLayoutSync(bar, countFrame = false) {
      if (!bar || barResizeRafId !== null || isDestroyed) return;
      barResizeRafId = requestAnimationFrame(() => {
        barResizeRafId = null;
        if (isDestroyed || !bar.isConnected) return;
        if (countFrame) {
          resizeCoalescedFrames += 1;
        }
        if (bar.classList.contains("is-collapsed")) {
          syncCompactBarLayout(bar);
          return;
        }
        syncExpandedBarLayoutsBatched(bar);
      });
    }
    function ensureBarResizeObserver(bar) {
      disconnectBarResizeObserver();
      if (!bar || typeof ResizeObserver === "undefined") return;
      const isCollapsed = bar.classList.contains("is-collapsed");
      barResizeObserver = new ResizeObserver(() => {
        scheduleBarLayoutSync(bar, true);
      });
      barResizeObserver.observe(bar);
      if (isCollapsed) {
        const compactRow = bar.querySelector(".cadence-row-compact");
        const compactLeft = bar.querySelector(".cadence-compact-left");
        const compactControls = bar.querySelector(".cadence-compact-controls");
        if (compactRow) barResizeObserver.observe(compactRow);
        if (compactLeft) barResizeObserver.observe(compactLeft);
        if (compactControls) barResizeObserver.observe(compactControls);
        return;
      }
      const rowTop = bar.querySelector(".cadence-row-top");
      const leftEl = bar.querySelector(".cadence-row-top-left");
      const rowMid = bar.querySelector(".cadence-row-mid");
      const btnsEl = bar.querySelector(".cadence-bar-buttons");
      const seekGroup = bar.querySelector(".cadence-seek-group");
      const rowBot = bar.querySelector(".cadence-row-bot");
      const fineGroup = bar.querySelector(".cadence-fine-group");
      const ruleSlot = bar.querySelector(".cadence-rule-slot");
      if (rowTop) barResizeObserver.observe(rowTop);
      if (leftEl) barResizeObserver.observe(leftEl);
      if (rowMid) barResizeObserver.observe(rowMid);
      if (btnsEl) barResizeObserver.observe(btnsEl);
      if (seekGroup) barResizeObserver.observe(seekGroup);
      if (rowBot) barResizeObserver.observe(rowBot);
      if (fineGroup) barResizeObserver.observe(fineGroup);
      if (ruleSlot) barResizeObserver.observe(ruleSlot);
    }
    function applyDurationModelToBar(bar, model) {
      if (!bar) return;
      const wrapEl = bar.querySelector(".cadence-remaining-wrap");
      const slotBtn = bar.querySelector(".cadence-remaining-slot");
      const dotEl = bar.querySelector(".cadence-live-dot");
      const warnIconEl = bar.querySelector(".cadence-remaining-warn-icon");
      const sizerEl = bar.querySelector(".cadence-remaining-sizer");
      const timeEl = bar.querySelector(".cadence-remaining-time");
      if (!wrapEl || !slotBtn || !dotEl || !timeEl) return;
      if (!model.visible || !model.text) {
        if (wrapEl.style.display !== "none") {
          wrapEl.style.display = "none";
        }
        return;
      }
      if (wrapEl.style.display !== "inline-flex") {
        wrapEl.style.display = "inline-flex";
      }
      const nextSizer = model.mode === "live-nodvr-slow" ? model.text : buildDurationSizerText(model.text);
      if (sizerEl && sizerEl.textContent !== nextSizer) {
        sizerEl.textContent = nextSizer;
      }
      if (timeEl.textContent !== model.text) {
        timeEl.textContent = model.text;
      }
      const prevSlotMode = slotBtn.getAttribute("data-slot-mode") || "";
      slotBtn.setAttribute("data-slot-mode", model.mode || "");
      const nextTitle = model.title || "";
      if (slotBtn.title !== nextTitle) {
        const isHoveredSameMode = prevSlotMode === model.mode && typeof slotBtn.matches === "function" && slotBtn.matches(":hover");
        if (isHoveredSameMode) {
          slotBtn.setAttribute("data-pending-title", nextTitle);
        } else {
          slotBtn.removeAttribute("data-pending-title");
          slotBtn.title = nextTitle;
        }
      } else {
        slotBtn.removeAttribute("data-pending-title");
      }
      const shouldDisable = !model.clickable;
      if (slotBtn.disabled !== shouldDisable) {
        slotBtn.disabled = shouldDisable;
      }
      slotBtn.classList.toggle("is-clickable", Boolean(model.clickable));
      slotBtn.classList.toggle("is-live-head", model.mode === "live-head");
      slotBtn.classList.toggle("is-nodvr-warning", model.mode === "live-nodvr-slow");
      if (warnIconEl) {
        const wantWarnIcon = model.mode === "live-nodvr-slow";
        const expectedDisplay = wantWarnIcon ? "inline-flex" : "none";
        if (warnIconEl.style.display !== expectedDisplay) {
          warnIconEl.style.display = expectedDisplay;
        }
      }
      if (model.mode === "live-head") {
        if (dotEl.style.display !== "inline-block") dotEl.style.display = "inline-block";
        if (dotEl.className !== "cadence-live-dot is-head") {
          dotEl.className = "cadence-live-dot is-head";
        }
      } else if (model.mode === "live-catchup" || model.mode === "live-behind") {
        if (dotEl.style.display !== "inline-block") dotEl.style.display = "inline-block";
        if (dotEl.className !== "cadence-live-dot is-behind") {
          dotEl.className = "cadence-live-dot is-behind";
        }
      } else {
        if (dotEl.style.display !== "none") dotEl.style.display = "none";
        if (dotEl.className !== "cadence-live-dot") {
          dotEl.className = "cadence-live-dot";
        }
      }
    }
    function applySavedTimeModelToBar(bar, savedModel) {
      if (!bar) return;
      const savedEl = bar.querySelector(".cadence-saved-time");
      const compactSavedWrap = bar.querySelector(".cadence-compact-saved-wrap");
      const row3SavedWrap = bar.querySelector(".cadence-row3-saved-wrap");
      if (!savedEl) return;
      if (!savedModel || !savedModel.visible || !savedModel.text) {
        if (savedEl.style.display !== "none") {
          savedEl.style.display = "none";
        }
        if (compactSavedWrap && compactSavedWrap.style.display !== "none") {
          compactSavedWrap.style.display = "none";
        }
        if (row3SavedWrap && row3SavedWrap.style.display !== "none") {
          row3SavedWrap.style.display = "none";
        }
        return;
      }
      if (compactSavedWrap && compactSavedWrap.style.display !== "inline-flex") {
        compactSavedWrap.style.display = "inline-flex";
      }
      if (row3SavedWrap && row3SavedWrap.style.display !== "inline-flex") {
        row3SavedWrap.style.display = "inline-flex";
      }
      if (savedEl.style.display !== "inline-block") {
        savedEl.style.display = "inline-block";
      }
      if (savedEl.textContent !== savedModel.text) {
        savedEl.textContent = savedModel.text;
      }
      const nextTitle = savedModel.title || "";
      if (savedEl.title !== nextTitle) {
        savedEl.title = nextTitle;
      }
      savedEl.classList.toggle("is-saved", savedModel.tone === "saved");
      savedEl.classList.toggle("is-slower", savedModel.tone === "slower");
    }
    function applyGlobalSavedTimeToBar(bar) {
      if (!bar) return;
      const globalWrap = bar.querySelector(".cadence-bar-global-saved-wrap");
      const globalEl = bar.querySelector(".cadence-bar-global-saved");
      const globalSizer = bar.querySelector(".cadence-global-saved-sizer");
      if (!globalWrap || !globalEl) return;
      const model = computeGlobalBarSavedModel();
      if (!model.visible || !model.text) {
        if (globalWrap.style.display !== "none") {
          globalWrap.style.display = "none";
        }
        scheduleBarLayoutSync(bar);
        return;
      }
      if (globalWrap.style.display !== "inline-flex") {
        globalWrap.style.display = "inline-flex";
      }
      if (globalEl.textContent !== model.text) {
        globalEl.textContent = model.text;
      }
      if (globalSizer && globalSizer.textContent !== model.text) {
        globalSizer.textContent = model.text;
      }
      if (globalEl.title !== (model.title || "")) {
        globalEl.title = model.title || "";
      }
      scheduleBarLayoutSync(bar);
    }
    function computeBarUiModeSignature() {
      if (!currentChannel) return "none";
      const adActive = isCurrentAdActive();
      const liveStreamActive = !adActive && (remainingState.isLive || isAnyLiveStreamActive());
      const liveAtHead = !adActive && isLiveAtHeadForChannel(currentChannel);
      const dvrUnsupported = !adActive && Boolean(remainingState.isLive && remainingState.isDvrSupported === false);
      const isSessionActive = hasActiveSessionOverride(currentChannel.videoId);
      const matchedRule = findMatchingRule(currentChannel);
      const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
      const displayedBarRate = adActive ? 1 : effectiveSpeed;
      const durMode = adActive ? "ad" : computeDurationSlotModel().mode;
      return [
        state.settings && state.settings.watchBarCollapsed ? "collapsed" : "expanded",
        adActive ? "ad" : liveStreamActive ? liveAtHead ? "live-head" : "live-dvr" : "vod",
        dvrUnsupported ? "nodvr" : "dvr",
        durMode,
        formatCompactSpeed(displayedBarRate),
        liveStreamActive ? "streaming" : isSessionActive ? "session" : matchedRule ? "rule" : "default"
      ].join("|");
    }
    function updateRemainingReadoutInPlace() {
      const bar = document.getElementById("cadence-watch-bar");
      if (!bar) {
        if (isWatchLocation() && state.settings.enabled && state.settings.showInPageControlBar && currentChannel) {
          renderInPageBar();
        }
        return;
      }
      if (bar.getAttribute("data-bar-ui-mode") !== computeBarUiModeSignature()) {
        renderInPageBar();
        return;
      }
      applyDurationModelToBar(bar, computeDurationSlotModel());
      applySavedTimeModelToBar(bar, computeSavedTimeModel());
      applyGlobalSavedTimeToBar(bar);
      scheduleBarLayoutSync(bar);
      syncManualStopButtonInPlace();
    }
    function isManualResumeReady() {
      return Boolean(
        activeStoppedBannerReason === "manual" && remainingState && remainingState.isPaused && !isCurrentAdActive()
      );
    }
    function isAutoStoppedDisabled() {
      if (isCurrentAdActive()) return false;
      if (activeStoppedBannerReason === "manual") return false;
      if (activeStoppedBannerReason === "auto") return true;
      return Boolean(
        state.settings && state.settings.enabled && state.settings.stopAfterVideoEnds && remainingState && !remainingState.isLive && remainingState.isPaused && typeof remainingState.rawRemainingSec === "number" && remainingState.rawRemainingSec <= 1 && typeof remainingState.rawDurationSec === "number" && remainingState.rawDurationSec > 1.5
      );
    }
    function syncManualStopButtonInPlace() {
      const bar = document.getElementById("cadence-watch-bar");
      if (!bar) return;
      const btn = bar.querySelector(".cadence-manual-stop-btn");
      if (!btn) return;
      const adActive = isCurrentAdActive();
      const autoStopped = !adActive && isAutoStoppedDisabled();
      const resumeMode = !adActive && !autoStopped && isManualResumeReady();
      const targetMode = adActive ? "ad" : autoStopped ? "auto-stopped" : resumeMode ? "play" : "stop";
      if (btn.getAttribute("data-stop-mode") === targetMode) {
        btn.disabled = autoStopped;
        return;
      }
      btn.setAttribute("data-stop-mode", targetMode);
      btn.disabled = autoStopped;
      if (adActive) {
        btn.setAttribute("aria-disabled", "true");
      } else {
        btn.removeAttribute("aria-disabled");
      }
      btn.classList.toggle("is-ad-blocked", adActive);
      btn.classList.toggle("is-resume-play", resumeMode);
      const stopIconEl = btn.querySelector(".cadence-stop-icon-stop");
      const playIconEl = btn.querySelector(".cadence-stop-icon-play");
      const labelEl = btn.querySelector(".cadence-manual-stop-label");
      if (stopIconEl && playIconEl && labelEl) {
        stopIconEl.style.display = resumeMode ? "none" : "inline-flex";
        playIconEl.style.display = resumeMode ? "inline-flex" : "none";
        const nextLabel = resumeMode ? "Play" : "Stop";
        if (labelEl.textContent !== nextLabel) labelEl.textContent = nextLabel;
      } else {
        btn.innerHTML = `<span class="cadence-stop-icon-stop" aria-hidden="true" style="display:${resumeMode ? "none" : "inline-flex"};">${STOP_ICON_SVG}</span><span class="cadence-stop-icon-play" aria-hidden="true" style="display:${resumeMode ? "inline-flex" : "none"};">${PLAY_RESUME_ICON_SVG}</span><span class="cadence-manual-stop-label">${resumeMode ? "Play" : "Stop"}</span>`;
      }
      const nextTitle = adActive ? "Stop locked during ad" : autoStopped ? "Playback already stopped at video end (Autoplay prevented)" : resumeMode ? "Resume playback from stopped position (Cadence Play)" : "Stop playback now & suppress autoplay (Cadence Manual Stop)";
      if (btn.title !== nextTitle) btn.title = nextTitle;
      const nextAriaLabel = resumeMode ? "Resume playback" : "Manual Stop";
      if (btn.getAttribute("aria-label") !== nextAriaLabel) {
        btn.setAttribute("aria-label", nextAriaLabel);
      }
      scheduleBarLayoutSync(bar);
    }
    function pushConfigToBridge(targetSpeed, showOnBadge = true) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      activeSpeed = clampSpeed(targetSpeed);
      const hasSession = Boolean(
        currentChannel && hasActiveSessionOverride(currentChannel.videoId)
      );
      postToBridge("CONFIG_UPDATE", {
        enabled: state.settings.enabled,
        perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
        convertShortsToWatch: state.settings.convertShortsToWatch !== false,
        disableVideoPreviews: state.settings.disableVideoPreviews !== false,
        showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
        showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
        defaultTheaterMode: state.settings.defaultTheaterMode === "shorts" || state.settings.defaultTheaterMode === "always" ? state.settings.defaultTheaterMode : "off",
        hasSessionOverride: hasSession,
        stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
        defaultSpeed: Number(state.settings.defaultSpeed) || 1,
        targetSpeed: activeSpeed,
        debugHudEnabled: Boolean(debugHudEnabled)
      });
      safeSendMessage({
        type: "CADENCE_UPDATE_BADGE",
        enabled: showOnBadge && isWatchLocation() && Boolean(
          state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasSession)
        ),
        speed: showOnBadge && isWatchLocation() ? activeSpeed : null
      });
    }
    function positionBarToast() {
      const toastEl = document.getElementById("cadence-bar-toast");
      const bar = document.getElementById("cadence-watch-bar");
      if (!toastEl || !bar || !isWatchLocation()) {
        if (toastEl) toastEl.classList.remove("cadence-visible");
        return false;
      }
      const barRect = bar.getBoundingClientRect();
      if (barRect.width === 0 && barRect.height === 0) {
        toastEl.classList.remove("cadence-visible");
        return false;
      }
      const anchorRect = barRect;
      const toastWidth = toastEl.offsetWidth || 214;
      const toastHeight = toastEl.offsetHeight || 28;
      const viewportW = window.innerWidth || document.documentElement.clientWidth || 1024;
      const viewportH = window.innerHeight || document.documentElement.clientHeight || 768;
      if (barRect.bottom < 48 || barRect.top > viewportH - 12) {
        toastEl.classList.remove("cadence-visible");
        return false;
      }
      const centeredLeft = anchorRect.left + anchorRect.width / 2 - toastWidth / 2;
      const clampedLeft = Math.round(
        Math.max(12, Math.min(viewportW - toastWidth - 12, centeredLeft))
      );
      let targetTop = Math.round(barRect.top - toastHeight - 7);
      if (targetTop < 62) {
        targetTop = Math.round(barRect.bottom + 7);
      }
      toastEl.style.left = `${clampedLeft}px`;
      toastEl.style.top = `${targetTop}px`;
      return true;
    }
    function showBarToast(label, durationMs = 2400, reason = "live") {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (!state.settings.enabled || !state.settings.showInPageControlBar) return;
      if (!document.body) return;
      let toastEl = document.getElementById("cadence-bar-toast");
      if (toastEl && toastEl.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN) {
        toastEl.remove();
        toastEl = null;
      }
      if (!toastEl) {
        toastEl = document.createElement("div");
        toastEl.id = "cadence-bar-toast";
        toastEl.className = "cadence-bar-toast";
        toastEl.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
        toastEl.setAttribute("role", "status");
        toastEl.setAttribute("aria-live", "polite");
        document.body.appendChild(toastEl);
      }
      toastEl.innerHTML = `${WARNING_ICON_SVG}<span class="cadence-bar-toast-text"></span>`;
      const textSpan = toastEl.querySelector(".cadence-bar-toast-text");
      if (textSpan) textSpan.textContent = label;
      barToastVisible = true;
      barToastReason = reason;
      const positioned = positionBarToast();
      if (positioned) {
        toastEl.classList.add("cadence-visible");
      }
      clearTimeout(barToastTimeout);
      barToastTimeout = setTimeout(() => {
        barToastVisible = false;
        barToastReason = null;
        toastEl.classList.remove("cadence-visible");
      }, durationMs);
    }
    window.addEventListener(
      "scroll",
      () => {
        if (barToastVisible) {
          const ok = positionBarToast();
          const toastEl = document.getElementById("cadence-bar-toast");
          if (ok && toastEl) toastEl.classList.add("cadence-visible");
        }
      },
      { capture: true, passive: true, signal: lifecycleSignal }
    );
    window.addEventListener(
      "resize",
      () => {
        if (barToastVisible) {
          positionBarToast();
        }
        const bar = document.getElementById("cadence-watch-bar");
        if (bar) {
          scheduleBarLayoutSync(bar);
        }
      },
      { passive: true, signal: lifecycleSignal }
    );
    function showPlayerToast(label, forceShow = false, isWarning = false) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (!state.settings.enabled || !forceShow && !state.settings.showSpeedToast) return;
      const player = getWatchPlayerElement();
      if (!player) return;
      let toast = player.querySelector(".cadence-player-toast");
      if (toast && toast.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN) {
        toast.remove();
        toast = null;
      }
      if (!toast) {
        toast = document.createElement("div");
        toast.className = "cadence-player-toast";
        toast.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");
        player.appendChild(toast);
      }
      toast.classList.toggle("is-warning", Boolean(isWarning));
      if (isWarning) {
        toast.innerHTML = `${WARNING_ICON_SVG}<span></span>`;
        const span = toast.querySelector("span");
        if (span) span.textContent = label;
      } else {
        toast.textContent = label;
      }
      toast.classList.add("cadence-visible");
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(
        () => {
          toast.classList.remove("cadence-visible");
        },
        isWarning ? 2400 : 1800
      );
    }
    function updateStoppedBannerLayout(banner) {
      if (!banner || !banner.isConnected) return;
      if (banner.clientWidth <= 0) return;
      const textEl = banner.querySelector(".cadence-stopped-text");
      const copyEl = banner.querySelector(".cadence-stopped-copy");
      const actionsEl = banner.querySelector(".cadence-stopped-actions");
      const wlBtn = banner.querySelector(".cadence-wl-btn");
      const hasWlBtn = Boolean(wlBtn && !wlBtn.hidden);
      const hasSavedText = Boolean(banner.getAttribute("data-has-saved-time") === "1");
      const MAX_TIER = 5;
      for (let tier = 0; tier <= MAX_TIER; tier++) {
        if (tier === 1 && !hasSavedText) continue;
        if ((tier === 3 || tier === 5) && !hasWlBtn) continue;
        banner.setAttribute("data-banner-tier", String(tier));
        const textClipped = textEl && getComputedStyle(textEl).display !== "none" && (copyEl && copyEl.scrollWidth > copyEl.clientWidth + 1 || textEl.scrollWidth > textEl.clientWidth + 1);
        const actionsOverflow = banner.scrollWidth > banner.clientWidth + 1 || actionsEl && actionsEl.scrollWidth > actionsEl.clientWidth + 1;
        if (!textClipped && !actionsOverflow) {
          return;
        }
      }
      banner.setAttribute("data-banner-tier", hasWlBtn ? "5" : "4");
    }
    function ensureStoppedBannerResizeObserver(banner) {
      disconnectStoppedBannerResizeObserver();
      if (!banner || typeof ResizeObserver === "undefined") return;
      stoppedBannerResizeObserver = new ResizeObserver(() => {
        if (stoppedBannerResizeRafId !== null || isDestroyed) return;
        stoppedBannerResizeRafId = requestAnimationFrame(() => {
          stoppedBannerResizeRafId = null;
          if (isDestroyed || !banner.isConnected) return;
          resizeCoalescedFrames += 1;
          updateStoppedBannerLayout(banner);
        });
      });
      stoppedBannerResizeObserver.observe(banner);
      if (banner.parentElement) {
        stoppedBannerResizeObserver.observe(banner.parentElement);
      }
    }
    function syncStoppedBannerWatchLaterUi(banner) {
      if (!banner) return;
      const wlBtn = banner.querySelector(".cadence-wl-btn");
      if (!wlBtn) return;
      const featureEnabled = !state.settings || state.settings.showWatchLaterRemoveAction !== false;
      const status = featureEnabled ? watchLaterState.status : "idle";
      if (wlBtn.getAttribute("data-wl-status") === status) {
        return;
      }
      wlBtn.setAttribute("data-wl-status", status);
      wlBtn.classList.remove("is-removing", "is-removed", "is-error");
      if (status === "idle") {
        wlBtn.hidden = true;
        wlBtn.disabled = false;
        updateStoppedBannerLayout(banner);
        return;
      }
      wlBtn.hidden = false;
      const removeIconEl = wlBtn.querySelector(".cadence-wl-icon-remove");
      const checkIconEl = wlBtn.querySelector(".cadence-wl-icon-check");
      const fullLabelEl = wlBtn.querySelector(".cadence-wl-label-full");
      const shortLabelEl = wlBtn.querySelector(".cadence-wl-label-short");
      let isRemoved = false;
      let isDisabled = false;
      let fullText = "Remove from Watch Later";
      let shortText = "Remove Watch Later";
      let nextTitle = "Remove video from Watch Later";
      let nextAriaLabel = "Remove video from Watch Later";
      if (status === "removing") {
        isDisabled = true;
        wlBtn.classList.add("is-removing");
        fullText = "Removing\u2026";
        shortText = "Removing\u2026";
        nextTitle = "Removing from Watch Later\u2026";
        nextAriaLabel = "Removing from Watch Later";
      } else if (status === "removed") {
        isDisabled = true;
        isRemoved = true;
        wlBtn.classList.add("is-removed");
        fullText = "Removed from Watch Later";
        shortText = "Removed";
        nextTitle = "Removed from Watch Later";
        nextAriaLabel = "Removed from Watch Later";
      } else if (status === "error") {
        wlBtn.classList.add("is-error");
        fullText = "Retry Remove";
        shortText = "Retry";
        nextTitle = "Removal failed \u2014 Click to retry";
        nextAriaLabel = "Removal failed \u2014 Click to retry";
      }
      wlBtn.disabled = isDisabled;
      if (removeIconEl && checkIconEl && fullLabelEl && shortLabelEl) {
        removeIconEl.style.display = isRemoved ? "none" : "inline-flex";
        checkIconEl.style.display = isRemoved ? "inline-flex" : "none";
        if (fullLabelEl.textContent !== fullText) fullLabelEl.textContent = fullText;
        if (shortLabelEl.textContent !== shortText) shortLabelEl.textContent = shortText;
      } else {
        wlBtn.innerHTML = `<span class="cadence-wl-icon-remove" aria-hidden="true" style="display:${isRemoved ? "none" : "inline-flex"};">${WL_REMOVE_ICON_SVG}</span><span class="cadence-wl-icon-check" aria-hidden="true" style="display:${isRemoved ? "inline-flex" : "none"};">${CHECK_ICON_SVG}</span><span class="cadence-btn-label cadence-wl-label-full">${fullText}</span><span class="cadence-btn-label cadence-wl-label-short">${shortText}</span>`;
      }
      if (wlBtn.title !== nextTitle) wlBtn.title = nextTitle;
      if (wlBtn.getAttribute("aria-label") !== nextAriaLabel) {
        wlBtn.setAttribute("aria-label", nextAriaLabel);
      }
      updateStoppedBannerLayout(banner);
    }
    function cancelBannerCopyFade(bannerEl = null) {
      bannerCopyFadeToken += 1;
      if (bannerCopyFadeTimer !== null) {
        clearTimeout(bannerCopyFadeTimer);
        bannerCopyFadeTimer = null;
      }
      const targetBanner = bannerEl || document.querySelector(".cadence-stopped-banner");
      const copyEl = targetBanner && targetBanner.querySelector(".cadence-stopped-copy");
      if (copyEl) {
        copyEl.classList.remove("is-fading");
      }
    }
    function showStoppedBanner(hasPlaylist, videoId = null, stopReason = "auto") {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      const player = getWatchPlayerElement();
      if (!player) return;
      const prevReason = activeStoppedBannerReason;
      const resolvedReason = stopReason === "manual" ? "manual" : stopReason === "endcards" ? "endcards" : "auto";
      activeStoppedBannerReason = resolvedReason;
      const resolvedVideoId = videoId || currentChannel && currentChannel.videoId || stoppedBannerVideoId || null;
      if (resolvedVideoId) {
        stoppedBannerVideoId = resolvedVideoId;
        if (watchLaterState.videoId !== resolvedVideoId) {
          watchLaterState = { videoId: resolvedVideoId, status: "idle" };
        }
      }
      let banner = document.querySelector(".cadence-stopped-banner");
      if (banner && banner.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN) {
        banner.remove();
        banner = null;
      }
      const wasVisible = Boolean(banner && banner.classList.contains("cadence-visible"));
      let justBuiltBanner = false;
      if (!banner) {
        justBuiltBanner = true;
        domStats.bannerBuilt += 1;
        banner = document.createElement("div");
        banner.className = "cadence-stopped-banner";
        banner.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
        banner.setAttribute("data-banner-tier", "0");
        banner.innerHTML = `
        <span class="cadence-stopped-text">
          <span class="cadence-stopped-emblem" aria-hidden="true">${CADENCE_EMBLEM_SVG}</span>
          <span class="cadence-stopped-copy">
            <span class="cadence-stopped-primary">Autoplay prevented</span><span class="cadence-stopped-saved-wrap" hidden><span aria-hidden="true"> \xB7 </span><strong class="cadence-stopped-saved"></strong></span>
          </span>
        </span>
        <div class="cadence-stopped-actions">
          <button type="button" class="cadence-btn cadence-replay-btn" title="Replay video" aria-label="Replay video">${REPLAY_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">Replay</span></button>
          <button type="button" class="cadence-btn cadence-play-next-btn" title="Play next video" aria-label="Play next video">${NEXT_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">Play Next</span></button>
          <button type="button" class="cadence-btn cadence-home-btn" title="Go to YouTube Home" aria-label="Go to YouTube Home">${HOME_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">YouTube Home</span></button>
          <button type="button" class="cadence-btn cadence-wl-btn" data-wl-status="idle" hidden>
            <span class="cadence-wl-icon-remove" aria-hidden="true" style="display:inline-flex;">${WL_REMOVE_ICON_SVG}</span>
            <span class="cadence-wl-icon-check" aria-hidden="true" style="display:none;">${CHECK_ICON_SVG}</span>
            <span class="cadence-btn-label cadence-wl-label-full">Remove from Watch Later</span>
            <span class="cadence-btn-label cadence-wl-label-short">Remove Watch Later</span>
          </button>
          <button type="button" class="cadence-btn cadence-dismiss-btn" aria-label="Dismiss banner" title="Dismiss banner">${CLOSE_ICON_SVG}</button>
        </div>
      `;
        banner.addEventListener(
          "click",
          (e) => {
            const btn = e && e.target && e.target.closest ? e.target.closest("button") : null;
            if (btn && e.detail > 0 && typeof btn.blur === "function") {
              btn.blur();
            }
          },
          { signal: lifecycleSignal }
        );
        banner.querySelector(".cadence-replay-btn").addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelBannerCopyFade(banner);
            bannerProtectedUntil = 0;
            activeStoppedBannerReason = null;
            syncManualStopButtonInPlace();
            banner.classList.remove("cadence-visible");
            postToBridge("COMMAND", { action: "REPLAY_VIDEO" });
          },
          { signal: lifecycleSignal }
        );
        banner.querySelector(".cadence-play-next-btn").addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelBannerCopyFade(banner);
            bannerProtectedUntil = 0;
            activeStoppedBannerReason = null;
            syncManualStopButtonInPlace();
            banner.classList.remove("cadence-visible");
            postToBridge("COMMAND", { action: "PLAY_NEXT_MANUAL" });
          },
          { signal: lifecycleSignal }
        );
        banner.querySelector(".cadence-home-btn").addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelBannerCopyFade(banner);
            bannerProtectedUntil = 0;
            activeStoppedBannerReason = null;
            syncManualStopButtonInPlace();
            banner.classList.remove("cadence-visible");
            postToBridge("COMMAND", { action: "GO_TO_YOUTUBE_HOME" });
          },
          { signal: lifecycleSignal }
        );
        banner.querySelector(".cadence-wl-btn").addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (watchLaterState.status === "removing" || watchLaterState.status === "removed") {
              return;
            }
            const targetVid = stoppedBannerVideoId || currentChannel && currentChannel.videoId || watchLaterState.videoId || "";
            if (!targetVid) return;
            watchLaterState = { videoId: targetVid, status: "removing" };
            syncStoppedBannerWatchLaterUi(banner);
            postToBridge("COMMAND", {
              action: "REMOVE_FROM_WATCH_LATER",
              videoId: targetVid
            });
          },
          { signal: lifecycleSignal }
        );
        banner.querySelector(".cadence-dismiss-btn").addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelBannerCopyFade(banner);
            if (activeStoppedBannerReason === "endcards") {
              postToBridge("COMMAND", {
                action: "DISMISS_EARLY_ENDCARDS",
                videoId: stoppedBannerVideoId || currentChannel && currentChannel.videoId || ""
              });
            }
            bannerProtectedUntil = 0;
            activeStoppedBannerReason = null;
            syncManualStopButtonInPlace();
            banner.classList.remove("cadence-visible");
          },
          { signal: lifecycleSignal }
        );
        player.appendChild(banner);
      } else if (banner.parentElement !== player) {
        player.appendChild(banner);
      }
      const copyEl = banner.querySelector(".cadence-stopped-copy");
      const primaryEl = banner.querySelector(".cadence-stopped-primary");
      const savedWrapEl = banner.querySelector(".cadence-stopped-saved-wrap");
      const savedEl = banner.querySelector(".cadence-stopped-saved");
      const hasSavedTime = resolvedReason !== "endcards" && typeof remainingState.bankedSavedSec === "number" && remainingState.bankedSavedSec >= 1;
      const savedText = hasSavedTime ? `You saved ${formatExactMinutesSeconds(remainingState.bankedSavedSec)} with Cadence!` : "";
      const wlFeatureEnabled = !state.settings || state.settings.showWatchLaterRemoveAction !== false;
      const resolvedWlStatus = wlFeatureEnabled ? watchLaterState.status : "idle";
      const bannerSig = [
        resolvedReason,
        hasPlaylist ? "pl" : "no",
        hasSavedTime ? "1" : "0",
        savedText,
        resolvedWlStatus
      ].join("|");
      const applyBannerCopyContent = () => {
        if (primaryEl) {
          const nextPrimary = resolvedReason === "manual" ? "Manual stop commanded" : resolvedReason === "endcards" ? "End cards detected" : hasPlaylist ? "Playlist advance prevented" : "Autoplay prevented";
          if (primaryEl.textContent !== nextPrimary) {
            primaryEl.textContent = nextPrimary;
          }
        }
        const savedAttr = hasSavedTime ? "1" : "0";
        if (banner.getAttribute("data-has-saved-time") !== savedAttr) {
          banner.setAttribute("data-has-saved-time", savedAttr);
        }
        if (savedWrapEl && savedEl) {
          if (hasSavedTime) {
            if (savedEl.textContent !== savedText) savedEl.textContent = savedText;
            if (savedWrapEl.hidden) savedWrapEl.hidden = false;
          } else {
            if (savedEl.textContent !== "") savedEl.textContent = "";
            if (!savedWrapEl.hidden) savedWrapEl.hidden = true;
          }
        }
        banner.setAttribute("data-banner-patch-sig", bannerSig);
        updateStoppedBannerLayout(banner);
        requestAnimationFrame(() => updateStoppedBannerLayout(banner));
      };
      const prevWlAttr = banner.querySelector(".cadence-wl-btn") ? banner.querySelector(".cadence-wl-btn").getAttribute("data-wl-status") : null;
      syncStoppedBannerWatchLaterUi(banner);
      bannerProtectedUntil = Date.now() + 900;
      banner.classList.add("cadence-visible");
      ensureStoppedBannerResizeObserver(banner);
      if (wasVisible && prevReason === "endcards" && resolvedReason === "auto" && copyEl) {
        cancelBannerCopyFade(banner);
        const token = ++bannerCopyFadeToken;
        copyEl.classList.add("is-fading");
        bannerCopyFadeTimer = setTimeout(() => {
          bannerCopyFadeTimer = null;
          if (isDestroyed || bannerCopyFadeToken !== token || !banner.isConnected || activeStoppedBannerReason !== "auto") {
            return;
          }
          applyBannerCopyContent();
          if (!justBuiltBanner) domStats.bannerPatched += 1;
          copyEl.classList.remove("is-fading");
        }, 150);
      } else if (!justBuiltBanner && wasVisible && prevWlAttr === resolvedWlStatus && banner.getAttribute("data-banner-patch-sig") === bannerSig) {
        domStats.bannerSkipped += 1;
      } else {
        cancelBannerCopyFade(banner);
        applyBannerCopyContent();
        if (!justBuiltBanner) domStats.bannerPatched += 1;
      }
    }
    async function saveChannelSpeed(meta, speed, presetId = "custom") {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return false;
      }
      if (!meta || !meta.channelName) return false;
      const cleanSpeed = clampSpeed(speed);
      const matchedPreset = presetId !== "custom" ? state.presets.find((p) => p.id === presetId) : state.presets.find((p) => Math.abs(Number(p.speed) - cleanSpeed) < 0.01);
      const resolvedPresetId = matchedPreset ? matchedPreset.id : presetId;
      const existingIdx = state.rules.findIndex(
        (r) => meta.channelId && r.channelId && r.channelId === meta.channelId || meta.handle && normalizeText(r.handle) === normalizeText(meta.handle) || normalizeText(r.channelName) === normalizeText(meta.channelName)
      );
      const updatedRule = {
        id: existingIdx >= 0 ? state.rules[existingIdx].id : "rule-" + Date.now(),
        channelName: meta.channelName,
        handle: meta.handle || "@" + meta.channelName.toLowerCase().replace(/\s+/g, ""),
        channelId: meta.channelId || "",
        presetId: resolvedPresetId,
        customSpeed: cleanSpeed,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
      const nextRules = [...state.rules];
      if (existingIdx >= 0) {
        nextRules[existingIdx] = updatedRule;
      } else {
        nextRules.unshift(updatedRule);
      }
      state.rules = nextRules;
      const saved = await safeStorageSet({ rules: nextRules });
      if (saved) {
        renderInPageBar();
      }
      return saved;
    }
    async function clearChannelRule(meta) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return false;
      }
      const matched = findMatchingRule(meta);
      if (!matched) return false;
      const nextRules = state.rules.filter((r) => r.id !== matched.id);
      state.rules = nextRules;
      sessionOverride = { videoId: null, speed: null };
      const saved = await safeStorageSet({ rules: nextRules });
      if (saved && currentChannel) {
        const fallbackSpeed = getEffectiveSpeedForChannel(currentChannel);
        remainingState.playbackRate = fallbackSpeed;
        pushConfigToBridge(fallbackSpeed, true);
        postToBridge("COMMAND", { action: "SET_SPEED", speed: fallbackSpeed });
        renderInPageBar();
        showPlayerToast(
          `Cleared Rule \xB7 Default ${formatDisplaySpeed(fallbackSpeed)}\xD7`
        );
      }
      return saved;
    }
    function applySeekFromBar(deltaSec) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      const delta = Number(deltaSec) || 0;
      if (!delta) return;
      if (isCurrentAdActive()) {
        renderInPageBar();
        showBarToast("Skip locked during ad", 2400, "ad");
        showPlayerToast("Skip locked during ad", true, true);
        return;
      }
      if (!currentChannel) {
        currentChannel = extractDomChannelFallback();
      }
      const liveAtHead = isLiveAtHeadForChannel(currentChannel);
      if (liveAtHead && delta > 0) {
        renderInPageBar();
        showBarToast("Stream is currently at live end", 2400, "live");
        showPlayerToast("Stream is currently at live end", true, true);
        return;
      }
      if (remainingState.isLive && remainingState.isDvrSupported === false) {
        renderInPageBar();
        showBarToast("Rewind unavailable on this live stream", 2400, "live");
        showPlayerToast("Rewind unavailable on this live stream", true, true);
        return;
      }
      hideBarToast();
      if (delta < 0) {
        const existingBanner = document.querySelector(".cadence-stopped-banner");
        if (existingBanner) {
          cancelBannerCopyFade(existingBanner);
          existingBanner.classList.remove("cadence-visible");
        }
        bannerProtectedUntil = 0;
        if (activeStoppedBannerReason !== "endcards") {
          activeStoppedBannerReason = null;
        }
        if (!remainingState.isLive && typeof remainingState.rawRemainingSec === "number" && Number.isFinite(remainingState.rawRemainingSec)) {
          remainingState.rawRemainingSec = Math.max(0, remainingState.rawRemainingSec - delta);
        }
        syncManualStopButtonInPlace();
      }
      postToBridge("COMMAND", {
        action: "SEEK_BY_SECONDS",
        deltaSec: delta
      });
      showPlayerToast(delta < 0 ? `Replay ${Math.abs(delta)}s` : `Skip +${delta}s`);
    }
    function applySessionSpeedFromBar(nextSpeed) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (isCurrentAdActive()) {
        renderInPageBar();
        showBarToast("Speed locked during ad", 2400, "ad");
        showPlayerToast("Speed locked during ad", true, true);
        return;
      }
      if (!currentChannel) {
        currentChannel = extractDomChannelFallback();
      }
      if (!currentChannel || !currentChannel.videoId) return;
      const cleanSpeed = clampSpeed(nextSpeed);
      const liveAtHead = isLiveAtHeadForChannel(currentChannel);
      if (liveAtHead && cleanSpeed > 1.01) {
        sessionOverride = { videoId: null, speed: null };
        remainingState.playbackRate = 1;
        pushConfigToBridge(1, true);
        postToBridge("COMMAND", { action: "SET_SPEED", speed: 1 });
        renderInPageBar();
        showBarToast("Stream is currently at live end", 2400, "live");
        showPlayerToast("Stream is currently at live end", true, true);
        return;
      }
      hideBarToast();
      nonDvrClampedVideoId = null;
      if (liveAtHead && Math.abs(cleanSpeed - 1) < 0.015) {
        if (remainingState.isLive && remainingState.isDvrSupported === false) {
          nonDvrClampedVideoId = currentChannel.videoId;
        }
        sessionOverride = { videoId: null, speed: null };
        remainingState.playbackRate = 1;
        pushConfigToBridge(1, true);
        postToBridge("COMMAND", { action: "SET_SPEED", speed: 1, fromUserGesture: true });
        renderInPageBar();
        showPlayerToast("1.0\xD7 \xB7 Live");
        return;
      }
      const liveNow = isLiveStreamForChannel(currentChannel);
      const matchedRule = findMatchingRule(currentChannel);
      const vodBaselineSpeed = getBaselineSpeedForChannel(currentChannel);
      const activeBaselineSpeed = getActiveBaselineSpeedForChannel(currentChannel);
      const wasOverridden = hasActiveSessionOverride(currentChannel.videoId);
      if (Math.abs(cleanSpeed - activeBaselineSpeed) < 0.015) {
        sessionOverride = {
          videoId: null,
          speed: null
        };
        const effectiveBaseline = getEffectiveSpeedForChannel(currentChannel);
        remainingState.playbackRate = effectiveBaseline;
        pushConfigToBridge(effectiveBaseline, true);
        postToBridge("COMMAND", {
          action: "SET_SPEED",
          speed: effectiveBaseline,
          fromUserGesture: true
        });
        renderInPageBar();
        const baselineLabel = liveNow ? "Live" : matchedRule ? "Channel Rule" : "Default";
        showPlayerToast(
          wasOverridden ? `Restored ${formatDisplaySpeed(effectiveBaseline)}\xD7 (${baselineLabel})` : `${formatDisplaySpeed(effectiveBaseline)}\xD7 \xB7 ${baselineLabel}`
        );
        return;
      }
      sessionOverride = {
        videoId: currentChannel.videoId,
        speed: cleanSpeed
      };
      remainingState.playbackRate = cleanSpeed;
      pushConfigToBridge(cleanSpeed, true);
      postToBridge("COMMAND", {
        action: "SET_SPEED",
        speed: cleanSpeed,
        fromUserGesture: true
      });
      renderInPageBar();
      const suffix = liveNow ? matchedRule ? `Live DVR \xB7 Rule ${formatDisplaySpeed(vodBaselineSpeed)}\xD7 unchanged` : "Live DVR" : matchedRule ? `Rule ${formatDisplaySpeed(vodBaselineSpeed)}\xD7 unchanged` : "This video only";
      showPlayerToast(`Session ${formatDisplaySpeed(cleanSpeed)}\xD7 \xB7 ${suffix}`);
    }
    function resetSessionSpeedFromBar() {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (isCurrentAdActive()) {
        renderInPageBar();
        showBarToast("Speed locked during ad", 2400, "ad");
        showPlayerToast("Speed locked during ad", true, true);
        return;
      }
      if (!currentChannel) {
        currentChannel = extractDomChannelFallback();
      }
      if (!currentChannel) return;
      hideBarToast();
      const liveNow = isLiveStreamForChannel(currentChannel);
      const matchedRule = findMatchingRule(currentChannel);
      sessionOverride = {
        videoId: null,
        speed: null
      };
      const effectiveResetSpeed = getEffectiveSpeedForChannel(currentChannel);
      remainingState.playbackRate = effectiveResetSpeed;
      pushConfigToBridge(effectiveResetSpeed, true);
      postToBridge("COMMAND", {
        action: "SET_SPEED",
        speed: effectiveResetSpeed,
        fromUserGesture: true
      });
      renderInPageBar();
      showPlayerToast(
        `Reset to ${formatDisplaySpeed(effectiveResetSpeed)}\xD7 (${liveNow ? "Live" : matchedRule ? "Channel Rule" : "Default"})`
      );
    }
    function scheduleBarMountRetryIfNeeded() {
      if (barMountRetryTimer || barMountAttempts >= 25) return;
      barMountRetryTimer = setTimeout(() => {
        barMountRetryTimer = null;
        barMountAttempts += 1;
        renderInPageBar();
      }, 150);
    }
    function resolveWatchBarMountPoint() {
      const aboveTheFold = document.querySelector("ytd-watch-flexy ytd-watch-metadata #above-the-fold") || document.querySelector("ytd-watch-metadata #above-the-fold");
      if (aboveTheFold) {
        const titleEl = aboveTheFold.querySelector(":scope > #title") || aboveTheFold.firstElementChild;
        return { container: aboveTheFold, beforeNode: titleEl || null };
      }
      const watchMetadata = document.querySelector("ytd-watch-flexy ytd-watch-metadata") || document.querySelector("ytd-watch-metadata");
      if (watchMetadata) {
        const titleEl = watchMetadata.querySelector("#title") || watchMetadata.firstElementChild;
        return { container: watchMetadata, beforeNode: titleEl || null };
      }
      return null;
    }
    async function dismissUpdateNotice() {
      const dismissedVer = state.pendingUpdateNoticeVersion || CADENCE_EXT_VERSION;
      state.pendingUpdateNoticeVersion = "";
      const existingNotice = document.getElementById("cadence-update-notice");
      if (existingNotice) existingNotice.remove();
      await safeStorageSet({ dismissedUpdateNoticeVersion: dismissedVer });
      if (!isDestroyed && isExtensionContextValid()) {
        try {
          await chrome.storage.local.remove("pendingUpdateNoticeVersion");
        } catch (_) {
        }
      }
    }
    function renderUpdateNoticeBanner() {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      let existingNotice = document.getElementById("cadence-update-notice");
      if (existingNotice && existingNotice.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN) {
        existingNotice.remove();
        existingNotice = null;
      }
      const version = String(state.pendingUpdateNoticeVersion || "").trim();
      if (!isWatchLocation() || !state.settings || !state.settings.enabled || !version) {
        if (existingNotice) existingNotice.remove();
        return;
      }
      const mountPoint = resolveWatchBarMountPoint();
      if (!mountPoint || !mountPoint.container) return;
      const existingBar = document.getElementById("cadence-watch-bar");
      const anchorNode = existingBar && existingBar.parentElement === mountPoint.container ? existingBar : mountPoint.beforeNode && mountPoint.beforeNode.parentElement === mountPoint.container ? mountPoint.beforeNode : null;
      if (existingNotice && existingNotice.getAttribute("data-notice-version") === version && existingNotice.parentElement === mountPoint.container) {
        if (anchorNode && existingNotice.nextElementSibling !== anchorNode) {
          mountPoint.container.insertBefore(existingNotice, anchorNode);
        }
        return;
      }
      const safeVersion = escapeHtml(version);
      const releaseEntry = findReleaseNote(version);
      const safeSummary = escapeHtml(
        releaseEntry && releaseEntry.bannerSummary || "New features and improvements are ready in Cadence Options."
      );
      const notice = document.createElement("div");
      notice.id = "cadence-update-notice";
      notice.className = "cadence-update-notice";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-label", `Cadence updated to v${version}`);
      notice.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
      notice.setAttribute("data-notice-version", version);
      notice.innerHTML = `
      <div class="cadence-update-notice-lead">
        ${CADENCE_EMBLEM_SVG}
        <p class="cadence-update-notice-copy">
          <strong class="cadence-update-notice-title">Cadence updated to v${safeVersion}</strong>
          <span class="cadence-update-notice-sep" aria-hidden="true">\xB7</span>
          <span class="cadence-update-notice-summary">${safeSummary}</span>
        </p>
      </div>
      <div class="cadence-update-notice-actions">
        <button type="button" data-notice-action="options" class="cadence-update-btn is-primary">See Options</button>
        <button type="button" data-notice-action="dismiss" class="cadence-update-btn">Got it</button>
        <button type="button" data-notice-action="dismiss" class="cadence-update-close" aria-label="Dismiss update notice" title="Dismiss">${CLOSE_ICON_SVG}</button>
      </div>
    `;
      const optionsBtn = notice.querySelector('[data-notice-action="options"]');
      if (optionsBtn) {
        optionsBtn.addEventListener(
          "click",
          () => {
            dismissUpdateNotice();
            safeSendMessage({ type: "CADENCE_OPEN_OPTIONS" });
          },
          { signal: lifecycleSignal }
        );
      }
      notice.querySelectorAll('[data-notice-action="dismiss"]').forEach((btn) => {
        btn.addEventListener(
          "click",
          () => {
            dismissUpdateNotice();
          },
          { signal: lifecycleSignal }
        );
      });
      if (existingNotice && existingNotice.parentElement === mountPoint.container) {
        existingNotice.replaceWith(notice);
      } else {
        if (existingNotice) existingNotice.remove();
        if (anchorNode) {
          mountPoint.container.insertBefore(notice, anchorNode);
        } else {
          mountPoint.container.prepend(notice);
        }
      }
    }
    function setAriaDisabledAttr(el, disabled) {
      if (!el) return;
      if (disabled) {
        if (el.getAttribute("aria-disabled") !== "true") {
          el.setAttribute("aria-disabled", "true");
        }
      } else if (el.hasAttribute("aria-disabled")) {
        el.removeAttribute("aria-disabled");
      }
    }
    function buildWatchBarSkeleton(isCollapsed) {
      const bar = document.createElement("div");
      const layoutKey = isCollapsed ? "collapsed" : "expanded";
      bar.id = "cadence-watch-bar";
      bar.className = isCollapsed ? "cadence-watch-bar is-collapsed" : "cadence-watch-bar";
      bar.setAttribute("data-cadence-instance", INSTANCE_TOKEN);
      bar.setAttribute("data-bar-layout", layoutKey);
      const quickSpeeds = [0.75, 1, 1.25, 1.5, 1.75, 2];
      const replaySteps = [-60, -30, -10];
      const skipSteps = [10, 30, 60];
      const stopBtnSkeleton = `
      <button type="button" data-stop-mode="stop" class="cadence-manual-stop-btn" title="Stop playback now & suppress autoplay (Cadence Manual Stop)" aria-label="Manual Stop">
        <span class="cadence-stop-icon-stop" aria-hidden="true" style="display:inline-flex;">${STOP_ICON_SVG}</span>
        <span class="cadence-stop-icon-play" aria-hidden="true" style="display:none;">${PLAY_RESUME_ICON_SVG}</span>
        <span class="cadence-manual-stop-label">Stop</span>
      </button>`;
      const brandRightSkeleton = `
      <div class="cadence-row-top-right">
        <button type="button" class="cadence-brand-btn" title="Open Cadence Options">
          ${CADENCE_EMBLEM_SVG}
          <span class="cadence-brand-name">Cadence</span>
          <span class="cadence-brand-sep" aria-hidden="true"></span>
          <span class="cadence-brand-tagline">YOUTUBE AT YOUR SPEED</span>
        </button>
        <button type="button" class="cadence-collapse-btn" title="${isCollapsed ? "Expand Watch Bar" : "Collapse Watch Bar"}" aria-label="${isCollapsed ? "Expand Watch Bar" : "Collapse Watch Bar"}" aria-expanded="${isCollapsed ? "false" : "true"}">
          ${isCollapsed ? CHEVRON_DOWN_ICON_SVG : CHEVRON_UP_ICON_SVG}
        </button>
      </div>`;
      if (isCollapsed) {
        bar.innerHTML = `
        <span class="cadence-brand-sizer" aria-hidden="true">
          ${CADENCE_EMBLEM_SVG}
          <span class="cadence-brand-name">Cadence</span>
          <span class="cadence-brand-sep"></span>
          <span class="cadence-brand-tagline">YOUTUBE AT YOUR SPEED</span>
        </span>
        <span class="cadence-manual-stop-sizer" aria-hidden="true">Stop</span>

        <div class="cadence-row-compact">
          <div class="cadence-compact-left">
            <span class="cadence-source-readout is-default" title="Active playback speed source">
              <span class="cadence-source-label">
                <span class="cadence-source-full">Default</span>
                <span class="cadence-source-short">Default</span>
              </span>
              <span class="cadence-source-sep" aria-hidden="true">\xB7</span>
              <span class="cadence-rate-grid">
                <span class="cadence-rate-sizer" aria-hidden="true">8.88\xD7</span>
                <strong class="cadence-rate-value">1.0\xD7</strong>
              </span>
            </span>
            <span class="cadence-bar-divider cadence-ad-paused-divider" aria-hidden="true" style="display:none;"></span>
            <span class="cadence-ad-paused-note" title="Controls paused until ad ends" style="display:none;">Controls paused until ad ends</span>
            <span class="cadence-remaining-wrap" style="display:none;">
              <span class="cadence-bar-divider" aria-hidden="true"></span>
              <button type="button" class="cadence-remaining-slot" disabled>
                <span class="cadence-live-dot" aria-hidden="true" style="display:none;"></span>
                <span class="cadence-remaining-warn-icon" aria-hidden="true" style="display:none;">${WARNING_ICON_SVG}</span>
                <span class="cadence-remaining-time-grid">
                  <span class="cadence-remaining-sizer" aria-hidden="true"></span>
                  <span class="cadence-remaining-time"></span>
                </span>
              </button>
            </span>
            <span class="cadence-compact-saved-wrap" style="display:none;">
              <span class="cadence-bar-divider" aria-hidden="true"></span>
              <span class="cadence-saved-time" style="display:none;"></span>
            </span>
          </div>

          <div class="cadence-compact-controls">
            <div class="cadence-compact-capsule cadence-compact-speed-capsule" role="group" aria-label="Adjust speed by 0.05\xD7">
              <button type="button" data-step="-0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Decrease speed by 0.05\xD7 (this video)">\u22120.05</button>
              <button type="button" data-step="0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Increase speed by 0.05\xD7 (this video)">+0.05</button>
            </div>
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
            <div class="cadence-compact-capsule cadence-compact-seek-capsule" role="group" aria-label="Replay or skip ahead 10 seconds">
              <button type="button" data-seek="-10" class="cadence-seek-btn cadence-seek-btn-icon" title="Replay 10s" aria-label="Replay 10 seconds">${REPLAY_ICON_SVG}<span>10</span></button>
              <button type="button" data-seek="10" class="cadence-seek-btn cadence-seek-btn-icon" title="Skip ahead 10s" aria-label="Skip ahead 10 seconds"><span>10</span>${SKIP_ICON_SVG}</button>
            </div>
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
            ${stopBtnSkeleton}
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
          </div>

          ${brandRightSkeleton}
        </div>
      `;
      } else {
        bar.innerHTML = `
      <span class="cadence-brand-sizer" aria-hidden="true">
        ${CADENCE_EMBLEM_SVG}
        <span class="cadence-brand-name">Cadence</span>
        <span class="cadence-brand-sep"></span>
        <span class="cadence-brand-tagline">YOUTUBE AT YOUR SPEED</span>
      </span>

      <div class="cadence-row-top">
        <div class="cadence-row-top-left">
          <span class="cadence-source-readout is-default" title="Active playback speed source">
            <span class="cadence-source-label">Default</span>
            <span class="cadence-source-sep" aria-hidden="true">\xB7</span>
            <span class="cadence-rate-grid">
              <span class="cadence-rate-sizer" aria-hidden="true">8.88\xD7</span>
              <strong class="cadence-rate-value">1.0\xD7</strong>
            </span>
          </span>
          <span class="cadence-bar-divider cadence-ad-paused-divider" aria-hidden="true" style="display:none;"></span>
          <span class="cadence-ad-paused-note" style="display:none;">Controls paused until ad ends</span>
          <span class="cadence-remaining-wrap" style="display:none;">
            <span class="cadence-bar-divider" aria-hidden="true"></span>
            <button type="button" class="cadence-remaining-slot" disabled>
              <span class="cadence-live-dot" aria-hidden="true" style="display:none;"></span>
              <span class="cadence-remaining-warn-icon" aria-hidden="true" style="display:none;">${WARNING_ICON_SVG}</span>
              <span class="cadence-remaining-time-grid">
                <span class="cadence-remaining-sizer" aria-hidden="true"></span>
                <span class="cadence-remaining-time"></span>
              </span>
            </button>
          </span>
        </div>

        ${brandRightSkeleton}
      </div>

      <div class="cadence-row-mid">
        <span class="cadence-manual-stop-sizer" aria-hidden="true">Stop</span>
        <div class="cadence-bar-buttons">
          ${quickSpeeds.map(
          (spd) => `
            <button type="button" data-speed="${spd}" class="cadence-speed-chip" title="Set ${formatDisplaySpeed(spd)}\xD7 for this video session">${formatDisplaySpeed(spd)}\xD7</button>
          `
        ).join("")}
        </div>

        <div class="cadence-seek-group">
          <div class="cadence-seek-capsule cadence-seek-capsule-back">
            <span class="cadence-seek-icon-cell" aria-hidden="true">${REPLAY_ICON_SVG}</span>
            ${replaySteps.map(
          (sec) => `
              <button type="button" data-seek="${sec}" class="cadence-seek-btn" title="Replay ${Math.abs(sec)}s">${Math.abs(sec)}</button>
            `
        ).join("")}
          </div>
          <div class="cadence-seek-capsule cadence-seek-capsule-fwd">
            ${skipSteps.map(
          (sec) => `
              <button type="button" data-seek="${sec}" class="cadence-seek-btn" title="Skip ahead ${sec}s">${sec}</button>
            `
        ).join("")}
            <span class="cadence-seek-icon-cell" aria-hidden="true">${SKIP_ICON_SVG}</span>
          </div>
          <span class="cadence-compact-group-sep" aria-hidden="true"></span>
          ${stopBtnSkeleton}
        </div>
      </div>

      <div class="cadence-row-bot">
        <span class="cadence-global-saved-sizer" aria-hidden="true"></span>
        <div class="cadence-fine-group">
          <div class="cadence-compact-capsule" role="group" aria-label="Adjust speed by 0.05\xD7">
            <button type="button" data-step="-0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Decrease speed by 0.05\xD7 (this video)">\u22120.05</button>
            <button type="button" data-step="0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Increase speed by 0.05\xD7 (this video)">+0.05</button>
          </div>
          <button type="button" data-action="reset" class="cadence-reset-chip" disabled title="Reset">Reset</button>
          <span class="cadence-row3-saved-wrap" style="display:none;">
            <span class="cadence-bar-divider" aria-hidden="true"></span>
            <span class="cadence-saved-time" style="display:none;"></span>
          </span>
        </div>

        <div class="cadence-row-bot-right">
          <span class="cadence-bar-global-saved-wrap" style="display:none;">
            <button type="button" class="cadence-bar-global-saved"></button>
            <span class="cadence-row3-sep" aria-hidden="true"></span>
          </span>
          <div class="cadence-rule-slot">
            <span class="cadence-rule-status"><span class="cadence-rule-status-text">No rule</span><strong class="cadence-rule-rate" hidden></strong></span>
            <button type="button" data-rule-action="save" class="cadence-rule-action-btn is-save">
              <span class="cadence-rule-plus" aria-hidden="true">+</span>
              <span class="cadence-rule-btn-label">Save Rule</span>
              <span class="cadence-rule-clear-x" aria-hidden="true" hidden>\xD7</span>
            </button>
          </div>
        </div>
      </div>
    `;
      }
      bar.addEventListener(
        "click",
        (e) => {
          const clickedBtn = e && e.target && e.target.closest ? e.target.closest("button") : null;
          if (clickedBtn && e.detail > 0 && typeof clickedBtn.blur === "function") {
            clickedBtn.blur();
          }
        },
        { signal: lifecycleSignal }
      );
      const brandBtn = bar.querySelector(".cadence-brand-btn");
      if (brandBtn) {
        brandBtn.addEventListener(
          "click",
          (e) => {
            if (e && e.detail > 0 && typeof brandBtn.blur === "function") {
              brandBtn.blur();
            }
            if (e && e.shiftKey) {
              e.preventDefault();
              e.stopPropagation();
              toggleDebugHud();
              return;
            }
            safeSendMessage({ type: "CADENCE_OPEN_OPTIONS" });
          },
          { signal: lifecycleSignal }
        );
      }
      const globalSavedBtn = bar.querySelector(".cadence-bar-global-saved");
      if (globalSavedBtn) {
        globalSavedBtn.addEventListener(
          "click",
          (e) => {
            if (e && e.detail > 0 && typeof globalSavedBtn.blur === "function") {
              globalSavedBtn.blur();
            }
            safeSendMessage({ type: "CADENCE_OPEN_OPTIONS", panel: "02" });
          },
          { signal: lifecycleSignal }
        );
      }
      const collapseBtn = bar.querySelector(".cadence-collapse-btn");
      if (collapseBtn) {
        collapseBtn.addEventListener(
          "click",
          async (e) => {
            if (e && e.detail > 0 && typeof collapseBtn.blur === "function") {
              collapseBtn.blur();
            }
            const nextCollapsed = !(state.settings && state.settings.watchBarCollapsed);
            state.settings = {
              ...state.settings,
              watchBarCollapsed: nextCollapsed,
              settingsSchemaVersion: 10
            };
            renderInPageBar();
            if (barToastVisible) {
              positionBarToast();
            }
            await safeStorageSet({ settings: { ...state.settings } });
          },
          { signal: lifecycleSignal }
        );
      }
      bar.querySelectorAll(".cadence-speed-chip").forEach((btn) => {
        btn.addEventListener(
          "click",
          () => {
            const chosen = Number(btn.getAttribute("data-speed"));
            applySessionSpeedFromBar(chosen);
          },
          { signal: lifecycleSignal }
        );
      });
      bar.querySelectorAll(".cadence-seek-btn").forEach((btn) => {
        btn.addEventListener(
          "click",
          () => {
            const delta = Number(btn.getAttribute("data-seek")) || 0;
            applySeekFromBar(delta);
          },
          { signal: lifecycleSignal }
        );
      });
      const manualStopBtn = bar.querySelector(".cadence-manual-stop-btn");
      if (manualStopBtn) {
        manualStopBtn.addEventListener(
          "click",
          () => {
            if (isCurrentAdActive()) {
              showBarToast("Stop locked during ad", 2400, "ad");
              showPlayerToast("Stop locked during ad", true, true);
              return;
            }
            if (isAutoStoppedDisabled()) {
              return;
            }
            hideBarToast();
            cancelBannerCopyFade();
            if (isManualResumeReady()) {
              bannerProtectedUntil = 0;
              activeStoppedBannerReason = null;
              remainingState.isPaused = false;
              const existingBanner = document.querySelector(".cadence-stopped-banner");
              if (existingBanner) {
                existingBanner.classList.remove("cadence-visible");
              }
              syncManualStopButtonInPlace();
              postToBridge("COMMAND", { action: "RESUME_PLAYBACK" });
              return;
            }
            postToBridge("COMMAND", { action: "MANUAL_AUTO_STOP" });
          },
          { signal: lifecycleSignal }
        );
      }
      bar.querySelectorAll(".cadence-step-chip").forEach((btn) => {
        btn.addEventListener(
          "click",
          () => {
            const delta = Number(btn.getAttribute("data-step")) || 0;
            const base = getEffectiveSpeedForChannel(currentChannel);
            applySessionSpeedFromBar(base + delta);
          },
          { signal: lifecycleSignal }
        );
      });
      const resetBtn = bar.querySelector(".cadence-reset-chip");
      if (resetBtn) {
        resetBtn.addEventListener(
          "click",
          () => {
            if (isCurrentAdActive()) {
              showBarToast("Speed locked during ad", 2400, "ad");
              showPlayerToast("Speed locked during ad", true, true);
              return;
            }
            if (!hasActiveSessionOverride(currentChannel && currentChannel.videoId)) return;
            resetSessionSpeedFromBar();
          },
          { signal: lifecycleSignal }
        );
      }
      const ruleActionBtn = bar.querySelector(".cadence-rule-action-btn");
      if (ruleActionBtn) {
        ruleActionBtn.addEventListener(
          "click",
          async () => {
            if (isCurrentAdActive()) {
              showBarToast("Speed locked during ad", 2400, "ad");
              showPlayerToast("Speed locked during ad", true, true);
              return;
            }
            if (!currentChannel) {
              currentChannel = extractDomChannelFallback();
            }
            if (!currentChannel) return;
            const action = ruleActionBtn.getAttribute("data-rule-action");
            if (action === "clear") {
              await clearChannelRule(currentChannel);
              return;
            }
            if (action === "save" || action === "update") {
              const targetRate = clampSpeed(getEffectiveSpeedForChannel(currentChannel));
              const keepLiveCatchup = isLiveStreamForChannel(currentChannel) && currentChannel.videoId && Math.abs(targetRate - 1) > 0.015;
              sessionOverride = keepLiveCatchup ? { videoId: currentChannel.videoId, speed: targetRate } : { videoId: null, speed: null };
              const ok = await saveChannelSpeed(currentChannel, targetRate, "custom");
              if (ok) {
                const applied = getEffectiveSpeedForChannel(currentChannel);
                remainingState.playbackRate = applied;
                pushConfigToBridge(applied, true);
                postToBridge("COMMAND", { action: "SET_SPEED", speed: applied });
                renderInPageBar();
                showPlayerToast(
                  action === "update" ? `Updated Rule \u2192 ${formatDisplaySpeed(targetRate)}\xD7` : `Saved ${formatDisplaySpeed(targetRate)}\xD7 Rule`
                );
              }
            }
          },
          { signal: lifecycleSignal }
        );
      }
      const remainingSlotBtn = bar.querySelector(".cadence-remaining-slot");
      if (remainingSlotBtn) {
        remainingSlotBtn.addEventListener(
          "mouseleave",
          () => {
            const pendingTitle = remainingSlotBtn.getAttribute("data-pending-title");
            if (pendingTitle !== null) {
              remainingSlotBtn.removeAttribute("data-pending-title");
              if (remainingSlotBtn.title !== pendingTitle) {
                remainingSlotBtn.title = pendingTitle;
              }
            }
          },
          { signal: lifecycleSignal }
        );
        remainingSlotBtn.addEventListener(
          "click",
          () => {
            if (remainingSlotBtn.disabled) return;
            hideBarToast();
            const isNoDvrLive = Boolean(
              remainingState.isLive && remainingState.isDvrSupported === false
            );
            if (currentChannel && hasActiveSessionOverride(currentChannel.videoId)) {
              if (sessionOverride.speed > 1.01 || isNoDvrLive && sessionOverride.speed < 0.99) {
                sessionOverride = { videoId: null, speed: null };
              }
            }
            if (isNoDvrLive && currentChannel && currentChannel.videoId) {
              nonDvrClampedVideoId = currentChannel.videoId;
            }
            remainingState.isAtLiveHead = true;
            remainingState.dvrLagSec = 0;
            remainingState.isPaused = false;
            remainingState.playbackRate = 1;
            const headSpeed = getEffectiveSpeedForChannel(currentChannel);
            pushConfigToBridge(headSpeed, true);
            postToBridge("COMMAND", { action: "JUMP_TO_LIVE", clampSubOne: isNoDvrLive });
            renderInPageBar();
            showPlayerToast("Jumped to Live \xB7 1.0\xD7");
          },
          { signal: lifecycleSignal }
        );
      }
      return bar;
    }
    function patchWatchBarInPlace(bar, isCollapsed, forcePatch = false) {
      clearSessionOverrideIfMatchesBaseline(currentChannel);
      const adActive = isCurrentAdActive();
      const isLiveStream = !adActive && (remainingState.isLive || isAnyLiveStreamActive());
      const matchedRule = findMatchingRule(currentChannel);
      const ruleResolvedSpeed = matchedRule ? resolveSpeedForRule(matchedRule) : null;
      const baselineSpeed = getBaselineSpeedForChannel(currentChannel);
      const isSessionActive = hasActiveSessionOverride(currentChannel.videoId);
      const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
      const liveAtHead = !adActive && isLiveAtHeadForChannel(currentChannel);
      const dvrUnsupported = !adActive && Boolean(remainingState.isLive && remainingState.isDvrSupported === false);
      const isStepUpLiveBlocked = !adActive && liveAtHead && effectiveSpeed + 0.05 > 1.01;
      const liveBlockedTooltip = "Live edge locked \u2014 rewind stream to speed up";
      const dvrUnsupportedTooltip = "Rewind disabled on this live stream";
      const adBlockedTooltip = "Speed locked during ad";
      const adSkipBlockedTooltip = "Skip locked during ad";
      const modePrefix = adActive ? "Sponsored Ad" : isLiveStream ? "Streaming" : isSessionActive ? "Session Override" : matchedRule ? "Channel Rule" : "Default";
      const shortModePrefix = adActive ? "Ad" : isLiveStream ? "Live" : isSessionActive ? "Session" : matchedRule ? "Rule" : "Default";
      const displayedBarRate = adActive ? 1 : effectiveSpeed;
      const tooltip = adActive ? "Speed locked during ad" : isLiveStream ? liveAtHead ? "Live stream \u2014 1.0\xD7 at live edge" : isSessionActive ? "Live DVR catch-up active" : "Live DVR \u2014 1.0\xD7 until accelerated" : isSessionActive ? `Session Override \u2014 Baseline ${formatDisplaySpeed(baselineSpeed)}\xD7` : "Active playback speed source";
      const durationModel = computeDurationSlotModel();
      const savedTimeModel = computeSavedTimeModel();
      const autoStopped = !adActive && isAutoStoppedDisabled();
      const resumeReady = !adActive && !autoStopped && isManualResumeReady();
      const stopMode = adActive ? "ad" : autoStopped ? "auto-stopped" : resumeReady ? "play" : "stop";
      const channelLabel = currentChannel.channelName || "";
      const uiModeSig = computeBarUiModeSignature();
      if (bar.getAttribute("data-bar-ui-mode") !== uiModeSig) {
        bar.setAttribute("data-bar-ui-mode", uiModeSig);
      }
      const patchSig = [
        isCollapsed ? "collapsed" : "expanded",
        currentChannel.videoId || "",
        modePrefix,
        shortModePrefix,
        formatCompactSpeed(displayedBarRate),
        formatDisplaySpeed(baselineSpeed),
        matchedRule ? matchedRule.id || "rule" : "none",
        ruleResolvedSpeed !== null ? formatDisplaySpeed(ruleResolvedSpeed) : "",
        adActive ? "ad" : "ok",
        isLiveStream ? "live" : "vod",
        liveAtHead ? "head" : "behind",
        dvrUnsupported ? "nodvr" : "dvr",
        isSessionActive ? "sess" : "base",
        adActive ? "ad" : durationModel.mode,
        stopMode,
        channelLabel
      ].join("|");
      if (!forcePatch && bar.getAttribute("data-bar-patch-sig") === patchSig) {
        if (adActive) {
          applySavedTimeModelToBar(bar, { visible: false });
        } else {
          applyDurationModelToBar(bar, durationModel);
          applySavedTimeModelToBar(bar, savedTimeModel);
        }
        applyGlobalSavedTimeToBar(bar);
        domStats.barSkipped += 1;
        return;
      }
      bar.setAttribute("data-bar-patch-sig", patchSig);
      const sourceToneClass = adActive || isSessionActive ? "is-highlighted" : isLiveStream ? "is-live" : matchedRule ? "is-rule" : "is-default";
      const sourceReadout = bar.querySelector(".cadence-source-readout");
      if (sourceReadout) {
        const nextSourceClass = "cadence-source-readout " + sourceToneClass;
        if (sourceReadout.className !== nextSourceClass) {
          sourceReadout.className = nextSourceClass;
        }
        if (sourceReadout.title !== tooltip) {
          sourceReadout.title = tooltip;
        }
      }
      const sourceFullEl = bar.querySelector(".cadence-source-full");
      const sourceShortEl = bar.querySelector(".cadence-source-short");
      if (sourceFullEl && sourceShortEl) {
        if (sourceFullEl.textContent !== modePrefix) sourceFullEl.textContent = modePrefix;
        if (sourceShortEl.textContent !== shortModePrefix) sourceShortEl.textContent = shortModePrefix;
      } else {
        const sourceLabelEl = bar.querySelector(".cadence-source-label");
        if (sourceLabelEl && sourceLabelEl.textContent !== modePrefix) {
          sourceLabelEl.textContent = modePrefix;
        }
      }
      const rateValEl = bar.querySelector(".cadence-rate-value");
      const nextRateText = `${formatCompactSpeed(displayedBarRate)}\xD7`;
      if (rateValEl && rateValEl.textContent !== nextRateText) {
        rateValEl.textContent = nextRateText;
      }
      const adDividerEl = bar.querySelector(".cadence-ad-paused-divider");
      const adNoteEl = bar.querySelector(".cadence-ad-paused-note");
      const remainingWrapEl = bar.querySelector(".cadence-remaining-wrap");
      if (adDividerEl) {
        adDividerEl.style.display = adActive ? "" : "none";
      }
      if (adNoteEl) {
        adNoteEl.style.display = adActive ? "" : "none";
      }
      if (adActive) {
        if (remainingWrapEl && remainingWrapEl.style.display !== "none") {
          remainingWrapEl.style.display = "none";
        }
        applySavedTimeModelToBar(bar, { visible: false });
      } else {
        applyDurationModelToBar(bar, durationModel);
        applySavedTimeModelToBar(bar, savedTimeModel);
      }
      applyGlobalSavedTimeToBar(bar);
      const seekBackwardBlocked = adActive || dvrUnsupported;
      const seekForwardBlocked = adActive || liveAtHead || dvrUnsupported;
      bar.querySelectorAll(".cadence-speed-chip").forEach((chip) => {
        const spd = Number(chip.getAttribute("data-speed"));
        const isActive = !adActive && Math.abs(effectiveSpeed - spd) < 0.015;
        const isLiveBlocked = !adActive && liveAtHead && spd > 1.01;
        chip.classList.toggle("active", isActive);
        chip.classList.toggle("is-ad-blocked", adActive);
        chip.classList.toggle("is-live-blocked", isLiveBlocked);
        setAriaDisabledAttr(chip, adActive || isLiveBlocked);
        const chipTitle = adActive ? adBlockedTooltip : isLiveBlocked ? liveBlockedTooltip : `Set ${formatDisplaySpeed(spd)}\xD7 for this video session`;
        if (chip.title !== chipTitle) chip.title = chipTitle;
      });
      const backCapsule = bar.querySelector(".cadence-seek-capsule-back");
      if (backCapsule) {
        backCapsule.classList.toggle("is-ad-blocked", adActive);
        backCapsule.classList.toggle("is-live-blocked", !adActive && dvrUnsupported);
      }
      const fwdCapsule = bar.querySelector(".cadence-seek-capsule-fwd");
      if (fwdCapsule) {
        fwdCapsule.classList.toggle("is-ad-blocked", adActive);
        fwdCapsule.classList.toggle("is-live-blocked", !adActive && (liveAtHead || dvrUnsupported));
      }
      bar.querySelectorAll(".cadence-seek-btn").forEach((btn) => {
        const sec = Number(btn.getAttribute("data-seek")) || 0;
        const isBack = sec < 0;
        const blocked = isBack ? seekBackwardBlocked : seekForwardBlocked;
        if (isCollapsed) {
          btn.classList.toggle("is-ad-blocked", adActive);
          btn.classList.toggle(
            "is-live-blocked",
            !adActive && (isBack ? dvrUnsupported : liveAtHead || dvrUnsupported)
          );
        }
        setAriaDisabledAttr(btn, blocked);
        const seekTitle = adActive ? adSkipBlockedTooltip : dvrUnsupported ? dvrUnsupportedTooltip : !isBack && liveAtHead ? "Stream is at live edge" : isBack ? `Replay ${Math.abs(sec)}s` : `Skip ahead ${sec}s`;
        if (btn.title !== seekTitle) btn.title = seekTitle;
      });
      bar.querySelectorAll(".cadence-step-chip").forEach((btn) => {
        const step = Number(btn.getAttribute("data-step")) || 0;
        const isUp = step > 0;
        const liveBlocked = isUp && isStepUpLiveBlocked;
        btn.classList.toggle("is-ad-blocked", adActive);
        btn.classList.toggle("is-live-blocked", liveBlocked);
        setAriaDisabledAttr(btn, adActive || liveBlocked);
        const stepTitle = adActive ? adBlockedTooltip : liveBlocked ? liveBlockedTooltip : isUp ? "Increase speed by 0.05\xD7 (this video)" : "Decrease speed by 0.05\xD7 (this video)";
        if (btn.title !== stepTitle) btn.title = stepTitle;
      });
      const resetBtn = bar.querySelector(".cadence-reset-chip");
      if (resetBtn) {
        resetBtn.classList.toggle("is-active", !adActive && isSessionActive);
        resetBtn.classList.toggle("is-ad-blocked", adActive);
        const shouldDisableReset = !adActive && !isSessionActive;
        if (resetBtn.disabled !== shouldDisableReset) {
          resetBtn.disabled = shouldDisableReset;
        }
        setAriaDisabledAttr(resetBtn, adActive);
        const resetTitle = adActive ? adBlockedTooltip : isLiveStream ? "Reset to Live (1.0\xD7)" : `Reset to ${matchedRule ? "Channel Rule" : "Default"} (${formatDisplaySpeed(baselineSpeed)}\xD7)`;
        if (resetBtn.title !== resetTitle) resetBtn.title = resetTitle;
      }
      const ruleStatusTextEl = bar.querySelector(".cadence-rule-status-text");
      const ruleRateEl = bar.querySelector(".cadence-rule-rate");
      const ruleBtn = bar.querySelector(".cadence-rule-action-btn");
      const rulePlusEl = bar.querySelector(".cadence-rule-plus");
      const ruleClearXEl = bar.querySelector(".cadence-rule-clear-x");
      const ruleBtnLabelEl = bar.querySelector(".cadence-rule-btn-label");
      if (ruleStatusTextEl && ruleRateEl && ruleBtn && rulePlusEl && ruleClearXEl && ruleBtnLabelEl) {
        const chTitle = channelLabel || "this channel";
        const chShortTitle = channelLabel || "channel";
        if (!matchedRule) {
          const saveTargetRate = adActive ? baselineSpeed : effectiveSpeed;
          if (ruleStatusTextEl.textContent !== "No rule") ruleStatusTextEl.textContent = "No rule";
          ruleRateEl.hidden = true;
          ruleBtn.setAttribute("data-rule-action", "save");
          ruleBtn.classList.add("is-save");
          ruleBtn.classList.remove("is-update", "is-clear");
          ruleBtn.classList.toggle("is-ad-blocked", adActive);
          setAriaDisabledAttr(ruleBtn, adActive);
          const nextTitle = adActive ? adBlockedTooltip : `Save ${formatDisplaySpeed(saveTargetRate)}\xD7 Rule for ${chTitle}`;
          if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
          rulePlusEl.hidden = false;
          ruleClearXEl.hidden = true;
          const nextLabel = `Save ${formatDisplaySpeed(saveTargetRate)}\xD7 Rule`;
          if (ruleBtnLabelEl.textContent !== nextLabel) ruleBtnLabelEl.textContent = nextLabel;
        } else if (isSessionActive && !adActive) {
          if (ruleStatusTextEl.textContent !== "Channel Rule: ") {
            ruleStatusTextEl.textContent = "Channel Rule: ";
          }
          const rateStr = `${formatDisplaySpeed(ruleResolvedSpeed)}\xD7`;
          if (ruleRateEl.textContent !== rateStr) ruleRateEl.textContent = rateStr;
          ruleRateEl.hidden = false;
          ruleBtn.setAttribute("data-rule-action", "update");
          ruleBtn.classList.add("is-update");
          ruleBtn.classList.remove("is-save", "is-clear", "is-ad-blocked");
          setAriaDisabledAttr(ruleBtn, false);
          const nextTitle = `Update ${chShortTitle} Rule (${formatDisplaySpeed(ruleResolvedSpeed)}\xD7 \u2192 ${formatDisplaySpeed(effectiveSpeed)}\xD7)`;
          if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
          rulePlusEl.hidden = true;
          ruleClearXEl.hidden = true;
          const nextLabel = `Update \u2192 ${formatDisplaySpeed(effectiveSpeed)}\xD7`;
          if (ruleBtnLabelEl.textContent !== nextLabel) ruleBtnLabelEl.textContent = nextLabel;
        } else {
          if (ruleStatusTextEl.textContent !== "Channel Rule: ") {
            ruleStatusTextEl.textContent = "Channel Rule: ";
          }
          const rateStr = `${formatDisplaySpeed(ruleResolvedSpeed)}\xD7`;
          if (ruleRateEl.textContent !== rateStr) ruleRateEl.textContent = rateStr;
          ruleRateEl.hidden = false;
          ruleBtn.setAttribute("data-rule-action", "clear");
          ruleBtn.classList.add("is-clear");
          ruleBtn.classList.remove("is-save", "is-update");
          ruleBtn.classList.toggle("is-ad-blocked", adActive);
          setAriaDisabledAttr(ruleBtn, adActive);
          const nextTitle = adActive ? adBlockedTooltip : `Remove ${chShortTitle} Channel Rule`;
          if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
          rulePlusEl.hidden = true;
          ruleClearXEl.hidden = false;
          if (ruleBtnLabelEl.textContent !== "Clear") ruleBtnLabelEl.textContent = "Clear";
        }
      }
      syncManualStopButtonInPlace();
      if (!forcePatch) {
        domStats.barPatched += 1;
      }
    }
    function renderInPageBar() {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      try {
        const legacyOwnerBar = document.getElementById("cadence-owner-bar");
        if (legacyOwnerBar) {
          legacyOwnerBar.remove();
        }
        let existing = document.getElementById("cadence-watch-bar");
        if (existing && existing.getAttribute("data-cadence-instance") !== INSTANCE_TOKEN) {
          existing.remove();
          existing = null;
        }
        if (!isWatchLocation()) {
          clearBarMountRetry();
          hideBarToast(true);
          disconnectBarResizeObserver();
          if (existing) existing.remove();
          renderUpdateNoticeBanner();
          return;
        }
        if (!currentChannel) {
          currentChannel = extractDomChannelFallback();
        }
        if (!state.settings.enabled || !state.settings.showInPageControlBar || !currentChannel) {
          clearBarMountRetry();
          hideBarToast(true);
          disconnectBarResizeObserver();
          if (existing) existing.remove();
          renderUpdateNoticeBanner();
          return;
        }
        const mountPoint = resolveWatchBarMountPoint();
        if (!mountPoint || !mountPoint.container) {
          scheduleBarMountRetryIfNeeded();
          return;
        }
        clearBarMountRetry();
        const isCollapsed = Boolean(state.settings && state.settings.watchBarCollapsed);
        const layoutKey = isCollapsed ? "collapsed" : "expanded";
        let bar = existing;
        let justBuilt = false;
        if (bar && bar.getAttribute("data-bar-layout") === layoutKey) {
          if (bar.parentElement !== mountPoint.container) {
            if (mountPoint.beforeNode && mountPoint.beforeNode.parentElement === mountPoint.container) {
              mountPoint.container.insertBefore(bar, mountPoint.beforeNode);
            } else {
              mountPoint.container.prepend(bar);
            }
            ensureBarResizeObserver(bar);
          }
          patchWatchBarInPlace(bar, isCollapsed, false);
        } else {
          justBuilt = true;
          domStats.barBuilt += 1;
          bar = buildWatchBarSkeleton(isCollapsed);
          patchWatchBarInPlace(bar, isCollapsed, true);
          if (existing && existing.parentElement === mountPoint.container) {
            existing.replaceWith(bar);
          } else {
            if (existing) existing.remove();
            if (mountPoint.beforeNode && mountPoint.beforeNode.parentElement === mountPoint.container) {
              mountPoint.container.insertBefore(bar, mountPoint.beforeNode);
            } else {
              mountPoint.container.prepend(bar);
            }
          }
          ensureBarResizeObserver(bar);
        }
        renderUpdateNoticeBanner();
        scheduleBarLayoutSync(bar);
        if (barToastVisible) {
          positionBarToast();
        }
        if (debugHudEnabled && (justBuilt || domStats.barPatched > 0)) {
          ensureDebugHudDom();
          updateDebugHud();
        }
      } catch (err) {
        const orphan = document.getElementById("cadence-watch-bar");
        if (orphan && orphan.children.length === 0) {
          orphan.remove();
        }
      }
    }
    function handleLeftWatchPage() {
      currentChannel = null;
      sessionOverride = { videoId: null, speed: null };
      nonDvrClampedVideoId = null;
      cancelBannerCopyFade();
      stoppedBannerVideoId = null;
      activeStoppedBannerReason = null;
      watchLaterState = { videoId: null, status: "idle" };
      remainingState = {
        videoId: null,
        rawRemainingSec: null,
        rawDurationSec: null,
        playbackRate: null,
        isAd: false,
        isLive: false,
        isAtLiveHead: false,
        isDvrSupported: true,
        dvrLagSec: null,
        isPaused: false,
        hidden: true
      };
      lastToastedVideoId = null;
      clearBarMountRetry();
      hideBarToast(true);
      removeDebugHud(false);
      disconnectBarResizeObserver();
      disconnectStoppedBannerResizeObserver();
      const existingNotice = document.getElementById("cadence-update-notice");
      if (existingNotice) existingNotice.remove();
      const existingBar = document.getElementById("cadence-watch-bar");
      if (existingBar) existingBar.remove();
      const legacyBar = document.getElementById("cadence-owner-bar");
      if (legacyBar) legacyBar.remove();
      const existingBanner = document.querySelector(".cadence-stopped-banner");
      if (existingBanner) existingBanner.classList.remove("cadence-visible");
      activeSpeed = Number(state.settings.defaultSpeed) || 1;
      safeSendMessage({
        type: "CADENCE_UPDATE_BADGE",
        enabled: false,
        speed: null
      });
    }
    function applyForCurrentChannel(allowToast = false) {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (!isWatchLocation()) {
        maybeRedirectShortsInContent();
        handleLeftWatchPage();
        return;
      }
      if (!currentChannel) {
        currentChannel = extractDomChannelFallback();
      }
      if (!currentChannel) return;
      if (!state.settings.enabled || !state.settings.perChannelSpeedEnabled && !hasActiveSessionOverride(currentChannel.videoId)) {
        pushConfigToBridge(1, false);
        renderInPageBar();
        return;
      }
      clearSessionOverrideIfMatchesBaseline(currentChannel);
      const adActive = isCurrentAdActive();
      const rule = findMatchingRule(currentChannel);
      const speed = getEffectiveSpeedForChannel(currentChannel);
      pushConfigToBridge(speed, true);
      if (adActive) {
        safeSendMessage({
          type: "CADENCE_UPDATE_BADGE",
          enabled: isWatchLocation() && Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
          speed: isWatchLocation() ? 1 : null
        });
      }
      renderInPageBar();
      if (allowToast && !adActive && !currentChannel.isAd && !currentChannel.isPreview && currentChannel.videoId && lastToastedVideoId !== currentChannel.videoId) {
        lastToastedVideoId = currentChannel.videoId;
        if (hasActiveSessionOverride(currentChannel.videoId)) {
          const suffix = rule ? `Rule ${formatDisplaySpeed(getBaselineSpeedForChannel(currentChannel))}\xD7 unchanged` : isLiveStreamForChannel(currentChannel) ? "Live DVR" : "This video only";
          showPlayerToast(`Session ${formatDisplaySpeed(speed)}\xD7 \xB7 ${suffix}`);
        } else if (isLiveStreamForChannel(currentChannel)) {
          const vodBaseline = getBaselineSpeedForChannel(currentChannel);
          showPlayerToast(
            rule && Math.abs(vodBaseline - 1) > 0.015 ? `1.0\xD7 \xB7 Live (Rule ${formatDisplaySpeed(vodBaseline)}\xD7 for VOD)` : "1.0\xD7 \xB7 Live"
          );
        } else {
          const presetObj = rule && rule.presetId !== "custom" ? state.presets.find((p) => p.id === rule.presetId) : null;
          const suffix = presetObj ? ` \xB7 ${presetObj.label}` : rule ? " \xB7 Channel Rule" : " \xB7 Default";
          showPlayerToast(`${formatDisplaySpeed(speed)}\xD7${suffix}`);
        }
      }
    }
    window.addEventListener(
      "message",
      async (event) => {
        if (isDestroyed || !isExtensionContextValid()) {
          teardownInstance();
          return;
        }
        if (event.source !== window || !event.data || event.data.source !== "CADENCE_MAIN_BRIDGE") {
          return;
        }
        try {
          const { type, payload } = event.data;
          if (type === "LEFT_WATCH_PAGE") {
            handleLeftWatchPage();
          } else if (type === "AD_STATE_CHANGE" && payload) {
            const adNow = Boolean(payload.isAd);
            remainingState.isAd = adNow;
            if (currentChannel) {
              currentChannel = { ...currentChannel, isAd: adNow };
            }
            if (adNow) {
              remainingState.hidden = true;
              if (barToastReason === "live") {
                hideBarToast();
              }
              safeSendMessage({
                type: "CADENCE_UPDATE_BADGE",
                enabled: isWatchLocation() && Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
                speed: isWatchLocation() ? 1 : null
              });
              renderInPageBar();
            } else {
              if (barToastReason === "ad") {
                hideBarToast();
              }
              if (!currentChannel) {
                currentChannel = extractDomChannelFallback();
              }
              if (currentChannel && state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasActiveSessionOverride(currentChannel.videoId))) {
                const restoredSpeed = getEffectiveSpeedForChannel(currentChannel);
                const restoredSession = hasActiveSessionOverride(currentChannel.videoId);
                remainingState.playbackRate = restoredSpeed;
                pushConfigToBridge(restoredSpeed, true);
                postToBridge("COMMAND", { action: "SET_SPEED", speed: restoredSpeed });
                renderInPageBar();
                if (restoredSession) {
                  showPlayerToast(`Restored Session ${formatDisplaySpeed(restoredSpeed)}\xD7`);
                }
              } else {
                renderInPageBar();
              }
            }
          } else if (type === "AD_SPEED_BLOCKED") {
            remainingState.isAd = true;
            if (currentChannel) {
              currentChannel = { ...currentChannel, isAd: true };
            }
            if (state.settings.enabled) {
              renderInPageBar();
              showBarToast("Speed locked during ad", 2400, "ad");
              showPlayerToast("Speed locked during ad", true, true);
            }
          } else if (type === "AD_SKIP_BLOCKED") {
            remainingState.isAd = true;
            if (currentChannel) {
              currentChannel = { ...currentChannel, isAd: true };
            }
            if (state.settings.enabled) {
              renderInPageBar();
              showBarToast("Skip locked during ad", 2400, "ad");
              showPlayerToast("Skip locked during ad", true, true);
            }
          } else if (type === "AD_STOP_BLOCKED") {
            remainingState.isAd = true;
            if (currentChannel) {
              currentChannel = { ...currentChannel, isAd: true };
            }
            if (state.settings.enabled) {
              renderInPageBar();
              showBarToast("Stop locked during ad", 2400, "ad");
              showPlayerToast("Stop locked during ad", true, true);
            }
          } else if (type === "LIVE_HEAD_SKIP_BLOCKED") {
            remainingState.isLive = true;
            remainingState.isAtLiveHead = true;
            if (state.settings.enabled) {
              renderInPageBar();
              showBarToast("Stream is currently at live end", 2400, "live");
              showPlayerToast("Stream is currently at live end", true, true);
            }
          } else if (type === "LIVE_DVR_UNAVAILABLE") {
            remainingState.isLive = true;
            remainingState.isDvrSupported = false;
            if (state.settings.enabled) {
              renderInPageBar();
              showBarToast("Rewind unavailable on this live stream", 2400, "live");
              showPlayerToast("Rewind unavailable on this live stream", true, true);
            }
          } else if (type === "NON_DVR_FORCED_CATCHUP") {
            sessionOverride = { videoId: null, speed: null };
            const caughtVid = currentChannel && currentChannel.videoId || payload && payload.videoId || null;
            if (caughtVid) {
              nonDvrClampedVideoId = caughtVid;
            }
            remainingState.isLive = true;
            remainingState.isAtLiveHead = true;
            remainingState.isDvrSupported = false;
            remainingState.dvrLagSec = 0;
            remainingState.isPaused = false;
            remainingState.playbackRate = 1;
            if (state.settings.enabled) {
              const headSpeed = currentChannel ? getEffectiveSpeedForChannel(currentChannel) : 1;
              pushConfigToBridge(headSpeed, Boolean(state.settings.perChannelSpeedEnabled));
              renderInPageBar();
              showPlayerToast("Caught up to Live \xB7 1.0\xD7", true, false);
            }
          } else if (type === "LIVE_CAUGHT_UP") {
            const fromSeek = Boolean(payload && payload.fromSeek);
            const hadFastRate = activeSpeed > 1.01 || Boolean(
              currentChannel && hasActiveSessionOverride(currentChannel.videoId) && sessionOverride.speed > 1.01
            );
            if (currentChannel && hasActiveSessionOverride(currentChannel.videoId) && sessionOverride.speed > 1.01) {
              sessionOverride = { videoId: null, speed: null };
            }
            remainingState.isLive = true;
            remainingState.isAtLiveHead = true;
            remainingState.dvrLagSec = 0;
            remainingState.isPaused = false;
            remainingState.playbackRate = 1;
            if (state.settings.enabled) {
              const headSpeed = currentChannel ? getEffectiveSpeedForChannel(currentChannel) : 1;
              pushConfigToBridge(headSpeed, Boolean(state.settings.perChannelSpeedEnabled));
              renderInPageBar();
              if (fromSeek) {
                showPlayerToast("Synced to Live \xB7 1.0\xD7");
              } else if (hadFastRate) {
                showPlayerToast("Caught up to Live \xB7 1.0\xD7");
              }
            }
          } else if (type === "TIME_REMAINING_UPDATE" && payload) {
            const prevAd = Boolean(remainingState.isAd);
            const prevLiveAtHead = Boolean(remainingState.isLive && remainingState.isAtLiveHead);
            const prevIsLive = Boolean(remainingState.isLive);
            const prevVideoId = remainingState.videoId;
            const isNewVideo = Boolean(payload.videoId && prevVideoId && payload.videoId !== prevVideoId);
            remainingState = {
              videoId: payload.videoId || null,
              rawRemainingSec: typeof payload.rawRemainingSec === "number" ? payload.rawRemainingSec : null,
              rawDurationSec: typeof payload.rawDurationSec === "number" ? payload.rawDurationSec : null,
              bankedSavedSec: isNewVideo ? typeof payload.bankedSavedSec === "number" ? payload.bankedSavedSec : 0 : typeof payload.bankedSavedSec === "number" ? payload.bankedSavedSec : remainingState.bankedSavedSec || 0,
              savedTimeModel: payload.savedTimeModel || {
                visible: false,
                tone: "neutral",
                text: "",
                title: ""
              },
              playbackRate: typeof payload.playbackRate === "number" ? payload.playbackRate : null,
              isAd: Boolean(payload.isAd),
              isLive: Boolean(payload.isLive),
              isAtLiveHead: Boolean(payload.isAtLiveHead),
              isDvrSupported: payload.isDvrSupported !== false,
              dvrLagSec: typeof payload.dvrLagSec === "number" ? payload.dvrLagSec : null,
              isPaused: Boolean(payload.isPaused),
              hidden: Boolean(payload.hidden)
            };
            const existingBanner = document.querySelector(".cadence-stopped-banner");
            const isBannerVisible = Boolean(
              existingBanner && existingBanner.classList.contains("cadence-visible")
            );
            const isDifferentBannerVideo = Boolean(
              remainingState.videoId && stoppedBannerVideoId && remainingState.videoId !== stoppedBannerVideoId
            );
            if (isDifferentBannerVideo) {
              if (existingBanner) {
                cancelBannerCopyFade(existingBanner);
                existingBanner.classList.remove("cadence-visible");
              }
              stoppedBannerVideoId = null;
              activeStoppedBannerReason = null;
            } else if (activeStoppedBannerReason === "manual") {
              if (!remainingState.isPaused && Date.now() > bannerProtectedUntil) {
                if (existingBanner) {
                  cancelBannerCopyFade(existingBanner);
                  existingBanner.classList.remove("cadence-visible");
                }
                activeStoppedBannerReason = null;
              }
            } else if (activeStoppedBannerReason === "endcards") {
            } else if (!remainingState.isLive && typeof remainingState.rawRemainingSec === "number" && remainingState.rawRemainingSec > 1.5 && Date.now() > bannerProtectedUntil) {
              if (existingBanner && isBannerVisible) {
                cancelBannerCopyFade(existingBanner);
                existingBanner.classList.remove("cadence-visible");
              }
              activeStoppedBannerReason = null;
            }
            syncManualStopButtonInPlace();
            const nowLiveAtHead = Boolean(remainingState.isLive && remainingState.isAtLiveHead);
            const hasAboveOneOverride = Boolean(
              currentChannel && hasActiveSessionOverride(currentChannel.videoId) && sessionOverride.speed > 1.01
            );
            if (prevAd !== remainingState.isAd) {
              if (!remainingState.isAd && barToastReason === "ad") {
                hideBarToast();
              }
              if (!remainingState.isAd && currentChannel && state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasActiveSessionOverride(currentChannel.videoId))) {
                const restoredSpeed = getEffectiveSpeedForChannel(currentChannel);
                pushConfigToBridge(restoredSpeed, true);
                postToBridge("COMMAND", { action: "SET_SPEED", speed: restoredSpeed });
              }
              renderInPageBar();
            } else if (nowLiveAtHead && (!prevLiveAtHead || hasAboveOneOverride || activeSpeed > 1.01)) {
              if (hasAboveOneOverride) {
                sessionOverride = { videoId: null, speed: null };
              }
              if (currentChannel && state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasActiveSessionOverride(currentChannel.videoId))) {
                const clampedSpeed = getEffectiveSpeedForChannel(currentChannel);
                remainingState.playbackRate = clampedSpeed;
                pushConfigToBridge(clampedSpeed, true);
              }
              renderInPageBar();
            } else if (prevLiveAtHead && !nowLiveAtHead && remainingState.isLive) {
              if (barToastReason === "live") hideBarToast();
              if (currentChannel && state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasActiveSessionOverride(currentChannel.videoId))) {
                const dvrSpeed = getEffectiveSpeedForChannel(currentChannel);
                remainingState.playbackRate = dvrSpeed;
                pushConfigToBridge(dvrSpeed, true);
                if (Math.abs(dvrSpeed - 1) > 0.015) {
                  postToBridge("COMMAND", { action: "SET_SPEED", speed: dvrSpeed });
                }
              }
              renderInPageBar();
            } else if (prevIsLive !== remainingState.isLive) {
              if (!remainingState.isLive && barToastReason === "live") hideBarToast();
              if (currentChannel && state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasActiveSessionOverride(currentChannel.videoId))) {
                const nextSpeed = getEffectiveSpeedForChannel(currentChannel);
                remainingState.playbackRate = nextSpeed;
                pushConfigToBridge(nextSpeed, true);
                postToBridge("COMMAND", { action: "SET_SPEED", speed: nextSpeed });
              }
              renderInPageBar();
            } else {
              updateRemainingReadoutInPlace();
            }
          } else if (type === "LIVE_HEAD_SPEED_BLOCKED") {
            if (currentChannel && hasActiveSessionOverride(currentChannel.videoId) && sessionOverride.speed > 1.01) {
              sessionOverride = { videoId: null, speed: null };
            }
            remainingState.isLive = true;
            remainingState.isAtLiveHead = true;
            remainingState.playbackRate = 1;
            if (state.settings.enabled) {
              pushConfigToBridge(1, Boolean(state.settings.perChannelSpeedEnabled));
              renderInPageBar();
              showBarToast("Stream is currently at live end", 2400, "live");
              showPlayerToast("Stream is currently at live end", true, true);
            }
          } else if (type === "NAVIGATION_PREVIEW" && payload && payload.videoId) {
            if (sessionOverride.videoId !== payload.videoId) {
              sessionOverride = { videoId: null, speed: null };
            }
            if (nonDvrClampedVideoId && nonDvrClampedVideoId !== payload.videoId) {
              nonDvrClampedVideoId = null;
            }
            if (remainingState.videoId !== payload.videoId) {
              hideBarToast();
              remainingState = {
                videoId: payload.videoId,
                rawRemainingSec: null,
                rawDurationSec: null,
                playbackRate: null,
                isAd: false,
                isLive: false,
                isAtLiveHead: false,
                isDvrSupported: true,
                dvrLagSec: null,
                isPaused: false,
                hidden: true
              };
            }
            const hasChannelHint = Boolean(
              payload.channelId || payload.handle || payload.channelName
            );
            let previewSpeed = Number(state.settings.defaultSpeed) || 1;
            if (!state.settings.enabled || !state.settings.perChannelSpeedEnabled) {
              previewSpeed = 1;
            } else if (hasChannelHint) {
              const rule = findMatchingRule(payload);
              previewSpeed = resolveSpeedForRule(rule);
            }
            activeSpeed = clampSpeed(previewSpeed);
            postToBridge("CONFIG_UPDATE", {
              enabled: state.settings.enabled,
              perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
              convertShortsToWatch: state.settings.convertShortsToWatch !== false,
              disableVideoPreviews: state.settings.disableVideoPreviews !== false,
              showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
              showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
              stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
              defaultSpeed: Number(state.settings.defaultSpeed) || 1,
              targetSpeed: activeSpeed,
              debugHudEnabled: Boolean(debugHudEnabled)
            });
            if (isWatchLocation()) {
              safeSendMessage({
                type: "CADENCE_UPDATE_BADGE",
                enabled: Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
                speed: activeSpeed
              });
            }
          } else if (type === "VIDEO_DETECTED" && payload) {
            const prevVideoId = currentChannel ? currentChannel.videoId : null;
            const wasChannelAd = Boolean(currentChannel && currentChannel.isAd);
            if (payload.videoId && payload.videoId !== prevVideoId) {
              hideBarToast();
              cancelBannerCopyFade();
              stoppedBannerVideoId = payload.videoId;
              activeStoppedBannerReason = null;
              watchLaterState = { videoId: payload.videoId, status: "idle" };
              if (nonDvrClampedVideoId && nonDvrClampedVideoId !== payload.videoId) {
                nonDvrClampedVideoId = null;
              }
              if (sessionOverride.videoId !== payload.videoId) {
                sessionOverride = { videoId: null, speed: null };
              }
              if (remainingState.videoId !== payload.videoId) {
                remainingState = {
                  videoId: payload.videoId,
                  rawRemainingSec: null,
                  rawDurationSec: null,
                  bankedSavedSec: 0,
                  savedTimeModel: { visible: false, tone: "neutral", text: "", title: "" },
                  playbackRate: null,
                  isAd: Boolean(payload.isAd),
                  isLive: Boolean(!payload.isAd && payload.isLive),
                  isAtLiveHead: false,
                  isDvrSupported: true,
                  dvrLagSec: null,
                  isPaused: false,
                  hidden: true
                };
              }
              if (!payload.isAd && payload.isLive && !remainingState.isLive) {
                remainingState.isLive = true;
              }
              barMountAttempts = 0;
              const existingBanner = document.querySelector(".cadence-stopped-banner");
              if (existingBanner) {
                existingBanner.classList.remove("cadence-visible");
              }
            }
            remainingState.isAd = Boolean(payload.isAd);
            if (wasChannelAd && !payload.isAd && barToastReason === "ad") {
              hideBarToast();
            }
            currentChannel = payload;
            applyForCurrentChannel(true);
          } else if (type === "MANUAL_RATE_CHANGE" && payload) {
            if (!state.settings.enabled) return;
            if (isCurrentAdActive()) {
              renderInPageBar();
              showBarToast("Speed locked during ad", 2400, "ad");
              showPlayerToast("Speed locked during ad", true, true);
              return;
            }
            if (payload && payload.channelName) {
              currentChannel = payload;
            } else if (!currentChannel) {
              currentChannel = extractDomChannelFallback();
            }
            if (!currentChannel) return;
            const cleanManualSpeed = clampSpeed(payload.speed);
            if (isLiveAtHeadForChannel(currentChannel) && cleanManualSpeed > 1.01) {
              sessionOverride = { videoId: null, speed: null };
              remainingState.playbackRate = 1;
              pushConfigToBridge(1, true);
              postToBridge("COMMAND", { action: "SET_SPEED", speed: 1 });
              renderInPageBar();
              showBarToast("Stream is currently at live end", 2400, "live");
              showPlayerToast("Stream is currently at live end", true, true);
              return;
            }
            hideBarToast();
            if (cleanManualSpeed < 0.99) {
              nonDvrClampedVideoId = null;
            }
            const liveNow = isLiveStreamForChannel(currentChannel);
            const matchedRule = findMatchingRule(currentChannel);
            const vodBaselineSpeed = getBaselineSpeedForChannel(currentChannel);
            const activeBaselineSpeed = getActiveBaselineSpeedForChannel(currentChannel);
            const activeVid = currentChannel.videoId || payload.videoId || "active";
            const wasOverridden = hasActiveSessionOverride(activeVid);
            if (Math.abs(cleanManualSpeed - activeBaselineSpeed) < 0.015) {
              sessionOverride = { videoId: null, speed: null };
              const effectiveBaseline = getEffectiveSpeedForChannel(currentChannel);
              pushConfigToBridge(effectiveBaseline, true);
              renderInPageBar();
              const baselineLabel = liveNow ? "Live" : matchedRule ? "Channel Rule" : "Default";
              showPlayerToast(
                wasOverridden ? `Restored ${formatDisplaySpeed(effectiveBaseline)}\xD7 (${baselineLabel})` : `${formatDisplaySpeed(effectiveBaseline)}\xD7 \xB7 ${baselineLabel}`
              );
            } else {
              sessionOverride = {
                videoId: activeVid,
                speed: cleanManualSpeed
              };
              pushConfigToBridge(sessionOverride.speed, true);
              renderInPageBar();
              const suffix = liveNow ? matchedRule ? `Live DVR \xB7 Rule ${formatDisplaySpeed(vodBaselineSpeed)}\xD7 unchanged` : "Live DVR" : matchedRule ? `Rule ${formatDisplaySpeed(vodBaselineSpeed)}\xD7 unchanged` : "This video only";
              showPlayerToast(
                `Session ${formatDisplaySpeed(sessionOverride.speed)}\xD7 \xB7 ${suffix}`
              );
            }
          } else if (type === "DEBUG_HUD_TICK" && payload) {
            latestBridgeDebugSnapshot = payload;
            if (debugHudEnabled) {
              updateDebugHud();
            }
          } else if (type === "TIME_SAVED_DELTA" && payload && payload.deltaSec) {
            safeSendMessage({
              type: "CADENCE_ADD_TIME_SAVED",
              deltaSec: payload.deltaSec
            });
          } else if (type === "PLAYBACK_STOPPED") {
            if (payload && typeof payload.bankedSavedSec === "number") {
              remainingState.bankedSavedSec = payload.bankedSavedSec;
            }
            const stoppedVid = payload && payload.videoId || currentChannel && currentChannel.videoId || null;
            if (stoppedVid) {
              stoppedBannerVideoId = stoppedVid;
              if (watchLaterState.videoId !== stoppedVid) {
                watchLaterState = { videoId: stoppedVid, status: "idle" };
              }
            }
            if (state.settings && state.settings.showWatchLaterRemoveAction === false) {
              watchLaterState.status = "idle";
            } else if (payload && payload.watchLaterRemoved) {
              watchLaterState.status = "removed";
            } else if (payload && payload.inWatchLater && watchLaterState.status !== "removed") {
              watchLaterState.status = "available";
            }
            if ((payload && payload.stopReason) === "manual" || !payload || !payload.stopReason || payload.stopReason === "auto") {
              remainingState.isPaused = true;
            }
            showStoppedBanner(
              Boolean(payload && payload.hasPlaylist),
              stoppedVid,
              payload && payload.stopReason || "auto"
            );
            syncManualStopButtonInPlace();
          } else if (type === "END_CARDS_HIDDEN") {
            if (activeStoppedBannerReason === "endcards") {
              const existingBanner = document.querySelector(".cadence-stopped-banner");
              cancelBannerCopyFade(existingBanner);
              if (existingBanner) {
                existingBanner.classList.remove("cadence-visible");
              }
              activeStoppedBannerReason = null;
              syncManualStopButtonInPlace();
            }
          } else if (type === "WATCH_LATER_STATUS" && payload) {
            const eventVid = payload.videoId || null;
            const activeBannerVid = stoppedBannerVideoId || currentChannel && currentChannel.videoId || null;
            if (eventVid && activeBannerVid && eventVid !== activeBannerVid) {
              return;
            }
            const targetVid = eventVid || activeBannerVid;
            if (state.settings && state.settings.showWatchLaterRemoveAction === false) {
              watchLaterState = { videoId: targetVid, status: "idle" };
            } else if (payload.removed) {
              watchLaterState = { videoId: targetVid, status: "removed" };
            } else if (payload.error) {
              watchLaterState = { videoId: targetVid, status: "error" };
            } else if (payload.inWatchLater) {
              watchLaterState = { videoId: targetVid, status: "available" };
            } else if (watchLaterState.status !== "removed") {
              watchLaterState = { videoId: targetVid, status: "idle" };
            }
            const existingBanner = document.querySelector(".cadence-stopped-banner");
            if (existingBanner) {
              syncStoppedBannerWatchLaterUi(existingBanner);
            }
          }
        } catch (_) {
          if (!isExtensionContextValid()) {
            teardownInstance();
          }
        }
      },
      { signal: lifecycleSignal }
    );
    try {
      chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (isDestroyed || !isExtensionContextValid()) {
          teardownInstance();
          return false;
        }
        if (msg && msg.type === "CADENCE_GET_ACTIVE_CHANNEL") {
          if (!isWatchLocation()) {
            sendResponse({ channel: null });
            return false;
          }
          if (!currentChannel || !currentChannel.channelName) {
            currentChannel = extractDomChannelFallback();
          }
          const video = document.querySelector("ytd-watch-flexy video.html5-main-video") || document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video.html5-main-video");
          const adActive = isCurrentAdActive();
          const baseline = getBaselineSpeedForChannel(currentChannel);
          const liveAtHead = !adActive && isLiveAtHeadForChannel(currentChannel);
          const liveClampedOrPaused = adActive || remainingState.isLive && (remainingState.isAtLiveHead || remainingState.isPaused);
          const liveVideoSpeed = liveClampedOrPaused ? getEffectiveSpeedForChannel(currentChannel) : video ? Math.round(video.playbackRate * 100) / 100 : activeSpeed;
          if (!adActive && !liveClampedOrPaused && currentChannel && hasActiveSessionOverride(currentChannel.videoId) && Math.abs(liveVideoSpeed - baseline) < 0.015) {
            sessionOverride = { videoId: null, speed: null };
            renderInPageBar();
          } else {
            clearSessionOverrideIfMatchesBaseline(currentChannel);
          }
          const rule = findMatchingRule(currentChannel);
          const isSession = hasActiveSessionOverride(currentChannel && currentChannel.videoId);
          const reportedSpeed = adActive ? 1 : state.settings.enabled ? getEffectiveSpeedForChannel(currentChannel) : liveVideoSpeed || activeSpeed;
          sendResponse({
            channel: currentChannel,
            activeSpeed: reportedSpeed,
            matchedRule: rule,
            baselineSpeed: baseline,
            sessionOverrideSpeed: isSession ? sessionOverride.speed : null,
            isAd: adActive,
            isLive: Boolean(!adActive && (remainingState.isLive || liveAtHead)),
            isAtLiveHead: liveAtHead,
            isDvrSupported: remainingState.isDvrSupported !== false
          });
          return false;
        }
        if (msg && msg.type === "CADENCE_ENFORCE_AD_LOCK_NOTICE") {
          remainingState.isAd = true;
          renderInPageBar();
          showBarToast("Speed locked during ad", 2400, "ad");
          showPlayerToast("Speed locked during ad", true, true);
          sendResponse({ ok: true });
          return false;
        }
        if (msg && msg.type === "CADENCE_ENFORCE_LIVE_HEAD_LOCK") {
          if (currentChannel && hasActiveSessionOverride(currentChannel.videoId) && sessionOverride.speed > 1.01) {
            sessionOverride = { videoId: null, speed: null };
          }
          remainingState.isLive = true;
          remainingState.isAtLiveHead = true;
          remainingState.playbackRate = 1;
          pushConfigToBridge(1, true);
          postToBridge("COMMAND", { action: "SET_SPEED", speed: 1 });
          renderInPageBar();
          showBarToast("Stream is currently at live end", 2400, "live");
          showPlayerToast("Stream is currently at live end", true, true);
          sendResponse({ ok: true });
          return false;
        }
        if (msg && msg.type === "CADENCE_SET_CHANNEL_SPEED") {
          if (isCurrentAdActive()) {
            renderInPageBar();
            showBarToast("Speed locked during ad", 2400, "ad");
            showPlayerToast("Speed locked during ad", true, true);
            sendResponse({ ok: false, blockedDuringAd: true });
            return false;
          }
          const targetMeta = msg.channel || currentChannel || extractDomChannelFallback();
          if (targetMeta) {
            currentChannel = targetMeta;
            const requestedSpeed = clampSpeed(msg.speed);
            if (isLiveAtHeadForChannel(targetMeta) && requestedSpeed > 1.01) {
              sessionOverride = { videoId: null, speed: null };
              remainingState.playbackRate = 1;
              pushConfigToBridge(1, true);
              postToBridge("COMMAND", { action: "SET_SPEED", speed: 1 });
              renderInPageBar();
              showBarToast("Stream is currently at live end", 2400, "live");
              showPlayerToast("Stream is currently at live end", true, true);
              sendResponse({ ok: false, blockedAtLiveHead: true });
              return false;
            }
            hideBarToast();
            nonDvrClampedVideoId = null;
            const keepLiveCatchup = isLiveStreamForChannel(targetMeta) && targetMeta.videoId && Math.abs(requestedSpeed - 1) > 0.015;
            sessionOverride = keepLiveCatchup ? { videoId: targetMeta.videoId, speed: requestedSpeed } : { videoId: null, speed: null };
            remainingState.playbackRate = requestedSpeed;
            pushConfigToBridge(requestedSpeed, true);
            postToBridge("COMMAND", {
              action: "SET_SPEED",
              speed: requestedSpeed,
              fromUserGesture: true
            });
            renderInPageBar();
            saveChannelSpeed(targetMeta, requestedSpeed, msg.presetId || "custom").then((ok) => {
              if (ok) {
                const appliedSpeed = getEffectiveSpeedForChannel(targetMeta);
                remainingState.playbackRate = appliedSpeed;
                renderInPageBar();
                showPlayerToast(`Saved ${formatDisplaySpeed(requestedSpeed)}\xD7 for ${targetMeta.channelName}`);
              }
              try {
                sendResponse({ ok: Boolean(ok) });
              } catch (_) {
              }
            });
            return true;
          }
          sendResponse({ ok: false });
          return false;
        }
        return false;
      });
      chrome.storage.onChanged.addListener((changes, area) => {
        if (isDestroyed || !isExtensionContextValid()) {
          teardownInstance();
          return;
        }
        if (area !== "local") return;
        let shouldUpdateBarOnly = false;
        let shouldReapplyChannel = false;
        if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === "number") {
          state.totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
          shouldUpdateBarOnly = true;
        }
        if (changes.savedTimeByDay && typeof changes.savedTimeByDay.newValue === "object") {
          state.savedTimeByDay = changes.savedTimeByDay.newValue || {};
          shouldUpdateBarOnly = true;
        }
        if (changes.pendingUpdateNoticeVersion) {
          state.pendingUpdateNoticeVersion = typeof changes.pendingUpdateNoticeVersion.newValue === "string" ? changes.pendingUpdateNoticeVersion.newValue : "";
          renderUpdateNoticeBanner();
        }
        if (changes.settings) {
          state.settings = changes.settings.newValue;
          syncPreviewBlockerStyle();
          const existingBanner = document.querySelector(".cadence-stopped-banner");
          if (existingBanner) {
            syncStoppedBannerWatchLaterUi(existingBanner);
          }
          renderUpdateNoticeBanner();
          shouldReapplyChannel = true;
        }
        if (changes.presets) {
          state.presets = changes.presets.newValue;
          shouldReapplyChannel = true;
        }
        if (changes.rules) {
          state.rules = changes.rules.newValue;
          shouldReapplyChannel = true;
        }
        if (shouldReapplyChannel) {
          if (maybeRedirectShortsInContent()) return;
          postToBridge("CONFIG_UPDATE", {
            enabled: state.settings.enabled,
            perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
            convertShortsToWatch: state.settings.convertShortsToWatch !== false,
            disableVideoPreviews: state.settings.disableVideoPreviews !== false,
            showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
            showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
            defaultTheaterMode: state.settings.defaultTheaterMode === "shorts" || state.settings.defaultTheaterMode === "always" ? state.settings.defaultTheaterMode : "off",
            hasSessionOverride: Boolean(
              currentChannel && hasActiveSessionOverride(currentChannel.videoId)
            ),
            stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
            defaultSpeed: Number(state.settings.defaultSpeed) || 1,
            targetSpeed: activeSpeed,
            debugHudEnabled: Boolean(debugHudEnabled)
          });
          applyForCurrentChannel(false);
        } else if (shouldUpdateBarOnly) {
          const bar = document.getElementById("cadence-watch-bar");
          if (bar) {
            applyGlobalSavedTimeToBar(bar);
          }
          if (debugHudEnabled) {
            updateDebugHud();
          }
        }
      });
    } catch (_) {
      teardownInstance();
      return;
    }
    safeStorageGet([
      "settings",
      "presets",
      "rules",
      "totalTimeSavedSec",
      "savedTimeByDay",
      "pendingUpdateNoticeVersion"
    ]).then((stored) => {
      if (!stored || isDestroyed || !isExtensionContextValid()) return;
      if (stored.settings) state.settings = stored.settings;
      if (stored.presets) state.presets = stored.presets;
      if (stored.rules) state.rules = stored.rules;
      if (typeof stored.totalTimeSavedSec === "number") {
        state.totalTimeSavedSec = Math.max(0, Math.floor(stored.totalTimeSavedSec));
      }
      if (stored.savedTimeByDay && typeof stored.savedTimeByDay === "object") {
        state.savedTimeByDay = stored.savedTimeByDay;
      }
      state.pendingUpdateNoticeVersion = typeof stored.pendingUpdateNoticeVersion === "string" ? stored.pendingUpdateNoticeVersion : "";
      syncPreviewBlockerStyle();
      if (maybeRedirectShortsInContent()) return;
      postToBridge("CONFIG_UPDATE", {
        enabled: state.settings.enabled,
        perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
        convertShortsToWatch: state.settings.convertShortsToWatch !== false,
        disableVideoPreviews: state.settings.disableVideoPreviews !== false,
        showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
        showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
        defaultTheaterMode: state.settings.defaultTheaterMode === "shorts" || state.settings.defaultTheaterMode === "always" ? state.settings.defaultTheaterMode : "off",
        stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
        defaultSpeed: Number(state.settings.defaultSpeed) || 1,
        targetSpeed: activeSpeed,
        debugHudEnabled: Boolean(debugHudEnabled)
      });
      if (!isWatchLocation()) {
        handleLeftWatchPage();
        return;
      }
      renderUpdateNoticeBanner();
      const immediateMeta = extractDomChannelFallback();
      if (immediateMeta && !currentChannel) {
        currentChannel = immediateMeta;
        applyForCurrentChannel(false);
      }
      postToBridge("COMMAND", { action: "FORCE_DETECT" });
    });
  })();
})();
