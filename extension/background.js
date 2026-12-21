(() => {
  // src/extension/background/index.ts
  var INITIAL_STATE = {
  "settings": {
    "enabled": true,
    "perChannelSpeedEnabled": true,
    "defaultSpeed": 1,
    "stopAfterVideoEnds": true,
    "showInPageControlBar": true,
    "showSpeedToast": true,
    "convertShortsToWatch": true,
    "disableVideoPreviews": true,
    "showWatchLaterRemoveAction": true,
    "showEndBannerOnEndCards": false,
    "defaultTheaterMode": "off",
    "watchBarCollapsed": false,
    "popupTimeSavedDisplay": "daily",
    "barTimeSavedDisplay": "daily",
    "settingsSchemaVersion": 10
  },
  "presets": [
    {
      "id": "music",
      "label": "Music & Performance",
      "description": "Preserves natural pitch, rhythm, and studio mix timing.",
      "speed": 1
    },
    {
      "id": "educational",
      "label": "Educational & Explainer",
      "description": "Brisk comprehension pace for tutorials, science, and essays.",
      "speed": 1.5
    },
    {
      "id": "podcast",
      "label": "Podcast & Lecture",
      "description": "High-efficiency cadence for long-form conversations and seminars.",
      "speed": 2
    }
  ],
  "rules": []
};
  var RELEASE_NOTES = [{"version":"1.8.2","date":"Dec 20, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR catch-up fix, faster Watch Bar patching, smarter Shorts sync & modularized builds.","highlights":[{"title":"Live DVR Catch-Up Completion (#53)","detail":"Kept catch-up active until YouTube confirms live head (with buffer-pin and 15s safety guards) instead of stopping slightly behind live."},{"title":"Smoother Watch Bar & Adaptive Scheduling","detail":"Switched to incremental DOM patching, batched rAF layout reads, adaptive heartbeat tiers, and disconnected the Shorts observer on /watch pages."},{"title":"Modular Build Pipeline & Unit Tests","detail":"Bundled readable MV3 extension scripts via esbuild at build time with automated unit tests and versioned release ZIP archives."}]},{"version":"1.8.1","date":"Dec 17, 2026","tier":"patch","notify":false,"bannerSummary":"Thumbnail click rescue, global video preview blocking & recycled Shorts card link fix.","highlights":[{"title":"Disable Video Previews Fixes","detail":"Fixed blocked thumbnail clicks when YouTube video previews are active and applied blocking across creator feeds."},{"title":"Recycled Shorts Link Protection","detail":"Validated converted Shorts hrefs during sweeps and clicks so recycled YouTube cards always open the clicked video."},{"title":"Security & Privacy Hardening","detail":"Escaped Watch Bar HTML attribute tooltips and clarified same-origin Watch Later requests in PRIVACY.md."}]},{"version":"1.8.0","date":"Dec 13, 2026","tier":"feature","notify":true,"bannerSummary":"Collapsible Watch Bar, Theater Mode Options, 1-Click Watch Later Removal & Time Saved Charts.","highlights":[{"title":"Collapsible Watch Bar","detail":"Shrink to a sleek single-row bar with speed, ±10s skip, and stop controls still anchored."},{"title":"Theater Mode Options","detail":"Automatically open videos in Theater Mode (Off · Shorts Only · Always)."},{"title":"1-Click Watch Later Removal","detail":"Remove watched videos right from the End-of-Video bar when detected in Watch Later."},{"title":"Time Saved Charts & Polish","detail":"Added Watch Bar analytics deep-links, manual-stop Watch Later fixes, and unified typography."}]},{"version":"1.7.3","date":"Dec 5, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR saved-time tracking, 1.0× default live lock & Premiere Replay-as-VOD fixes.","highlights":[{"title":"Live DVR Saved-Time Tracking","detail":"Accumulates time saved during active Live DVR catch-up with reliable session tail flushes."},{"title":"Live Streams Default to 1.0×","detail":"Active live streams and Live DVR rewinds open cleanly at 1.0× while VODs use Channel Rules and defaults."},{"title":"Diagnostic HUD & Premiere Fixes","detail":"Shift+Click the Watch Bar logo for live telemetry and seamless Premiere to Replay VOD handoff."}]},{"version":"1.7.2","date":"Nov 21, 2026","tier":"patch","notify":false,"bannerSummary":"Stabilized per-video savings readout, Popup analytics link & Firefox manifest update.","highlights":[{"title":"Stabilized Saves Readout","detail":"Eliminated 1-second ping-pong flicker on per-video saved-time counters during steady playback."},{"title":"Popup Analytics Deep-Link","detail":"Click the emerald Saved readout in the Toolbar Popup footer to jump straight to Panel 02 charts."},{"title":"Firefox Manifest Compliance","detail":"Shortened the Firefox display name to satisfy Mozilla Add-ons listing length requirements."}]},{"version":"1.7.1","date":"Nov 19, 2026","tier":"patch","notify":false,"bannerSummary":"Daily & monthly Time Saved charts, collapsible Options panels & dual readout settings.","highlights":[{"title":"Historical Time Saved Analytics","detail":"Added local daily tracking powering Weekly, 4-Week, Monthly Trend, and 12-Week Consistency views."},{"title":"4-Panel Collapsible Options","detail":"Streamlined Options into compact collapsible panels with live summaries and Expand All."},{"title":"Configurable Saved-Time Readouts","detail":"Set Daily, Total, or Off saved-time display independently for the Toolbar Popup and Watch Bar."}]},{"version":"1.7.0","date":"Nov 18, 2026","tier":"feature","notify":true,"bannerSummary":"Cadence visual re-brand, 45%-progress emblem & refined End-of-Video action hierarchy.","highlights":[{"title":"45%-Progress Cadence Emblem","detail":"Updated extension icons, Popup, Options, and Watch Bar with the signature red play and progress emblem."},{"title":"Crimson Accent Rules & Lockups","detail":"Added 2.5px gradient accent rules and muted YOUTUBE AT YOUR SPEED brand lockups across surfaces."},{"title":"End-of-Video Action Hierarchy","detail":"Promoted YouTube Home alongside neutral Replay/Play Next and coral-outlined Watch Later removal."}]},{"version":"1.6.0 - 1.6.2","date":"Nov 17, 2026","tier":"feature","notify":true,"bannerSummary":"Watch Later cleanup, Disable Video Previews, tracking start dates & Firefox MV3 build.","highlights":[{"title":"End-of-Video Watch Later Cleanup","detail":"Added 1-click YouTube Home navigation and Watch Later removal inside the stopped-playback overlay."},{"title":"Disable Video Previews Toggle","detail":"Added a feed control in Popup and Options to silence distracting hover previews across YouTube."},{"title":"Firefox MV3 & Tracking Dates","detail":"Introduced Firefox Manifest V3 packaging alongside Time Saved since timestamp tracking."}]},{"version":"1.5.1","date":"Nov 1, 2026","tier":"patch","notify":false,"bannerSummary":"Slowed playback support on non-DVR live streams with automatic catch-up reset.","highlights":[{"title":"Non-DVR Live Slowdown Support","detail":"Allowed <1.0× playback speeds on rewind-disabled live streams with an inline Row 1 warning."},{"title":"Automatic Live Catch-Up Reset","detail":"Resets cleanly back to 1.0× when playback reaches the live edge or when clicking the Row 1 notice."}]},{"version":"1.5.0","date":"Oct 31, 2026","tier":"feature","notify":true,"bannerSummary":"Minimal permissions, clean zero-rule fresh installs & 1-click Watch Bar rules.","highlights":[{"title":"Least-Privilege Permissions","detail":"Dropped tabs and activeTab permissions to remove browsing-history warnings on install."},{"title":"Clean Zero-Rule Fresh Installs","detail":"New installs start with zero pre-seeded channel rules while upgrading existing user rules safely."},{"title":"Explicit 1-Click Watch Bar Rules","detail":"Replaced background auto-remember mode with the explicit Watch Bar Rule slot so manual changes stay scoped."}]}];
  function parseSemverTuple(version) {
    const match = String(version || "").match(/(\d+)\.(\d+)\.(\d+)/);
    if (!match) return null;
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  function compareSemverTuples(a, b) {
    for (let i = 0; i < 3; i += 1) {
      if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    }
    return 0;
  }
  function isNotifiableReleaseEntry(version) {
    const clean = String(version || "").trim();
    if (!clean) return false;
    const entry = RELEASE_NOTES.find((n) => n.version === clean);
    if (entry) return Boolean(entry.notify);
    const tuple = parseSemverTuple(clean);
    if (!tuple) return false;
    return tuple[2] === 0;
  }
  function resolveUpdateNoticeVersion(previousVersion, currentVersion, dismissedVersion) {
    const curr = String(currentVersion || "").trim();
    const currTuple = parseSemverTuple(curr);
    if (!currTuple) return "";
    const prevTuple = parseSemverTuple(previousVersion);
    const dismissedStr = String(dismissedVersion || "").trim();
    const dismissedTuple = parseSemverTuple(dismissedStr);
    for (const entry of RELEASE_NOTES) {
      if (!entry.notify) continue;
      const entryTuple = parseSemverTuple(entry.version);
      if (!entryTuple) continue;
      if (compareSemverTuples(entryTuple, currTuple) > 0) continue;
      const crossed = prevTuple ? compareSemverTuples(prevTuple, entryTuple) < 0 : entryTuple[0] === currTuple[0] && entryTuple[1] === currTuple[1] && entryTuple[2] === currTuple[2];
      if (!crossed) continue;
      const alreadyDismissed = dismissedStr === entry.version || dismissedStr === curr || dismissedTuple !== null && compareSemverTuples(dismissedTuple, entryTuple) >= 0;
      if (alreadyDismissed) return "";
      return entry.version;
    }
    if (prevTuple && (currTuple[0] > prevTuple[0] || currTuple[0] === prevTuple[0] && currTuple[1] > prevTuple[1])) {
      const alreadyDismissed = dismissedStr === curr || dismissedTuple !== null && compareSemverTuples(dismissedTuple, currTuple) >= 0;
      return alreadyDismissed ? "" : curr;
    }
    return "";
  }
  function formatBadgeSpeed(speed) {
    const num = Number(speed);
    if (!Number.isFinite(num) || num <= 0) return "";
    return num.toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1") + "x";
  }
  function isYouTubeWatchUrl(url) {
    return typeof url === "string" && /^https?:\/\/([a-z0-9-]+\.)?youtube\.com\/watch/i.test(url);
  }
  async function injectIntoExistingYouTubeTabs() {
    try {
      const tabs = await chrome.tabs.query({ url: ["*://*.youtube.com/*"] });
      for (const tab of tabs) {
        if (!tab.id) continue;
        if (tab.url && !isYouTubeWatchUrl(tab.url)) {
          chrome.action.setBadgeText({ tabId: tab.id, text: "" }).catch(() => {
          });
        }
        try {
          await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["content.css"]
          });
        } catch (_) {
        }
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ["page-bridge.js"],
            world: "MAIN"
          });
        } catch (_) {
        }
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ["content.js"]
          });
        } catch (_) {
        }
      }
    } catch (_) {
    }
  }
  var LEGACY_SAMPLE_CHANNEL_IDS = /* @__PURE__ */ new Set([
    "UC8velvetRoomMusic01",
    "UC4orbitalLabEdu02",
    "UC9longformPod03",
    "UC2systemsCraft04"
  ]);
  function getLocalDateKey(date = /* @__PURE__ */ new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function isValidDisplayMode(val) {
    return val === "total" || val === "daily" || val === "off";
  }
  function isValidDefaultTheaterMode(val) {
    return val === "off" || val === "shorts" || val === "always";
  }
  function sanitizeSavedTimeByDay(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      const sec = Math.floor(Number(v) || 0);
      if (Number.isFinite(sec) && sec > 0) {
        out[k] = sec;
      }
    }
    return out;
  }
  var savedTimeWriteQueue = Promise.resolve();
  chrome.runtime.onInstalled.addListener(async (details) => {
    const existing = await chrome.storage.local.get([
      "settings",
      "presets",
      "rules",
      "totalTimeSavedSec",
      "timeSavedSince",
      "savedTimeByDay",
      "pendingUpdateNoticeVersion",
      "dismissedUpdateNoticeVersion"
    ]);
    const nextPayload = {};
    const prevSchemaVersion = existing.settings && existing.settings.settingsSchemaVersion || 1;
    const manifestVersion = chrome.runtime && typeof chrome.runtime.getManifest === "function" && chrome.runtime.getManifest().version || "1.8.2";
    const installReason = details && details.reason ? details.reason : "";
    if (installReason === "update" && manifestVersion) {
      const previousVersion = details && details.previousVersion ? details.previousVersion : "";
      const crossedNoticeVersion = resolveUpdateNoticeVersion(
        previousVersion,
        manifestVersion,
        existing.dismissedUpdateNoticeVersion
      );
      if (crossedNoticeVersion) {
        nextPayload.pendingUpdateNoticeVersion = crossedNoticeVersion;
      } else if (existing.pendingUpdateNoticeVersion) {
        const existingPending = String(existing.pendingUpdateNoticeVersion).trim();
        const existingDismissed = String(existing.dismissedUpdateNoticeVersion || "").trim();
        if (!isNotifiableReleaseEntry(existingPending) || existingPending === existingDismissed) {
          await chrome.storage.local.remove("pendingUpdateNoticeVersion").catch(() => {
          });
        }
      }
    } else if (installReason === "install" && manifestVersion) {
      nextPayload.dismissedUpdateNoticeVersion = manifestVersion;
      await chrome.storage.local.remove("pendingUpdateNoticeVersion").catch(() => {
      });
    }
    if (!existing.settings) {
      const cleanInitialSettings = { ...INITIAL_STATE.settings };
      delete cleanInitialSettings.autoRememberManualSpeed;
      nextPayload.settings = {
        ...cleanInitialSettings,
        convertShortsToWatch: typeof cleanInitialSettings.convertShortsToWatch === "boolean" ? cleanInitialSettings.convertShortsToWatch : true,
        disableVideoPreviews: typeof cleanInitialSettings.disableVideoPreviews === "boolean" ? cleanInitialSettings.disableVideoPreviews : true,
        showWatchLaterRemoveAction: typeof cleanInitialSettings.showWatchLaterRemoveAction === "boolean" ? cleanInitialSettings.showWatchLaterRemoveAction : true,
        showEndBannerOnEndCards: typeof cleanInitialSettings.showEndBannerOnEndCards === "boolean" ? cleanInitialSettings.showEndBannerOnEndCards : false,
        defaultTheaterMode: isValidDefaultTheaterMode(cleanInitialSettings.defaultTheaterMode) ? cleanInitialSettings.defaultTheaterMode : "off",
        watchBarCollapsed: typeof cleanInitialSettings.watchBarCollapsed === "boolean" ? cleanInitialSettings.watchBarCollapsed : false,
        popupTimeSavedDisplay: isValidDisplayMode(cleanInitialSettings.popupTimeSavedDisplay) ? cleanInitialSettings.popupTimeSavedDisplay : "daily",
        barTimeSavedDisplay: isValidDisplayMode(cleanInitialSettings.barTimeSavedDisplay) ? cleanInitialSettings.barTimeSavedDisplay : "daily",
        settingsSchemaVersion: 10
      };
    } else if (prevSchemaVersion < 10) {
      const migratedSettings = {
        ...INITIAL_STATE.settings,
        ...existing.settings,
        convertShortsToWatch: typeof existing.settings.convertShortsToWatch === "boolean" ? existing.settings.convertShortsToWatch : true,
        disableVideoPreviews: typeof existing.settings.disableVideoPreviews === "boolean" ? existing.settings.disableVideoPreviews : true,
        showWatchLaterRemoveAction: typeof existing.settings.showWatchLaterRemoveAction === "boolean" ? existing.settings.showWatchLaterRemoveAction : true,
        showEndBannerOnEndCards: typeof existing.settings.showEndBannerOnEndCards === "boolean" ? existing.settings.showEndBannerOnEndCards : false,
        defaultTheaterMode: isValidDefaultTheaterMode(existing.settings.defaultTheaterMode) ? existing.settings.defaultTheaterMode : "off",
        watchBarCollapsed: typeof existing.settings.watchBarCollapsed === "boolean" ? existing.settings.watchBarCollapsed : false,
        popupTimeSavedDisplay: isValidDisplayMode(existing.settings.popupTimeSavedDisplay) ? existing.settings.popupTimeSavedDisplay : "daily",
        barTimeSavedDisplay: isValidDisplayMode(existing.settings.barTimeSavedDisplay) ? existing.settings.barTimeSavedDisplay : "daily",
        settingsSchemaVersion: 10
      };
      delete migratedSettings.autoRememberManualSpeed;
      nextPayload.settings = migratedSettings;
    }
    if (typeof existing.totalTimeSavedSec !== "number") {
      nextPayload.totalTimeSavedSec = 0;
    }
    if (typeof existing.timeSavedSince !== "number" || !Number.isFinite(existing.timeSavedSince) || existing.timeSavedSince <= 0) {
      nextPayload.timeSavedSince = Date.now();
    }
    if (!existing.savedTimeByDay || typeof existing.savedTimeByDay !== "object" || Array.isArray(existing.savedTimeByDay)) {
      nextPayload.savedTimeByDay = {};
    }
    if (!existing.presets) {
      nextPayload.presets = INITIAL_STATE.presets;
    }
    if (!Array.isArray(existing.rules)) {
      nextPayload.rules = Array.isArray(INITIAL_STATE.rules) ? INITIAL_STATE.rules : [];
    } else if (prevSchemaVersion < 4 && INITIAL_STATE.rules.length === 0) {
      const cleanedRules = existing.rules.filter(
        (r) => !(r && r.channelId && LEGACY_SAMPLE_CHANNEL_IDS.has(r.channelId))
      );
      if (cleanedRules.length !== existing.rules.length) {
        nextPayload.rules = cleanedRules;
      }
    }
    if (Object.keys(nextPayload).length > 0) {
      await chrome.storage.local.set(nextPayload);
    }
    await chrome.action.setBadgeBackgroundColor({ color: "#DC2626" }).catch(() => {
    });
    await chrome.action.setBadgeTextColor({ color: "#FFFFFF" }).catch(() => {
    });
    await injectIntoExistingYouTubeTabs();
  });
  chrome.runtime.onStartup.addListener(async () => {
    await chrome.action.setBadgeBackgroundColor({ color: "#DC2626" }).catch(() => {
    });
    await chrome.action.setBadgeTextColor({ color: "#FFFFFF" }).catch(() => {
    });
    await injectIntoExistingYouTubeTabs();
  });
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    const candidateUrl = changeInfo.url || tab && tab.url || "";
    if (!candidateUrl) return;
    if (/^https?:\/\/([a-z0-9-]+\.)?youtube\.com\//i.test(candidateUrl) && !isYouTubeWatchUrl(candidateUrl)) {
      chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {
      });
    }
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "CADENCE_OPEN_OPTIONS") {
      const panel = typeof message.panel === "string" && message.panel ? message.panel : "";
      const action = typeof message.action === "string" && message.action ? message.action : "";
      const opList = [];
      if (panel) {
        opList.push(chrome.storage.local.set({ pendingOptionsExpandPanel: { panel, requestedAt: Date.now() } }));
      } else {
        opList.push(chrome.storage.local.remove("pendingOptionsExpandPanel"));
      }
      if (action) {
        opList.push(chrome.storage.local.set({ pendingOptionsAction: { action, requestedAt: Date.now() } }));
      } else {
        opList.push(chrome.storage.local.remove("pendingOptionsAction"));
      }
      Promise.all(opList).catch(() => {
      }).finally(() => {
        chrome.runtime.openOptionsPage();
      });
      sendResponse({ ok: true });
      return false;
    }
    if (message && message.type === "CADENCE_ADD_TIME_SAVED") {
      const delta = Math.max(0, Math.floor(Number(message.deltaSec) || 0));
      if (delta > 0) {
        savedTimeWriteQueue = savedTimeWriteQueue.then(async () => {
          const data = await chrome.storage.local.get([
            "totalTimeSavedSec",
            "savedTimeByDay",
            "timeSavedSince"
          ]);
          const current = Math.max(0, Math.floor(Number(data.totalTimeSavedSec) || 0));
          const byDay = sanitizeSavedTimeByDay(data.savedTimeByDay);
          const todayKey = getLocalDateKey();
          byDay[todayKey] = (byDay[todayKey] || 0) + delta;
          const patch = {
            totalTimeSavedSec: current + delta,
            savedTimeByDay: byDay
          };
          if (typeof data.timeSavedSince !== "number" || !Number.isFinite(data.timeSavedSince) || data.timeSavedSince <= 0) {
            patch.timeSavedSince = Date.now();
          }
          await chrome.storage.local.set(patch);
        }).catch(() => {
        });
      }
      sendResponse({ ok: true });
      return false;
    }
    if (message && message.type === "CADENCE_RESET_TIME_SAVED") {
      const resetSince = typeof message.timeSavedSince === "number" && Number.isFinite(message.timeSavedSince) && message.timeSavedSince > 0 ? message.timeSavedSince : Date.now();
      savedTimeWriteQueue = savedTimeWriteQueue.then(
        () => chrome.storage.local.set({
          totalTimeSavedSec: 0,
          savedTimeByDay: {},
          timeSavedSince: resetSince
        })
      ).then(() => {
        sendResponse({
          ok: true,
          totalTimeSavedSec: 0,
          savedTimeByDay: {},
          timeSavedSince: resetSince
        });
      }).catch(() => {
        sendResponse({ ok: false });
      });
      return true;
    }
    if (message && message.type === "CADENCE_UPDATE_BADGE") {
      const tabId = sender.tab && sender.tab.id || message.tabId;
      if (tabId) {
        const tabUrl = sender.tab && sender.tab.url || "";
        const allowBadge = !tabUrl || isYouTubeWatchUrl(tabUrl);
        const text = allowBadge && message.enabled && message.speed ? formatBadgeSpeed(message.speed) : "";
        chrome.action.setBadgeText({ tabId, text }).catch(() => {
        });
        chrome.action.setBadgeBackgroundColor({ tabId, color: "#DC2626" }).catch(() => {
        });
      }
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });
})();
