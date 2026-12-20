import JSZip from 'jszip';
import {
  CategoryPreset,
  ChannelRule,
  ExtensionSettings,
} from '../types/extension';
import {
  DEFAULT_PRESETS,
  DEFAULT_SETTINGS,
  EXTENSION_VERSION,
  RELEASE_NOTES,
} from '../data/sampleDefaults';

export interface GeneratedExtensionFile {
  path: string;
  language: 'json' | 'javascript' | 'html' | 'css';
  description: string;
  content: string;
}

export type ExtensionTarget = 'chrome' | 'firefox';

export function buildExtensionFiles(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[],
  target: ExtensionTarget = 'chrome'
): GeneratedExtensionFile[] {
  const manifestBase = {
    manifest_version: 3,
    name: 'Cadence — YouTube Speed Controller & Autoplay Stop',
    short_name: 'Cadence',
    version: EXTENSION_VERSION,
    description:
      'Automatically save YouTube playback speeds per channel, stop playlist autoplay, and watch Shorts in the standard video player.',
    permissions: ['storage', 'scripting'],
    host_permissions: ['*://*.youtube.com/*'],
    action: {
      default_popup: 'popup.html',
      default_title: 'Cadence - YouTube at your speed',
      default_icon: {
        '16': 'icons/icon16.png',
        '32': 'icons/icon32.png',
        '48': 'icons/icon48.png',
        '128': 'icons/icon128.png',
      },
    },
    icons: {
      '16': 'icons/icon16.png',
      '32': 'icons/icon32.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
    content_scripts: [
      {
        matches: ['*://*.youtube.com/*'],
        js: ['page-bridge.js'],
        world: 'MAIN',
        run_at: 'document_start',
      },
      {
        matches: ['*://*.youtube.com/*'],
        js: ['content.js'],
        css: ['content.css'],
        run_at: 'document_start',
      },
    ],
  };

  const manifestObj =
    target === 'firefox'
      ? {
          ...manifestBase,
          name: 'Cadence — YouTube Speed & Autoplay Control',
          background: {
            scripts: ['background.js'],
          },
          options_ui: {
            page: 'options.html',
            open_in_tab: true,
          },
          browser_specific_settings: {
            gecko: {
              id: 'cadence-youtube@jayseatea.github.io',
              strict_min_version: '128.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {
          ...manifestBase,
          minimum_chrome_version: '111',
          background: {
            service_worker: 'background.js',
          },
          options_page: 'options.html',
        };

  const manifestJson = JSON.stringify(manifestObj, null, 2);

  const initialSeed = JSON.stringify(
    {
      settings,
      presets,
      rules,
    },
    null,
    2
  );

  const releaseNotesJson = JSON.stringify(RELEASE_NOTES);

  const backgroundJs = `const INITIAL_STATE = ${initialSeed};
const RELEASE_NOTES = ${releaseNotesJson};

function parseSemverTuple(version) {
  const match = String(version || '').match(/(\\d+)\\.(\\d+)\\.(\\d+)/);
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
  const clean = String(version || '').trim();
  if (!clean) return false;
  const entry = RELEASE_NOTES.find((n) => n.version === clean);
  if (entry) return Boolean(entry.notify);
  const tuple = parseSemverTuple(clean);
  if (!tuple) return false;
  return tuple[2] === 0;
}

function resolveUpdateNoticeVersion(previousVersion, currentVersion, dismissedVersion) {
  const curr = String(currentVersion || '').trim();
  const currTuple = parseSemverTuple(curr);
  if (!currTuple) return '';

  const prevTuple = parseSemverTuple(previousVersion);
  const dismissedStr = String(dismissedVersion || '').trim();
  const dismissedTuple = parseSemverTuple(dismissedStr);

  for (const entry of RELEASE_NOTES) {
    if (!entry.notify) continue;
    const entryTuple = parseSemverTuple(entry.version);
    if (!entryTuple) continue;
    if (compareSemverTuples(entryTuple, currTuple) > 0) continue;

    const crossed = prevTuple
      ? compareSemverTuples(prevTuple, entryTuple) < 0
      : entryTuple[0] === currTuple[0] &&
        entryTuple[1] === currTuple[1] &&
        entryTuple[2] === currTuple[2];
    if (!crossed) continue;

    const alreadyDismissed =
      dismissedStr === entry.version ||
      dismissedStr === curr ||
      (dismissedTuple !== null && compareSemverTuples(dismissedTuple, entryTuple) >= 0);
    if (alreadyDismissed) return '';

    return entry.version;
  }

  if (
    prevTuple &&
    (currTuple[0] > prevTuple[0] ||
      (currTuple[0] === prevTuple[0] && currTuple[1] > prevTuple[1]))
  ) {
    const alreadyDismissed =
      dismissedStr === curr ||
      (dismissedTuple !== null && compareSemverTuples(dismissedTuple, currTuple) >= 0);
    return alreadyDismissed ? '' : curr;
  }

  return '';
}

function formatBadgeSpeed(speed) {
  const num = Number(speed);
  if (!Number.isFinite(num) || num <= 0) return '';
  return num.toFixed(2).replace(/\\.00$/, '.0').replace(/(\\.\\d)0$/, '$1') + 'x';
}

function isYouTubeWatchUrl(url) {
  return (
    typeof url === 'string' &&
    /^https?:\\/\\/([a-z0-9-]+\\.)?youtube\\.com\\/watch/i.test(url)
  );
}

async function injectIntoExistingYouTubeTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ['*://*.youtube.com/*'] });
    for (const tab of tabs) {
      if (!tab.id) continue;
      if (tab.url && !isYouTubeWatchUrl(tab.url)) {
        chrome.action.setBadgeText({ tabId: tab.id, text: '' }).catch(() => {});
      }
      try {
        await chrome.scripting.insertCSS({
          target: { tabId: tab.id },
          files: ['content.css'],
        });
      } catch (_) {}
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['page-bridge.js'],
          world: 'MAIN',
        });
      } catch (_) {}
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js'],
        });
      } catch (_) {}
    }
  } catch (_) {}
}

const LEGACY_SAMPLE_CHANNEL_IDS = new Set([
  'UC8velvetRoomMusic01',
  'UC4orbitalLabEdu02',
  'UC9longformPod03',
  'UC2systemsCraft04',
]);

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return \`\${y}-\${m}-\${d}\`;
}

function isValidDisplayMode(val) {
  return val === 'total' || val === 'daily' || val === 'off';
}

function isValidDefaultTheaterMode(val) {
  return val === 'off' || val === 'shorts' || val === 'always';
}

function sanitizeSavedTimeByDay(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(k)) continue;
    const sec = Math.floor(Number(v) || 0);
    if (Number.isFinite(sec) && sec > 0) {
      out[k] = sec;
    }
  }
  return out;
}

let savedTimeWriteQueue = Promise.resolve();

chrome.runtime.onInstalled.addListener(async (details) => {
  const existing = await chrome.storage.local.get([
    'settings',
    'presets',
    'rules',
    'totalTimeSavedSec',
    'timeSavedSince',
    'savedTimeByDay',
    'pendingUpdateNoticeVersion',
    'dismissedUpdateNoticeVersion',
  ]);
  const nextPayload = {};
  const prevSchemaVersion = (existing.settings && existing.settings.settingsSchemaVersion) || 1;
  const manifestVersion =
    (chrome.runtime && typeof chrome.runtime.getManifest === 'function' && chrome.runtime.getManifest().version) ||
    ${JSON.stringify(EXTENSION_VERSION)};
  const installReason = details && details.reason ? details.reason : '';

  if (installReason === 'update' && manifestVersion) {
    const previousVersion = details && details.previousVersion ? details.previousVersion : '';
    const crossedNoticeVersion = resolveUpdateNoticeVersion(
      previousVersion,
      manifestVersion,
      existing.dismissedUpdateNoticeVersion
    );
    if (crossedNoticeVersion) {
      nextPayload.pendingUpdateNoticeVersion = crossedNoticeVersion;
    } else if (existing.pendingUpdateNoticeVersion) {
      const existingPending = String(existing.pendingUpdateNoticeVersion).trim();
      const existingDismissed = String(existing.dismissedUpdateNoticeVersion || '').trim();
      if (!isNotifiableReleaseEntry(existingPending) || existingPending === existingDismissed) {
        await chrome.storage.local.remove('pendingUpdateNoticeVersion').catch(() => {});
      }
    }
  } else if (installReason === 'install' && manifestVersion) {
    nextPayload.dismissedUpdateNoticeVersion = manifestVersion;
    await chrome.storage.local.remove('pendingUpdateNoticeVersion').catch(() => {});
  }

  if (!existing.settings) {
    const cleanInitialSettings = { ...INITIAL_STATE.settings };
    delete cleanInitialSettings.autoRememberManualSpeed;
    nextPayload.settings = {
      ...cleanInitialSettings,
      convertShortsToWatch:
        typeof cleanInitialSettings.convertShortsToWatch === 'boolean'
          ? cleanInitialSettings.convertShortsToWatch
          : true,
      disableVideoPreviews:
        typeof cleanInitialSettings.disableVideoPreviews === 'boolean'
          ? cleanInitialSettings.disableVideoPreviews
          : true,
      showWatchLaterRemoveAction:
        typeof cleanInitialSettings.showWatchLaterRemoveAction === 'boolean'
          ? cleanInitialSettings.showWatchLaterRemoveAction
          : true,
      showEndBannerOnEndCards:
        typeof cleanInitialSettings.showEndBannerOnEndCards === 'boolean'
          ? cleanInitialSettings.showEndBannerOnEndCards
          : false,
      defaultTheaterMode: isValidDefaultTheaterMode(cleanInitialSettings.defaultTheaterMode)
        ? cleanInitialSettings.defaultTheaterMode
        : 'off',
      watchBarCollapsed:
        typeof cleanInitialSettings.watchBarCollapsed === 'boolean'
          ? cleanInitialSettings.watchBarCollapsed
          : false,
      popupTimeSavedDisplay: isValidDisplayMode(cleanInitialSettings.popupTimeSavedDisplay)
        ? cleanInitialSettings.popupTimeSavedDisplay
        : 'daily',
      barTimeSavedDisplay: isValidDisplayMode(cleanInitialSettings.barTimeSavedDisplay)
        ? cleanInitialSettings.barTimeSavedDisplay
        : 'daily',
      settingsSchemaVersion: 10,
    };
  } else if (prevSchemaVersion < 10) {
    const migratedSettings = {
      ...INITIAL_STATE.settings,
      ...existing.settings,
      convertShortsToWatch:
        typeof existing.settings.convertShortsToWatch === 'boolean'
          ? existing.settings.convertShortsToWatch
          : true,
      disableVideoPreviews:
        typeof existing.settings.disableVideoPreviews === 'boolean'
          ? existing.settings.disableVideoPreviews
          : true,
      showWatchLaterRemoveAction:
        typeof existing.settings.showWatchLaterRemoveAction === 'boolean'
          ? existing.settings.showWatchLaterRemoveAction
          : true,
      showEndBannerOnEndCards:
        typeof existing.settings.showEndBannerOnEndCards === 'boolean'
          ? existing.settings.showEndBannerOnEndCards
          : false,
      defaultTheaterMode: isValidDefaultTheaterMode(existing.settings.defaultTheaterMode)
        ? existing.settings.defaultTheaterMode
        : 'off',
      watchBarCollapsed:
        typeof existing.settings.watchBarCollapsed === 'boolean'
          ? existing.settings.watchBarCollapsed
          : false,
      popupTimeSavedDisplay: isValidDisplayMode(existing.settings.popupTimeSavedDisplay)
        ? existing.settings.popupTimeSavedDisplay
        : 'daily',
      barTimeSavedDisplay: isValidDisplayMode(existing.settings.barTimeSavedDisplay)
        ? existing.settings.barTimeSavedDisplay
        : 'daily',
      settingsSchemaVersion: 10,
    };
    delete migratedSettings.autoRememberManualSpeed;
    nextPayload.settings = migratedSettings;
  }

  if (typeof existing.totalTimeSavedSec !== 'number') {
    nextPayload.totalTimeSavedSec = 0;
  }

  if (
    typeof existing.timeSavedSince !== 'number' ||
    !Number.isFinite(existing.timeSavedSince) ||
    existing.timeSavedSince <= 0
  ) {
    nextPayload.timeSavedSince = Date.now();
  }

  if (
    !existing.savedTimeByDay ||
    typeof existing.savedTimeByDay !== 'object' ||
    Array.isArray(existing.savedTimeByDay)
  ) {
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
  await chrome.action.setBadgeBackgroundColor({ color: '#DC2626' }).catch(() => {});
  await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }).catch(() => {});
  await injectIntoExistingYouTubeTabs();
});

chrome.runtime.onStartup.addListener(async () => {
  await chrome.action.setBadgeBackgroundColor({ color: '#DC2626' }).catch(() => {});
  await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }).catch(() => {});
  await injectIntoExistingYouTubeTabs();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const candidateUrl = changeInfo.url || (tab && tab.url) || '';
  if (!candidateUrl) return;
  if (
    /^https?:\\/\\/([a-z0-9-]+\\.)?youtube\\.com\\//i.test(candidateUrl) &&
    !isYouTubeWatchUrl(candidateUrl)
  ) {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'CADENCE_OPEN_OPTIONS') {
    const panel = typeof message.panel === 'string' && message.panel ? message.panel : '';
    const action = typeof message.action === 'string' && message.action ? message.action : '';
    const opList = [];
    if (panel) {
      opList.push(chrome.storage.local.set({ pendingOptionsExpandPanel: { panel, requestedAt: Date.now() } }));
    } else {
      opList.push(chrome.storage.local.remove('pendingOptionsExpandPanel'));
    }
    if (action) {
      opList.push(chrome.storage.local.set({ pendingOptionsAction: { action, requestedAt: Date.now() } }));
    } else {
      opList.push(chrome.storage.local.remove('pendingOptionsAction'));
    }
    Promise.all(opList)
      .catch(() => {})
      .finally(() => {
        chrome.runtime.openOptionsPage();
      });
    sendResponse({ ok: true });
    return false;
  }
  if (message && message.type === 'CADENCE_ADD_TIME_SAVED') {
    const delta = Math.max(0, Math.floor(Number(message.deltaSec) || 0));
    if (delta > 0) {
      savedTimeWriteQueue = savedTimeWriteQueue
        .then(async () => {
          const data = await chrome.storage.local.get([
            'totalTimeSavedSec',
            'savedTimeByDay',
            'timeSavedSince',
          ]);
          const current = Math.max(0, Math.floor(Number(data.totalTimeSavedSec) || 0));
          const byDay = sanitizeSavedTimeByDay(data.savedTimeByDay);
          const todayKey = getLocalDateKey();
          byDay[todayKey] = (byDay[todayKey] || 0) + delta;
          const patch = {
            totalTimeSavedSec: current + delta,
            savedTimeByDay: byDay,
          };
          if (
            typeof data.timeSavedSince !== 'number' ||
            !Number.isFinite(data.timeSavedSince) ||
            data.timeSavedSince <= 0
          ) {
            patch.timeSavedSince = Date.now();
          }
          await chrome.storage.local.set(patch);
        })
        .catch(() => {});
    }
    sendResponse({ ok: true });
    return false;
  }
  if (message && message.type === 'CADENCE_RESET_TIME_SAVED') {
    const resetSince =
      typeof message.timeSavedSince === 'number' &&
      Number.isFinite(message.timeSavedSince) &&
      message.timeSavedSince > 0
        ? message.timeSavedSince
        : Date.now();
    savedTimeWriteQueue = savedTimeWriteQueue
      .then(() =>
        chrome.storage.local.set({
          totalTimeSavedSec: 0,
          savedTimeByDay: {},
          timeSavedSince: resetSince,
        })
      )
      .then(() => {
        sendResponse({
          ok: true,
          totalTimeSavedSec: 0,
          savedTimeByDay: {},
          timeSavedSince: resetSince,
        });
      })
      .catch(() => {
        sendResponse({ ok: false });
      });
    return true; // async
  }
  if (message && message.type === 'CADENCE_UPDATE_BADGE') {
    const tabId = (sender.tab && sender.tab.id) || message.tabId;
    if (tabId) {
      const tabUrl = (sender.tab && sender.tab.url) || '';
      const allowBadge = !tabUrl || isYouTubeWatchUrl(tabUrl);
      const text =
        allowBadge && message.enabled && message.speed ? formatBadgeSpeed(message.speed) : '';
      chrome.action.setBadgeText({ tabId, text }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#DC2626' }).catch(() => {});
    }
    sendResponse({ ok: true });
    return false;
  }
  return false;
});
`;

  const pageBridgeJs = `(() => {
  if (typeof window.__CADENCE_PAGE_BRIDGE_CLEANUP__ === 'function') {
    try {
      window.__CADENCE_PAGE_BRIDGE_CLEANUP__();
    } catch (_) {}
  }

  const bridgeController = new AbortController();
  const bridgeSignal = bridgeController.signal;
  const bridgeInstanceId = Symbol('cadenceBridge');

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
    defaultTheaterMode: 'off',
    defaultSpeed: 1.0,
    targetSpeed: 1.0,
    debugHudEnabled: false,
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
    tier: 'INIT',
    cadenceMs: 250,
    tickCount: 0,
    lastWakeReason: 'init',
    lastTickAt: 0,
    shortsSyncCount: 0,
    shortsObserverRuns: 0,
    shortsFallbackRuns: 0,
  };
  let lastAppliedSpeed = Number(config.targetSpeed) || 1.0;
  let lastDetectedKey = '';
  let lockedVideoId = '';
  let wasOnWatchPage = false;
  let pendingCardHint = null;
  let heldAtEndVideoId = window.__CADENCE_HELD_VIDEO_ID__ || null;
  let manualHoldUntil = 0;
  let manualStopBannerVideoId = null;
  let earlyEndCardActiveVideoId = null;
  let earlyEndCardDismissedVideoId = null;
  const endedPostLiveVideoIds = new Set();
  const replayedPostLiveVideoIds = new Set();
  const SHORTS_ORIGIN_STORAGE_KEY = 'cadence_shorts_origin_ids_v1';
  const shortsOriginVideoIds = new Set();
  try {
    const rawSavedShorts = sessionStorage.getItem(SHORTS_ORIGIN_STORAGE_KEY);
    if (rawSavedShorts) {
      const parsed = JSON.parse(rawSavedShorts);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === 'string' && id) shortsOriginVideoIds.add(id);
        }
      }
    }
  } catch (_) {}
  let lastTheaterVideoId = '';
  let manualTheaterOverrideVideoId = '';
  let programmaticTheaterToggleUntil = 0;
  let lastTheaterEvaluationKey = '';
  let theaterRetryCount = 0;
  let theaterRetryVideoId = '';
  let userInitiatedNavUntil = 0;
  let replayGraceUntil = 0;
  let recentNativeSpeedGestureUntil = 0;
  let lastRemainingEmitAt = 0;
  let lastRemainingSignature = '';
  let lastShortsLinkSyncAt = 0;
  let liveStateVideoId = '';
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
  let lastSavedTickRate = 1.0;
  let lastTimeSavedFlushAt = 0;
  let currentSavedTrackingVideoId = '';
  let savedModelStability = {
    videoId: '',
    rate: 0,
    durationSec: 0,
    lastVideoSec: null,
    lastWallMs: 0,
    lastDisplayedSec: null,
  };
  let lastTickDebugState = {
    updatedAt: 0,
    dtWallSec: 0,
    dtVideoSec: 0,
    cappedDtVideoSec: 0,
    effectiveRate: 1.0,
    deltaSec: 0,
    status: 'INIT',
  };
  let lastSavedModelDebug = {
    mode: 'hidden',
    projectedSec: 0,
    rawTotalSec: 0,
    displayedSec: 0,
    deadbandHold: false,
    seeked: false,
  };
  let lastLiveDvrDebug = null;

  function resetSavedModelStability() {
    savedModelStability = {
      videoId: '',
      rate: 0,
      durationSec: 0,
      lastVideoSec: null,
      lastWallMs: 0,
      lastDisplayedSec: null,
    };
  }

  function resetSavedTickBaseline(video, rateOverride = null) {
    lastSavedTickWallMs = Date.now();
    lastSavedTickVideoSec =
      video && Number.isFinite(video.currentTime) ? video.currentTime : null;
    lastSavedTickRate =
      typeof rateOverride === 'number' && Number.isFinite(rateOverride) && rateOverride > 0
        ? rateOverride
        : video
          ? Number(video.playbackRate) || 1.0
          : 1.0;
  }

  function resetCurrentVideoTimeSaved() {
    flushTimeSavedDelta();
    currentVideoTimeSavedSec = 0;
    unflushedTimeSavedDeltaSec = 0;
    lastSavedTickWallMs = 0;
    lastSavedTickVideoSec = null;
    lastSavedTickRate = 1.0;
    lastTickDebugState = {
      updatedAt: Date.now(),
      dtWallSec: 0,
      dtVideoSec: 0,
      cappedDtVideoSec: 0,
      effectiveRate: 1.0,
      deltaSec: 0,
      status: 'INIT',
    };
    lastSavedModelDebug = {
      mode: 'hidden',
      projectedSec: 0,
      rawTotalSec: 0,
      displayedSec: 0,
      deadbandHold: false,
      seeked: false,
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
    const curVideoTime =
      video && Number.isFinite(video.currentTime) ? video.currentTime : null;
    const currentVideoRate = video ? Number(video.playbackRate) || 1.0 : 1.0;
    const effectiveRate =
      typeof rateOverride === 'number' && Number.isFinite(rateOverride) && rateOverride > 0
        ? rateOverride
        : lastSavedTickRate > 0 && lastSavedTickWallMs > 0
          ? lastSavedTickRate
          : currentVideoRate;

    const adActive = isAdPlaying(player);
    const liveActive = !adActive && Boolean(video && isLiveBroadcast(player, video));
    const liveDvrSupported = liveActive ? isLiveDvrSupported(player, video, vid) : true;
    const liveHeadBlocked =
      liveActive && liveDvrSupported && !liveHeadHysteresisBehind && !allowLiveTail;

    if (
      !video ||
      video.paused ||
      video.seeking ||
      adActive ||
      (liveActive && (!liveDvrSupported || liveHeadBlocked))
    ) {
      const skipStatus = !video
        ? 'NO_VIDEO'
        : adActive
          ? 'AD'
          : liveActive
            ? !liveDvrSupported
              ? 'LIVE_NODVR'
              : 'LIVE_HEAD'
            : video.seeking
              ? 'SEEKING'
              : 'PAUSED';
      lastTickDebugState = {
        updatedAt: now,
        dtWallSec: 0,
        dtVideoSec: 0,
        cappedDtVideoSec: 0,
        effectiveRate,
        deltaSec: 0,
        status: skipStatus,
      };
      lastSavedTickWallMs = now;
      lastSavedTickVideoSec = curVideoTime;
      lastSavedTickRate = currentVideoRate;
      return;
    }

    if (lastSavedTickWallMs > 0 && lastSavedTickVideoSec !== null && curVideoTime !== null) {
      const dtWall = (now - lastSavedTickWallMs) / 1000;
      const dtVideo = Math.max(0, curVideoTime - lastSavedTickVideoSec);
      const maxExpectedStepSec = Math.max(3.0, dtWall * Math.max(1.0, effectiveRate) + 0.5);
      // Protect both bounds:
      // - Lower bound: use actual decoded dtVideo (ignoring stalls <= 0.02s) so partial micro-stutters
      //   don't bank phantom wall-clock seconds.
      // - Upper bound: clamp dtVideo <= dtWall * effectiveRate so micro-scrubs or MSE jumps
      //   can never bank more time saved than wall clock permits.
      let nextStatus = 'NOOP';
      let nextCappedDt = 0;
      let nextDelta = 0;

      if (dtWall > 1.5) {
        nextStatus = 'THROTTLE';
      } else if (dtWall > 0.05 && dtVideo <= 0.02) {
        nextStatus = 'STALL';
      } else if (dtWall > 0.05 && dtVideo > maxExpectedStepSec) {
        nextStatus = 'JUMP_SKIP';
      } else if (dtWall > 0.05 && dtWall <= 1.5 && dtVideo > 0.02 && dtVideo <= maxExpectedStepSec) {
        if (effectiveRate > 1.005) {
          const wallMaxDt = dtWall * effectiveRate;
          nextCappedDt = Math.min(dtVideo, wallMaxDt);
          nextDelta = (nextCappedDt * (effectiveRate - 1.0)) / effectiveRate;
          if (nextDelta > 0) {
            currentVideoTimeSavedSec += nextDelta;
            unflushedTimeSavedDeltaSec += nextDelta;
            nextStatus = dtVideo > wallMaxDt + 0.015 ? 'CAPPED' : 'OK';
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
        status: nextStatus,
      };
    } else {
      lastTickDebugState = {
        updatedAt: now,
        dtWallSec: 0,
        dtVideoSec: 0,
        cappedDtVideoSec: 0,
        effectiveRate,
        deltaSec: 0,
        status: 'INIT',
      };
    }
    lastSavedTickWallMs = now;
    lastSavedTickVideoSec = curVideoTime;
    lastSavedTickRate = currentVideoRate;

    if (now - lastTimeSavedFlushAt > 5000) {
      flushTimeSavedDelta();
    }
  }

  function flushTimeSavedDelta() {
    lastTimeSavedFlushAt = Date.now();
    if (unflushedTimeSavedDeltaSec >= 0.5) {
      const toSend = Math.round(unflushedTimeSavedDeltaSec);
      if (toSend >= 1) {
        postToContent('TIME_SAVED_DELTA', { deltaSec: toSend });
        unflushedTimeSavedDeltaSec -= toSend;
      }
    }
  }

  function isPreviewVideoElement(video) {
    if (!video || video.nodeName !== 'VIDEO') return false;
    const watchPlayer = getMoviePlayer();
    if (watchPlayer && watchPlayer.contains(video)) return false;
    if (
      typeof video.closest === 'function' &&
      video.closest('ytd-watch-flexy #movie_player, #ytd-player #movie_player, ytd-shorts')
    ) {
      return false;
    }
    if (
      typeof video.closest === 'function' &&
      video.closest(
        'ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer, #inline-preview-player, #video-preview-container, ytd-moving-thumbnail-renderer, yt-animated-thumbnail-view-model, yt-thumbnail-hover-overlay-view-model, yt-lockup-view-model, ytd-video-renderer, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-thumbnail-view-model, ytd-channel-video-player-renderer, #c4-player, #mouseover-overlay'
      )
    ) {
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
    } catch (_) {}
  }

  function suppressInlinePreviewPlayerIfNeeded() {
    if (!config.enabled || config.disableVideoPreviews === false) return;
    const previewHosts = document.querySelectorAll(
      'ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer'
    );
    for (const host of previewHosts) {
      try {
        if (host.hasAttribute('active')) {
          host.removeAttribute('active');
        }
        if (host.classList && host.classList.contains('ytdVideoPreviewLoaderActive')) {
          host.classList.remove('ytdVideoPreviewLoaderActive');
        }
        host.setAttribute('aria-hidden', 'true');
        if (host instanceof HTMLElement) {
          host.style.pointerEvents = 'none';
        }
      } catch (_) {}
    }
    const inlinePlayers = document.querySelectorAll(
      'ytd-video-preview #inline-preview-player, ytd-video-preview-loader #inline-preview-player, .ytdVideoPreviewLoaderVideoPreviewContainer #inline-preview-player, #inline-preview-player'
    );
    for (const inlinePlayer of inlinePlayers) {
      if (typeof inlinePlayer.mute === 'function') {
        try {
          inlinePlayer.mute();
        } catch (_) {}
      }
      if (typeof inlinePlayer.stopVideo === 'function') {
        try {
          inlinePlayer.stopVideo();
        } catch (_) {}
      }
      if (typeof inlinePlayer.pauseVideo === 'function') {
        try {
          inlinePlayer.pauseVideo();
        } catch (_) {}
      }
    }
    const previewVideos = document.querySelectorAll(
      'ytd-video-preview video, ytd-video-preview-loader video, .ytdVideoPreviewLoaderVideoPreviewContainer video, #inline-preview-player video, #video-preview-container video, yt-lockup-view-model video, ytd-video-renderer video, ytd-rich-item-renderer video, ytd-rich-grid-media video, ytd-grid-video-renderer video, ytd-compact-video-renderer video, yt-thumbnail-view-model video, ytd-moving-thumbnail-renderer video, yt-animated-thumbnail-view-model video, ytd-channel-video-player-renderer video, #c4-player video'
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
        source: 'CADENCE_MAIN_BRIDGE',
        type,
        payload,
      },
      '*'
    );
  }

  function setPlaylistAutoAdvanceFlag(playlistManager, allow) {
    if (!playlistManager) return;
    const targets = [
      playlistManager,
      playlistManager.polymerController,
      playlistManager.inst,
    ];
    for (const target of targets) {
      if (target && typeof target === 'object') {
        try {
          if ('canAutoAdvance_' in target || target === playlistManager) {
            target.canAutoAdvance_ = allow;
          }
        } catch (_) {}
      }
    }
  }

  function restorePlaylistAutoAdvanceIfNeeded() {
    if (!playlistSuppressedByCadence) return;
    playlistSuppressedByCadence = false;
    const playlistManager = document.querySelector('yt-playlist-manager');
    setPlaylistAutoAdvanceFlag(playlistManager, true);
  }

  function markUserNavigationIntent() {
    userInitiatedNavUntil = Date.now() + 4000;
    restorePlaylistAutoAdvanceIfNeeded();
  }

  function parseVideoIdFromHref(rawHref) {
    if (!rawHref) return '';
    try {
      const parsed = new URL(rawHref, location.origin);
      if (parsed.pathname.startsWith('/watch')) {
        return parsed.searchParams.get('v') || '';
      }
    } catch (_) {}
    return '';
  }

  function parseShortsIdFromHref(rawHref) {
    if (!rawHref) return '';
    try {
      const parsed = new URL(rawHref, location.origin);
      const match = parsed.pathname.match(/^\\/shorts\\/([a-zA-Z0-9_-]{6,24})(?:\\/|$)/);
      if (match && match[1]) {
        return match[1];
      }
    } catch (_) {}
    return '';
  }

  function buildWatchUrlFromShortsHref(rawHref) {
    if (!rawHref) return '';
    try {
      const parsed = new URL(rawHref, location.origin);
      const match = parsed.pathname.match(/^\\/shorts\\/([a-zA-Z0-9_-]{6,24})(?:\\/|$)/);
      if (!match || !match[1]) return '';
      const nextParams = new URLSearchParams();
      nextParams.set('v', match[1]);
      const tVal = parsed.searchParams.get('t');
      if (tVal) nextParams.set('t', tVal);
      return '/watch?' + nextParams.toString();
    } catch (_) {}
    return '';
  }

  function shouldConvertShorts() {
    return Boolean(hasReceivedConfig && config.enabled && config.convertShortsToWatch !== false);
  }

  function markShortsOriginVideoId(vid) {
    if (!vid || typeof vid !== 'string') return;
    shortsOriginVideoIds.add(vid);
    try {
      const nextList = Array.from(shortsOriginVideoIds).slice(-120);
      sessionStorage.setItem(SHORTS_ORIGIN_STORAGE_KEY, JSON.stringify(nextList));
    } catch (_) {}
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
            if (typeof item === 'string' && item) shortsOriginVideoIds.add(item);
          }
        }
      }
    } catch (_) {}
    return shortsOriginVideoIds.has(vid);
  }

  function getResolvedDefaultTheaterMode() {
    const raw = config && config.defaultTheaterMode;
    if (raw === 'shorts' || raw === 'always') return raw;
    return 'off';
  }

  function syncTheaterVideoBoundary(vid) {
    const cleanVid = vid || '';
    if (cleanVid && cleanVid !== lastTheaterVideoId) {
      lastTheaterVideoId = cleanVid;
      manualTheaterOverrideVideoId = '';
      lastTheaterEvaluationKey = '';
      theaterRetryCount = 0;
      theaterRetryVideoId = cleanVid;
    }
  }

  function evaluateDefaultTheaterMode() {
    if (!isSupportedWatchPage()) return;
    const mode = getResolvedDefaultTheaterMode();
    if (!hasReceivedConfig || !config.enabled || mode === 'off') return;

    const flexy = document.querySelector('ytd-watch-flexy');
    const player = getMoviePlayer();
    const video = getMainVideo();
    if (!flexy) return;
    if (flexy.hasAttribute('fullscreen') || document.fullscreenElement) return;

    const vid = getCurrentVideoId(player) || getUrlVideoId() || '';
    if (!vid) return;
    syncTheaterVideoBoundary(vid);

    if (manualTheaterOverrideVideoId && manualTheaterOverrideVideoId === vid) {
      return;
    }

    const adActive = isAdPlaying(player);
    const isShortsOrigin = isShortsOriginVideoId(vid);
    const hasDimensions = Boolean(
      video &&
        Number.isFinite(video.videoWidth) &&
        video.videoWidth > 0 &&
        Number.isFinite(video.videoHeight) &&
        video.videoHeight > 0
    );
    const isVerticalVideo = Boolean(
      !adActive && hasDimensions && video.videoHeight > video.videoWidth * 1.02
    );
    const isHorizontalVideo = Boolean(
      !adActive && hasDimensions && video.videoWidth > video.videoHeight
    );

    let desiredTheater = null;
    let evalReason = '';
    if (mode === 'always') {
      desiredTheater = true;
      evalReason = 'always';
    } else if (mode === 'shorts') {
      if (isShortsOrigin || isVerticalVideo) {
        desiredTheater = true;
        evalReason = isShortsOrigin ? 'shorts-origin' : 'vertical-aspect';
      } else if (isHorizontalVideo) {
        desiredTheater = false;
        evalReason = 'horizontal-restore';
      } else {
        return;
      }
    }

    if (desiredTheater === null) return;

    const evalKey = \`\${vid}|\${mode}|\${evalReason}\`;
    const currentTheater = flexy.hasAttribute('theater');

    if (currentTheater === desiredTheater) {
      lastTheaterEvaluationKey = evalKey;
      theaterRetryCount = 0;
      return;
    }

    if (lastTheaterEvaluationKey === evalKey && theaterRetryCount >= 4) {
      return;
    }

    const sizeBtn =
      (player && player.querySelector('.ytp-size-button')) ||
      document.querySelector('ytd-watch-flexy .ytp-size-button');
    if (!(sizeBtn instanceof HTMLElement)) return;
    if (Date.now() < programmaticTheaterToggleUntil) return;

    lastTheaterEvaluationKey = evalKey;
    theaterRetryCount = theaterRetryVideoId === vid ? theaterRetryCount + 1 : 1;
    theaterRetryVideoId = vid;
    programmaticTheaterToggleUntil = Date.now() + 450;
    try {
      sizeBtn.click();
    } catch (_) {}
  }

  function maybeRedirectCurrentShortsRoute() {
    if (!shouldConvertShorts()) return false;
    const watchTarget = buildWatchUrlFromShortsHref(location.href);
    if (!watchTarget) return false;
    const shortsId = parseShortsIdFromHref(location.href);
    if (shortsId) {
      markShortsOriginVideoId(shortsId);
    }
    location.replace(watchTarget);
    return true;
  }

  function getCanonicalAnchorHrefState(anchor) {
    if (!anchor) return null;
    const rawHref = anchor.getAttribute('href') || '';
    let origShortsHref = anchor.getAttribute('data-cadence-orig-shorts-href') || '';
    const rewrittenHref = anchor.getAttribute('data-cadence-watch-href') || '';
    if (rewrittenHref && rawHref && rawHref !== rewrittenHref) {
      anchor.removeAttribute('data-cadence-orig-shorts-href');
      anchor.removeAttribute('data-cadence-watch-href');
      origShortsHref = '';
    }
    const isShortsUrl = rawHref.includes('/shorts/');
    const effectiveShortsHref = origShortsHref || (isShortsUrl ? rawHref : '');
    return {
      rawHref,
      origShortsHref,
      effectiveShortsHref,
      isShorts: Boolean(effectiveShortsHref),
    };
  }

  function syncShortsLinksInDom(force = false, source = 'direct') {
    if (!hasReceivedConfig) return;
    const now = Date.now();
    if (!force && now - lastShortsLinkSyncAt < 900) return;
    lastShortsLinkSyncAt = now;
    lastShortsFallbackSyncAt = now;
    schedulerStats.shortsSyncCount += 1;
    if (source === 'observer') {
      schedulerStats.shortsObserverRuns += 1;
    } else if (source === 'fallback') {
      schedulerStats.shortsFallbackRuns += 1;
    }

    if (shouldConvertShorts()) {
      const taggedAnchors = document.querySelectorAll(
        'a[data-cadence-watch-href], a[data-cadence-orig-shorts-href]'
      );
      for (const anchor of taggedAnchors) {
        const currentHref = anchor.getAttribute('href') || '';
        const rewrittenHref = anchor.getAttribute('data-cadence-watch-href') || '';
        if (rewrittenHref && currentHref && currentHref !== rewrittenHref) {
          anchor.removeAttribute('data-cadence-orig-shorts-href');
          anchor.removeAttribute('data-cadence-watch-href');
        }
      }
      const shortsAnchors = document.querySelectorAll('a[href*="/shorts/"]');
      for (const anchor of shortsAnchors) {
        const currentHref = anchor.getAttribute('href') || '';
        const watchHref = buildWatchUrlFromShortsHref(currentHref);
        if (!watchHref) continue;
        anchor.setAttribute('data-cadence-orig-shorts-href', currentHref);
        anchor.setAttribute('data-cadence-watch-href', watchHref);
        anchor.setAttribute('href', watchHref);
      }
    } else {
      const rewrittenAnchors = document.querySelectorAll(
        'a[data-cadence-orig-shorts-href], a[data-cadence-watch-href]'
      );
      for (const anchor of rewrittenAnchors) {
        const currentHref = anchor.getAttribute('href') || '';
        const rewrittenHref = anchor.getAttribute('data-cadence-watch-href') || '';
        const origHref = anchor.getAttribute('data-cadence-orig-shorts-href') || '';
        if (origHref && (!rewrittenHref || currentHref === rewrittenHref)) {
          anchor.setAttribute('href', origHref);
        }
        anchor.removeAttribute('data-cadence-orig-shorts-href');
        anchor.removeAttribute('data-cadence-watch-href');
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
      syncShortsLinksInDom(true, 'observer');
    }, 200);
  }

  function nodeMayNeedShortsSync(node, convertShorts) {
    if (!node || node.nodeType !== 1) return false;
    const selector = convertShorts
      ? 'a[href*="/shorts/"]'
      : 'a[data-cadence-orig-shorts-href], a[data-cadence-watch-href]';
    if (typeof node.matches === 'function' && node.matches(selector)) {
      if (convertShorts) {
        const href = node.getAttribute('href') || '';
        const rewritten = node.getAttribute('data-cadence-watch-href') || '';
        if (rewritten && href === rewritten) return false;
      }
      return true;
    }
    if (typeof node.querySelector === 'function') {
      return Boolean(node.querySelector(selector));
    }
    return false;
  }

  function ensureShortsLinkObserver() {
    if (bridgeCleanedUp || typeof MutationObserver === 'undefined') return;
    const root = document.querySelector('ytd-app') || document.body || document.documentElement;
    if (!root) return;
    if (shortsLinkObserver && shortsObservedRoot === root) return;
    if (shortsLinkObserver) {
      try {
        shortsLinkObserver.disconnect();
      } catch (_) {}
      shortsLinkObserver = null;
    }
    shortsObservedRoot = root;
    shortsLinkObserver = new MutationObserver((mutations) => {
      if (bridgeCleanedUp || !hasReceivedConfig) return;
      const convertShorts = shouldConvertShorts();
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (!m) continue;
        if (m.type === 'attributes') {
          const target = m.target;
          if (!target || target.nodeName !== 'A') continue;
          const href = target.getAttribute('href') || '';
          const rewritten = target.getAttribute('data-cadence-watch-href') || '';
          if (rewritten && href === rewritten) continue;
          if (convertShorts) {
            if (href.includes('/shorts/')) {
              scheduleDebouncedShortsSync();
              return;
            }
          } else if (
            target.hasAttribute('data-cadence-orig-shorts-href') ||
            target.hasAttribute('data-cadence-watch-href')
          ) {
            scheduleDebouncedShortsSync();
            return;
          }
        } else if (m.type === 'childList' && m.addedNodes && m.addedNodes.length > 0) {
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
        attributeFilter: ['href'],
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
    return location.pathname.startsWith('/watch');
  }

  function extractCardPreviewHint(target) {
    const watchAnchor = target.closest(
      'a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href]'
    );
    if (!watchAnchor) return null;
    const anchorState = getCanonicalAnchorHrefState(watchAnchor);
    const rawHref = (anchorState && anchorState.rawHref) || '';
    const effectiveShortsHref = (anchorState && anchorState.effectiveShortsHref) || '';
    const videoId =
      parseVideoIdFromHref(rawHref) ||
      parseShortsIdFromHref(rawHref) ||
      parseShortsIdFromHref(effectiveShortsHref);
    if (!videoId) return null;

    const card = target.closest(
      'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-playlist-panel-video-renderer, ytd-playlist-video-renderer, yt-lockup-view-model'
    );

    let handle = '';
    let channelId = '';
    let channelName = '';

    if (card) {
      const channelAnchors = card.querySelectorAll('a[href*="/@"], a[href*="/channel/UC"]');
      for (const chAnchor of channelAnchors) {
        const href = chAnchor.getAttribute('href') || '';
        if (href.includes('/watch') || href.includes('/shorts/')) continue;
        const hMatch = href.match(/\\/(@[^/?#]+)/);
        if (hMatch && !handle) handle = hMatch[1].toLowerCase();
        const cMatch = href.match(/\\/channel\\/(UC[^/?#]+)/);
        if (cMatch && !channelId) channelId = cMatch[1];
        const txt = (chAnchor.textContent || '').trim();
        if (txt && !channelName) channelName = txt;
      }

      if (!channelName) {
        const nameEl = card.querySelector(
          'ytd-channel-name #text, .yt-content-metadata-view-model__metadata-row span'
        );
        if (nameEl) {
          const txt = (nameEl.textContent || '').trim();
          if (txt && !txt.includes('views') && !txt.includes('ago')) {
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
      expiresAt: Date.now() + 5000,
    };
  }

  function clearThumbnailClickRescue() {
    if (thumbnailClickRescueTimer) {
      clearTimeout(thumbnailClickRescueTimer);
      thumbnailClickRescueTimer = null;
    }
  }

  function resolveCardThumbnailWatchTarget(target, clientX, clientY) {
    if (!target || typeof target.closest !== 'function') return null;
    const THUMB_AREA_SELECTOR =
      'ytd-thumbnail, yt-thumbnail-view-model, a#thumbnail, a.yt-lockup-view-model__content-image, ytd-playlist-thumbnail';
    const ACTION_BUTTON_SELECTOR =
      'button, yt-icon-button, ytd-thumbnail-overlay-toggle-button-renderer, ytd-thumbnail-overlay-button-renderer, #hover-overlays, #menu, ytd-menu-renderer, .yt-spec-button-shape-next, [role="button"]:not(a)';
    let effectiveTarget = target;
    let thumbArea = effectiveTarget.closest(THUMB_AREA_SELECTOR);
    if (
      !thumbArea &&
      Number.isFinite(clientX) &&
      Number.isFinite(clientY) &&
      typeof document.elementsFromPoint === 'function' &&
      effectiveTarget.closest(
        'ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer'
      )
    ) {
      const stack = document.elementsFromPoint(clientX, clientY);
      for (const el of stack) {
        if (!(el instanceof Element)) continue;
        if (
          el.closest(
            'ytd-video-preview, ytd-video-preview-loader, .ytdVideoPreviewLoaderVideoPreviewContainer'
          )
        ) {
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
      const container =
        effectiveTarget.closest(
          'ytd-thumbnail, yt-thumbnail-view-model, ytd-playlist-thumbnail, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer, yt-lockup-view-model'
        ) || thumbArea;
      anchor = container.querySelector(
        'a#thumbnail[href*="/watch"], a#thumbnail[href*="/shorts/"], a.yt-lockup-view-model__content-image[href*="/watch"], a.yt-lockup-view-model__content-image[href*="/shorts/"], a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href]'
      );
    }
    if (!anchor) return null;
    const anchorState = getCanonicalAnchorHrefState(anchor);
    const rawHref = (anchorState && anchorState.rawHref) || '';
    const effectiveShortsHref = (anchorState && anchorState.effectiveShortsHref) || '';
    if (!rawHref && !effectiveShortsHref) return null;
    let destUrl = '';
    if (shouldConvertShorts() && effectiveShortsHref) {
      destUrl = buildWatchUrlFromShortsHref(effectiveShortsHref) || '';
    }
    if (!destUrl && rawHref) {
      try {
        destUrl = new URL(rawHref, location.origin).href;
      } catch (_) {
        destUrl = '';
      }
    }
    if (!destUrl) return null;
    return { anchor, destUrl };
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (
        target.closest(
          '.ytp-next-button, .ytp-prev-button, ytd-playlist-panel-video-renderer, ytd-compact-video-renderer, a[href*="/watch"], a[href*="/shorts/"], a[data-cadence-orig-shorts-href], .cadence-play-next-btn'
        )
      ) {
        markUserNavigationIntent();
      }
      if (target.closest('.ytp-settings-button, .ytp-settings-menu, .ytp-panel-menu, .ytp-menuitem')) {
        recentNativeSpeedGestureUntil = Date.now() + 4500;
      }
      if (target.closest('.ytp-live-badge')) {
        explicitJumpToLiveUntil = Date.now() + 2800;
        recentBackwardSeekUntil = 0;
        pendingSeekTargetPlayheadSec = null;
        pendingSeekUntil = 0;
        liveHeadHysteresisBehind = false;
      }

      if (
        e.button === 0 &&
        config.enabled &&
        config.stopAfterVideoEnds &&
        isSupportedWatchPage() &&
        Date.now() > userInitiatedNavUntil &&
        target.closest('.ytp-progress-bar, .ytp-progress-bar-container')
      ) {
        const player = getMoviePlayer();
        const video = getMainVideo();
        if (video && !isAdPlaying(player) && !video.loop && !isLiveBroadcast(player, video)) {
          progressBarDragActive = true;
          const barEl =
            target.closest('.ytp-progress-bar') ||
            (player && player.querySelector('.ytp-progress-bar'));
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
            postToContent('NAVIGATION_PREVIEW', hint);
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
    if (
      e.button !== 0 ||
      !config.enabled ||
      !config.stopAfterVideoEnds ||
      !isSupportedWatchPage() ||
      Date.now() <= userInitiatedNavUntil
    ) {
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
    const isPlayerScrubbing =
      wasDraggingBar ||
      player.classList.contains('ytp-progress-bar-drag') ||
      player.classList.contains('ytp-scrubbing-mode') ||
      Boolean(target && target.closest('.ytp-progress-bar, .ytp-progress-bar-container'));
    if (!isPlayerScrubbing) {
      return;
    }
    const barEl = player.querySelector('.ytp-progress-bar');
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

  document.addEventListener('pointerup', handleProgressBarReleaseAtEnd, {
    capture: true,
    signal: bridgeSignal,
  });

  document.addEventListener('mouseup', handleProgressBarReleaseAtEnd, {
    capture: true,
    signal: bridgeSignal,
  });

  document.addEventListener(
    'pointercancel',
    () => {
      progressBarDragActive = false;
    },
    { capture: true, signal: bridgeSignal }
  );

  document.addEventListener(
    'click',
    (e) => {
      const rawTarget = e.target instanceof Element ? e.target : null;
      if (
        e.isTrusted &&
        Date.now() >= programmaticTheaterToggleUntil &&
        rawTarget &&
        rawTarget.closest('.ytp-size-button') &&
        isSupportedWatchPage()
      ) {
        const manualVid = getCurrentVideoId(getMoviePlayer()) || getUrlVideoId() || '';
        if (manualVid) {
          manualTheaterOverrideVideoId = manualVid;
        }
      }
      if (
        rawTarget &&
        rawTarget.closest('.ytp-settings-button, .ytp-settings-menu, .ytp-panel-menu, .ytp-menuitem')
      ) {
        recentNativeSpeedGestureUntil = Date.now() + 4500;
      }
      if (rawTarget && rawTarget.closest('.ytp-live-badge')) {
        const p = getMoviePlayer();
        const v = getMainVideo();
        if (v && isLiveBroadcast(p, v)) {
          const prevLiveRate = Number(v.playbackRate) || 1.0;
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

      if (
        shouldConvertShorts() &&
        !target.closest('button, yt-icon-button, #menu, ytd-menu-renderer')
      ) {
        const shortsAnchor = target.closest(
          'a[data-cadence-orig-shorts-href], a[href*="/shorts/"]'
        );
        if (shortsAnchor) {
          const shortsState = getCanonicalAnchorHrefState(shortsAnchor);
          const rawShortsHref = (shortsState && shortsState.effectiveShortsHref) || '';
          const convertedWatchUrl = buildWatchUrlFromShortsHref(rawShortsHref);
          if (convertedWatchUrl) {
            e.preventDefault();
            e.stopPropagation();
            markUserNavigationIntent();
            const shortsId = parseShortsIdFromHref(rawShortsHref);
            if (shortsId) {
              markShortsOriginVideoId(shortsId);
            }
            const hint = extractCardPreviewHint(target);
            if (hint) {
              pendingCardHint = hint;
              postToContent('NAVIGATION_PREVIEW', hint);
            }
            if (location.pathname.startsWith('/shorts/')) {
              location.replace(convertedWatchUrl);
            } else {
              location.assign(convertedWatchUrl);
            }
            return;
          }
        }
      }

      const thumbWatchTarget =
        config.enabled && config.disableVideoPreviews !== false
          ? resolveCardThumbnailWatchTarget(target, e.clientX, e.clientY)
          : null;
      const hintSource = (thumbWatchTarget && thumbWatchTarget.anchor) || target;
      const hint = extractCardPreviewHint(hintSource);
      if (hint) {
        pendingCardHint = hint;
        postToContent('NAVIGATION_PREVIEW', hint);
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
            postToContent('NAVIGATION_PREVIEW', rescueHint);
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
    'keydown',
    (e) => {
      if (e.shiftKey && (e.key === 'N' || e.key === 'n' || e.key === 'P' || e.key === 'p')) {
        markUserNavigationIntent();
      }
      const activeEl = e.target;
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        Boolean(activeEl && activeEl.isContentEditable);

      if (
        !isTyping &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key === 't' || e.key === 'T') &&
        isSupportedWatchPage()
      ) {
        const manualVid = getCurrentVideoId(getMoviePlayer()) || getUrlVideoId() || '';
        if (manualVid) {
          manualTheaterOverrideVideoId = manualVid;
        }
      }

      if (
        !isTyping &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key === 'ArrowRight' || e.key === 'l' || e.key === 'L' || e.key === 'End') &&
        config.enabled &&
        config.stopAfterVideoEnds &&
        isSupportedWatchPage() &&
        Date.now() > userInitiatedNavUntil
      ) {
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
            const keyDelta =
              e.key === 'End' ? effectiveDur : e.key === 'l' || e.key === 'L' ? 10 : 5;
            if (cur + keyDelta >= effectiveDur - 0.65) {
              e.preventDefault();
              e.stopPropagation();
              triggerEndOfVideoStop(player, video, Math.max(0, effectiveDur - 0.55), true);
              return;
            }
          }
        }
      }

      if (e.shiftKey && (e.key === '>' || e.key === '<' || e.key === '.' || e.key === ',')) {
        recentNativeSpeedGestureUntil = Date.now() + 2500;
        if (e.key === '<' || e.key === ',') {
          nonDvrSubOneRuleClamped = false;
        }
        if (!isTyping && config.enabled) {
          const player = getMoviePlayer();
          const video = getMainVideo();
          if (isAdPlaying(player)) {
            e.preventDefault();
            e.stopPropagation();
            if (video && Math.abs(video.playbackRate - 1.0) > 0.02) {
              applyLiveHeadRateClamp(player, video);
            }
            postToContent('AD_SPEED_BLOCKED', {
              videoId: getCurrentVideoId(player) || '',
            });
            emitTimeRemaining(true);
            return;
          }
          if ((e.key === '>' || e.key === '.') && video && isLiveBroadcast(player, video)) {
            const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
            if (dvr.isAtLiveHead && video.playbackRate >= 0.99) {
              setTimeout(() => {
                const pNow = getMoviePlayer();
                const vNow = getMainVideo();
                if (vNow && isLiveBroadcast(pNow, vNow)) {
                  const dvrNow = measureLiveDvrState(pNow, vNow, getCurrentVideoId(pNow));
                  if (dvrNow.isAtLiveHead) {
                    applyLiveHeadRateClamp(pNow, vNow);
                    postToContent('LIVE_HEAD_SPEED_BLOCKED', {
                      videoId: getCurrentVideoId(pNow) || '',
                      attemptedSpeed: 1.25,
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
    return (
      document.querySelector('ytd-watch-flexy #movie_player') ||
      document.querySelector('#ytd-player #movie_player') ||
      document.getElementById('movie_player')
    );
  }

  function getMainVideo() {
    return (
      document.querySelector('ytd-watch-flexy video.html5-main-video') ||
      document.querySelector('#movie_player video.html5-main-video') ||
      document.querySelector('video.html5-main-video')
    );
  }

  function isAdPlaying(player) {
    if (!player || !player.classList) return false;
    return player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting');
  }

  function getCurrentVideoId(player) {
    const urlVid = getUrlVideoId();
    if (urlVid) return urlVid;
    const flexy = document.querySelector('ytd-watch-flexy');
    if (flexy && flexy.getAttribute('video-id')) {
      return flexy.getAttribute('video-id');
    }
    try {
      if (player && typeof player.getVideoData === 'function') {
        const vd = player.getVideoData();
        if (vd && vd.video_id) return vd.video_id;
      }
    } catch (_) {}
    return '';
  }

  function getLiveBadgeElement(player) {
    const p = player || getMoviePlayer();
    const root = p || document;
    const badge = root.querySelector('.ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge');
    if (!(badge instanceof HTMLElement)) return null;
    if (badge.hasAttribute('hidden')) return null;
    try {
      const style = window.getComputedStyle(badge);
      if (style.display === 'none' || style.visibility === 'hidden') return null;
    } catch (_) {}
    return badge;
  }

  function isLiveBadgeAtHead(badge) {
    if (!badge) return false;
    if (
      badge.classList.contains('ytp-live-badge-is-livehead') ||
      badge.classList.contains('ytp-livehead')
    ) {
      return true;
    }
    return Boolean(
      (badge.disabled === true ||
        badge.hasAttribute('disabled') ||
        badge.getAttribute('aria-disabled') === 'true') &&
        !badge.hasAttribute('hidden') &&
        badge.offsetParent !== null
    );
  }

  function isLiveBroadcast(player, video) {
    if (isAdPlaying(player)) return false;

    const p = player || getMoviePlayer();
    const v = video || getMainVideo();
    const vid = getCurrentVideoId(p) || getUrlVideoId() || '';

    const hasSettledFiniteDuration = Boolean(
      v && Number.isFinite(v.duration) && v.duration > 2.5 && v.duration !== Infinity
    );
    if (vid && replayedPostLiveVideoIds.has(vid) && hasSettledFiniteDuration) {
      return false;
    }

    let vdIsLive = null;
    let respIsLive = null;
    let isLiveNow = null;

    // 1. YouTube Player API authoritative metadata check
    if (p) {
      try {
        if (typeof p.getVideoData === 'function') {
          const vd = p.getVideoData();
          if (vd && (!vd.video_id || !vid || vd.video_id === vid) && typeof vd.isLive === 'boolean') {
            vdIsLive = vd.isLive;
          }
        }
        if (typeof p.getPlayerResponse === 'function') {
          const resp = p.getPlayerResponse();
          const details = resp && resp.videoDetails;
          if (details && (!details.videoId || !vid || details.videoId === vid)) {
            if (typeof details.isLive === 'boolean') {
              respIsLive = details.isLive;
            }
            const liveMicro =
              resp.microformat &&
              resp.microformat.playerMicroformatRenderer &&
              resp.microformat.playerMicroformatRenderer.liveBroadcastDetails;
            if (liveMicro && typeof liveMicro.isLiveNow === 'boolean') {
              isLiveNow = liveMicro.isLiveNow;
            }
          }
        }
      } catch (_) {}

      // 2. Canonical Player classes and DOM indicators
      const hasLivePlayerClass = Boolean(
        p.classList &&
        (p.classList.contains('ytp-live') || p.classList.contains('ytp-live-mode'))
      );
      const root = p || document;
      const liveTimeDisplay = root.querySelector(
        '.ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live'
      );
      const badge = root.querySelector('.ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge');
      const hasVisibleBadge = Boolean(
        badge instanceof HTMLElement && !badge.hasAttribute('hidden') && badge.offsetParent !== null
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

    // 3. Canonical live stream HTML5 media duration (Infinity or NaN after loaded)
    if (v && (v.duration === Infinity || (v.readyState >= 1 && !Number.isFinite(v.duration)))) {
      return true;
    }

    return false;
  }

  function resetLiveTrackingState(videoId = '') {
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
      if (player && typeof player.getCurrentTime === 'function') {
        const cur = Number(player.getCurrentTime());
        if (Number.isFinite(cur) && cur >= 0) {
          return cur;
        }
      }
    } catch (_) {}
    try {
      const ps =
        psOverride ||
        (player && typeof player.getProgressState === 'function'
          ? player.getProgressState()
          : null);
      if (ps && Number.isFinite(ps.current) && ps.current >= 0) {
        return ps.current;
      }
    } catch (_) {}
    return null;
  }

  function isLiveDvrSupported(player, video, currentVid = '') {
    try {
      if (player && typeof player.getPlayerResponse === 'function') {
        const resp = player.getPlayerResponse();
        const details = resp && resp.videoDetails;
        if (details && (!currentVid || !details.videoId || details.videoId === currentVid)) {
          if (details.isLive === true && details.isLiveDvrEnabled === false) {
            return false;
          }
        }
      }
    } catch (_) {}
    try {
      if (player && typeof player.getProgressState === 'function') {
        const ps = player.getProgressState();
        if (ps && ps.allowSeeking === false) {
          return false;
        }
        if (
          ps &&
          Number.isFinite(ps.seekableStart) &&
          Number.isFinite(ps.seekableEnd) &&
          ps.seekableEnd >= ps.seekableStart &&
          ps.seekableEnd - ps.seekableStart < 6 &&
          (ps.seekableStart > 20 ||
            (video && Number.isFinite(video.currentTime) && video.currentTime > 15))
        ) {
          return false;
        }
      }
    } catch (_) {}
    return true;
  }

  function seekPlayerToLiveEdge(player, video) {
    const badge = getLiveBadgeElement(player);
    let jumpedViaBadge = false;
    if (badge && !isLiveBadgeAtHead(badge)) {
      try {
        badge.click();
        jumpedViaBadge = true;
      } catch (_) {}
    }

    let soughtViaProgress = false;
    try {
      if (!psHasMseCeiling && player && typeof player.getProgressState === 'function') {
        const ps = player.getProgressState();
        if (
          ps &&
          Number.isFinite(ps.seekableEnd) &&
          ps.seekableEnd > 0 &&
          (!jumpedViaBadge ||
            (Number.isFinite(ps.current) && ps.seekableEnd - ps.current > 2))
        ) {
          if (typeof player.seekTo === 'function') {
            const safeStreamEdge = Math.max(0, ps.seekableEnd - 0.25);
            liveAnchorVideoSec = safeStreamEdge;
            liveAnchorWallMs = Date.now();
            player.seekTo(safeStreamEdge, true);
            soughtViaProgress = true;
          }
        }
      }
    } catch (_) {}

    if (!jumpedViaBadge && !soughtViaProgress && video) {
      if (
        liveAnchorWallMs > 0 &&
        liveAnchorVideoSec !== null &&
        player &&
        typeof player.seekTo === 'function'
      ) {
        const expectedEdge =
          liveAnchorVideoSec + Math.max(0, (Date.now() - liveAnchorWallMs) / 1000);
        const safeEdge = Math.max(0, expectedEdge - 0.25);
        liveAnchorVideoSec = safeEdge;
        liveAnchorWallMs = Date.now();
        try {
          player.seekTo(safeEdge, true);
          soughtViaProgress = true;
        } catch (_) {}
      }
      if (!soughtViaProgress && video.buffered && video.buffered.length > 0) {
        try {
          const bufEnd = video.buffered.end(video.buffered.length - 1);
          if (Number.isFinite(bufEnd) && bufEnd > 0) {
            video.currentTime = Math.max(0, bufEnd - 0.25);
          }
        } catch (_) {}
      }
    }
  }

  function applyLiveHeadRateClamp(player, video, clampSubOne = false) {
    isApplyingProgrammatically = true;
    clearTimeout(programmaticTimer);
    lastAppliedSpeed = 1.0;
    try {
      if (player && typeof player.setPlaybackRate === 'function') {
        const pr =
          typeof player.getPlaybackRate === 'function' ? Number(player.getPlaybackRate()) : 1.5;
        if (!Number.isFinite(pr) || pr > 1.01 || (clampSubOne && pr < 0.99)) {
          player.setPlaybackRate(1);
        }
      }
    } catch (_) {}
    if (video && (video.playbackRate > 1.01 || (clampSubOne && video.playbackRate < 0.99))) {
      video.playbackRate = 1.0;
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
    config.targetSpeed = 1.0;
    window.__CADENCE_LAST_CONFIG__ = config;
    const wasPlayingBefore = Boolean(video && !video.paused);
    seekPlayerToLiveEdge(player, video);
    applyLiveHeadRateClamp(player, video, true);
    if (wasPlayingBefore && video && video.paused) {
      video.play().catch(() => {});
      try {
        if (player && typeof player.playVideo === 'function') {
          player.playVideo();
        }
      } catch (_) {}
    }
    postToContent('NON_DVR_FORCED_CATCHUP', {
      videoId: getCurrentVideoId(player) || '',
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
    const vid = getCurrentVideoId(player) || '';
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
    const activeRate = Number(video.playbackRate) || 1.0;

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
    const dtWallSec =
      lastNonDvrSlowWallMs > 0 ? Math.max(0, (now - lastNonDvrSlowWallMs) / 1000) : 0;

    // 1. Detect YouTube live latency controller snapping playhead forward to live edge
    if (activeElapsedMs > 1400 && dtWallSec < 6) {
      const mediaJumpedForward =
        curMedia !== null &&
        lastNonDvrSlowMediaTime !== null &&
        curMedia - lastNonDvrSlowMediaTime > Math.max(1.5, dtWallSec * 1.05 + 1.25);
      const streamJumpedForward =
        curStream !== null &&
        lastNonDvrSlowStreamTime !== null &&
        curStream - lastNonDvrSlowStreamTime > Math.max(1.8, dtWallSec * 1.05 + 1.5);
      if (mediaJumpedForward || streamJumpedForward) {
        handleNonDvrForcedCatchup(player, video);
        return;
      }
    }

    // 2. Detect MSE SourceBuffer rear eviction gap behind slowed playhead
    if (activeElapsedMs > 2000 && curMedia !== null && video.buffered && video.buffered.length > 0) {
      try {
        const bufStart = video.buffered.start(0);
        if (Number.isFinite(bufStart) && bufStart > curMedia + 0.35) {
          handleNonDvrForcedCatchup(player, video);
          return;
        }
      } catch (_) {}
    }

    lastNonDvrSlowMediaTime = curMedia;
    lastNonDvrSlowStreamTime = curStream;
    lastNonDvrSlowWallMs = now;
  }

  function syncNativeLiveBadgeOnCatchup(player, video) {
    const now = Date.now();
    const prevRate = video ? Number(video.playbackRate) || 1.0 : 1.0;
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
    // Clamp smoothly to 1.0x in place at the true live edge without seeking/skipping frames
    applyLiveHeadRateClamp(player, video);
    postToContent('LIVE_CAUGHT_UP', {
      videoId: getCurrentVideoId(player) || '',
    });
  }

  function readNegativeLiveTimeOffsetSec(player) {
    const root = player || document;
    const timeEl = root.querySelector(
      '.ytp-chrome-bottom .ytp-time-display.ytp-live .ytp-time-current, .ytp-time-display.ytp-live .ytp-time-current'
    );
    if (!(timeEl instanceof HTMLElement)) return null;
    try {
      const style = window.getComputedStyle(timeEl);
      if (style.display === 'none' || style.visibility === 'hidden') return null;
    } catch (_) {}
    const raw = (timeEl.textContent || '').trim();
    const match = raw.match(/^[-−]\\s*(\\d+):(\\d{2})(?::(\\d{2}))?$/);
    if (!match) return null;
    if (match[3] !== undefined) {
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
    const rawMediaTimeSec =
      video && Number.isFinite(video.currentTime) ? video.currentTime : null;
    const mediaDuration =
      video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;

    if (isPaused) {
      if (pausedAtWallMs === 0) {
        pausedAtWallMs = now;
      }
      seekableEndAdvanceCount = 0;
    } else if (pausedAtWallMs > 0) {
      resumedAtWallMs = now;
      pausedAtWallMs = 0;
    }

    if (
      (video && video.ended) ||
      (currentVid && heldAtEndVideoId === currentVid && endedPostLiveVideoIds.has(currentVid))
    ) {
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
        pinnedCeiling: false,
      };
      return {
        isAtLiveHead: true,
        dvrLagSec: 0,
        isPaused: true,
        isDvrSupported: dvrSupported,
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
        pinnedCeiling: false,
      };
      return {
        isAtLiveHead: true,
        dvrLagSec: 0,
        isPaused,
        isDvrSupported: false,
      };
    }

    let maxBufferedEnd = null;
    if (video && video.buffered && video.buffered.length > 0) {
      try {
        const bEnd = video.buffered.end(video.buffered.length - 1);
        if (Number.isFinite(bEnd)) maxBufferedEnd = bEnd;
      } catch (_) {}
    }

    const badge = getLiveBadgeElement(player);
    const badgeAtHead = isLiveBadgeAtHead(badge);
    const uiNegSec = readNegativeLiveTimeOffsetSec(player);

    let ps = null;
    try {
      if (player && typeof player.getProgressState === 'function') {
        ps = player.getProgressState();
      }
    } catch (_) {}

    const rawPlayerStreamSec = readPlayerStreamTimeSec(player, ps);
    let pendingSeekActive = false;
    if (pendingSeekTargetPlayheadSec !== null) {
      if (
        now >= pendingSeekUntil ||
        (rawPlayerStreamSec !== null &&
          Math.abs(rawPlayerStreamSec - pendingSeekTargetPlayheadSec) <= 3.5)
      ) {
        pendingSeekTargetPlayheadSec = null;
        pendingSeekUntil = 0;
      } else {
        pendingSeekActive = true;
      }
    }

    const playheadSec = pendingSeekActive
      ? pendingSeekTargetPlayheadSec
      : rawPlayerStreamSec !== null
        ? rawPlayerStreamSec
        : rawMediaTimeSec;

    if (ps && Number.isFinite(ps.seekableEnd)) {
      if (!isPaused && lastObservedSeekableEnd !== null && ps.seekableEnd > lastObservedSeekableEnd + 0.25) {
        seekableEndAdvanceCount = Math.min(10, seekableEndAdvanceCount + 1);
        lastSeekableEndWallMs = now;
      }
      lastObservedSeekableEnd = ps.seekableEnd;
    }

    let preAnchorLagSec = null;
    if (
      liveAnchorWallMs > 0 &&
      liveAnchorWallMs <= now &&
      liveAnchorVideoSec !== null &&
      playheadSec !== null
    ) {
      const preExpectedLive = liveAnchorVideoSec + Math.max(0, (now - liveAnchorWallMs) / 1000);
      preAnchorLagSec = Math.max(0, preExpectedLive - playheadSec);
    }

    const backwardSeeked =
      lastObservedCurrentTime !== null &&
      playheadSec !== null &&
      playheadSec < lastObservedCurrentTime - 1.25;

    const forwardSeekedNearHead =
      now >= recentBackwardSeekUntil &&
      !pendingSeekActive &&
      lastObservedCurrentTime !== null &&
      playheadSec !== null &&
      playheadSec - lastObservedCurrentTime > 4.5 &&
      (preAnchorLagSec === null || preAnchorLagSec <= 12);

    if (playheadSec !== null) {
      lastObservedCurrentTime = playheadSec;
    }

    const psIsAtHead =
      !pendingSeekActive && ps && typeof ps.isAtLiveHead === 'boolean' ? ps.isAtLiveHead : null;

    let cleanPsLag = null;
    let rawPsLagUninterpolated = null;
    let slidingDvrCapSec = null;
    const effectivePsCurrent = pendingSeekActive
      ? pendingSeekTargetPlayheadSec
      : ps && Number.isFinite(ps.current)
        ? ps.current
        : null;
    if (
      !psHasMseCeiling &&
      ps &&
      Number.isFinite(ps.seekableEnd) &&
      effectivePsCurrent !== null &&
      ps.seekableEnd >= effectivePsCurrent
    ) {
      const rawPsLag = ps.seekableEnd - effectivePsCurrent;
      const matchesMseDurationCeiling =
        (mediaDuration !== null &&
          maxBufferedEnd !== null &&
          mediaDuration - maxBufferedEnd > 300 &&
          Math.abs(ps.seekableEnd - mediaDuration) < 30) ||
        (mediaDuration !== null &&
          rawMediaTimeSec !== null &&
          rawMediaTimeSec < 20 &&
          Math.abs(rawPsLag - 3600) < 45) ||
        (uiNegSec !== null && Math.abs(rawPsLag - uiNegSec) > 300) ||
        (preAnchorLagSec !== null &&
          seekableEndAdvanceCount < 2 &&
          rawPsLag - preAnchorLagSec > 300);

      if (matchesMseDurationCeiling) {
        psHasMseCeiling = true;
      } else {
        rawPsLagUninterpolated = Math.max(0, rawPsLag);
        const segElapsedSec =
          !isPaused && rawPsLagUninterpolated > 10 && lastSeekableEndWallMs > 0
            ? Math.min(4.5, Math.max(0, (now - lastSeekableEndWallMs) / 1000))
            : 0;
        cleanPsLag = rawPsLagUninterpolated + segElapsedSec;
        if (
          Number.isFinite(ps.seekableStart) &&
          ps.seekableStart > 60 &&
          ps.seekableEnd - ps.seekableStart >= 1800
        ) {
          slidingDvrCapSec = ps.seekableEnd - ps.seekableStart;
        }
        if (
          !isPaused ||
          lastCleanPsLagSec === null ||
          Math.abs(cleanPsLag - lastCleanPsLagSec) > 2
        ) {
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
    const canTrustHeadSignal =
      !isPaused &&
      now >= recentBackwardSeekUntil &&
      !pendingSeekActive &&
      (isManualEdgeJump ||
        (!liveHeadHysteresisBehind &&
          (forwardSeekedNearHead ||
            preAnchorLagSec === null ||
            preAnchorLagSec <= 12 ||
            (seekableEndAdvanceCount >= 2 && cleanPsLag !== null && cleanPsLag <= 10))) ||
        (liveHeadHysteresisBehind &&
          (cleanPsLag === null || cleanPsLag <= 2.2) &&
          (uiNegSec === null || uiNegSec <= 2) &&
          (preAnchorLagSec === null || preAnchorLagSec <= 2.5)));

    const hasContradictingLag = liveHeadHysteresisBehind
      ? (cleanPsLag !== null && cleanPsLag > 2.2) ||
        (uiNegSec !== null && uiNegSec > 2) ||
        (preAnchorLagSec !== null && preAnchorLagSec > 2.5)
      : (cleanPsLag !== null && cleanPsLag > 11) ||
        (uiNegSec !== null && uiNegSec > 11) ||
        (preAnchorLagSec !== null && preAnchorLagSec > 12);

    // Note: while cursor is on Cadence toolbar below #movie_player, .ytp-autohide prevents
    // YouTube from updating .ytp-live-badge DOM attributes after programmatic seeks. Never let
    // a stale badgeAtHead override ps.isAtLiveHead === false or a measured DVR lag.
    const headSignalActive = isManualEdgeJump
      ? badgeAtHead || psIsAtHead === true || (cleanPsLag !== null && cleanPsLag <= 10)
      : psIsAtHead === true || (psIsAtHead === null && badgeAtHead);

    const confirmedAtHead =
      canTrustHeadSignal &&
      (isManualEdgeJump || !hasContradictingLag) &&
      headSignalActive;

    if (confirmedAtHead) {
      const wasBehindOnConfirm = liveHeadHysteresisBehind;
      if (playheadSec !== null) {
        liveAnchorVideoSec = playheadSec;
        liveAnchorWallMs = now;
      }
      if (
        ps &&
        Number.isFinite(ps.seekableEnd) &&
        Number.isFinite(ps.current) &&
        ps.seekableEnd - ps.current > 45
      ) {
        psHasMseCeiling = true;
      }
      lastCleanPsLagSec = 0;
      lastCleanPsLagAt = now;
      lastUiNegativeLagSec = 0;
      lastUiNegativeLagAt = now;
      catchupMaxLagSec = null;
      catchupActive = false;
      lastCatchupVideoSec = null;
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
        pinnedCeiling: false,
      };
      return {
        isAtLiveHead: true,
        dvrLagSec: 0,
        isPaused: false,
        isDvrSupported: dvrSupported,
      };
    }

    if (uiNegSec !== null) {
      if (
        !isPaused ||
        lastUiNegativeLagSec === null ||
        Math.abs(uiNegSec - lastUiNegativeLagSec) > 2
      ) {
        lastUiNegativeLagSec = uiNegSec;
        lastUiNegativeLagAt = now;
      }
      if (liveAnchorWallMs === 0 && playheadSec !== null) {
        liveAnchorVideoSec = playheadSec + uiNegSec;
        liveAnchorWallMs = now;
      }
    }

    const psManifestRefreshed =
      !isPaused &&
      cleanPsLag !== null &&
      (resumedAtWallMs === 0 || seekableEndAdvanceCount >= 2 || pendingSeekActive);

    let anchorLagSec = null;
    if (liveAnchorWallMs > 0 && liveAnchorVideoSec !== null && playheadSec !== null) {
      let expectedLiveVideoSec =
        liveAnchorVideoSec + Math.max(0, (now - liveAnchorWallMs) / 1000);
      if (playheadSec > expectedLiveVideoSec + 1.5) {
        liveAnchorVideoSec = playheadSec;
        liveAnchorWallMs = now;
        expectedLiveVideoSec = playheadSec;
      } else if (
        psManifestRefreshed &&
        Math.abs(expectedLiveVideoSec - playheadSec - cleanPsLag) > 5
      ) {
        liveAnchorVideoSec = playheadSec + cleanPsLag;
        liveAnchorWallMs = now;
        expectedLiveVideoSec = liveAnchorVideoSec;
      } else if (
        !isPaused &&
        cleanPsLag !== null &&
        cleanPsLag > expectedLiveVideoSec - playheadSec + 5
      ) {
        liveAnchorVideoSec = playheadSec + cleanPsLag;
        liveAnchorWallMs = now;
        expectedLiveVideoSec = liveAnchorVideoSec;
      } else if (
        slidingDvrCapSec !== null &&
        expectedLiveVideoSec - playheadSec > slidingDvrCapSec
      ) {
        expectedLiveVideoSec = playheadSec + slidingDvrCapSec;
        liveAnchorVideoSec = expectedLiveVideoSec;
        liveAnchorWallMs = now;
      }
      anchorLagSec = Math.max(0, expectedLiveVideoSec - playheadSec);
    }

    let verifiedLagSec = null;
    if (psManifestRefreshed) {
      verifiedLagSec = cleanPsLag;
    } else if (
      !isPaused &&
      cleanPsLag !== null &&
      (anchorLagSec === null || cleanPsLag >= anchorLagSec - 4)
    ) {
      verifiedLagSec = cleanPsLag;
    } else if (anchorLagSec !== null) {
      verifiedLagSec = anchorLagSec;
    } else if (lastCleanPsLagSec !== null && lastCleanPsLagAt > 0) {
      verifiedLagSec =
        lastCleanPsLagSec + (isPaused ? Math.max(0, (now - lastCleanPsLagAt) / 1000) : 0);
    } else if (lastUiNegativeLagSec !== null && lastUiNegativeLagAt > 0) {
      verifiedLagSec =
        lastUiNegativeLagSec + (isPaused ? Math.max(0, (now - lastUiNegativeLagAt) / 1000) : 0);
    } else if (
      video &&
      !Number.isFinite(video.duration) &&
      rawMediaTimeSec !== null &&
      video.seekable &&
      video.seekable.length > 0
    ) {
      try {
        const hlsEnd = video.seekable.end(video.seekable.length - 1);
        if (Number.isFinite(hlsEnd) && hlsEnd >= rawMediaTimeSec) {
          verifiedLagSec = Math.max(0, hlsEnd - rawMediaTimeSec);
          if (liveAnchorWallMs === 0 && playheadSec !== null) {
            liveAnchorVideoSec = playheadSec + verifiedLagSec;
            liveAnchorWallMs = now;
          }
        }
      } catch (_) {}
    }

    if (verifiedLagSec === null) {
      if (isPaused && pausedAtWallMs > 0) {
        const pausedDrift = Math.max(0, (now - pausedAtWallMs) / 1000);
        if (playheadSec !== null && liveAnchorWallMs === 0) {
          liveAnchorVideoSec = playheadSec + pausedDrift;
          liveAnchorWallMs = now;
        }
        verifiedLagSec = pausedDrift;
      } else {
        catchupMaxLagSec = null;
        catchupActive = false;
        lastCatchupVideoSec = null;
        liveHeadHysteresisBehind = false;
        return {
          isAtLiveHead: true,
          dvrLagSec: 0,
          isPaused,
          isDvrSupported: dvrSupported,
        };
      }
    }

    const activeMediaRate = isApplyingProgrammatically
      ? lastAppliedSpeed
      : video
        ? Number(video.playbackRate) || 1.0
        : 1.0;

    if (!isPaused && activeMediaRate > 1.01) {
      const largeBackwardJump =
        backwardSeeked ||
        (lastCatchupVideoSec !== null &&
          playheadSec !== null &&
          playheadSec < lastCatchupVideoSec - 1.25) ||
        (catchupMaxLagSec !== null && verifiedLagSec - catchupMaxLagSec > 18);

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
    const rawNearHead =
      !isPaused &&
      catchupActive &&
      rawPsLagUninterpolated !== null &&
      rawPsLagUninterpolated <= 2.0;
    const pinnedAtLiveBufferCeiling =
      !isPaused &&
      catchupActive &&
      maxBufferedEnd !== null &&
      rawMediaTimeSec !== null &&
      maxBufferedEnd - rawMediaTimeSec <= 0.45 &&
      verifiedLagSec <= 5.0;

    if (liveHeadHysteresisBehind) {
      if (
        now >= recentBackwardSeekUntil &&
        !pendingSeekActive &&
        ((!isPaused &&
          catchupActive &&
          (verifiedLagSec <= 2.0 || rawNearHead || pinnedAtLiveBufferCeiling)) ||
          verifiedLagSec <= 2.0)
      ) {
        liveHeadHysteresisBehind = false;
      }
    } else {
      if (
        now < recentBackwardSeekUntil ||
        (backwardSeeked && verifiedLagSec >= 3.0) ||
        (isPaused && verifiedLagSec >= 4.0) ||
        verifiedLagSec >= 8.5
      ) {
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
        pinnedCeiling: pinnedAtLiveBufferCeiling,
      };
      return {
        isAtLiveHead: true,
        dvrLagSec: 0,
        isPaused: false,
        isDvrSupported: dvrSupported,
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
      pinnedCeiling: pinnedAtLiveBufferCeiling,
    };

    return {
      isAtLiveHead: !liveHeadHysteresisBehind,
      dvrLagSec: Math.round(verifiedLagSec),
      isPaused,
      isDvrSupported: dvrSupported,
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

    const target = Number(config.targetSpeed) || 1.0;
    if (Math.abs(target - 1.0) <= 0.02) return;

    const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
    let playerRateMismatch = false;
    try {
      if (target <= 2.0 && player && typeof player.getPlaybackRate === 'function') {
        const pr = Number(player.getPlaybackRate());
        const avail =
          typeof player.getAvailablePlaybackRates === 'function'
            ? player.getAvailablePlaybackRates()
            : null;
        if (
          Number.isFinite(pr) &&
          Array.isArray(avail) &&
          avail.some((r) => Number(r) > 1.05) &&
          Math.abs(pr - target) > 0.2
        ) {
          playerRateMismatch = true;
        }
      }
    } catch (_) {}

    if (!dvr.isAtLiveHead && (Math.abs(video.playbackRate - target) > 0.03 || playerRateMismatch)) {
      lastDvrRestoreAt = now;
      dvrRestoreAttempts += 1;
      applyPlaybackSpeed(target, false, true);
    }
  }

  function formatExactMinutesSecondsBridge(rawSec) {
    const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
    if (safeSec < 60) {
      return safeSec + 's';
    }
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return remMins > 0 ? hrs + 'h ' + remMins + 'm' : hrs + 'h';
    }
    return secs > 0 ? mins + 'm ' + String(secs).padStart(2, '0') + 's' : mins + 'm';
  }

  function formatSteppedLiveDvrSavedBridge(rawSec) {
    const safeSec = Math.max(0, Number(rawSec) || 0);
    if (safeSec < 3) {
      return '';
    }
    if (safeSec < 5) {
      return '3s';
    }
    if (safeSec < 60) {
      return Math.floor(safeSec / 5) * 5 + 's';
    }
    const mins = Math.floor(safeSec / 60);
    if (mins < 60) {
      return mins + 'm';
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? hrs + 'h ' + remMins + 'm' : hrs + 'h';
  }

  function computeBridgeLiveDvrSavedTimeModel(dvrSupported) {
    if (dvrSupported === false) {
      return { visible: false, tone: 'neutral', text: '', title: '' };
    }
    const banked = Math.max(0, currentVideoTimeSavedSec);
    const durLabel = formatSteppedLiveDvrSavedBridge(banked);
    if (!durLabel) {
      return { visible: false, tone: 'neutral', text: '', title: '' };
    }
    return {
      visible: true,
      tone: 'saved',
      text: 'Saved ' + durLabel + ' (DVR)',
      title: 'Time saved catching up in Live DVR',
    };
  }

  function formatDisplaySpeedBridge(speed) {
    const num = Number(speed);
    if (!Number.isFinite(num)) return '1.0';
    return Number.isInteger(num) ? num.toFixed(1) : parseFloat(num.toFixed(2)).toString();
  }

  function computeBridgeSavedTimeModel(player, video, rate, rawDurationSec, rawRemainingSec) {
    if (
      isAdPlaying(player) ||
      isLiveBroadcast(player, video) ||
      rawDurationSec === null ||
      !Number.isFinite(rawDurationSec) ||
      rawDurationSec < 5
    ) {
      resetSavedModelStability();
      lastSavedModelDebug = {
        mode: isAdPlaying(player) ? 'ad' : isLiveBroadcast(player, video) ? 'live' : 'hidden',
        projectedSec: 0,
        rawTotalSec: Math.max(0, currentVideoTimeSavedSec),
        displayedSec: 0,
        deadbandHold: false,
        seeked: false,
      };
      return { visible: false, tone: 'neutral', text: '', title: '' };
    }

    if (rate < 0.99) {
      resetSavedModelStability();
      const realTotalSec = Math.round(rawDurationSec / rate);
      const diffSec = realTotalSec - rawDurationSec;
      lastSavedModelDebug = {
        mode: 'slower',
        projectedSec: -diffSec,
        rawTotalSec: -diffSec,
        displayedSec: -diffSec,
        deadbandHold: false,
        seeked: false,
      };
      return {
        visible: true,
        tone: 'slower',
        text: '+' + formatExactMinutesSecondsBridge(diffSec),
        title:
          'Adds ' +
          formatExactMinutesSecondsBridge(diffSec) +
          ' to total duration at ' +
          formatDisplaySpeedBridge(rate) +
          '×',
      };
    }

    const rawRem =
      typeof rawRemainingSec === 'number' && Number.isFinite(rawRemainingSec)
        ? rawRemainingSec
        : Math.max(0, rawDurationSec - (video ? video.currentTime : 0));
    const remainingProjectedFloat =
      rate > 1.005 ? (rawRem * (rate - 1.0)) / rate : 0;
    const rawTotal = Math.max(0, currentVideoTimeSavedSec) + remainingProjectedFloat;
    let totalSaved = Math.round(rawTotal);

    const vid = getCurrentVideoId(player) || '';
    const curVideoSec = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
    const nowMs = Date.now();
    const sameVideo = savedModelStability.videoId === vid;
    const sameRate = Math.abs(rate - savedModelStability.rate) <= 0.01;
    const sameDuration = Math.abs(rawDurationSec - savedModelStability.durationSec) <= 1.5;
    let seeked = false;
    if (curVideoSec !== null && savedModelStability.lastVideoSec !== null) {
      const elapsedWall =
        savedModelStability.lastWallMs > 0
          ? Math.max(0, (nowMs - savedModelStability.lastWallMs) / 1000)
          : 0;
      const maxForward = Math.max(2.0, elapsedWall * rate + 2.0);
      if (
        curVideoSec < savedModelStability.lastVideoSec - 0.5 ||
        curVideoSec - savedModelStability.lastVideoSec > maxForward
      ) {
        seeked = true;
      }
    }

    // Hysteresis deadband: suppress +/-1s rounding ping-pong while still allowing real >=1.5s drops
    let deadbandHold = false;
    if (
      rate > 1.005 &&
      sameVideo &&
      sameRate &&
      sameDuration &&
      !seeked &&
      savedModelStability.lastDisplayedSec !== null &&
      totalSaved < savedModelStability.lastDisplayedSec
    ) {
      const dropFromDisplayed = savedModelStability.lastDisplayedSec - rawTotal;
      if (dropFromDisplayed < 1.5) {
        totalSaved = savedModelStability.lastDisplayedSec;
        deadbandHold = true;
      }
    }

    lastSavedModelDebug = {
      mode: totalSaved < 3 ? 'neutral' : 'saved',
      projectedSec: remainingProjectedFloat,
      rawTotalSec: rawTotal,
      displayedSec: totalSaved,
      deadbandHold,
      seeked,
    };

    savedModelStability = {
      videoId: vid,
      rate,
      durationSec: rawDurationSec,
      lastVideoSec: curVideoSec,
      lastWallMs: nowMs,
      lastDisplayedSec: totalSaved,
    };

    if (totalSaved < 3) {
      return {
        visible: true,
        tone: 'neutral',
        text: '0s saved',
        title: 'Increase speed above 1.0× to save time',
      };
    }

    return {
      visible: true,
      tone: 'saved',
      text: 'Saves ' + formatExactMinutesSecondsBridge(totalSaved),
      title: 'Estimated wall-clock time saved on this video',
    };
  }

  function emitTimeRemaining(force = false) {
    if (!isSupportedWatchPage()) return;
    if (!force && document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (!force && now - lastRemainingEmitAt < 950) return;

    const player = getMoviePlayer();
    const video = getMainVideo();
    if (!video) return;

    const videoId = getCurrentVideoId(player) || '';
    if (videoId) {
      ensurePerVideoSavedTimeBoundary(videoId);
    }
    const adActive = isAdPlaying(player);
    if (adActive) {
      const adSig = videoId + '|ad';
      if (!force && adSig === lastRemainingSignature) return;
      lastRemainingEmitAt = now;
      lastRemainingSignature = adSig;
      postToContent('TIME_REMAINING_UPDATE', {
        videoId,
        rawRemainingSec: null,
        rawDurationSec: null,
        bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
        savedTimeModel: { visible: false, tone: 'neutral', text: '', title: '' },
        playbackRate: 1.0,
        isAd: true,
        isLive: false,
        isAtLiveHead: false,
        isDvrSupported: true,
        dvrLagSec: null,
        isPaused: Boolean(video.paused),
        hidden: true,
      });
      return;
    }

    let playerRate = null;
    try {
      if (player && typeof player.getPlaybackRate === 'function') {
        const pr = Number(player.getPlaybackRate());
        if (Number.isFinite(pr) && pr > 0) playerRate = pr;
      }
    } catch (_) {}
    const mediaRate = Math.max(0.25, Number(video.playbackRate) || 1.0);

    if (isLiveBroadcast(player, video)) {
      const dvr = measureLiveDvrState(player, video, videoId);
      let liveRate = 1.0;
      if (dvr.isAtLiveHead) {
        if ((!wasAtLiveHead || mediaRate > 1.01 || (playerRate !== null && playerRate > 1.01)) && config.enabled) {
          if (mediaRate > 1.01 || (playerRate !== null && playerRate > 1.01)) {
            applyLiveHeadRateClamp(player, video);
          }
        }
        if (dvr.isDvrSupported === false && nonDvrSubOneRuleClamped && mediaRate < 0.99 && config.enabled) {
          applyLiveHeadRateClamp(player, video, true);
          liveRate = 1.0;
        } else {
          liveRate = mediaRate < 0.99 ? mediaRate : 1.0;
        }
      } else {
        if (dvr.isPaused) {
          liveRate = config.enabled
            ? Number(config.targetSpeed) || playerRate || mediaRate
            : playerRate || mediaRate;
        } else if (isApplyingProgrammatically) {
          liveRate = lastAppliedSpeed;
        } else if (Math.abs(mediaRate - 1.0) > 0.02) {
          liveRate = mediaRate;
        } else if (playerRate !== null && Math.abs(playerRate - 1.0) > 0.02) {
          liveRate = playerRate;
        } else {
          liveRate = mediaRate;
        }
      }
      wasAtLiveHead = dvr.isAtLiveHead;

      const lagBucket = dvr.isAtLiveHead
        ? '0'
        : dvr.dvrLagSec < 60
          ? 's' + dvr.dvrLagSec
          : 'm' + Math.round(dvr.dvrLagSec / 60);
      const catchUpSec =
        !dvr.isAtLiveHead && liveRate > 1.02
          ? Math.max(1, Math.round(dvr.dvrLagSec / (liveRate - 1.0)))
          : 0;
      const catchUpBucket =
        catchUpSec === 0
          ? '0'
          : catchUpSec < 60
            ? 's' + catchUpSec
            : 'm' + Math.round(catchUpSec / 60);

      const liveSavedTimeModel = computeBridgeLiveDvrSavedTimeModel(dvr.isDvrSupported);
      const liveSig = [
        videoId,
        'live',
        dvr.isAtLiveHead ? 'head' : 'behind',
        dvr.isDvrSupported === false ? 'nodvr' : 'dvr',
        lagBucket,
        catchUpBucket,
        dvr.isPaused ? 'p' : 'r',
        liveRate.toFixed(2),
        liveSavedTimeModel.visible ? liveSavedTimeModel.text : 'hidden',
      ].join('|');

      if (!force && liveSig === lastRemainingSignature) return;
      lastRemainingEmitAt = now;
      lastRemainingSignature = liveSig;

      postToContent('TIME_REMAINING_UPDATE', {
        videoId,
        rawRemainingSec: null,
        rawDurationSec: null,
        bankedSavedSec: Math.round(currentVideoTimeSavedSec * 1000) / 1000,
        savedTimeModel: liveSavedTimeModel,
        playbackRate: Math.round(liveRate * 100) / 100,
        isAd: false,
        isLive: true,
        isAtLiveHead: dvr.isAtLiveHead,
        isDvrSupported: dvr.isDvrSupported !== false,
        dvrLagSec: dvr.dvrLagSec,
        isPaused: dvr.isPaused,
        hidden: false,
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
    const rawRemainingSec = invalidDuration
      ? null
      : isHeldCurrentVideo
        ? 0
        : Math.max(0, rawDurationSec - vodCurSec);
    const realRemSec = rawRemainingSec === null ? null : Math.max(0, Math.round(rawRemainingSec / rate));
    const realBucket =
      realRemSec === null
        ? 'na'
        : realRemSec < 60
          ? 's' + realRemSec
          : 'm' + Math.round(realRemSec / 60);
    const durBucket = rawDurationSec === null ? 'na' : String(Math.round(rawDurationSec));
    const savedTimeModel = computeBridgeSavedTimeModel(
      player,
      video,
      rate,
      rawDurationSec,
      rawRemainingSec
    );
    const sig = [
      videoId,
      'vod',
      isHeldCurrentVideo ? 'held' : 'open',
      realBucket,
      durBucket,
      rate.toFixed(2),
      savedTimeModel.visible ? savedTimeModel.text : 'hidden',
    ].join('|');

    if (!force && sig === lastRemainingSignature) return;
    lastRemainingEmitAt = now;
    lastRemainingSignature = sig;

    postToContent('TIME_REMAINING_UPDATE', {
      videoId,
      rawRemainingSec,
      rawDurationSec,
      bankedSavedSec: Math.round(currentVideoTimeSavedSec * 1000) / 1000,
      savedTimeModel,
      playbackRate: Math.round(rate * 100) / 100,
      isAd: false,
      isLive: false,
      isAtLiveHead: false,
      dvrLagSec: null,
      isPaused: Boolean(video.paused),
      hidden: invalidDuration,
    });
  }

  function buildDebugHudSnapshot() {
    const now = Date.now();
    const player = getMoviePlayer();
    const video = getMainVideo();
    const vid = getCurrentVideoId(player) || getUrlVideoId() || '';
    const adActive = isAdPlaying(player);
    const liveActive = !adActive && Boolean(isLiveBroadcast(player, video));

    let vdIsLive = null;
    let isPremiere = false;
    let isLiveNow = null;
    let playerRate = null;
    let ps = null;
    try {
      if (player && typeof player.getPlaybackRate === 'function') {
        const pr = Number(player.getPlaybackRate());
        if (Number.isFinite(pr)) playerRate = pr;
      }
    } catch (_) {}
    try {
      if (player && typeof player.getVideoData === 'function') {
        const vd = player.getVideoData();
        if (vd) {
          if (typeof vd.isLive === 'boolean') vdIsLive = vd.isLive;
          if (vd.isPremiere === true) isPremiere = true;
        }
      }
    } catch (_) {}
    try {
      if (player && typeof player.getPlayerResponse === 'function') {
        const resp = player.getPlayerResponse();
        const details = resp && resp.videoDetails;
        const liveMicro =
          resp &&
          resp.microformat &&
          resp.microformat.playerMicroformatRenderer &&
          resp.microformat.playerMicroformatRenderer.liveBroadcastDetails;
        if (liveMicro && typeof liveMicro.isLiveNow === 'boolean') {
          isLiveNow = liveMicro.isLiveNow;
        }
        if (details && details.isLiveContent && !details.isLive && !isPremiere) {
          // Live-content replay or upcoming/post-premiere VOD state
          if (isLiveNow === true) isPremiere = true;
        }
      }
    } catch (_) {}
    try {
      if (player && typeof player.getProgressState === 'function') {
        ps = player.getProgressState();
      }
    } catch (_) {}

    const badge = getLiveBadgeElement(player);
    const badgeAtHeadNow = isLiveBadgeAtHead(badge);
    if (badge) {
      const badgeText = (badge.textContent || '').trim().toLowerCase();
      if (badgeText.includes('premiere')) isPremiere = true;
    }

    const curMediaSec =
      video && Number.isFinite(video.currentTime) ? Math.round(video.currentTime * 1000) / 1000 : null;
    const curStreamRaw = readPlayerStreamTimeSec(player, ps);
    const curStreamSec = curStreamRaw !== null ? Math.round(curStreamRaw * 1000) / 1000 : null;
    const mediaDurRaw =
      video && Number.isFinite(video.duration) ? Math.round(video.duration * 1000) / 1000 : video ? String(video.duration) : null;
    const effectiveDur = liveActive ? null : resolveEffectiveVodDurationSec(player, video);
    const durationSec = effectiveDur !== null ? Math.round(effectiveDur * 1000) / 1000 : null;

    let bufferedAheadSec = null;
    if (video && curMediaSec !== null && video.buffered && video.buffered.length > 0) {
      try {
        for (let i = 0; i < video.buffered.length; i++) {
          const bStart = video.buffered.start(i);
          const bEnd = video.buffered.end(i);
          if (curMediaSec >= bStart - 0.1 && curMediaSec <= bEnd + 0.1) {
            bufferedAheadSec = Math.max(0, Math.round((bEnd - curMediaSec) * 1000) / 1000);
            break;
          }
        }
      } catch (_) {}
    }

    const mediaRate = video && Number.isFinite(video.playbackRate) ? Math.round(video.playbackRate * 1000) / 1000 : null;
    const liveDbg =
      lastLiveDvrDebug && now - lastLiveDvrDebug.updatedAt < 4000 ? lastLiveDvrDebug : null;
    const dvrSupportedNow = liveActive
      ? liveDbg
        ? liveDbg.isDvrSupported
        : isLiveDvrSupported(player, video, vid)
      : null;

    let mode = 'VOD';
    if (adActive) {
      mode = 'AD';
    } else if (isPremiere && liveActive) {
      mode = 'PREMIERE';
    } else if (liveActive) {
      if (dvrSupportedNow === false) mode = 'LIVE-NODVR';
      else if (liveDbg && liveDbg.isAtLiveHead) mode = 'LIVE-HEAD';
      else mode = 'LIVE-DVR';
    }

    let projectedLiveSec = lastSavedModelDebug.projectedSec;
    let rawTotalLiveSec = lastSavedModelDebug.rawTotalSec;
    let displayedLiveSec = lastSavedModelDebug.displayedSec;
    let modelModeLive = lastSavedModelDebug.mode;
    if (adActive) {
      projectedLiveSec = 0;
      rawTotalLiveSec = Math.max(0, currentVideoTimeSavedSec);
      displayedLiveSec = 0;
      modelModeLive = 'ad';
    } else if (liveActive) {
      const bankedNow = Math.max(0, currentVideoTimeSavedSec);
      projectedLiveSec = 0;
      rawTotalLiveSec = bankedNow;
      if (dvrSupportedNow === false) {
        displayedLiveSec = 0;
        modelModeLive = 'live-nodvr';
      } else {
        const steppedLabel = formatSteppedLiveDvrSavedBridge(bankedNow);
        displayedLiveSec =
          bankedNow < 3
            ? 0
            : bankedNow < 5
              ? 3
              : bankedNow < 60
                ? Math.floor(bankedNow / 5) * 5
                : Math.floor(bankedNow / 60) * 60;
        modelModeLive = steppedLabel ? 'live-dvr-saved' : 'live';
      }
    } else if (durationSec !== null && mediaRate !== null) {
      const vodCur = curStreamSec !== null && curStreamSec > (curMediaSec || 0) ? curStreamSec : curMediaSec || 0;
      const heldNow = Boolean(vid && heldAtEndVideoId === vid);
      const remSec = heldNow ? 0 : Math.max(0, durationSec - vodCur);
      if (mediaRate > 1.005) {
        projectedLiveSec = (remSec * (mediaRate - 1.0)) / mediaRate;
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
      targetSpeed: Number(config.targetSpeed) || 1.0,
      lastAppliedSpeed,
      curMediaSec,
      curStreamSec,
      durationSec,
      mediaDurRaw,
      bufferedAheadSec,
      saved: {
        bankedSec: Math.round(currentVideoTimeSavedSec * 1000) / 1000,
        unflushedSec: Math.round(unflushedTimeSavedDeltaSec * 1000) / 1000,
        projectedSec: Math.round(projectedLiveSec * 1000) / 1000,
        rawTotalSec: Math.round(rawTotalLiveSec * 1000) / 1000,
        displayedSec: displayedLiveSec,
        deadbandHold: liveActive ? false : lastSavedModelDebug.deadbandHold,
        modelMode: modelModeLive,
      },
      tick: {
        status: lastTickDebugState.status,
        dtWallSec: Math.round(lastTickDebugState.dtWallSec * 1000) / 1000,
        dtVideoSec: Math.round(lastTickDebugState.dtVideoSec * 1000) / 1000,
        cappedDtVideoSec: Math.round(lastTickDebugState.cappedDtVideoSec * 1000) / 1000,
        effectiveRate: Math.round(lastTickDebugState.effectiveRate * 1000) / 1000,
        deltaSec: Math.round(lastTickDebugState.deltaSec * 10000) / 10000,
      },
      live: {
        isLive: liveActive,
        isPremiere,
        vdIsLive,
        isLiveNow,
        dvrSupported: dvrSupportedNow,
        isAtLiveHead: liveDbg ? liveDbg.isAtLiveHead : null,
        dvrLagSec: liveDbg ? liveDbg.dvrLagSec : null,
        verifiedLagSec: liveDbg && typeof liveDbg.verifiedLagSec === 'number' ? Math.round(liveDbg.verifiedLagSec * 100) / 100 : null,
        cleanPsLag: liveDbg && typeof liveDbg.cleanPsLag === 'number' ? Math.round(liveDbg.cleanPsLag * 100) / 100 : null,
        uiNegSec: liveDbg ? liveDbg.uiNegSec : null,
        badgeAtHead: Boolean(badge && badgeAtHeadNow),
        psIsAtHead: ps && typeof ps.isAtLiveHead === 'boolean' ? ps.isAtLiveHead : null,
        psCurrent: ps && Number.isFinite(ps.current) ? Math.round(ps.current * 100) / 100 : null,
        psSeekableEnd: ps && Number.isFinite(ps.seekableEnd) ? Math.round(ps.seekableEnd * 100) / 100 : null,
        psHasMseCeiling,
        catchupActive,
        pinnedCeiling: Boolean(liveDbg && liveDbg.pinnedCeiling),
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
          shortsFallbackRuns: schedulerStats.shortsFallbackRuns,
        };
      })(),
    };
  }

  function emitDebugHudTick() {
    if (!config.debugHudEnabled || !isSupportedWatchPage()) return;
    try {
      postToContent('DEBUG_HUD_TICK', buildDebugHudSnapshot());
    } catch (_) {}
  }

  function extractChannelMetadata() {
    if (!isSupportedWatchPage()) {
      return null;
    }
    const player = getMoviePlayer();
    const adActive = isAdPlaying(player);
    const urlVideoId = getUrlVideoId();
    let videoId = urlVideoId;
    let channelId = '';
    let channelName = '';
    let handle = '';
    let title = '';

    try {
      if (player && typeof player.getPlayerResponse === 'function') {
        const resp = player.getPlayerResponse();
        const details = resp && resp.videoDetails;
        if (details && details.videoId && (!urlVideoId || details.videoId === urlVideoId)) {
          videoId = details.videoId;
          channelId = details.channelId || '';
          channelName = details.author || '';
          title = details.title || '';
        }
      }
      if ((!channelName || !videoId) && player && typeof player.getVideoData === 'function') {
        const vd = player.getVideoData();
        if (vd && vd.video_id && (!urlVideoId || vd.video_id === urlVideoId)) {
          videoId = vd.video_id;
          channelName = channelName || vd.author || '';
          title = title || vd.title || '';
        }
      }
    } catch (_) {}

    const flexy = document.querySelector('ytd-watch-flexy');
    const flexyVideoId = flexy ? flexy.getAttribute('video-id') || '' : '';
    const domMatchesUrlVideo = !urlVideoId || (flexyVideoId && flexyVideoId === urlVideoId);

    if (domMatchesUrlVideo) {
      if (!videoId && flexyVideoId) {
        videoId = flexyVideoId;
      }

      const ownerLink =
        document.querySelector('ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]') ||
        document.querySelector('ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]') ||
        document.querySelector('ytd-watch-metadata #owner ytd-channel-name a[href]');

      if (ownerLink) {
        const href = ownerLink.getAttribute('href') || '';
        const handleMatch = href.match(/\\/(@[^/?#]+)/);
        if (handleMatch) handle = handleMatch[1].toLowerCase();
        const chMatch = href.match(/\\/channel\\/(UC[^/?#]+)/);
        if (chMatch && !channelId) channelId = chMatch[1];
        const domText = (ownerLink.textContent || '').trim();
        if (domText && !adActive) channelName = domText;
      }

      if (!channelId && flexy) {
        const metaCh = flexy.querySelector('meta[itemprop="channelId"]');
        if (metaCh) channelId = metaCh.getAttribute('content') || '';
      }

      if (!channelName && flexy) {
        const authorLink = flexy.querySelector('span[itemprop="author"] link[itemprop="name"]');
        if (authorLink) channelName = authorLink.getAttribute('content') || '';
      }
    }

    let isPreview = false;
    if (
      videoId &&
      !channelName &&
      !channelId &&
      !handle &&
      pendingCardHint &&
      pendingCardHint.videoId === videoId &&
      pendingCardHint.expiresAt > Date.now() &&
      (pendingCardHint.channelName || pendingCardHint.handle || pendingCardHint.channelId)
    ) {
      channelId = pendingCardHint.channelId || '';
      handle = pendingCardHint.handle || '';
      channelName = pendingCardHint.channelName || pendingCardHint.handle || '';
      isPreview = true;
    }

    if (!videoId || (!channelName && !channelId && !handle)) {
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
      currentRate: video ? Number(video.playbackRate.toFixed(2)) : 1.0,
      hasPlaylist: new URLSearchParams(location.search).has('list'),
      listId: new URLSearchParams(location.search).get('list') || '',
    };
  }

  function applyPlaybackSpeed(speed, forceResetOnBrowse = false, fromDvrRestore = false) {
    let numericSpeed = Math.min(4.0, Math.max(0.25, Math.round(Number(speed) * 100) / 100 || 1.0));
    const player = getMoviePlayer();
    const video = getMainVideo();
    if (!forceResetOnBrowse && isAdPlaying(player)) return;

    const prevTickRate = video ? Number(video.playbackRate) || 1.0 : null;
    const liveActive = !forceResetOnBrowse && Boolean(video && isLiveBroadcast(player, video));
    let liveDvrState = null;
    if (liveActive) {
      liveDvrState = measureLiveDvrState(player, video, getCurrentVideoId(player));
      if (!config.hasSessionOverride && Math.abs(numericSpeed - 1.0) > 0.01) {
        numericSpeed = 1.0;
      }
      if (liveDvrState.isAtLiveHead && numericSpeed > 1.01) {
        numericSpeed = 1.0;
      }
      if (
        liveDvrState.isDvrSupported === false &&
        numericSpeed < 0.99 &&
        nonDvrSubOneRuleClamped
      ) {
        numericSpeed = 1.0;
      }
      if (liveDvrState.isDvrSupported === false) {
        if (numericSpeed < 0.99) {
          if (nonDvrSlowActiveSince === 0) {
            nonDvrSlowActiveSince = Date.now();
          }
          lastNonDvrSlowMediaTime =
            video && Number.isFinite(video.currentTime) ? video.currentTime : null;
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

    if (
      !forceResetOnBrowse &&
      !isAdPlaying(player) &&
      prevTickRate !== null &&
      Math.abs(prevTickRate - numericSpeed) > 0.01
    ) {
      trackTimeSavedTick(prevTickRate);
    }

    isApplyingProgrammatically = true;
    clearTimeout(programmaticTimer);
    clearTimeout(postSpeedVerifyTimer);
    lastAppliedSpeed = numericSpeed;

    try {
      if (player && typeof player.setPlaybackRate === 'function') {
        const avail =
          typeof player.getAvailablePlaybackRates === 'function'
            ? player.getAvailablePlaybackRates()
            : null;
        if (Array.isArray(avail) && avail.length > 0) {
          const exactAvail = avail.find((r) => Math.abs(Number(r) - numericSpeed) < 0.01);
          if (exactAvail !== undefined) {
            player.setPlaybackRate(Number(exactAvail));
          } else if (liveActive) {
            const closestAvail = avail.reduce((best, curr) =>
              Math.abs(Number(curr) - numericSpeed) < Math.abs(Number(best) - numericSpeed)
                ? curr
                : best
            );
            if (!(numericSpeed < 0.99 && Number(closestAvail) >= 0.99)) {
              player.setPlaybackRate(Number(closestAvail));
            }
          }
        } else if (
          numericSpeed >= 0.25 &&
          numericSpeed <= 2.0 &&
          Math.abs(Math.round(numericSpeed * 4) - numericSpeed * 4) < 0.001
        ) {
          if (
            !(liveActive && liveDvrState && liveDvrState.isDvrSupported === false && numericSpeed < 0.99)
          ) {
            player.setPlaybackRate(numericSpeed);
          }
        }
      }
    } catch (_) {}

    if (video && Math.abs(video.playbackRate - numericSpeed) > 0.008) {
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
          const allowLiveRateEnforce =
            !nowLive ||
            (config.hasSessionOverride &&
              ((nowDvr && !nowDvr.isAtLiveHead) ||
                (numericSpeed < 0.99 && !nonDvrSubOneRuleClamped)));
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
    currentSavedTrackingVideoId = '';
    heldAtEndVideoId = null;
    window.__CADENCE_HELD_VIDEO_ID__ = null;
    manualHoldUntil = 0;
    manualStopBannerVideoId = null;
    earlyEndCardActiveVideoId = null;
    earlyEndCardDismissedVideoId = null;
    endedPostLiveVideoIds.clear();
    replayedPostLiveVideoIds.clear();
    lastRemainingEmitAt = 0;
    lastRemainingSignature = '';
    wasAdPlaying = false;
    resetLiveTrackingState('');
    const defaultSpd = Number(config.defaultSpeed) || 1.0;
    config.targetSpeed = defaultSpd;
    window.__CADENCE_LAST_CONFIG__ = config;
    applyPlaybackSpeed(defaultSpd, true);

    if (wasOnWatchPage || lastDetectedKey !== '' || lockedVideoId !== '') {
      wasOnWatchPage = false;
      lastDetectedKey = '';
      lockedVideoId = '';
      postToContent('LEFT_WATCH_PAGE', { pathname: location.pathname });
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
      if ((urlVid && lockedVideoId === urlVid) || ticks >= 65) {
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
      if (player && typeof player.getDuration === 'function') {
        const pDur = Number(player.getDuration());
        if (Number.isFinite(pDur) && pDur > 0) {
          candidates.push(pDur);
        }
      }
    } catch (_) {}
    try {
      if (player && typeof player.getProgressState === 'function') {
        const ps = player.getProgressState();
        if (ps && Number.isFinite(ps.duration) && ps.duration > 0) {
          candidates.push(ps.duration);
        }
      }
    } catch (_) {}
    if (candidates.length === 0) return null;
    return Math.min(...candidates);
  }

  const watchLaterStatusByVideo = new Map();
  const removedWatchLaterVideoIds = new Set();
  let watchLaterInFlightVideoId = '';

  function isWatchLaterRouteOrPanel() {
    try {
      if (new URLSearchParams(location.search).get('list') === 'WL') {
        return true;
      }
      const panel = document.querySelector(
        'ytd-watch-flexy ytd-playlist-panel-renderer:not([hidden]), ytd-playlist-panel-renderer#playlist:not([hidden])'
      );
      if (panel && panel.offsetParent !== null) {
        const wlLink = panel.querySelector('a[href*="list=WL"]');
        if (wlLink) return true;
      }
    } catch (_) {}
    return false;
  }

  function readCookieValue(name) {
    try {
      const target = name + '=';
      const parts = document.cookie ? document.cookie.split(';') : [];
      for (let i = 0; i < parts.length; i++) {
        const trimmed = parts[i].trim();
        if (trimmed.startsWith(target)) {
          return decodeURIComponent(trimmed.slice(target.length));
        }
      }
    } catch (_) {}
    return '';
  }

  function getYtcfgValue(key) {
    try {
      const cfg = window.ytcfg;
      if (!cfg) return undefined;
      if (typeof cfg.get === 'function') {
        return cfg.get(key);
      }
      if (cfg.data_ && typeof cfg.data_ === 'object') {
        return cfg.data_[key];
      }
    } catch (_) {}
    return undefined;
  }

  async function sha1Hex(input) {
    if (!window.crypto || !window.crypto.subtle) return '';
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-1', encoded);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  async function buildYouTubeSessionRequestMeta() {
    const loggedIn = getYtcfgValue('LOGGED_IN');
    if (loggedIn === false) {
      return null;
    }
    const primarySid =
      readCookieValue('SAPISID') ||
      readCookieValue('__Secure-3PAPISID') ||
      readCookieValue('__Secure-1PAPISID');
    if (!primarySid) {
      return null;
    }
    const origin = location.origin || 'https://www.youtube.com';
    const ts = Math.floor(Date.now() / 1000);
    const hash = await sha1Hex(ts + ' ' + primarySid + ' ' + origin);
    if (!hash) {
      return null;
    }

    const apiKey = getYtcfgValue('INNERTUBE_API_KEY') || '';
    const context = getYtcfgValue('INNERTUBE_CONTEXT');
    if (!context || typeof context !== 'object') {
      return null;
    }
    const sessionIndex = getYtcfgValue('SESSION_INDEX');
    const visitorData = getYtcfgValue('VISITOR_DATA');
    const delegatedSessionId = getYtcfgValue('DELEGATED_SESSION_ID');

    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'SAPISIDHASH ' + ts + '_' + hash,
      'X-Origin': origin,
      'X-Goog-AuthUser': sessionIndex !== undefined && sessionIndex !== null ? String(sessionIndex) : '0',
    };
    if (visitorData) {
      headers['X-Goog-Visitor-Id'] = String(visitorData);
    }
    if (delegatedSessionId) {
      headers['X-Goog-PageId'] = String(delegatedSessionId);
    }

    return { apiKey, context, headers };
  }

  function findWatchLaterOptionState(rootObj) {
    if (!rootObj || typeof rootObj !== 'object') return null;
    const queue = [rootObj];
    const visited = new WeakSet();
    let inspected = 0;

    while (queue.length > 0 && inspected < 2500) {
      const cur = queue.shift();
      if (!cur || typeof cur !== 'object' || visited.has(cur)) continue;
      visited.add(cur);
      inspected += 1;

      if (
        !Array.isArray(cur) &&
        (cur.playlistId === 'WL' || cur.listId === 'WL') &&
        (typeof cur.containsSelectedVideos === 'string' ||
          typeof cur.toggled === 'boolean' ||
          typeof cur.selected === 'boolean' ||
          typeof cur.isSelected === 'boolean')
      ) {
        return Boolean(
          cur.containsSelectedVideos === 'ALL' ||
            cur.containsSelectedVideos === 'SOME' ||
            cur.toggled === true ||
            cur.selected === true ||
            cur.isSelected === true
        );
      }

      if (Array.isArray(cur)) {
        for (let i = 0; i < cur.length; i++) {
          if (cur[i] && typeof cur[i] === 'object') {
            queue.push(cur[i]);
          }
        }
      } else {
        const keys = Object.keys(cur);
        for (let i = 0; i < keys.length; i++) {
          const val = cur[keys[i]];
          if (val && typeof val === 'object') {
            queue.push(val);
          }
        }
      }
    }
    return null;
  }

  async function checkWatchLaterMembershipOnEnd(videoId) {
    if (!videoId || videoId === 'active' || config.showWatchLaterRemoveAction === false) {
      return;
    }
    if (removedWatchLaterVideoIds.has(videoId)) {
      postToContent('WATCH_LATER_STATUS', {
        videoId,
        inWatchLater: false,
        removed: true,
        error: false,
      });
      return;
    }
    if (isWatchLaterRouteOrPanel()) {
      watchLaterStatusByVideo.set(videoId, { inWatchLater: true, removed: false });
      postToContent('WATCH_LATER_STATUS', {
        videoId,
        inWatchLater: true,
        removed: false,
        error: false,
      });
      return;
    }
    const cached = watchLaterStatusByVideo.get(videoId);
    if (cached) {
      postToContent('WATCH_LATER_STATUS', {
        videoId,
        inWatchLater: Boolean(cached.inWatchLater),
        removed: Boolean(cached.removed),
        error: false,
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
      const endpoint =
        '/youtubei/v1/playlist/get_add_to_playlist' +
        (reqMeta.apiKey ? '?key=' + encodeURIComponent(reqMeta.apiKey) + '&prettyPrint=false' : '?prettyPrint=false');

      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: reqMeta.headers,
        body: JSON.stringify({
          context: reqMeta.context,
          videoIds: [videoId],
        }),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      const optionState = findWatchLaterOptionState(data);
      const inWatchLater = optionState === true;
      watchLaterStatusByVideo.set(videoId, { inWatchLater, removed: false });

      if (
        getCurrentVideoId(getMoviePlayer()) === videoId &&
        (heldAtEndVideoId === videoId ||
          earlyEndCardActiveVideoId === videoId ||
          manualStopBannerVideoId === videoId)
      ) {
        postToContent('WATCH_LATER_STATUS', {
          videoId,
          inWatchLater,
          removed: false,
          error: false,
        });
      }
    } catch (_) {
    } finally {
      if (watchLaterInFlightVideoId === videoId) {
        watchLaterInFlightVideoId = '';
      }
    }
  }

  async function removeVideoFromWatchLater(videoId) {
    const targetId = videoId || getCurrentVideoId(getMoviePlayer()) || '';
    if (!targetId || targetId === 'active') {
      postToContent('WATCH_LATER_STATUS', {
        videoId: targetId,
        inWatchLater: true,
        removed: false,
        error: true,
      });
      return;
    }

    try {
      const reqMeta = await buildYouTubeSessionRequestMeta();
      if (!reqMeta) {
        postToContent('WATCH_LATER_STATUS', {
          videoId: targetId,
          inWatchLater: true,
          removed: false,
          error: true,
        });
        return;
      }
      const endpoint =
        '/youtubei/v1/browse/edit_playlist' +
        (reqMeta.apiKey ? '?key=' + encodeURIComponent(reqMeta.apiKey) + '&prettyPrint=false' : '?prettyPrint=false');

      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: reqMeta.headers,
        body: JSON.stringify({
          context: reqMeta.context,
          playlistId: 'WL',
          actions: [
            {
              action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID',
              removedVideoId: targetId,
            },
          ],
        }),
      });
      if (!resp.ok) {
        throw new Error('HTTP ' + resp.status);
      }
      const data = await resp.json().catch(() => ({}));
      if (data && data.status === 'STATUS_FAILED') {
        throw new Error('YouTube rejected playlist edit');
      }

      removedWatchLaterVideoIds.add(targetId);
      watchLaterStatusByVideo.set(targetId, { inWatchLater: false, removed: true });
      postToContent('WATCH_LATER_STATUS', {
        videoId: targetId,
        inWatchLater: false,
        removed: true,
        error: false,
      });
    } catch (_) {
      postToContent('WATCH_LATER_STATUS', {
        videoId: targetId,
        inWatchLater: true,
        removed: false,
        error: true,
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
          if (location.pathname !== '/') {
            location.assign('https://www.youtube.com/');
          }
        }, 180);
        return;
      } catch (_) {}
    }
    location.assign('https://www.youtube.com/');
  }

  function hasActivePlaylistContext() {
    if (new URLSearchParams(location.search).has('list')) return true;
    const playlistPanel = document.querySelector(
      'ytd-watch-flexy ytd-playlist-panel-renderer:not([hidden]), ytd-playlist-panel-renderer#playlist:not([hidden])'
    );
    return Boolean(playlistPanel && playlistPanel.offsetParent !== null);
  }

  function suppressNativeAutoplayAndPlaylist(forceForManual = false) {
    if (!config.enabled || (!config.stopAfterVideoEnds && !forceForManual)) {
      restorePlaylistAutoAdvanceIfNeeded();
      return;
    }
    const player = getMoviePlayer();
    try {
      if (player && typeof player.setAutonavState === 'function') {
        player.setAutonavState(1);
      }
    } catch (_) {}

    const toggleBtn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (toggleBtn instanceof HTMLElement) {
      toggleBtn.click();
    }

    const cancelEndscreenBtn = document.querySelector(
      '.ytp-autonav-endscreen-upnext-cancel-button, .ytp-upnext-cancel-button'
    );
    if (cancelEndscreenBtn instanceof HTMLElement && cancelEndscreenBtn.offsetParent !== null) {
      cancelEndscreenBtn.click();
    }

    const playlistManager = document.querySelector('yt-playlist-manager');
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
      wlEnabled && !wlRemoved && (wlRoute || (wlCached && wlCached.inWatchLater))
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

    const cards = player.querySelectorAll('.ytp-ce-element');
    if (!cards || cards.length === 0) return false;
    for (let i = 0; i < cards.length; i++) {
      const el = cards[i];
      if (!(el instanceof HTMLElement)) continue;
      if (el.hasAttribute('hidden') || el.classList.contains('ytp-ce-element-shadow')) continue;
      const cs = getComputedStyle(el);
      if (
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        parseFloat(cs.opacity || '1') <= 0.05
      ) {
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
    const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || 'active';

    if (
      !config.enabled ||
      !config.showEndBannerOnEndCards ||
      !player ||
      !video ||
      isAdPlaying(player) ||
      heldAtEndVideoId === currentVideoId ||
      Date.now() <= manualHoldUntil
    ) {
      if (
        earlyEndCardActiveVideoId &&
        (!config.enabled || !config.showEndBannerOnEndCards) &&
        heldAtEndVideoId !== currentVideoId &&
        Date.now() > manualHoldUntil
      ) {
        const prevVid = earlyEndCardActiveVideoId;
        earlyEndCardActiveVideoId = null;
        postToContent('END_CARDS_HIDDEN', { videoId: prevVid });
      }
      return;
    }

    const cardsVisible = hasVisibleYouTubeEndCards(player, video);
    if (cardsVisible) {
      if (earlyEndCardDismissedVideoId === currentVideoId) return;
      if (earlyEndCardActiveVideoId !== currentVideoId) {
        earlyEndCardActiveVideoId = currentVideoId;
        const wl = resolveImmediateWatchLaterStatus(currentVideoId);
        postToContent('PLAYBACK_STOPPED', {
          videoId: currentVideoId,
          hasPlaylist: hasActivePlaylistContext(),
          bankedSavedSec: 0,
          isLiveEnded: false,
          stopReason: 'endcards',
          inWatchLater: wl.immediateInWl,
          watchLaterRemoved: wl.wlRemoved,
        });
        if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId !== 'active') {
          checkWatchLaterMembershipOnEnd(currentVideoId);
        }
      }
    } else if (earlyEndCardActiveVideoId === currentVideoId) {
      earlyEndCardActiveVideoId = null;
      postToContent('END_CARDS_HIDDEN', { videoId: currentVideoId });
    }
  }

  function triggerManualAutoStop() {
    if (!config.enabled || !isSupportedWatchPage()) return false;
    const player = getMoviePlayer();
    const video = getMainVideo();
    const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || 'active';
    if (!video) return false;
    if (isAdPlaying(player)) {
      postToContent('AD_STOP_BLOCKED', { videoId: currentVideoId });
      emitTimeRemaining(true);
      return false;
    }

    const activeRate = Number(video.playbackRate) || 1.0;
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
      if (player && typeof player.pauseVideo === 'function') {
        player.pauseVideo();
      }
    } catch (_) {}
    try {
      video.pause();
    } catch (_) {}

    const enforceManualHoldSweep = () => {
      if (
        Date.now() <= manualHoldUntil &&
        Date.now() > userInitiatedNavUntil &&
        Date.now() > replayGraceUntil
      ) {
        suppressNativeAutoplayAndPlaylist(true);
        const pLater = getMoviePlayer();
        const vLater = getMainVideo();
        try {
          if (pLater && typeof pLater.pauseVideo === 'function') {
            pLater.pauseVideo();
          }
        } catch (_) {}
        if (vLater && !vLater.paused) {
          try {
            vLater.pause();
          } catch (_) {}
        }
        emitTimeRemaining(true);
      }
    };
    setTimeout(enforceManualHoldSweep, 60);
    setTimeout(enforceManualHoldSweep, 240);

    const wl = resolveImmediateWatchLaterStatus(currentVideoId);
    postToContent('PLAYBACK_STOPPED', {
      videoId: currentVideoId,
      hasPlaylist: hasActivePlaylistContext(),
      bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
      isLiveEnded: false,
      stopReason: 'manual',
      inWatchLater: wl.immediateInWl,
      watchLaterRemoved: wl.wlRemoved,
    });

    if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId !== 'active') {
      checkWatchLaterMembershipOnEnd(currentVideoId);
    }

    emitTimeRemaining(true);
    return true;
  }

  function resumePlaybackFromManualStop() {
    if (!isSupportedWatchPage()) return false;
    const player = getMoviePlayer();
    const video = getMainVideo();
    const currentVideoId = getCurrentVideoId(player) || getUrlVideoId() || 'active';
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
      if (video.ended || (dur !== null && Number.isFinite(dur) && dur > 1.5 && dur - cur <= 1.0)) {
        resetCurrentVideoTimeSaved();
        replayGraceUntil = Date.now() + 1400;
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
        lastRemainingSignature = '';
        try {
          if (player && typeof player.seekTo === 'function') {
            player.seekTo(0, true);
          }
        } catch (_) {}
        try {
          video.currentTime = 0;
        } catch (_) {}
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
      video.play().catch(() => {});
    } catch (_) {}
    try {
      if (player && typeof player.playVideo === 'function') {
        player.playVideo();
      }
    } catch (_) {}

    enforceConfiguredSpeedNow();
    emitTimeRemaining(true);
    setTimeout(() => emitTimeRemaining(true), 80);
    return true;
  }

  function triggerEndOfVideoStop(
    player,
    video,
    seekNearEndTarget = null,
    forceBanner = false,
    options = {}
  ) {
    const allowUnsettledEnded = Boolean(options && options.allowUnsettledEnded);
    const isEndedLiveOrPremiere = Boolean(options && options.isEndedLiveOrPremiere);
    if (!config.enabled || !config.stopAfterVideoEnds || !isSupportedWatchPage()) return false;
    if (!video || isAdPlaying(player) || video.loop) return false;
    if (!allowUnsettledEnded) {
      if (isLiveBroadcast(player, video)) return false;
      if (!Number.isFinite(video.duration) || video.duration === Infinity) return false;
    }
    if (Date.now() <= userInitiatedNavUntil || Date.now() <= replayGraceUntil) return false;

    const currentVideoId = getCurrentVideoId(player) || 'active';
    const alreadyHeld = heldAtEndVideoId === currentVideoId;
    heldAtEndVideoId = currentVideoId;
    window.__CADENCE_HELD_VIDEO_ID__ = currentVideoId;
    manualStopBannerVideoId = null;
    earlyEndCardActiveVideoId = null;

    suppressNativeAutoplayAndPlaylist();

    try {
      if (player && typeof player.pauseVideo === 'function') {
        player.pauseVideo();
      }
    } catch (_) {}
    try {
      video.pause();
    } catch (_) {}

    if (
      typeof seekNearEndTarget === 'number' &&
      Number.isFinite(seekNearEndTarget) &&
      seekNearEndTarget >= 0
    ) {
      try {
        if (player && typeof player.seekTo === 'function') {
          player.seekTo(seekNearEndTarget, true);
        } else {
          video.currentTime = seekNearEndTarget;
        }
      } catch (_) {
        try {
          video.currentTime = seekNearEndTarget;
        } catch (__) {}
      }
      try {
        if (player && typeof player.pauseVideo === 'function') {
          player.pauseVideo();
        }
      } catch (_) {}
      try {
        video.pause();
      } catch (_) {}
    }

    const enforceHoldSweep = () => {
      if (
        heldAtEndVideoId === currentVideoId &&
        Date.now() > userInitiatedNavUntil &&
        Date.now() > replayGraceUntil
      ) {
        suppressNativeAutoplayAndPlaylist();
        const pLater = getMoviePlayer();
        const vLater = getMainVideo();
        try {
          if (pLater && typeof pLater.pauseVideo === 'function') {
            pLater.pauseVideo();
          }
        } catch (_) {}
        if (vLater && !vLater.paused) {
          try {
            vLater.pause();
          } catch (_) {}
        }
        emitTimeRemaining(true);
      }
    };

    if (
      (typeof seekNearEndTarget === 'number' &&
        Number.isFinite(seekNearEndTarget) &&
        seekNearEndTarget >= 0) ||
      allowUnsettledEnded ||
      isEndedLiveOrPremiere
    ) {
      setTimeout(enforceHoldSweep, 60);
      setTimeout(enforceHoldSweep, 240);
      setTimeout(enforceHoldSweep, 650);
    }

    flushTimeSavedDelta();
    const wl = resolveImmediateWatchLaterStatus(currentVideoId);

    if (!alreadyHeld || forceBanner) {
      postToContent('PLAYBACK_STOPPED', {
        videoId: currentVideoId,
        hasPlaylist: hasActivePlaylistContext(),
        bankedSavedSec: Math.floor(currentVideoTimeSavedSec),
        isLiveEnded: isEndedLiveOrPremiere,
        stopReason: 'auto',
        inWatchLater: wl.immediateInWl,
        watchLaterRemoved: wl.wlRemoved,
      });
    }

    if (wl.wlEnabled && !wl.wlRoute && !wl.wlRemoved && currentVideoId && currentVideoId !== 'active') {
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
    // Only trust #movie_player stream time over video.currentTime when they agree within 2.5s
    // (avoids stale player.getCurrentTime() at EOF overriding a fresh backward seek or replay to 0:00)
    const alignedStreamCur =
      streamCur !== null && Math.abs(streamCur - mediaCur) <= 2.5 ? streamCur : null;
    let scrubBarCur = null;
    if (
      fromSeekEvent &&
      player &&
      (progressBarDragActive ||
        player.classList.contains('ytp-progress-bar-drag') ||
        player.classList.contains('ytp-scrubbing-mode'))
    ) {
      const barEl = player.querySelector('.ytp-progress-bar');
      if (barEl) {
        const ariaNow = Number(barEl.getAttribute('aria-valuenow'));
        const ariaMax = Number(barEl.getAttribute('aria-valuemax'));
        if (
          Number.isFinite(ariaNow) &&
          Number.isFinite(ariaMax) &&
          ariaMax > 2.5 &&
          Math.abs(ariaMax - duration) <= 5
        ) {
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
    const currentVideoId = getCurrentVideoId(player) || 'active';

    if (remaining > 2.5 && heldAtEndVideoId === currentVideoId) {
      heldAtEndVideoId = null;
      window.__CADENCE_HELD_VIDEO_ID__ = null;
    }

    const threshold = Math.max(0.4, 0.32 * (video.playbackRate || 1));
    if (
      (fromSeekEvent
        ? remaining <= 0.85
        : !video.paused && remaining <= threshold) &&
      heldAtEndVideoId !== currentVideoId &&
      Date.now() > userInitiatedNavUntil
    ) {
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
        if (
          !config.hasSessionOverride &&
          Math.abs((Number(config.targetSpeed) || 1.0) - 1.0) > 0.01
        ) {
          applyLiveHeadRateClamp(player, video, true);
          emitTimeRemaining(true);
          return;
        }
        if (dvr.isAtLiveHead && Number(config.targetSpeed) > 1.01) {
          applyLiveHeadRateClamp(player, video);
          emitTimeRemaining(true);
          return;
        }
        if (
          dvr.isDvrSupported === false &&
          Number(config.targetSpeed) < 0.99 &&
          nonDvrSubOneRuleClamped
        ) {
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
      lastDetectedKey = '';
      const video = getMainVideo();
      resetSavedTickBaseline(video, 1.0);
      if (video && Math.abs(video.playbackRate - 1.0) > 0.02) {
        applyLiveHeadRateClamp(player, video);
      }
      postToContent('AD_STATE_CHANGE', {
        videoId: getCurrentVideoId(player) || '',
        isAd: true,
      });
      emitTimeRemaining(true);
    } else if (!adNow && wasAdPlaying) {
      wasAdPlaying = false;
      lastDetectedKey = '';
      dvrRestoreAttempts = 0;
      resetSavedTickBaseline(getMainVideo());
      postToContent('AD_STATE_CHANGE', {
        videoId: getCurrentVideoId(player) || '',
        isAd: false,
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
      } catch (_) {}
    }
    observedPlayerEl = player;
    playerClassObserver = new MutationObserver(() => {
      checkAdTransition();
      requestSchedulerWake('player-class');
    });
    playerClassObserver.observe(player, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  function bindVideoListeners() {
    bindPlayerClassObserver();
    const video = getMainVideo();
    if (!video || video.__cadenceBridgeId === bridgeInstanceId) return;
    video.__cadenceBridgeId = bridgeInstanceId;

    video.addEventListener(
      'timeupdate',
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
      'seeking',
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
      'seeked',
      () => {
        resetSavedTickBaseline(video);
        const pNow = getMoviePlayer();
        const seekVid = getCurrentVideoId(pNow) || getUrlVideoId() || '';
        const hasFinitePostLive = Boolean(
          Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
        );
        if (
          seekVid &&
          endedPostLiveVideoIds.has(seekVid) &&
          hasFinitePostLive &&
          video.duration - (Number.isFinite(video.currentTime) ? video.currentTime : 0) > 2.5
        ) {
          replayedPostLiveVideoIds.add(seekVid);
          if (heldAtEndVideoId === seekVid) {
            heldAtEndVideoId = null;
            window.__CADENCE_HELD_VIDEO_ID__ = null;
          }
          resetLiveTrackingState('');
          enforceConfiguredSpeedNow();
        }
        const streamNow = readPlayerStreamTimeSec(pNow);
        if (
          pendingSeekTargetPlayheadSec !== null &&
          streamNow !== null &&
          Math.abs(streamNow - pendingSeekTargetPlayheadSec) <= 4
        ) {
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
      'ended',
      () => {
        const pNow = getMoviePlayer();
        if (!video || isAdPlaying(pNow) || video.loop) return;
        const vid = getCurrentVideoId(pNow) || getUrlVideoId() || 'active';
        const wasLiveOrPremiere =
          isLiveBroadcast(pNow, video) || Boolean(liveStateVideoId && liveStateVideoId === vid);
        if (wasLiveOrPremiere) {
          const prevRate = Number(video.playbackRate) || 1.0;
          trackTimeSavedTick(prevRate, true);
          flushTimeSavedDelta();
          if (vid && vid !== 'active') {
            endedPostLiveVideoIds.add(vid);
          }
          suppressNativeAutoplayAndPlaylist();
        }
        const effectiveDur = resolveEffectiveVodDurationSec(pNow, video, true);
        const hasFiniteDur =
          effectiveDur !== null &&
          effectiveDur > 2.5 &&
          Number.isFinite(video.duration) &&
          video.duration !== Infinity;
        triggerEndOfVideoStop(
          pNow,
          video,
          hasFiniteDur ? Math.max(0, effectiveDur - 0.55) : null,
          true,
          {
            allowUnsettledEnded: true,
            isEndedLiveOrPremiere: wasLiveOrPremiere,
          }
        );
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'pause',
      () => {
        flushTimeSavedDelta();
        checkNearVideoEnd(true);
        checkEarlyEndCardState();
        emitTimeRemaining(true);
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'durationchange',
      () => {
        const pNow = getMoviePlayer();
        const vid = getCurrentVideoId(pNow) || getUrlVideoId() || '';
        const hasFiniteDur = Boolean(
          Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
        );
        if (hasFiniteDur && vid && endedPostLiveVideoIds.has(vid)) {
          if (heldAtEndVideoId === vid) {
            suppressNativeAutoplayAndPlaylist();
          } else if (!video.ended && video.duration - (Number(video.currentTime) || 0) > 2.5) {
            replayedPostLiveVideoIds.add(vid);
            resetLiveTrackingState('');
            enforceConfiguredSpeedNow();
          }
        }
        emitTimeRemaining(true);
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'loadedmetadata',
      () => {
        evaluateDefaultTheaterMode();
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'resize',
      () => {
        evaluateDefaultTheaterMode();
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'loadstart',
      () => {
        heldAtEndVideoId = null;
        window.__CADENCE_HELD_VIDEO_ID__ = null;
        manualHoldUntil = 0;
        manualStopBannerVideoId = null;
        earlyEndCardActiveVideoId = null;
        earlyEndCardDismissedVideoId = null;
        lastRemainingSignature = '';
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
          const hasMatchingHint =
            pendingCardHint &&
            pendingCardHint.videoId === urlVid &&
            pendingCardHint.expiresAt > Date.now();
          if (!hasMatchingHint) {
            config.targetSpeed = Number(config.defaultSpeed) || 1.0;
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
      'loadedmetadata',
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

    video.addEventListener('loadeddata', enforceConfiguredSpeedNow, { signal: bridgeSignal });
    video.addEventListener('canplay', enforceConfiguredSpeedNow, { signal: bridgeSignal });

    video.addEventListener(
      'play',
      () => {
        manualHoldUntil = 0;
        dvrRestoreAttempts = 0;
        const pNow = getMoviePlayer();
        const vid = getCurrentVideoId(pNow) || getUrlVideoId() || '';
        const hasFinitePostLive = Boolean(
          Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
        );
        if (
          vid &&
          endedPostLiveVideoIds.has(vid) &&
          hasFinitePostLive &&
          video.duration - (Number.isFinite(video.currentTime) ? video.currentTime : 0) > 2.5
        ) {
          replayedPostLiveVideoIds.add(vid);
          if (heldAtEndVideoId === vid) {
            heldAtEndVideoId = null;
            window.__CADENCE_HELD_VIDEO_ID__ = null;
          }
          resetLiveTrackingState('');
        }
        suppressNativeAutoplayAndPlaylist();
        enforceConfiguredSpeedNow();
        maybeRestoreDvrCatchupSpeed();
        emitTimeRemaining(true);
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'playing',
      () => {
        enforceConfiguredSpeedNow();
        maybeRestoreDvrCatchupSpeed();
        emitTimeRemaining(false);
      },
      { signal: bridgeSignal }
    );

    video.addEventListener(
      'ratechange',
      () => {
        if (!isSupportedWatchPage()) return;
        const player = getMoviePlayer();
        if (isApplyingProgrammatically) return;
        const newRate = Math.round(video.playbackRate * 100) / 100;
        if (isAdPlaying(player)) {
          if (Math.abs(newRate - 1.0) > 0.02 && config.enabled) {
            applyLiveHeadRateClamp(player, video);
            if (Date.now() <= recentNativeSpeedGestureUntil) {
              postToContent('AD_SPEED_BLOCKED', {
                videoId: getCurrentVideoId(player) || '',
                attemptedSpeed: newRate,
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
            postToContent('LIVE_HEAD_SPEED_BLOCKED', {
              videoId: getCurrentVideoId(player) || '',
              attemptedSpeed: newRate,
            });
            emitTimeRemaining(true);
            return;
          }
          if (dvr.isDvrSupported === false) {
            if (Date.now() <= recentNativeSpeedGestureUntil && newRate < 0.99) {
              nonDvrSubOneRuleClamped = false;
              nonDvrSlowActiveSince = Date.now();
              lastNonDvrSlowMediaTime = Number.isFinite(video.currentTime)
                ? video.currentTime
                : null;
              lastNonDvrSlowStreamTime = readPlayerStreamTimeSec(player);
              lastNonDvrSlowWallMs = Date.now();
            } else if (
              Math.abs(newRate - 1.0) <= 0.03 &&
              Date.now() > recentNativeSpeedGestureUntil &&
              nonDvrSlowActiveSince > 0
            ) {
              if (Date.now() - nonDvrSlowActiveSince > 1200) {
                handleNonDvrForcedCatchup(player, video);
                return;
              }
              const targetSpd = Number(config.targetSpeed) || 1.0;
              if (config.enabled && targetSpd < 0.99 && !nonDvrSubOneRuleClamped) {
                setTimeout(() => applyPlaybackSpeed(targetSpd), 60);
              }
              emitTimeRemaining(true);
              return;
            }
          }
          if (Math.abs(newRate - 1.0) < 0.025 && Date.now() > recentNativeSpeedGestureUntil) {
            emitTimeRemaining(true);
            if (
              !dvr.isAtLiveHead &&
              config.enabled &&
              Math.abs((Number(config.targetSpeed) || 1.0) - 1.0) > 0.025
            ) {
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
            postToContent('MANUAL_RATE_CHANGE', { ...meta, speed: newRate });
          } else {
            const fallbackVideoId = getCurrentVideoId(player) || '';
            if (fallbackVideoId) {
              postToContent('MANUAL_RATE_CHANGE', {
                videoId: fallbackVideoId,
                speed: newRate,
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
      meta.isPreview ? 'preview' : 'verified',
    ].join('|');
    if (force || key !== lastDetectedKey) {
      lastDetectedKey = key;
      postToContent('VIDEO_DETECTED', meta);
      emitTimeRemaining(true);
    }
  }

  window.addEventListener(
    'message',
    (event) => {
      if (event.source !== window || !event.data || event.data.source !== 'CADENCE_ISOLATED_CONTENT') {
        return;
      }
      const { type, payload = {} } = event.data;
      if (type === 'CONFIG_UPDATE') {
        const prevTheaterMode = getResolvedDefaultTheaterMode();
        hasReceivedConfig = true;
        config = { ...config, ...payload };
        window.__CADENCE_LAST_CONFIG__ = config;
        if (prevTheaterMode !== getResolvedDefaultTheaterMode()) {
          manualTheaterOverrideVideoId = '';
          lastTheaterEvaluationKey = '';
          theaterRetryCount = 0;
        }
        if (maybeRedirectCurrentShortsRoute()) {
          return;
        }
        syncShortsLinksInDom(true, 'config');
        ensureShortsLinkObserver();
        suppressInlinePreviewPlayerIfNeeded();
        suppressNativeAutoplayAndPlaylist();
        checkEarlyEndCardState();
        evaluateDefaultTheaterMode();
        if (!isSupportedWatchPage()) {
          applyPlaybackSpeed(config.defaultSpeed || 1.0, true);
        } else if (
          config.enabled &&
          (config.perChannelSpeedEnabled || config.hasSessionOverride) &&
          typeof payload.targetSpeed === 'number'
        ) {
          applyPlaybackSpeed(payload.targetSpeed);
        }
        requestSchedulerWake('config');
      } else if (type === 'COMMAND') {
        if (payload.action === 'SET_SPEED') {
          const requestedSpeed = Number(payload.speed) || 1.0;
          const player = getMoviePlayer();
          const video = getMainVideo();
          if (isAdPlaying(player)) {
            if (payload.fromUserGesture && config.enabled) {
              postToContent('AD_SPEED_BLOCKED', {
                videoId: getCurrentVideoId(player) || '',
                attemptedSpeed: requestedSpeed,
              });
              emitTimeRemaining(true);
              return;
            }
            config.targetSpeed = requestedSpeed;
            window.__CADENCE_LAST_CONFIG__ = config;
            return;
          }
          if (
            payload.fromUserGesture &&
            requestedSpeed > 1.01 &&
            video &&
            isLiveBroadcast(player, video)
          ) {
            const dvr = measureLiveDvrState(player, video, getCurrentVideoId(player));
            if (dvr.isAtLiveHead) {
              config.targetSpeed = 1.0;
              window.__CADENCE_LAST_CONFIG__ = config;
              applyLiveHeadRateClamp(player, video);
              postToContent('LIVE_HEAD_SPEED_BLOCKED', {
                videoId: getCurrentVideoId(player) || '',
                attemptedSpeed: requestedSpeed,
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
        } else if (payload.action === 'SEEK_BY_SECONDS') {
          const deltaSec = Number(payload.deltaSec) || 0;
          if (!deltaSec) return;
          const player = getMoviePlayer();
          const video = getMainVideo();
          if (!video) return;
          const vid = getCurrentVideoId(player) || '';
          if (isAdPlaying(player)) {
            if (config.enabled) {
              postToContent('AD_SKIP_BLOCKED', { videoId: vid, deltaSec });
              emitTimeRemaining(true);
            }
            return;
          }
          const hasFinitePostLiveDur = Boolean(
            video && Number.isFinite(video.duration) && video.duration > 2.5 && video.duration !== Infinity
          );
          if (
            deltaSec < 0 &&
            vid &&
            hasFinitePostLiveDur &&
            (endedPostLiveVideoIds.has(vid) || heldAtEndVideoId === vid)
          ) {
            endedPostLiveVideoIds.add(vid);
            replayedPostLiveVideoIds.add(vid);
            heldAtEndVideoId = null;
            window.__CADENCE_HELD_VIDEO_ID__ = null;
            resetLiveTrackingState('');
            enforceConfiguredSpeedNow();
          }
          if (isLiveBroadcast(player, video)) {
            const dvr = measureLiveDvrState(player, video, vid);
            if (dvr.isDvrSupported === false) {
              postToContent('LIVE_DVR_UNAVAILABLE', { videoId: vid, deltaSec });
              emitTimeRemaining(true);
              return;
            }
            if (dvr.isAtLiveHead && deltaSec > 0) {
              postToContent('LIVE_HEAD_SKIP_BLOCKED', { videoId: vid, deltaSec });
              emitTimeRemaining(true);
              return;
            }
            if (!dvr.isAtLiveHead && deltaSec > 0 && dvr.dvrLagSec - deltaSec <= 2) {
              const prevLiveRate = video ? Number(video.playbackRate) || 1.0 : 1.0;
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
              postToContent('LIVE_CAUGHT_UP', { videoId: vid, fromSeek: true });
              emitTimeRemaining(true);
              setTimeout(() => emitTimeRemaining(true), 80);
              return;
            }

            let ps = null;
            try {
              if (player && typeof player.getProgressState === 'function') {
                ps = player.getProgressState();
              }
            } catch (_) {}

            const nowSeek = Date.now();
            const playerStreamSec = readPlayerStreamTimeSec(player, ps);
            const baseStreamSec =
              pendingSeekTargetPlayheadSec !== null && nowSeek < pendingSeekUntil
                ? pendingSeekTargetPlayheadSec
                : playerStreamSec;

            // Keep player.seekTo() strictly in #movie_player's broadcast stream timeline
            // (never mix video.currentTime MSE session offset with ps.seekableStart or player.seekTo).
            if (player && typeof player.seekTo === 'function' && baseStreamSec !== null) {
              const minSeek =
                ps &&
                Number.isFinite(ps.seekableStart) &&
                ps.seekableStart >= 0 &&
                ps.seekableStart <= baseStreamSec + 2
                  ? ps.seekableStart
                  : 0;
              let nextStreamSec = Math.max(minSeek, baseStreamSec + deltaSec);
              if (
                deltaSec > 0 &&
                !psHasMseCeiling &&
                ps &&
                Number.isFinite(ps.seekableEnd) &&
                ps.seekableEnd > baseStreamSec + 1
              ) {
                nextStreamSec = Math.min(Math.max(minSeek, ps.seekableEnd - 0.5), nextStreamSec);
              }

              if (deltaSec < 0) {
                if (liveAnchorWallMs === 0 || dvr.isAtLiveHead) {
                  liveAnchorVideoSec = baseStreamSec;
                  liveAnchorWallMs = nowSeek;
                }
                recentBackwardSeekUntil = nowSeek + 5000;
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
              } catch (_) {}
            } else {
              // Pure HTMLMediaElement fallback clamped only against video.seekable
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
                } catch (_) {}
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
                recentBackwardSeekUntil = nowSeek + 5000;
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
          if (vodStreamCur !== null && player && typeof player.seekTo === 'function') {
            cur = vodStreamCur;
          }
          const dur = resolveEffectiveVodDurationSec(player, video);
          if (deltaSec < 0) {
            heldAtEndVideoId = null;
            window.__CADENCE_HELD_VIDEO_ID__ = null;
          }
          if (
            deltaSec > 0 &&
            config.enabled &&
            config.stopAfterVideoEnds &&
            dur !== null &&
            dur > 1.5 &&
            cur + deltaSec >= dur - 0.65
          ) {
            triggerEndOfVideoStop(player, video, Math.max(0, dur - 0.55), true);
            return;
          }
          let targetTime = Math.max(0, cur + deltaSec);
          if (dur !== null) {
            targetTime = Math.min(dur, targetTime);
          }
          try {
            if (player && typeof player.seekTo === 'function') {
              player.seekTo(targetTime, true);
            } else {
              video.currentTime = targetTime;
            }
          } catch (_) {
            video.currentTime = targetTime;
          }
          emitTimeRemaining(true);
          setTimeout(() => emitTimeRemaining(true), 80);
        } else if (payload.action === 'REPLAY_VIDEO') {
          const video = getMainVideo();
          const player = getMoviePlayer();
          const replayVid = getCurrentVideoId(player) || getUrlVideoId();
          if (replayVid && !removedWatchLaterVideoIds.has(replayVid)) {
            watchLaterStatusByVideo.delete(replayVid);
          }
          if (
            replayVid &&
            (endedPostLiveVideoIds.has(replayVid) ||
              liveStateVideoId === replayVid ||
              isLiveBroadcast(player, video))
          ) {
            endedPostLiveVideoIds.add(replayVid);
            replayedPostLiveVideoIds.add(replayVid);
            resetLiveTrackingState('');
          }
          resetCurrentVideoTimeSaved();
          replayGraceUntil = Date.now() + 1400;
          heldAtEndVideoId = null;
          window.__CADENCE_HELD_VIDEO_ID__ = null;
          manualHoldUntil = 0;
          manualStopBannerVideoId = null;
          earlyEndCardActiveVideoId = null;
          earlyEndCardDismissedVideoId = null;
          lastRemainingSignature = '';
          let replayStartSec = 0;
          try {
            if (
              video &&
              !Number.isFinite(video.duration) &&
              player &&
              typeof player.getProgressState === 'function'
            ) {
              const ps = player.getProgressState();
              if (ps && Number.isFinite(ps.seekableStart) && ps.seekableStart > 2) {
                replayStartSec = ps.seekableStart;
              }
            }
          } catch (_) {}
          try {
            if (player && typeof player.seekTo === 'function') {
              player.seekTo(replayStartSec, true);
            }
          } catch (_) {}
          if (video) {
            try {
              video.currentTime = replayStartSec;
            } catch (_) {}
            video.play().catch(() => {});
          }
          try {
            if (player && typeof player.playVideo === 'function') {
              player.playVideo();
            }
          } catch (_) {}
          enforceConfiguredSpeedNow();
          emitTimeRemaining(true);
          setTimeout(() => {
            const pLater = getMoviePlayer();
            const vLater = getMainVideo();
            if (vLater && vLater.currentTime > replayStartSec + 3) {
              try {
                if (pLater && typeof pLater.seekTo === 'function') {
                  pLater.seekTo(replayStartSec, true);
                }
              } catch (_) {}
              try {
                vLater.currentTime = replayStartSec;
              } catch (_) {}
            }
            if (vLater && vLater.paused) {
              vLater.play().catch(() => {});
              try {
                if (pLater && typeof pLater.playVideo === 'function') {
                  pLater.playVideo();
                }
              } catch (_) {}
            }
            enforceConfiguredSpeedNow();
            emitTimeRemaining(true);
          }, 90);
          setTimeout(() => {
            enforceConfiguredSpeedNow();
            emitTimeRemaining(true);
          }, 320);
        } else if (payload.action === 'PLAY_NEXT_MANUAL') {
          markUserNavigationIntent();
          const player = getMoviePlayer();
          if (player && typeof player.nextVideo === 'function') {
            player.nextVideo();
          } else {
            const nextBtn = document.querySelector('.ytp-next-button');
            if (nextBtn instanceof HTMLElement) nextBtn.click();
          }
        } else if (payload.action === 'JUMP_TO_LIVE') {
          const player = getMoviePlayer();
          const video = getMainVideo();
          const vid = getCurrentVideoId(player) || '';
          if (video && isLiveBroadcast(player, video)) {
            const prevLiveRate = Number(video.playbackRate) || 1.0;
            trackTimeSavedTick(prevLiveRate, true);
            flushTimeSavedDelta();
          }
          const shouldClampSubOne =
            Boolean(payload.clampSubOne) || isLiveDvrSupported(player, video, vid) === false;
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
            config.targetSpeed = 1.0;
            window.__CADENCE_LAST_CONFIG__ = config;
          }
          seekPlayerToLiveEdge(player, video);
          if (video) {
            if (video.playbackRate > 1.01 || (shouldClampSubOne && video.playbackRate < 0.99)) {
              applyLiveHeadRateClamp(player, video, shouldClampSubOne);
            }
            if (video.paused) {
              video.play().catch(() => {});
              try {
                if (player && typeof player.playVideo === 'function') {
                  player.playVideo();
                }
              } catch (_) {}
            }
          }
          liveHeadHysteresisBehind = false;
          catchupMaxLagSec = null;
          catchupActive = false;
          lastCatchupVideoSec = null;
          emitTimeRemaining(true);
          setTimeout(() => emitTimeRemaining(true), 80);
        } else if (payload.action === 'REMOVE_FROM_WATCH_LATER') {
          removeVideoFromWatchLater(payload.videoId || '');
        } else if (payload.action === 'MANUAL_AUTO_STOP') {
          triggerManualAutoStop();
        } else if (payload.action === 'RESUME_PLAYBACK') {
          resumePlaybackFromManualStop();
        } else if (payload.action === 'DISMISS_EARLY_ENDCARDS') {
          const dVid =
            (payload && payload.videoId) ||
            getCurrentVideoId(getMoviePlayer()) ||
            getUrlVideoId() ||
            'active';
          earlyEndCardDismissedVideoId = dVid;
          if (earlyEndCardActiveVideoId === dVid) {
            earlyEndCardActiveVideoId = null;
          }
        } else if (payload.action === 'GO_TO_YOUTUBE_HOME') {
          navigateToYouTubeHome();
        } else if (payload.action === 'FORCE_DETECT') {
          broadcastChannelMetadata(true);
          emitTimeRemaining(true);
          if (config.debugHudEnabled) {
            emitDebugHudTick();
          }
          requestSchedulerWake('command-speed');
        } else if (payload.action === 'SET_DEBUG_HUD') {
          config.debugHudEnabled = Boolean(payload.enabled);
          window.__CADENCE_LAST_CONFIG__ = config;
          if (config.debugHudEnabled) {
            emitDebugHudTick();
          }
          requestSchedulerWake('hud-toggle');
        }
      }
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'yt-navigate-start',
    (e) => {
      lastYtNavigateStartAt = Date.now();
      clearThumbnailClickRescue();
      heldAtEndVideoId = null;
      window.__CADENCE_HELD_VIDEO_ID__ = null;
      manualHoldUntil = 0;
      manualStopBannerVideoId = null;
      earlyEndCardActiveVideoId = null;
      earlyEndCardDismissedVideoId = null;
      lastRemainingSignature = '';
      const destUrl = (e && e.detail && e.detail.url) || '';
      if (shouldConvertShorts() && destUrl) {
        const redirectedWatch = buildWatchUrlFromShortsHref(destUrl);
        if (redirectedWatch) {
          const shortsId = parseShortsIdFromHref(destUrl);
          if (shortsId) {
            markShortsOriginVideoId(shortsId);
          }
          location.replace(redirectedWatch);
          return;
        }
      }
      const destVid = parseVideoIdFromHref(destUrl) || getUrlVideoId();
      syncTheaterVideoBoundary(destVid);

      if (destUrl && !destUrl.startsWith('/watch')) {
        handleNonWatchRoute();
        return;
      }

      if (destVid && destVid !== lockedVideoId) {
        const hasMatchingHint =
          pendingCardHint &&
          pendingCardHint.videoId === destVid &&
          pendingCardHint.expiresAt > Date.now();
        if (!hasMatchingHint) {
          config.targetSpeed = Number(config.defaultSpeed) || 1.0;
          window.__CADENCE_LAST_CONFIG__ = config;
          applyPlaybackSpeed(config.targetSpeed);
        }
      }
      startFastDetectionBurst();
      requestSchedulerWake('nav-start');
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'yt-navigate-finish',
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
      syncShortsLinksInDom(true, 'nav');
      ensureShortsLinkObserver();
      if (!isSupportedWatchPage()) {
        handleNonWatchRoute();
        requestSchedulerWake('nav-finish-browse');
        return;
      }
      broadcastChannelMetadata(true);
      evaluateDefaultTheaterMode();
      startFastDetectionBurst();
      requestSchedulerWake('nav-finish');
      setTimeout(() => broadcastChannelMetadata(false), 120);
      setTimeout(() => broadcastChannelMetadata(false), 500);
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'yt-page-data-updated',
    () => {
      if (maybeRedirectCurrentShortsRoute()) return;
      syncShortsLinksInDom(true, 'page-data');
      ensureShortsLinkObserver();
      if (!isSupportedWatchPage()) {
        handleNonWatchRoute();
        requestSchedulerWake('page-data-browse');
        return;
      }
      broadcastChannelMetadata(true);
      evaluateDefaultTheaterMode();
      requestSchedulerWake('page-data');
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'popstate',
    () => {
      if (maybeRedirectCurrentShortsRoute()) return;
      if (!isSupportedWatchPage()) {
        handleNonWatchRoute();
      } else {
        startFastDetectionBurst();
        evaluateDefaultTheaterMode();
      }
      requestSchedulerWake('popstate');
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'pageshow',
    () => {
      if (maybeRedirectCurrentShortsRoute()) return;
      if (!isSupportedWatchPage()) {
        handleNonWatchRoute();
      }
      requestSchedulerWake('pageshow');
    },
    { signal: bridgeSignal }
  );

  document.addEventListener(
    'play',
    (event) => {
      const target = event && event.target;
      if (target && target.nodeName === 'VIDEO') {
        if (config.enabled && config.disableVideoPreviews !== false && isPreviewVideoElement(target)) {
          stopPreviewVideoElement(target);
          return;
        }
        if (target === getMainVideo()) {
          requestSchedulerWake('play');
        }
      }
    },
    { capture: true, signal: bridgeSignal }
  );

  document.addEventListener(
    'playing',
    (event) => {
      const target = event && event.target;
      if (target && target.nodeName === 'VIDEO') {
        if (config.enabled && config.disableVideoPreviews !== false && isPreviewVideoElement(target)) {
          stopPreviewVideoElement(target);
          return;
        }
        if (target === getMainVideo()) {
          requestSchedulerWake('playing');
        }
      }
    },
    { capture: true, signal: bridgeSignal }
  );

  ['pause', 'ended', 'seeking', 'seeked', 'ratechange'].forEach((evtName) => {
    document.addEventListener(
      evtName,
      (event) => {
        const target = event && event.target;
        if (target && target.nodeName === 'VIDEO' && target === getMainVideo()) {
          requestSchedulerWake(evtName);
        }
      },
      { capture: true, signal: bridgeSignal }
    );
  });

  document.addEventListener(
    'timeupdate',
    (event) => {
      if (!isSupportedWatchPage()) return;
      const target = event && event.target;
      if (!target || target.nodeName !== 'VIDEO' || target !== getMainVideo()) return;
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
          requestSchedulerWake('near-end');
        }
      }
    },
    { capture: true, signal: bridgeSignal }
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'visible' && isSupportedWatchPage()) {
        emitTimeRemaining(true);
      }
      requestSchedulerWake(document.hidden ? 'hidden' : 'visible');
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'focus',
    () => {
      if (isSupportedWatchPage()) {
        emitTimeRemaining(true);
      }
      requestSchedulerWake('focus');
    },
    { signal: bridgeSignal }
  );

  function resolveSchedulerState() {
    if (!isSupportedWatchPage()) {
      return document.hidden
        ? { tier: 'HIDDEN_BROWSE', cadenceMs: 2000 }
        : { tier: 'BROWSE', cadenceMs: 1500 };
    }
    const player = getMoviePlayer();
    const video = getMainVideo();
    const adActive = isAdPlaying(player);
    const isPausedOrEnded = !video || video.paused || video.ended;
    if (document.hidden) {
      return isPausedOrEnded
        ? { tier: 'HIDDEN_PAUSED', cadenceMs: 2000 }
        : { tier: 'HIDDEN_PLAYING', cadenceMs: 1000 };
    }
    if (adActive) {
      return { tier: 'WATCH_AD', cadenceMs: 600 };
    }
    if (isPausedOrEnded) {
      return { tier: 'WATCH_PAUSED', cadenceMs: 600 };
    }
    return { tier: 'WATCH_ACTIVE', cadenceMs: 250 };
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
    const delay =
      typeof delayMsOverride === 'number' && Number.isFinite(delayMsOverride)
        ? Math.max(0, Math.floor(delayMsOverride))
        : nextState.cadenceMs;
    heartbeatTimer = setTimeout(() => {
      heartbeatTimer = null;
      runHeartbeatTick('timer');
    }, delay);
  }

  function requestSchedulerWake(reason = 'wake') {
    if (bridgeCleanedUp) return;
    schedulerStats.lastWakeReason = String(reason || 'wake');
    scheduleNextHeartbeat(0);
  }

  function runHeartbeatTick(triggerReason = 'timer') {
    if (bridgeCleanedUp) return;
    const now = Date.now();
    schedulerStats.tickCount += 1;
    schedulerStats.lastTickAt = now;
    if (triggerReason && triggerReason !== 'timer') {
      schedulerStats.lastWakeReason = triggerReason;
    }

    if (maybeRedirectCurrentShortsRoute()) {
      scheduleNextHeartbeat();
      return;
    }

    ensureShortsLinkObserver();
    if (hasReceivedConfig && now - lastShortsFallbackSyncAt >= 1500) {
      syncShortsLinksInDom(true, 'fallback');
    }

    suppressInlinePreviewPlayerIfNeeded();

    if (!isSupportedWatchPage()) {
      if (
        wasOnWatchPage ||
        lastDetectedKey !== '' ||
        lockedVideoId !== '' ||
        heldAtEndVideoId ||
        earlyEndCardActiveVideoId
      ) {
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
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') {
        flushTimeSavedDelta();
      }
    },
    { signal: bridgeSignal }
  );

  window.addEventListener(
    'beforeunload',
    () => {
      flushTimeSavedDelta();
    },
    { signal: bridgeSignal }
  );

  window.__CADENCE_PAGE_BRIDGE_CLEANUP__ = () => {
    bridgeCleanedUp = true;
    try {
      flushTimeSavedDelta();
    } catch (_) {}
    try {
      bridgeController.abort();
    } catch (_) {}
    if (playerClassObserver) {
      try {
        playerClassObserver.disconnect();
      } catch (_) {}
      playerClassObserver = null;
      observedPlayerEl = null;
    }
    if (shortsLinkObserver) {
      try {
        shortsLinkObserver.disconnect();
      } catch (_) {}
      shortsLinkObserver = null;
      shortsObservedRoot = null;
    }
    if (shortsSyncDebounceTimer !== null) {
      clearTimeout(shortsSyncDebounceTimer);
      shortsSyncDebounceTimer = null;
    }
    stopFastDetectionBurst();
    clearHeartbeatTimer();
    clearTimeout(programmaticTimer);
    clearTimeout(postSpeedVerifyTimer);
  };

  if (!maybeRedirectCurrentShortsRoute()) {
    syncShortsLinksInDom(true, 'init');
    ensureShortsLinkObserver();
    broadcastChannelMetadata(true);
  }
  scheduleNextHeartbeat();
})();
`;

  const contentJs = `(() => {
  function isExtensionContextValid() {
    try {
      return Boolean(
        typeof chrome !== 'undefined' &&
          chrome.runtime &&
          typeof chrome.runtime.id === 'string' &&
          chrome.runtime.id.length > 0
      );
    } catch (_) {
      return false;
    }
  }

  if (!isExtensionContextValid()) return;

  const runtimeId = chrome.runtime.id;
  if (
    window.__CADENCE_ACTIVE_RUNTIME_ID__ === runtimeId &&
    typeof window.__CADENCE_CONTENT_PING__ === 'function'
  ) {
    try {
      window.__CADENCE_CONTENT_PING__();
      return;
    } catch (_) {}
  }

  if (typeof window.__CADENCE_CONTENT_TEARDOWN__ === 'function') {
    try {
      window.__CADENCE_CONTENT_TEARDOWN__();
    } catch (_) {}
  }

  const INSTANCE_TOKEN = 'cadence-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  const lifecycleController = new AbortController();
  const lifecycleSignal = lifecycleController.signal;
  let isDestroyed = false;

  let state = {
    settings: ${JSON.stringify(settings)},
    presets: ${JSON.stringify(presets)},
    rules: ${JSON.stringify(rules)},
    totalTimeSavedSec: 0,
    savedTimeByDay: {},
    pendingUpdateNoticeVersion: '',
  };

  let currentChannel = null;
  let activeSpeed = 1.0;
  let sessionOverride = {
    videoId: null,
    speed: null,
  };
  let remainingState = {
    videoId: null,
    rawRemainingSec: null,
    rawDurationSec: null,
    bankedSavedSec: 0,
    savedTimeModel: { visible: false, tone: 'neutral', text: '', title: '' },
    playbackRate: null,
    isAd: false,
    isLive: false,
    isAtLiveHead: false,
    isDvrSupported: true,
    dvrLagSec: null,
    isPaused: false,
    hidden: true,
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
    bannerSkipped: 0,
  };
  let bannerProtectedUntil = 0;
  let stoppedBannerVideoId = null;
  let activeStoppedBannerReason = null;
  let bannerCopyFadeToken = 0;
  let bannerCopyFadeTimer = null;
  let watchLaterState = {
    videoId: null,
    status: 'idle',
  };
  const CADENCE_EXT_VERSION = ${JSON.stringify(EXTENSION_VERSION)};
  const RELEASE_NOTES = ${releaseNotesJson};

  function findReleaseNote(ver) {
    const clean = String(ver || '').trim();
    if (!clean) return null;
    const exact = RELEASE_NOTES.find((n) => n.version === clean);
    if (exact) return exact;
    const match = clean.match(/(\\d+)\\.(\\d+)\\.(\\d+)/);
    if (!match) return null;
    const targetPrefix = match[1] + '.' + match[2] + '.' + match[3];
    return RELEASE_NOTES.find((n) => String(n.version || '').indexOf(targetPrefix) === 0) || null;
  }
  let debugHudEnabled = false;
  try {
    debugHudEnabled = sessionStorage.getItem('cadence_debug_hud') === '1';
  } catch (_) {}
  let latestBridgeDebugSnapshot = null;
  let debugHudCopyResetTimer = null;

  function syncPreviewBlockerStyle() {
    const block = Boolean(state.settings && state.settings.enabled && state.settings.disableVideoPreviews !== false);
    let style = document.getElementById('cadence-preview-blocker-style');
    if (block) {
      if (!style) {
        style = document.createElement('style');
        style.id = 'cadence-preview-blocker-style';
        style.textContent =
          'ytd-video-preview, ' +
          'ytd-video-preview-loader, ' +
          '.ytdVideoPreviewLoaderVideoPreviewContainer, ' +
          '.ytdVideoPreviewLoaderVideoPreviewContainer.ytdVideoPreviewLoaderActive, ' +
          '.ytdVideoPreviewLoaderVideoPreviewContainer video, ' +
          'ytd-video-preview-loader video, ' +
          '#preview > ytd-video-preview, ' +
          '#inline-preview-player, ' +
          '#video-preview-container, ' +
          'ytd-moving-thumbnail-renderer, ' +
          'yt-animated-thumbnail-view-model, ' +
          'ytd-thumbnail-overlay-loading-preview-renderer, ' +
          'ytd-thumbnail #mouseover-overlay, ' +
          'yt-thumbnail-view-model #mouseover-overlay, ' +
          'yt-thumbnail-hover-overlay-view-model, ' +
          'ytd-thumbnail img[src*="an_webp"], ' +
          'yt-thumbnail-view-model img[src*="an_webp"], ' +
          'yt-image img[src*="an_webp"], ' +
          'ytd-moving-thumbnail-renderer img[src*="an_webp"], ' +
          'yt-animated-thumbnail-view-model img[src*="an_webp"], ' +
          'yt-thumbnail-hover-overlay-view-model img[src*="an_webp"], ' +
          '#mouseover-overlay img[src*="an_webp"], ' +
          'ytd-rich-grid-media img[src*="an_webp"], ' +
          'ytd-grid-video-renderer img[src*="an_webp"], ' +
          'yt-lockup-view-model img[src*="an_webp"], ' +
          'ytd-video-renderer img[src*="an_webp"], ' +
          'ytd-compact-video-renderer img[src*="an_webp"] { ' +
          'display: none !important; ' +
          'pointer-events: none !important; ' +
          'opacity: 0 !important; ' +
          'visibility: hidden !important; ' +
          '}';
        (document.head || document.documentElement).appendChild(style);
      }
    } else if (style) {
      style.remove();
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const WARNING_ICON_SVG =
    '<svg class="cadence-toast-warn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
    '<path d="M8 2.25L14.25 13.25H1.75L8 2.25Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M8 6.5V9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="8" cy="11.5" r="0.75" fill="currentColor"/>' +
    '</svg>';

  const CADENCE_EMBLEM_SVG =
    '<svg class="cadence-brand-emblem" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
    '<rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#0F172A" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>' +
    '<path d="M7.1 4.1L14.3 8.2L7.1 12.3V4.1Z" fill="#EF4444"/>' +
    '<rect x="3.5" y="14.2" width="13" height="2.4" rx="1.2" fill="#F8FAFC"/>' +
    '<path d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z" fill="#DC2626"/>' +
    '</svg>';

  const REPLAY_ICON_SVG =
    '<svg class="cadence-seek-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>' +
    '<path d="M3 3v5h5"/>' +
    '</svg>';

  const SKIP_ICON_SVG =
    '<svg class="cadence-seek-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>' +
    '<path d="M21 3v5h-5"/>' +
    '</svg>';

  const STOP_ICON_SVG =
    '<svg class="cadence-stop-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.6"/>' +
    '</svg>';

  const PLAY_RESUME_ICON_SVG =
    '<svg class="cadence-stop-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="4.2,3.1 12.6,8 4.2,12.9"/>' +
    '</svg>';

  const NEXT_ICON_SVG =
    '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="4.2,4.5 12.6,10 4.2,15.5"/>' +
    '<line x1="15.5" y1="4.8" x2="15.5" y2="15.2"/>' +
    '</svg>';

  const HOME_ICON_SVG =
    '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 9.5L10 3.5L17 9.5"/>' +
    '<path d="M5.2 8.2V16.5H14.8V8.2"/>' +
    '</svg>';

  const WL_REMOVE_ICON_SVG =
    '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" aria-hidden="true">' +
    '<path d="M5 3.5H15V16.75L10 13.4L5 16.75V3.5Z"/>' +
    '<path d="M7.5 8.25H12.5" stroke-linecap="round"/>' +
    '</svg>';

  const CHECK_ICON_SVG =
    '<svg class="cadence-banner-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4.5 10.5L8.2 14.2L15.5 6.2"/>' +
    '</svg>';

  const CLOSE_ICON_SVG =
    '<svg class="cadence-dismiss-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 4L12 12"/>' +
    '<path d="M12 4L4 12"/>' +
    '</svg>';

  const CHEVRON_UP_ICON_SVG =
    '<svg class="cadence-collapse-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 10L8 6L12 10"/>' +
    '</svg>';

  const CHEVRON_DOWN_ICON_SVG =
    '<svg class="cadence-collapse-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 6L8 10L12 6"/>' +
    '</svg>';

  function disconnectBarResizeObserver() {
    if (barResizeRafId !== null) {
      cancelAnimationFrame(barResizeRafId);
      barResizeRafId = null;
    }
    if (barResizeObserver) {
      try {
        barResizeObserver.disconnect();
      } catch (_) {}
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
      } catch (_) {}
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
    const existingToast = document.getElementById('cadence-bar-toast');
    if (existingToast) {
      if (removeDom) {
        existingToast.remove();
      } else {
        existingToast.classList.remove('cadence-visible');
      }
    }
  }

  function removeDebugHud(clearPreference = false) {
    if (clearPreference) {
      debugHudEnabled = false;
      try {
        sessionStorage.removeItem('cadence_debug_hud');
      } catch (_) {}
    }
    clearTimeout(debugHudCopyResetTimer);
    debugHudCopyResetTimer = null;
    const existingHud = document.getElementById('cadence-debug-hud');
    if (existingHud) existingHud.remove();
  }

  function formatHudSec(val, decimals = 2) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
    return val.toFixed(decimals) + 's';
  }

  function formatHudFlag(val, trueLabel = 'T', falseLabel = 'F') {
    if (val === null || val === undefined) return '—';
    return val ? trueLabel : falseLabel;
  }

  function copyTextToClipboardWithFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(() => copyTextViaTextarea(text));
    }
    return copyTextViaTextarea(text);
  }

  function copyTextViaTextarea(text) {
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (ok) resolve();
        else reject(new Error('copy_failed'));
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
    const byDay =
      state.savedTimeByDay && typeof state.savedTimeByDay === 'object' ? state.savedTimeByDay : {};
    return {
      capturedAt: new Date().toISOString(),
      extensionVersion: CADENCE_EXT_VERSION,
      url: location.href,
      videoId: (latestBridgeDebugSnapshot && latestBridgeDebugSnapshot.videoId) || (ch && ch.videoId) || '',
      bridge: latestBridgeDebugSnapshot || null,
      content: {
        activeSpeed,
        effectiveSpeed,
        baselineSpeed: ch ? getBaselineSpeedForChannel(ch) : null,
        sessionOverride:
          ch && hasActiveSessionOverride(ch.videoId) ? sessionOverride.speed : null,
        ruleSpeed: matchedRule ? resolveSpeedForRule(matchedRule) : null,
        todaySavedSec: Math.max(0, Math.floor(Number(byDay[todayKey]) || 0)),
        totalSavedSec: Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0)),
        barSavedText:
          (remainingState.savedTimeModel && remainingState.savedTimeModel.text) || '',
        barSlotMode: computeDurationSlotModel().mode,
        resizeCoalescedFrames,
        domStats: { ...domStats },
      },
    };
  }

  function ensureDebugHudDom() {
    if (!debugHudEnabled || !isWatchLocation() || isDestroyed || !isExtensionContextValid()) {
      return null;
    }
    const player = getWatchPlayerElement();
    if (!player) return null;

    let hud = document.getElementById('cadence-debug-hud');
    if (hud && (hud.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN || hud.parentElement !== player)) {
      hud.remove();
      hud = null;
    }
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'cadence-debug-hud';
      hud.className = 'cadence-debug-hud';
      hud.setAttribute('data-cadence-instance', INSTANCE_TOKEN);

      const blockPlayerEvent = (e) => {
        e.stopPropagation();
      };
      ['pointerdown', 'mousedown', 'mouseup', 'dblclick'].forEach((evt) => {
        hud.addEventListener(evt, blockPlayerEvent, { signal: lifecycleSignal });
      });
      hud.addEventListener(
        'click',
        (e) => {
          e.stopPropagation();
        },
        { signal: lifecycleSignal }
      );

      hud.innerHTML = \`
        <div class="cadence-hud-header">
          <div class="cadence-hud-title">
            <span class="cadence-hud-dot" aria-hidden="true"></span>
            <span>CADENCE // STATS FOR NERDS</span>
          </div>
          <div class="cadence-hud-actions">
            <button type="button" class="cadence-hud-btn cadence-hud-copy" title="Copy full telemetry snapshot JSON">Copy Snapshot</button>
            <button type="button" class="cadence-hud-btn cadence-hud-close" title="Close Stats for Nerds (or Shift+Click brand)" aria-label="Close">×</button>
          </div>
        </div>
        <div class="cadence-hud-body">
          <div class="cadence-hud-sec">VIDEO &amp; PLAYBACK</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Video / Mode</span><span class="cadence-hud-v" data-hud="videoMode">—</span>
            <span class="cadence-hud-k">Speeds (M/P/T)</span><span class="cadence-hud-v" data-hud="speeds">—</span>
            <span class="cadence-hud-k">Playhead / Dur</span><span class="cadence-hud-v" data-hud="playhead">—</span>
            <span class="cadence-hud-k">Buf Ahead / State</span><span class="cadence-hud-v" data-hud="buffer">—</span>
          </div>
          <div class="cadence-hud-sec">SAVED TIME ENGINE (#32)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Banked / Unflush</span><span class="cadence-hud-v" data-hud="banked">—</span>
            <span class="cadence-hud-k">Projected / Raw</span><span class="cadence-hud-v" data-hud="projected">—</span>
            <span class="cadence-hud-k">Displayed / Band</span><span class="cadence-hud-v" data-hud="displayed">—</span>
            <span class="cadence-hud-k">Day / Total Saved</span><span class="cadence-hud-v" data-hud="totals">—</span>
          </div>
          <div class="cadence-hud-sec">TICK &amp; STALL GUARD</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Tick Status</span><span class="cadence-hud-v" data-hud="tickStatus">—</span>
            <span class="cadence-hud-k">dtWall / dtVideo</span><span class="cadence-hud-v" data-hud="tickDt">—</span>
            <span class="cadence-hud-k">CapVid / +Bank</span><span class="cadence-hud-v" data-hud="tickCap">—</span>
          </div>
          <div class="cadence-hud-sec">LIVE &amp; PREMIERE (#35 / #39)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Live / Prem / DVR</span><span class="cadence-hud-v" data-hud="liveFlags">—</span>
            <span class="cadence-hud-k">Head / Badge / PS</span><span class="cadence-hud-v" data-hud="liveHead">—</span>
            <span class="cadence-hud-k">Lag (DVR/PS/UI)</span><span class="cadence-hud-v" data-hud="liveLag">—</span>
            <span class="cadence-hud-k">HeldEnd / MSECap</span><span class="cadence-hud-v" data-hud="liveEnd">—</span>
          </div>
          <div class="cadence-hud-sec">SCHEDULER (PHASE 2)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Tier / Cadence</span><span class="cadence-hud-v" data-hud="schedTier">—</span>
            <span class="cadence-hud-k">Ticks / Wake</span><span class="cadence-hud-v" data-hud="schedTicks">—</span>
            <span class="cadence-hud-k">Shorts (O/F/Tot)</span><span class="cadence-hud-v" data-hud="schedShorts">—</span>
            <span class="cadence-hud-k">Resize rAF</span><span class="cadence-hud-v" data-hud="schedRaf">—</span>
          </div>
          <div class="cadence-hud-sec">DOM (PHASE 3)</div>
          <div class="cadence-hud-grid">
            <span class="cadence-hud-k">Bar (B/P/S)</span><span class="cadence-hud-v" data-hud="domBar">—</span>
            <span class="cadence-hud-k">Banner (B/P/S)</span><span class="cadence-hud-v" data-hud="domBanner">—</span>
          </div>
        </div>
      \`;

      const copyBtn = hud.querySelector('.cadence-hud-copy');
      if (copyBtn) {
        copyBtn.addEventListener(
          'click',
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            const json = JSON.stringify(buildFullDebugSnapshotPayload(), null, 2);
            copyTextToClipboardWithFallback(json)
              .then(() => {
                copyBtn.textContent = 'Copied!';
                copyBtn.classList.add('is-copied');
                clearTimeout(debugHudCopyResetTimer);
                debugHudCopyResetTimer = setTimeout(() => {
                  copyBtn.textContent = 'Copy Snapshot';
                  copyBtn.classList.remove('is-copied');
                }, 1600);
              })
              .catch(() => {
                copyBtn.textContent = 'Copy Failed';
                clearTimeout(debugHudCopyResetTimer);
                debugHudCopyResetTimer = setTimeout(() => {
                  copyBtn.textContent = 'Copy Snapshot';
                }, 1600);
              });
          },
          { signal: lifecycleSignal }
        );
      }

      const closeBtn = hud.querySelector('.cadence-hud-close');
      if (closeBtn) {
        closeBtn.addEventListener(
          'click',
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

  function setHudField(hud, key, text, tone = '') {
    const el = hud.querySelector(\`[data-hud="\${key}"]\`);
    if (!el) return;
    if (el.textContent !== text) el.textContent = text;
    if (tone) {
      el.className = 'cadence-hud-v is-' + tone;
    } else if (el.className !== 'cadence-hud-v') {
      el.className = 'cadence-hud-v';
    }
  }

  function updateDebugHud() {
    if (!debugHudEnabled || !isWatchLocation()) return;
    const hud = ensureDebugHudDom();
    if (!hud) return;

    const b = latestBridgeDebugSnapshot;
    const ch = currentChannel;
    const todayKey = getLocalDateKey();
    const byDay =
      state.savedTimeByDay && typeof state.savedTimeByDay === 'object' ? state.savedTimeByDay : {};
    const todaySec = Math.max(0, Math.floor(Number(byDay[todayKey]) || 0));
    const totalSec = Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0));

    if (!b) {
      setHudField(hud, 'videoMode', ((ch && ch.videoId) || '—') + ' · waiting bridge...');
      setHudField(hud, 'totals', formatCompactDuration(todaySec) + ' / ' + formatCompactDuration(totalSec));
      return;
    }

    const playState = b.paused ? 'PAUSED' : b.seeking ? 'SEEK' : b.ended ? 'ENDED' : 'PLAY';
    const modeTone = b.mode === 'AD' ? 'warn' : b.mode.startsWith('LIVE') || b.mode === 'PREMIERE' ? 'alert' : 'ok';
    setHudField(hud, 'videoMode', \`\${b.videoId || '—'} · \${b.mode} (\${playState})\`, modeTone);

    const mRate = typeof b.mediaRate === 'number' ? b.mediaRate.toFixed(2) + 'x' : '—';
    const pRate = typeof b.playerRate === 'number' ? b.playerRate.toFixed(2) + 'x' : '—';
    const tRate = typeof b.targetSpeed === 'number' ? b.targetSpeed.toFixed(2) + 'x' : '—';
    setHudField(hud, 'speeds', \`\${mRate} / \${pRate} / \${tRate}\`);

    const headText =
      b.curStreamSec !== null && b.curStreamSec !== b.curMediaSec
        ? \`\${formatHudSec(b.curMediaSec, 1)} (str \${formatHudSec(b.curStreamSec, 1)})\`
        : formatHudSec(b.curMediaSec, 2);
    const durText = b.durationSec !== null ? formatHudSec(b.durationSec, 1) : String(b.mediaDurRaw ?? '—');
    setHudField(hud, 'playhead', \`\${headText} / \${durText}\`);

    const bufText = b.bufferedAheadSec !== null ? formatHudSec(b.bufferedAheadSec, 2) : '—';
    setHudField(
      hud,
      'buffer',
      \`\${bufText} · rdy=\${b.readyState ?? '—'} · \${playState}\`,
      b.bufferedAheadSec !== null && b.bufferedAheadSec < 1.0 && !b.paused ? 'warn' : ''
    );

    const sv = b.saved || {};
    setHudField(hud, 'banked', \`\${formatHudSec(sv.bankedSec, 2)} / \${formatHudSec(sv.unflushedSec, 2)}\`);
    setHudField(hud, 'projected', \`\${formatHudSec(sv.projectedSec, 2)} / \${formatHudSec(sv.rawTotalSec, 2)}\`);
    const barSavedLabel =
      (remainingState.savedTimeModel && remainingState.savedTimeModel.text) || sv.modelMode || '—';
    setHudField(
      hud,
      'displayed',
      \`\${typeof sv.displayedSec === 'number' ? sv.displayedSec + 's' : '—'} · db=\${sv.deadbandHold ? 'HOLD' : 'off'} (\${barSavedLabel})\`,
      sv.deadbandHold ? 'warn' : ''
    );
    setHudField(hud, 'totals', \`\${formatCompactDuration(todaySec)} / \${formatCompactDuration(totalSec)}\`);

    const tk = b.tick || {};
    const tickTone =
      tk.status === 'OK'
        ? 'ok'
        : tk.status === 'CAPPED' || tk.status === 'STALL' || tk.status === 'THROTTLE' || tk.status === 'JUMP_SKIP'
          ? 'warn'
          : 'dim';
    setHudField(
      hud,
      'tickStatus',
      \`[\${tk.status || '—'}] @ \${typeof tk.effectiveRate === 'number' ? tk.effectiveRate.toFixed(2) + 'x' : '—'}\`,
      tickTone
    );
    setHudField(hud, 'tickDt', \`\${formatHudSec(tk.dtWallSec, 3)} / \${formatHudSec(tk.dtVideoSec, 3)}\`);
    setHudField(
      hud,
      'tickCap',
      \`\${formatHudSec(tk.cappedDtVideoSec, 3)} / +\${typeof tk.deltaSec === 'number' ? tk.deltaSec.toFixed(3) + 's' : '—'}\`
    );

    const lv = b.live || {};
    setHudField(
      hud,
      'liveFlags',
      \`isLive=\${formatHudFlag(lv.vdIsLive)} now=\${formatHudFlag(lv.isLiveNow)} prem=\${formatHudFlag(lv.isPremiere)} dvr=\${formatHudFlag(lv.dvrSupported)}\`
    );
    setHudField(
      hud,
      'liveHead',
      \`atHead=\${formatHudFlag(lv.isAtLiveHead)} bdg=\${formatHudFlag(lv.badgeAtHead)} ps=\${formatHudFlag(lv.psIsAtHead)}\`
    );
    setHudField(
      hud,
      'liveLag',
      \`dvr=\${formatHudSec(lv.verifiedLagSec, 1)} ps=\${formatHudSec(lv.cleanPsLag, 1)} ui=\${formatHudSec(lv.uiNegSec, 0)}\`
    );
    setHudField(
      hud,
      'liveEnd',
      \`heldEnd=\${b.heldAtEnd ? 'YES' : 'no'} · mseCap=\${lv.psHasMseCeiling ? 'YES' : 'no'} · pin=\${lv.pinnedCeiling ? 'YES' : 'no'}\`,
      b.heldAtEnd ? 'alert' : ''
    );

    const sc = b.scheduler || {};
    const tierTone =
      sc.tier === 'WATCH_ACTIVE'
        ? 'ok'
        : sc.tier === 'WATCH_PAUSED' || sc.tier === 'WATCH_AD' || sc.tier === 'HIDDEN_PLAYING'
          ? 'warn'
          : 'dim';
    setHudField(
      hud,
      'schedTier',
      \`\${sc.tier || '—'} · \${typeof sc.cadenceMs === 'number' ? sc.cadenceMs + 'ms' : '—'}\`,
      tierTone
    );
    setHudField(
      hud,
      'schedTicks',
      \`#\${typeof sc.tickCount === 'number' ? sc.tickCount : '—'} · \${sc.lastWakeReason || '—'}\`
    );
    setHudField(
      hud,
      'schedShorts',
      \`\${sc.shortsObserverRuns ?? '—'} / \${sc.shortsFallbackRuns ?? '—'} / \${sc.shortsSyncCount ?? '—'}\`
    );
    setHudField(hud, 'schedRaf', \`\${resizeCoalescedFrames} frames\`);
    setHudField(
      hud,
      'domBar',
      \`\${domStats.barBuilt} / \${domStats.barPatched} / \${domStats.barSkipped}\`
    );
    setHudField(
      hud,
      'domBanner',
      \`\${domStats.bannerBuilt} / \${domStats.bannerPatched} / \${domStats.bannerSkipped}\`
    );
  }

  function setDebugHudEnabled(nextEnabled) {
    debugHudEnabled = Boolean(nextEnabled);
    try {
      if (debugHudEnabled) {
        sessionStorage.setItem('cadence_debug_hud', '1');
      } else {
        sessionStorage.removeItem('cadence_debug_hud');
      }
    } catch (_) {}
    postToBridge('COMMAND', { action: 'SET_DEBUG_HUD', enabled: debugHudEnabled });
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
    } catch (_) {}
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
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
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

  function normalizeText(str) {
    return (str || '').trim().toLowerCase();
  }

  function formatDisplaySpeed(speed) {
    return Number(speed).toFixed(2).replace(/\\.00$/, '.0').replace(/(\\.\\d)0$/, '$1');
  }

  function formatCompactSpeed(speed) {
    return String(Math.round((Number(speed) || 1.0) * 100) / 100);
  }

  function buildDurationSizerText(text) {
    if (!text) return '';
    return String(text)
      .replace(/@\\s*[\\d.]+×$/, '@ 8.88×')
      .replace(/\\b\\d([sm])\\b/g, '88$1')
      .replace(/\\d/g, '8');
  }

  function clampSpeed(val) {
    return Math.round(Math.min(4.0, Math.max(0.25, Number(val) || 1.0)) * 100) / 100;
  }

  function formatCompactDuration(rawSec) {
    const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
    if (safeSec < 60) {
      return \`\${safeSec}s\`;
    }
    const totalMins = Math.max(1, Math.round(safeSec / 60));
    if (totalMins < 60) {
      return \`\${totalMins}m\`;
    }
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return mins > 0 ? \`\${hrs}h \${mins}m\` : \`\${hrs}h\`;
  }

  function getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return \`\${y}-\${m}-\${d}\`;
  }

  function computeGlobalBarSavedModel() {
    const mode = (state.settings && state.settings.barTimeSavedDisplay) || 'daily';
    if (mode === 'off') {
      return { visible: false, text: '', title: '' };
    }
    if (mode === 'total') {
      const totalSec = Math.max(0, Math.floor(Number(state.totalTimeSavedSec) || 0));
      return {
        visible: true,
        text: \`Saved \${formatCompactDuration(totalSec)}\`,
        title: 'Lifetime time saved — Click to open analytics',
      };
    }
    const todayKey = getLocalDateKey();
    const byDay =
      state.savedTimeByDay && typeof state.savedTimeByDay === 'object' ? state.savedTimeByDay : {};
    const todaySec = Math.max(0, Math.floor(Number(byDay[todayKey]) || 0));
    return {
      visible: true,
      text: \`Saved \${formatCompactDuration(todaySec)} today\`,
      title: 'Daily time saved today — Click to open analytics',
    };
  }

  function formatSteppedLiveDvrSaved(rawSec) {
    const safeSec = Math.max(0, Number(rawSec) || 0);
    if (safeSec < 3) {
      return '';
    }
    if (safeSec < 5) {
      return '3s';
    }
    if (safeSec < 60) {
      return \`\${Math.floor(safeSec / 5) * 5}s\`;
    }
    const mins = Math.floor(safeSec / 60);
    if (mins < 60) {
      return \`\${mins}m\`;
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? \`\${hrs}h \${remMins}m\` : \`\${hrs}h\`;
  }

  function formatExactMinutesSeconds(rawSec) {
    const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
    if (safeSec < 60) {
      return \`\${safeSec}s\`;
    }
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return remMins > 0 ? \`\${hrs}h \${remMins}m\` : \`\${hrs}h\`;
    }
    return secs > 0 ? \`\${mins}m \${String(secs).padStart(2, '0')}s\` : \`\${mins}m\`;
  }

  function formatRemainingReadout(rawRemainingSec, speed) {
    if (typeof rawRemainingSec !== 'number' || !Number.isFinite(rawRemainingSec) || rawRemainingSec < 0) {
      return '';
    }
    const safeRate = Math.max(0.25, Number(speed) || 1.0);
    const totalSec = Math.max(0, Math.round(rawRemainingSec / safeRate));
    return \`\${formatCompactDuration(totalSec)} left\`;
  }

  function isWatchLocation() {
    return location.pathname.startsWith('/watch');
  }

  function maybeRedirectShortsInContent() {
    if (
      !state.settings ||
      state.settings.enabled === false ||
      state.settings.convertShortsToWatch === false
    ) {
      return false;
    }
    const m = location.pathname.match(/^\\/shorts\\/([A-Za-z0-9_-]{6,})/);
    if (!m || !m[1]) return false;
    try {
      const storageKey = 'cadence_shorts_origin_ids_v1';
      const existingRaw = sessionStorage.getItem(storageKey);
      const parsed = existingRaw ? JSON.parse(existingRaw) : [];
      const nextList = Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id) : [];
      if (!nextList.includes(m[1])) {
        nextList.push(m[1]);
      }
      sessionStorage.setItem(storageKey, JSON.stringify(nextList.slice(-120)));
    } catch (_) {}
    const params = new URLSearchParams(location.search);
    params.set('v', m[1]);
    params.delete('feature');
    location.replace('/watch?' + params.toString() + (location.hash || ''));
    return true;
  }

  function postToBridge(type, payload) {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    window.postMessage(
      {
        source: 'CADENCE_ISOLATED_CONTENT',
        type,
        payload,
      },
      '*'
    );
  }

  window.__CADENCE_CONTENT_PING__ = () => {
    if (!isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    if (maybeRedirectShortsInContent()) return;
    postToBridge('COMMAND', { action: 'FORCE_DETECT' });
  };

  function extractDomChannelFallback() {
    if (!isWatchLocation()) {
      return null;
    }
    const urlVideoId = new URLSearchParams(location.search).get('v') || '';
    const flexy = document.querySelector('ytd-watch-flexy');
    const flexyVideoId = flexy ? flexy.getAttribute('video-id') || '' : '';
    if (urlVideoId && flexyVideoId && flexyVideoId !== urlVideoId) {
      return null;
    }
    const videoId = urlVideoId || flexyVideoId;

    const ownerLink =
      document.querySelector('ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]') ||
      document.querySelector('ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]') ||
      document.querySelector('ytd-watch-metadata #owner ytd-channel-name a[href]');

    let channelName = '';
    let handle = '';
    let channelId = '';

    if (ownerLink) {
      const href = ownerLink.getAttribute('href') || '';
      const handleMatch = href.match(/\\/(@[^/?#]+)/);
      if (handleMatch) handle = handleMatch[1].toLowerCase();
      const chMatch = href.match(/\\/channel\\/(UC[^/?#]+)/);
      if (chMatch) channelId = chMatch[1];
      channelName = (ownerLink.textContent || '').trim();
    }

    if (!channelId && flexy) {
      const metaCh = flexy.querySelector('meta[itemprop="channelId"]');
      if (metaCh) channelId = metaCh.getAttribute('content') || '';
    }

    if (!channelName && flexy) {
      const authorMeta = flexy.querySelector('span[itemprop="author"] link[itemprop="name"]');
      if (authorMeta) channelName = authorMeta.getAttribute('content') || '';
    }

    if (!videoId || (!channelName && !handle && !channelId)) {
      return null;
    }

    return {
      videoId,
      channelId,
      channelName: channelName || handle,
      handle,
      isAd: false,
      hasPlaylist: new URLSearchParams(location.search).has('list'),
    };
  }

  function findMatchingRule(meta) {
    if (!meta) return null;
    const chId = meta.channelId || '';
    const handle = normalizeText(meta.handle);
    const name = normalizeText(meta.channelName);

    return (
      state.rules.find((r) => chId && r.channelId && r.channelId === chId) ||
      state.rules.find((r) => handle && normalizeText(r.handle) === handle) ||
      state.rules.find((r) => name && normalizeText(r.channelName) === name) ||
      null
    );
  }

  function resolveSpeedForRule(rule) {
    if (!rule) return Number(state.settings.defaultSpeed) || 1.0;
    if (rule.presetId === 'custom') return Number(rule.customSpeed) || 1.0;
    const preset = state.presets.find((p) => p.id === rule.presetId);
    return preset ? Number(preset.speed) : Number(rule.customSpeed) || 1.0;
  }

  function getBaselineSpeedForChannel(meta) {
    if (!state.settings.enabled || !state.settings.perChannelSpeedEnabled) {
      return 1.0;
    }
    const rule = findMatchingRule(meta);
    return resolveSpeedForRule(rule);
  }

  function hasActiveSessionOverride(videoId) {
    return Boolean(
      videoId &&
        sessionOverride.videoId === videoId &&
        typeof sessionOverride.speed === 'number'
    );
  }

  function getWatchPlayerElement() {
    return (
      document.querySelector('ytd-watch-flexy #movie_player') ||
      document.querySelector('#ytd-player #movie_player') ||
      document.getElementById('movie_player')
    );
  }

  function isCurrentAdActive() {
    if (!isWatchLocation()) return false;
    if (remainingState.isAd || (currentChannel && currentChannel.isAd)) return true;
    const player = getWatchPlayerElement();
    return Boolean(
      player &&
        player.classList &&
        (player.classList.contains('ad-showing') ||
          player.classList.contains('ad-interrupting'))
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
      return 1.0;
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
    if (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) {
      return false;
    }
    if (
      !player.classList.contains('ytp-live') &&
      !player.classList.contains('ytp-live-mode') &&
      !player.querySelector('.ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live')
    ) {
      return false;
    }
    const video =
      player.querySelector('video.html5-main-video') ||
      document.querySelector('ytd-watch-flexy video.html5-main-video');
    if (video && video.paused) return false;

    const curTimeEl = player.querySelector('.ytp-time-display .ytp-time-current');
    if (curTimeEl) {
      const rawTxt = (curTimeEl.textContent || '').trim();
      if (/^[-−]\\s*\\d+:\\d{2}/.test(rawTxt)) {
        return false;
      }
    }
    const badge = player.querySelector('.ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge');
    if (badge instanceof HTMLElement && !badge.hasAttribute('hidden') && badge.offsetParent !== null) {
      return Boolean(
        badge.classList.contains('ytp-live-badge-is-livehead') ||
          badge.classList.contains('ytp-livehead') ||
          badge.disabled === true ||
          badge.hasAttribute('disabled') ||
          badge.getAttribute('aria-disabled') === 'true'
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
    if (
      player.classList &&
      (player.classList.contains('ytp-live') || player.classList.contains('ytp-live-mode'))
    ) {
      return true;
    }
    const liveTime = player.querySelector(
      '.ytp-chrome-bottom .ytp-time-display.ytp-live, .ytp-time-display.ytp-live'
    );
    if (liveTime) return true;
    const liveBadge = player.querySelector('.ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge');
    if (
      liveBadge instanceof HTMLElement &&
      !liveBadge.hasAttribute('hidden') &&
      liveBadge.offsetParent !== null
    ) {
      return true;
    }
    const video = player.querySelector('video.html5-main-video');
    if (video && video.duration === Infinity) return true;
    return false;
  }

  function getConfiguredSpeedForChannel(meta) {
    if (!state.settings.enabled) return 1.0;
    clearSessionOverrideIfMatchesBaseline(meta);
    if (meta && hasActiveSessionOverride(meta.videoId)) {
      return sessionOverride.speed;
    }
    return getActiveBaselineSpeedForChannel(meta);
  }

  function getEffectiveSpeedForChannel(meta) {
    if (!state.settings.enabled) return 1.0;
    clearSessionOverrideIfMatchesBaseline(meta);
    const hasSession = Boolean(meta && hasActiveSessionOverride(meta.videoId));
    const configured = hasSession ? sessionOverride.speed : getActiveBaselineSpeedForChannel(meta);
    if (isLiveAtHeadForChannel(meta) && configured > 1.01) {
      return 1.0;
    }
    if (
      remainingState.isLive &&
      remainingState.isDvrSupported === false &&
      configured < 0.99 &&
      meta &&
      nonDvrClampedVideoId === meta.videoId &&
      !hasSession
    ) {
      return 1.0;
    }
    return configured;
  }

  function computeDurationSlotModel() {
    if (!currentChannel || isCurrentAdActive() || remainingState.hidden) {
      return { visible: false, mode: 'hidden', text: '', title: '', clickable: false };
    }
    if (
      remainingState.videoId &&
      currentChannel.videoId &&
      remainingState.videoId !== currentChannel.videoId
    ) {
      return { visible: false, mode: 'hidden', text: '', title: '', clickable: false };
    }

    if (remainingState.isLive) {
      const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
      const liveRate = state.settings.enabled
        ? effectiveSpeed
        : typeof remainingState.playbackRate === 'number' && remainingState.playbackRate > 0
          ? remainingState.playbackRate
          : 1.0;

      if (remainingState.isDvrSupported === false && liveRate < 0.99) {
        return {
          visible: true,
          mode: 'live-nodvr-slow',
          text: 'Rewind unavailable on this live stream',
          title:
            'Rewind disabled by stream — slowed playback resets to 1.0× on catch-up (click to sync now)',
          clickable: true,
        };
      }

      if (remainingState.isAtLiveHead) {
        return {
          visible: true,
          mode: 'live-head',
          text: 'Live',
          title: remainingState.isDvrSupported === false
            ? 'Live stream — rewind disabled by creator'
            : 'Live stream — synced at live edge',
          clickable: false,
        };
      }

      const lagSec = Math.max(1, Number(remainingState.dvrLagSec) || 0);
      const lagLabel = formatCompactDuration(lagSec);

      if (!remainingState.isPaused && liveRate > 1.02) {
        const catchUpSec = Math.max(1, Math.round(lagSec / (liveRate - 1.0)));
        const catchUpLabel = formatCompactDuration(catchUpSec);
        return {
          visible: true,
          mode: 'live-catchup',
          text: \`−\${lagLabel} · Live in \${catchUpLabel}\`,
          title: \`Catching up at \${formatDisplaySpeed(liveRate)}× — Click to jump to live edge\`,
          clickable: true,
        };
      }

      return {
        visible: true,
        mode: 'live-behind',
        text: \`\${lagLabel} behind Live\`,
        title: 'Behind live — speed up (> 1.0×) to catch up, or click to jump to live edge',
        clickable: true,
      };
    }

    if (typeof remainingState.rawRemainingSec !== 'number') {
      return { visible: false, mode: 'hidden', text: '', title: '', clickable: false };
    }

    const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
    const vodText = formatRemainingReadout(remainingState.rawRemainingSec, effectiveSpeed);
    if (!vodText) {
      return { visible: false, mode: 'hidden', text: '', title: '', clickable: false };
    }

    return {
      visible: true,
      mode: 'vod',
      text: vodText,
      title: 'Estimated time remaining at active speed',
      clickable: false,
    };
  }

  function computeSavedTimeModel() {
    if (!currentChannel || isCurrentAdActive() || remainingState.hidden) {
      return { visible: false, tone: 'neutral', text: '', title: '' };
    }
    if (
      remainingState.videoId &&
      currentChannel.videoId &&
      remainingState.videoId !== currentChannel.videoId
    ) {
      return { visible: false, tone: 'neutral', text: '', title: '' };
    }

    if (remainingState.isLive || isAnyLiveStreamActive()) {
      if (remainingState.isDvrSupported === false) {
        return { visible: false, tone: 'neutral', text: '', title: '' };
      }
      if (
        remainingState.savedTimeModel &&
        remainingState.savedTimeModel.visible !== undefined
      ) {
        return remainingState.savedTimeModel;
      }
      const banked = Math.max(0, Number(remainingState.bankedSavedSec) || 0);
      const durLabel = formatSteppedLiveDvrSaved(banked);
      if (!durLabel) {
        return { visible: false, tone: 'neutral', text: '', title: '' };
      }
      return {
        visible: true,
        tone: 'saved',
        text: \`Saved \${durLabel} (DVR)\`,
        title: 'Time saved catching up in Live DVR',
      };
    }

    const effectiveSpeed = Math.max(0.25, getEffectiveSpeedForChannel(currentChannel) || 1.0);

    // If bridge passed precomputed savedTimeModel and rate matches current effective speed, use it directly
    if (
      remainingState.savedTimeModel &&
      remainingState.savedTimeModel.visible !== undefined &&
      (remainingState.playbackRate === null || Math.abs(remainingState.playbackRate - effectiveSpeed) < 0.02)
    ) {
      return remainingState.savedTimeModel;
    }

    const durationSec =
      typeof remainingState.rawDurationSec === 'number' &&
      Number.isFinite(remainingState.rawDurationSec) &&
      remainingState.rawDurationSec > 0
        ? remainingState.rawDurationSec
        : null;

    if (durationSec === null || durationSec < 5) {
      return remainingState.savedTimeModel || { visible: false, tone: 'neutral', text: '', title: '' };
    }

    if (effectiveSpeed < 0.99) {
      const realTotalSec = Math.round(durationSec / effectiveSpeed);
      const diffSec = realTotalSec - durationSec;
      return {
        visible: true,
        tone: 'slower',
        text: \`+\${formatExactMinutesSeconds(diffSec)}\`,
        title: \`Adds \${formatExactMinutesSeconds(diffSec)} to total duration at \${formatDisplaySpeed(effectiveSpeed)}×\`,
      };
    }

    const banked = Math.max(0, Number(remainingState.bankedSavedSec) || 0);
    const rawRem =
      typeof remainingState.rawRemainingSec === 'number' &&
      Number.isFinite(remainingState.rawRemainingSec)
        ? remainingState.rawRemainingSec
        : durationSec;
    const remainingProjectedFloat =
      effectiveSpeed > 1.005 ? (rawRem * (effectiveSpeed - 1.0)) / effectiveSpeed : 0;
    const totalSaved = Math.round(banked + remainingProjectedFloat);

    if (totalSaved < 3) {
      return {
        visible: true,
        tone: 'neutral',
        text: '0s saved',
        title: 'Increase speed above 1.0× to save time',
      };
    }

    return {
      visible: true,
      tone: 'saved',
      text: \`Saves \${formatExactMinutesSeconds(totalSaved)}\`,
      title: 'Estimated wall-clock time saved on this video',
    };
  }

  function syncRow1BrandCollapse(bar) {
    if (!bar || bar.classList.contains('is-collapsed')) return;
    const rowTop = bar.querySelector('.cadence-row-top');
    const leftEl = bar.querySelector('.cadence-row-top-left');
    const brandBtn = bar.querySelector('.cadence-brand-btn');
    const collapseBtn = bar.querySelector('.cadence-collapse-btn');
    const sizerEl = bar.querySelector('.cadence-brand-sizer');
    if (!rowTop || !leftEl || !brandBtn) return;

    const availableWidth = rowTop.clientWidth;
    if (availableWidth <= 0) return;

    const leftWidth = Math.ceil(leftEl.getBoundingClientRect().width);
    const fullBrandWidth = Math.ceil(
      (sizerEl && sizerEl.getBoundingClientRect().width) || 206
    );
    const collapseWidth = collapseBtn
      ? Math.ceil(collapseBtn.getBoundingClientRect().width) + 6
      : 28;
    const shouldCollapse = leftWidth + fullBrandWidth + collapseWidth + 16 > availableWidth;
    brandBtn.classList.toggle('is-tagline-collapsed', shouldCollapse);
  }

  function syncCompactBarLayout(bar) {
    if (!bar || !bar.classList.contains('is-collapsed')) return;
    const compactRow = bar.querySelector('.cadence-row-compact');
    const compactLeft = bar.querySelector('.cadence-compact-left');
    const brandBtn = bar.querySelector('.cadence-brand-btn');
    const savedEl = bar.querySelector('.cadence-saved-time');
    const adNoteEl = bar.querySelector('.cadence-ad-paused-note');
    if (!compactRow || !brandBtn) return;

    const availableWidth = compactRow.clientWidth;
    if (availableWidth <= 0) return;

    const hasSavedVisible = Boolean(savedEl && savedEl.style.display !== 'none');
    let chosenTier = 4;

    const applyTierClasses = (tier) => {
      bar.classList.toggle('is-compact-saved-hidden', tier >= 1);
      bar.classList.toggle('is-compact-abbreviated', tier >= 2);
      brandBtn.classList.toggle('is-tagline-collapsed', tier >= 3);
      compactRow.classList.toggle('is-stop-compact', tier >= 4);
      bar.classList.toggle('is-compact-emblem-only', tier >= 4);
    };

    for (let tier = 0; tier <= 4; tier++) {
      if (tier === 1 && !hasSavedVisible) continue;
      applyTierClasses(tier);
      const leftOverflow = Boolean(
        compactLeft && compactLeft.scrollWidth > compactLeft.clientWidth + 1
      );
      const adNoteVisible = Boolean(adNoteEl && adNoteEl.style.display !== 'none');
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

  function syncRow3SavedReadoutCollapse(bar) {
    if (!bar || bar.classList.contains('is-collapsed')) return;
    const rowBot = bar.querySelector('.cadence-row-bot');
    const fineGroup = bar.querySelector('.cadence-fine-group');
    const ruleSlot = bar.querySelector('.cadence-rule-slot');
    const globalWrap = bar.querySelector('.cadence-bar-global-saved-wrap');
    const globalSizer = bar.querySelector('.cadence-global-saved-sizer');
    if (!rowBot || !fineGroup || !ruleSlot) return;

    const model = computeGlobalBarSavedModel();
    if (!model.visible || !globalWrap) {
      rowBot.classList.remove('is-global-saved-hidden');
      return;
    }

    const availableWidth = rowBot.clientWidth;
    if (availableWidth <= 0) return;

    const leftWidth = Math.ceil(fineGroup.getBoundingClientRect().width);
    const ruleWidth = Math.ceil(ruleSlot.getBoundingClientRect().width);
    const sizerWidth = Math.ceil(
      (globalSizer && globalSizer.getBoundingClientRect().width) || 110
    );
    const shouldHide = leftWidth + ruleWidth + sizerWidth + 24 > availableWidth;
    rowBot.classList.toggle('is-global-saved-hidden', shouldHide);
  }

  function syncRow2StopCollapse(bar) {
    if (!bar || bar.classList.contains('is-collapsed')) return;
    const rowMid = bar.querySelector('.cadence-row-mid');
    const btnsEl = bar.querySelector('.cadence-bar-buttons');
    const seekGroup = bar.querySelector('.cadence-seek-group');
    const stopSizer = bar.querySelector('.cadence-manual-stop-sizer');
    if (!rowMid || !btnsEl || !seekGroup) return;

    const availableWidth = rowMid.clientWidth;
    if (availableWidth <= 0) return;

    const btnsWidth = Math.ceil(btnsEl.getBoundingClientRect().width);
    const isCurrentlyCompact = rowMid.classList.contains('is-stop-compact');
    const curSeekWidth = Math.ceil(seekGroup.getBoundingClientRect().width);
    const extraLabelWidth = Math.ceil(
      (stopSizer && stopSizer.getBoundingClientRect().width) || 30
    );
    const fullSeekWidth = isCurrentlyCompact ? curSeekWidth + extraLabelWidth : curSeekWidth;
    const shouldCompact = btnsWidth + fullSeekWidth + 10 > availableWidth;
    rowMid.classList.toggle('is-stop-compact', shouldCompact);
  }

  function ensureBarResizeObserver(bar) {
    disconnectBarResizeObserver();
    if (!bar || typeof ResizeObserver === 'undefined') return;
    const isCollapsed = bar.classList.contains('is-collapsed');
    barResizeObserver = new ResizeObserver(() => {
      if (barResizeRafId !== null || isDestroyed) return;
      barResizeRafId = requestAnimationFrame(() => {
        barResizeRafId = null;
        if (isDestroyed || !bar.isConnected) return;
        resizeCoalescedFrames += 1;
        if (bar.classList.contains('is-collapsed')) {
          syncCompactBarLayout(bar);
          return;
        }
        syncRow1BrandCollapse(bar);
        syncRow2StopCollapse(bar);
        syncRow3SavedReadoutCollapse(bar);
      });
    });
    barResizeObserver.observe(bar);
    if (isCollapsed) {
      const compactRow = bar.querySelector('.cadence-row-compact');
      const compactLeft = bar.querySelector('.cadence-compact-left');
      const compactControls = bar.querySelector('.cadence-compact-controls');
      if (compactRow) barResizeObserver.observe(compactRow);
      if (compactLeft) barResizeObserver.observe(compactLeft);
      if (compactControls) barResizeObserver.observe(compactControls);
      return;
    }
    const rowTop = bar.querySelector('.cadence-row-top');
    const leftEl = bar.querySelector('.cadence-row-top-left');
    const rowMid = bar.querySelector('.cadence-row-mid');
    const btnsEl = bar.querySelector('.cadence-bar-buttons');
    const seekGroup = bar.querySelector('.cadence-seek-group');
    const rowBot = bar.querySelector('.cadence-row-bot');
    const fineGroup = bar.querySelector('.cadence-fine-group');
    const ruleSlot = bar.querySelector('.cadence-rule-slot');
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
    const wrapEl = bar.querySelector('.cadence-remaining-wrap');
    const slotBtn = bar.querySelector('.cadence-remaining-slot');
    const dotEl = bar.querySelector('.cadence-live-dot');
    const warnIconEl = bar.querySelector('.cadence-remaining-warn-icon');
    const sizerEl = bar.querySelector('.cadence-remaining-sizer');
    const timeEl = bar.querySelector('.cadence-remaining-time');
    if (!wrapEl || !slotBtn || !dotEl || !timeEl) return;

    if (!model.visible || !model.text) {
      if (wrapEl.style.display !== 'none') {
        wrapEl.style.display = 'none';
      }
      return;
    }

    if (wrapEl.style.display !== 'inline-flex') {
      wrapEl.style.display = 'inline-flex';
    }
    const nextSizer =
      model.mode === 'live-nodvr-slow' ? model.text : buildDurationSizerText(model.text);
    if (sizerEl && sizerEl.textContent !== nextSizer) {
      sizerEl.textContent = nextSizer;
    }
    if (timeEl.textContent !== model.text) {
      timeEl.textContent = model.text;
    }
    const prevSlotMode = slotBtn.getAttribute('data-slot-mode') || '';
    slotBtn.setAttribute('data-slot-mode', model.mode || '');
    const nextTitle = model.title || '';
    if (slotBtn.title !== nextTitle) {
      const isHoveredSameMode =
        prevSlotMode === model.mode &&
        typeof slotBtn.matches === 'function' &&
        slotBtn.matches(':hover');
      if (isHoveredSameMode) {
        slotBtn.setAttribute('data-pending-title', nextTitle);
      } else {
        slotBtn.removeAttribute('data-pending-title');
        slotBtn.title = nextTitle;
      }
    } else {
      slotBtn.removeAttribute('data-pending-title');
    }
    const shouldDisable = !model.clickable;
    if (slotBtn.disabled !== shouldDisable) {
      slotBtn.disabled = shouldDisable;
    }
    slotBtn.classList.toggle('is-clickable', Boolean(model.clickable));
    slotBtn.classList.toggle('is-live-head', model.mode === 'live-head');
    slotBtn.classList.toggle('is-nodvr-warning', model.mode === 'live-nodvr-slow');

    if (warnIconEl) {
      const wantWarnIcon = model.mode === 'live-nodvr-slow';
      const expectedDisplay = wantWarnIcon ? 'inline-flex' : 'none';
      if (warnIconEl.style.display !== expectedDisplay) {
        warnIconEl.style.display = expectedDisplay;
      }
    }

    if (model.mode === 'live-head') {
      if (dotEl.style.display !== 'inline-block') dotEl.style.display = 'inline-block';
      if (dotEl.className !== 'cadence-live-dot is-head') {
        dotEl.className = 'cadence-live-dot is-head';
      }
    } else if (model.mode === 'live-catchup' || model.mode === 'live-behind') {
      if (dotEl.style.display !== 'inline-block') dotEl.style.display = 'inline-block';
      if (dotEl.className !== 'cadence-live-dot is-behind') {
        dotEl.className = 'cadence-live-dot is-behind';
      }
    } else {
      if (dotEl.style.display !== 'none') dotEl.style.display = 'none';
      if (dotEl.className !== 'cadence-live-dot') {
        dotEl.className = 'cadence-live-dot';
      }
    }
  }

  function applySavedTimeModelToBar(bar, savedModel) {
    if (!bar) return;
    const savedEl = bar.querySelector('.cadence-saved-time');
    const compactSavedWrap = bar.querySelector('.cadence-compact-saved-wrap');
    const row3SavedWrap = bar.querySelector('.cadence-row3-saved-wrap');
    if (!savedEl) return;

    if (!savedModel || !savedModel.visible || !savedModel.text) {
      if (savedEl.style.display !== 'none') {
        savedEl.style.display = 'none';
      }
      if (compactSavedWrap && compactSavedWrap.style.display !== 'none') {
        compactSavedWrap.style.display = 'none';
      }
      if (row3SavedWrap && row3SavedWrap.style.display !== 'none') {
        row3SavedWrap.style.display = 'none';
      }
      return;
    }

    if (compactSavedWrap && compactSavedWrap.style.display !== 'inline-flex') {
      compactSavedWrap.style.display = 'inline-flex';
    }
    if (row3SavedWrap && row3SavedWrap.style.display !== 'inline-flex') {
      row3SavedWrap.style.display = 'inline-flex';
    }
    if (savedEl.style.display !== 'inline-block') {
      savedEl.style.display = 'inline-block';
    }
    if (savedEl.textContent !== savedModel.text) {
      savedEl.textContent = savedModel.text;
    }
    const nextTitle = savedModel.title || '';
    if (savedEl.title !== nextTitle) {
      savedEl.title = nextTitle;
    }
    savedEl.classList.toggle('is-saved', savedModel.tone === 'saved');
    savedEl.classList.toggle('is-slower', savedModel.tone === 'slower');
  }

  function applyGlobalSavedTimeToBar(bar) {
    if (!bar) return;
    const globalWrap = bar.querySelector('.cadence-bar-global-saved-wrap');
    const globalEl = bar.querySelector('.cadence-bar-global-saved');
    const globalSizer = bar.querySelector('.cadence-global-saved-sizer');
    if (!globalWrap || !globalEl) return;

    const model = computeGlobalBarSavedModel();
    if (!model.visible || !model.text) {
      if (globalWrap.style.display !== 'none') {
        globalWrap.style.display = 'none';
      }
      syncRow3SavedReadoutCollapse(bar);
      return;
    }

    if (globalWrap.style.display !== 'inline-flex') {
      globalWrap.style.display = 'inline-flex';
    }
    if (globalEl.textContent !== model.text) {
      globalEl.textContent = model.text;
    }
    if (globalSizer && globalSizer.textContent !== model.text) {
      globalSizer.textContent = model.text;
    }
    if (globalEl.title !== (model.title || '')) {
      globalEl.title = model.title || '';
    }
    syncRow3SavedReadoutCollapse(bar);
  }

  function computeBarUiModeSignature() {
    if (!currentChannel) return 'none';
    const adActive = isCurrentAdActive();
    const liveStreamActive = !adActive && (remainingState.isLive || isAnyLiveStreamActive());
    const liveAtHead = !adActive && isLiveAtHeadForChannel(currentChannel);
    const dvrUnsupported =
      !adActive && Boolean(remainingState.isLive && remainingState.isDvrSupported === false);
    const isSessionActive = hasActiveSessionOverride(currentChannel.videoId);
    const matchedRule = findMatchingRule(currentChannel);
    const effectiveSpeed = getEffectiveSpeedForChannel(currentChannel);
    const displayedBarRate = adActive ? 1.0 : effectiveSpeed;
    const durMode = adActive ? 'ad' : computeDurationSlotModel().mode;
    return [
      state.settings && state.settings.watchBarCollapsed ? 'collapsed' : 'expanded',
      adActive ? 'ad' : liveStreamActive ? (liveAtHead ? 'live-head' : 'live-dvr') : 'vod',
      dvrUnsupported ? 'nodvr' : 'dvr',
      durMode,
      formatCompactSpeed(displayedBarRate),
      liveStreamActive ? 'streaming' : isSessionActive ? 'session' : matchedRule ? 'rule' : 'default',
    ].join('|');
  }

  function updateRemainingReadoutInPlace() {
    const bar = document.getElementById('cadence-watch-bar');
    if (!bar) {
      if (
        isWatchLocation() &&
        state.settings.enabled &&
        state.settings.showInPageControlBar &&
        currentChannel
      ) {
        renderInPageBar();
      }
      return;
    }
    if (bar.getAttribute('data-bar-ui-mode') !== computeBarUiModeSignature()) {
      renderInPageBar();
      return;
    }
    applyDurationModelToBar(bar, computeDurationSlotModel());
    applySavedTimeModelToBar(bar, computeSavedTimeModel());
    applyGlobalSavedTimeToBar(bar);
    if (bar.classList.contains('is-collapsed')) {
      syncCompactBarLayout(bar);
    } else {
      syncRow1BrandCollapse(bar);
    }
    syncManualStopButtonInPlace();
  }

  function isManualResumeReady() {
    return Boolean(
      activeStoppedBannerReason === 'manual' &&
        remainingState &&
        remainingState.isPaused &&
        !isCurrentAdActive()
    );
  }

  function isAutoStoppedDisabled() {
    if (isCurrentAdActive()) return false;
    if (activeStoppedBannerReason === 'manual') return false;
    if (activeStoppedBannerReason === 'auto') return true;
    return Boolean(
      state.settings &&
        state.settings.enabled &&
        state.settings.stopAfterVideoEnds &&
        remainingState &&
        !remainingState.isLive &&
        remainingState.isPaused &&
        typeof remainingState.rawRemainingSec === 'number' &&
        remainingState.rawRemainingSec <= 1.0 &&
        typeof remainingState.rawDurationSec === 'number' &&
        remainingState.rawDurationSec > 1.5
    );
  }

  function syncManualStopButtonInPlace() {
    const bar = document.getElementById('cadence-watch-bar');
    if (!bar) return;
    const btn = bar.querySelector('.cadence-manual-stop-btn');
    if (!btn) return;
    const adActive = isCurrentAdActive();
    const autoStopped = !adActive && isAutoStoppedDisabled();
    const resumeMode = !adActive && !autoStopped && isManualResumeReady();
    const targetMode = adActive ? 'ad' : autoStopped ? 'auto-stopped' : resumeMode ? 'play' : 'stop';
    if (btn.getAttribute('data-stop-mode') === targetMode) {
      btn.disabled = autoStopped;
      return;
    }
    btn.setAttribute('data-stop-mode', targetMode);
    btn.disabled = autoStopped;
    if (adActive) {
      btn.setAttribute('aria-disabled', 'true');
    } else {
      btn.removeAttribute('aria-disabled');
    }
    btn.classList.toggle('is-ad-blocked', adActive);
    btn.classList.toggle('is-resume-play', resumeMode);
    const stopIconEl = btn.querySelector('.cadence-stop-icon-stop');
    const playIconEl = btn.querySelector('.cadence-stop-icon-play');
    const labelEl = btn.querySelector('.cadence-manual-stop-label');
    if (stopIconEl && playIconEl && labelEl) {
      stopIconEl.style.display = resumeMode ? 'none' : 'inline-flex';
      playIconEl.style.display = resumeMode ? 'inline-flex' : 'none';
      const nextLabel = resumeMode ? 'Play' : 'Stop';
      if (labelEl.textContent !== nextLabel) labelEl.textContent = nextLabel;
    } else {
      btn.innerHTML = \`<span class="cadence-stop-icon-stop" aria-hidden="true" style="display:\${resumeMode ? 'none' : 'inline-flex'};">\${STOP_ICON_SVG}</span><span class="cadence-stop-icon-play" aria-hidden="true" style="display:\${resumeMode ? 'inline-flex' : 'none'};">\${PLAY_RESUME_ICON_SVG}</span><span class="cadence-manual-stop-label">\${resumeMode ? 'Play' : 'Stop'}</span>\`;
    }
    const nextTitle = adActive
      ? 'Stop locked during ad'
      : autoStopped
        ? 'Playback already stopped at video end (Autoplay prevented)'
        : resumeMode
          ? 'Resume playback from stopped position (Cadence Play)'
          : 'Stop playback now & suppress autoplay (Cadence Manual Stop)';
    if (btn.title !== nextTitle) btn.title = nextTitle;
    const nextAriaLabel = resumeMode ? 'Resume playback' : 'Manual Stop';
    if (btn.getAttribute('aria-label') !== nextAriaLabel) {
      btn.setAttribute('aria-label', nextAriaLabel);
    }
    if (bar.classList.contains('is-collapsed')) {
      syncCompactBarLayout(bar);
    } else {
      syncRow2StopCollapse(bar);
    }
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
    postToBridge('CONFIG_UPDATE', {
      enabled: state.settings.enabled,
      perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
      convertShortsToWatch: state.settings.convertShortsToWatch !== false,
      disableVideoPreviews: state.settings.disableVideoPreviews !== false,
      showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
      showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
      defaultTheaterMode:
        state.settings.defaultTheaterMode === 'shorts' ||
        state.settings.defaultTheaterMode === 'always'
          ? state.settings.defaultTheaterMode
          : 'off',
      hasSessionOverride: hasSession,
      stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
      defaultSpeed: Number(state.settings.defaultSpeed) || 1.0,
      targetSpeed: activeSpeed,
      debugHudEnabled: Boolean(debugHudEnabled),
    });
    safeSendMessage({
      type: 'CADENCE_UPDATE_BADGE',
      enabled:
        showOnBadge &&
        isWatchLocation() &&
        Boolean(
          state.settings.enabled && (state.settings.perChannelSpeedEnabled || hasSession)
        ),
      speed: showOnBadge && isWatchLocation() ? activeSpeed : null,
    });
  }

  function positionBarToast() {
    const toastEl = document.getElementById('cadence-bar-toast');
    const bar = document.getElementById('cadence-watch-bar');
    if (!toastEl || !bar || !isWatchLocation()) {
      if (toastEl) toastEl.classList.remove('cadence-visible');
      return false;
    }
    const barRect = bar.getBoundingClientRect();
    if (barRect.width === 0 && barRect.height === 0) {
      toastEl.classList.remove('cadence-visible');
      return false;
    }
    const anchorRect = barRect;
    const toastWidth = toastEl.offsetWidth || 214;
    const toastHeight = toastEl.offsetHeight || 28;
    const viewportW = window.innerWidth || document.documentElement.clientWidth || 1024;
    const viewportH = window.innerHeight || document.documentElement.clientHeight || 768;

    if (barRect.bottom < 48 || barRect.top > viewportH - 12) {
      toastEl.classList.remove('cadence-visible');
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

    toastEl.style.left = \`\${clampedLeft}px\`;
    toastEl.style.top = \`\${targetTop}px\`;
    return true;
  }

  function showBarToast(label, durationMs = 2400, reason = 'live') {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    if (!state.settings.enabled || !state.settings.showInPageControlBar) return;
    if (!document.body) return;

    let toastEl = document.getElementById('cadence-bar-toast');
    if (toastEl && toastEl.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN) {
      toastEl.remove();
      toastEl = null;
    }
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'cadence-bar-toast';
      toastEl.className = 'cadence-bar-toast';
      toastEl.setAttribute('data-cadence-instance', INSTANCE_TOKEN);
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }

    toastEl.innerHTML = \`\${WARNING_ICON_SVG}<span class="cadence-bar-toast-text"></span>\`;
    const textSpan = toastEl.querySelector('.cadence-bar-toast-text');
    if (textSpan) textSpan.textContent = label;

    barToastVisible = true;
    barToastReason = reason;
    const positioned = positionBarToast();
    if (positioned) {
      toastEl.classList.add('cadence-visible');
    }

    clearTimeout(barToastTimeout);
    barToastTimeout = setTimeout(() => {
      barToastVisible = false;
      barToastReason = null;
      toastEl.classList.remove('cadence-visible');
    }, durationMs);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (barToastVisible) {
        const ok = positionBarToast();
        const toastEl = document.getElementById('cadence-bar-toast');
        if (ok && toastEl) toastEl.classList.add('cadence-visible');
      }
    },
    { capture: true, passive: true, signal: lifecycleSignal }
  );

  window.addEventListener(
    'resize',
    () => {
      if (barToastVisible) {
        positionBarToast();
      }
      const bar = document.getElementById('cadence-watch-bar');
      if (bar) {
        if (bar.classList.contains('is-collapsed')) {
          syncCompactBarLayout(bar);
        } else {
          syncRow1BrandCollapse(bar);
          syncRow2StopCollapse(bar);
          syncRow3SavedReadoutCollapse(bar);
        }
      }
    },
    { passive: true, signal: lifecycleSignal }
  );

  function showPlayerToast(label, forceShow = false, isWarning = false) {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    if (!state.settings.enabled || (!forceShow && !state.settings.showSpeedToast)) return;
    const player = getWatchPlayerElement();
    if (!player) return;

    let toast = player.querySelector('.cadence-player-toast');
    if (toast && toast.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN) {
      toast.remove();
      toast = null;
    }
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'cadence-player-toast';
      toast.setAttribute('data-cadence-instance', INSTANCE_TOKEN);
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      player.appendChild(toast);
    }
    toast.classList.toggle('is-warning', Boolean(isWarning));
    if (isWarning) {
      toast.innerHTML = \`\${WARNING_ICON_SVG}<span></span>\`;
      const span = toast.querySelector('span');
      if (span) span.textContent = label;
    } else {
      toast.textContent = label;
    }
    toast.classList.add('cadence-visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(
      () => {
        toast.classList.remove('cadence-visible');
      },
      isWarning ? 2400 : 1800
    );
  }

  function updateStoppedBannerLayout(banner) {
    if (!banner || !banner.isConnected) return;
    if (banner.clientWidth <= 0) return;

    const textEl = banner.querySelector('.cadence-stopped-text');
    const copyEl = banner.querySelector('.cadence-stopped-copy');
    const actionsEl = banner.querySelector('.cadence-stopped-actions');
    const wlBtn = banner.querySelector('.cadence-wl-btn');
    const hasWlBtn = Boolean(wlBtn && !wlBtn.hidden);
    const hasSavedText = Boolean(banner.getAttribute('data-has-saved-time') === '1');
    const MAX_TIER = 5;

    for (let tier = 0; tier <= MAX_TIER; tier++) {
      if (tier === 1 && !hasSavedText) continue;
      if ((tier === 3 || tier === 5) && !hasWlBtn) continue;

      banner.setAttribute('data-banner-tier', String(tier));

      const textClipped =
        textEl &&
        getComputedStyle(textEl).display !== 'none' &&
        ((copyEl && copyEl.scrollWidth > copyEl.clientWidth + 1) ||
          textEl.scrollWidth > textEl.clientWidth + 1);
      const actionsOverflow =
        banner.scrollWidth > banner.clientWidth + 1 ||
        (actionsEl && actionsEl.scrollWidth > actionsEl.clientWidth + 1);

      if (!textClipped && !actionsOverflow) {
        return;
      }
    }

    banner.setAttribute('data-banner-tier', hasWlBtn ? '5' : '4');
  }

  function ensureStoppedBannerResizeObserver(banner) {
    disconnectStoppedBannerResizeObserver();
    if (!banner || typeof ResizeObserver === 'undefined') return;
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
    const wlBtn = banner.querySelector('.cadence-wl-btn');
    if (!wlBtn) return;

    const featureEnabled = !state.settings || state.settings.showWatchLaterRemoveAction !== false;
    const status = featureEnabled ? watchLaterState.status : 'idle';
    if (wlBtn.getAttribute('data-wl-status') === status) {
      return;
    }
    wlBtn.setAttribute('data-wl-status', status);

    wlBtn.classList.remove('is-removing', 'is-removed', 'is-error');
    if (status === 'idle') {
      wlBtn.hidden = true;
      wlBtn.disabled = false;
      updateStoppedBannerLayout(banner);
      return;
    }

    wlBtn.hidden = false;
    const removeIconEl = wlBtn.querySelector('.cadence-wl-icon-remove');
    const checkIconEl = wlBtn.querySelector('.cadence-wl-icon-check');
    const fullLabelEl = wlBtn.querySelector('.cadence-wl-label-full');
    const shortLabelEl = wlBtn.querySelector('.cadence-wl-label-short');

    let isRemoved = false;
    let isDisabled = false;
    let fullText = 'Remove from Watch Later';
    let shortText = 'Remove Watch Later';
    let nextTitle = 'Remove video from Watch Later';
    let nextAriaLabel = 'Remove video from Watch Later';

    if (status === 'removing') {
      isDisabled = true;
      wlBtn.classList.add('is-removing');
      fullText = 'Removing…';
      shortText = 'Removing…';
      nextTitle = 'Removing from Watch Later…';
      nextAriaLabel = 'Removing from Watch Later';
    } else if (status === 'removed') {
      isDisabled = true;
      isRemoved = true;
      wlBtn.classList.add('is-removed');
      fullText = 'Removed from Watch Later';
      shortText = 'Removed';
      nextTitle = 'Removed from Watch Later';
      nextAriaLabel = 'Removed from Watch Later';
    } else if (status === 'error') {
      wlBtn.classList.add('is-error');
      fullText = 'Retry Remove';
      shortText = 'Retry';
      nextTitle = 'Removal failed — Click to retry';
      nextAriaLabel = 'Removal failed — Click to retry';
    }

    wlBtn.disabled = isDisabled;
    if (removeIconEl && checkIconEl && fullLabelEl && shortLabelEl) {
      removeIconEl.style.display = isRemoved ? 'none' : 'inline-flex';
      checkIconEl.style.display = isRemoved ? 'inline-flex' : 'none';
      if (fullLabelEl.textContent !== fullText) fullLabelEl.textContent = fullText;
      if (shortLabelEl.textContent !== shortText) shortLabelEl.textContent = shortText;
    } else {
      wlBtn.innerHTML = \`<span class="cadence-wl-icon-remove" aria-hidden="true" style="display:\${isRemoved ? 'none' : 'inline-flex'};">\${WL_REMOVE_ICON_SVG}</span><span class="cadence-wl-icon-check" aria-hidden="true" style="display:\${isRemoved ? 'inline-flex' : 'none'};">\${CHECK_ICON_SVG}</span><span class="cadence-btn-label cadence-wl-label-full">\${fullText}</span><span class="cadence-btn-label cadence-wl-label-short">\${shortText}</span>\`;
    }
    if (wlBtn.title !== nextTitle) wlBtn.title = nextTitle;
    if (wlBtn.getAttribute('aria-label') !== nextAriaLabel) {
      wlBtn.setAttribute('aria-label', nextAriaLabel);
    }
    updateStoppedBannerLayout(banner);
  }

  function cancelBannerCopyFade(bannerEl = null) {
    bannerCopyFadeToken += 1;
    if (bannerCopyFadeTimer !== null) {
      clearTimeout(bannerCopyFadeTimer);
      bannerCopyFadeTimer = null;
    }
    const targetBanner = bannerEl || document.querySelector('.cadence-stopped-banner');
    const copyEl = targetBanner && targetBanner.querySelector('.cadence-stopped-copy');
    if (copyEl) {
      copyEl.classList.remove('is-fading');
    }
  }

  function showStoppedBanner(hasPlaylist, videoId = null, stopReason = 'auto') {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    const player = getWatchPlayerElement();
    if (!player) return;
    const prevReason = activeStoppedBannerReason;
    const resolvedReason =
      stopReason === 'manual' ? 'manual' : stopReason === 'endcards' ? 'endcards' : 'auto';
    activeStoppedBannerReason = resolvedReason;
    const resolvedVideoId = videoId || (currentChannel && currentChannel.videoId) || stoppedBannerVideoId || null;
    if (resolvedVideoId) {
      stoppedBannerVideoId = resolvedVideoId;
      if (watchLaterState.videoId !== resolvedVideoId) {
        watchLaterState = { videoId: resolvedVideoId, status: 'idle' };
      }
    }

    let banner = document.querySelector('.cadence-stopped-banner');
    if (banner && banner.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN) {
      banner.remove();
      banner = null;
    }
    const wasVisible = Boolean(banner && banner.classList.contains('cadence-visible'));
    let justBuiltBanner = false;
    if (!banner) {
      justBuiltBanner = true;
      domStats.bannerBuilt += 1;
      banner = document.createElement('div');
      banner.className = 'cadence-stopped-banner';
      banner.setAttribute('data-cadence-instance', INSTANCE_TOKEN);
      banner.setAttribute('data-banner-tier', '0');
      banner.innerHTML = \`
        <span class="cadence-stopped-text">
          <span class="cadence-stopped-emblem" aria-hidden="true">\${CADENCE_EMBLEM_SVG}</span>
          <span class="cadence-stopped-copy">
            <span class="cadence-stopped-primary">Autoplay prevented</span><span class="cadence-stopped-saved-wrap" hidden><span aria-hidden="true"> · </span><strong class="cadence-stopped-saved"></strong></span>
          </span>
        </span>
        <div class="cadence-stopped-actions">
          <button type="button" class="cadence-btn cadence-replay-btn" title="Replay video" aria-label="Replay video">\${REPLAY_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">Replay</span></button>
          <button type="button" class="cadence-btn cadence-play-next-btn" title="Play next video" aria-label="Play next video">\${NEXT_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">Play Next</span></button>
          <button type="button" class="cadence-btn cadence-home-btn" title="Go to YouTube Home" aria-label="Go to YouTube Home">\${HOME_ICON_SVG}<span class="cadence-btn-label cadence-nav-label">YouTube Home</span></button>
          <button type="button" class="cadence-btn cadence-wl-btn" data-wl-status="idle" hidden>
            <span class="cadence-wl-icon-remove" aria-hidden="true" style="display:inline-flex;">\${WL_REMOVE_ICON_SVG}</span>
            <span class="cadence-wl-icon-check" aria-hidden="true" style="display:none;">\${CHECK_ICON_SVG}</span>
            <span class="cadence-btn-label cadence-wl-label-full">Remove from Watch Later</span>
            <span class="cadence-btn-label cadence-wl-label-short">Remove Watch Later</span>
          </button>
          <button type="button" class="cadence-btn cadence-dismiss-btn" aria-label="Dismiss banner" title="Dismiss banner">\${CLOSE_ICON_SVG}</button>
        </div>
      \`;
      banner.addEventListener(
        'click',
        (e) => {
          const btn = e && e.target && e.target.closest ? e.target.closest('button') : null;
          if (btn && e.detail > 0 && typeof btn.blur === 'function') {
            btn.blur();
          }
        },
        { signal: lifecycleSignal }
      );
      banner.querySelector('.cadence-replay-btn').addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          cancelBannerCopyFade(banner);
          bannerProtectedUntil = 0;
          activeStoppedBannerReason = null;
          syncManualStopButtonInPlace();
          banner.classList.remove('cadence-visible');
          postToBridge('COMMAND', { action: 'REPLAY_VIDEO' });
        },
        { signal: lifecycleSignal }
      );
      banner.querySelector('.cadence-play-next-btn').addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          cancelBannerCopyFade(banner);
          bannerProtectedUntil = 0;
          activeStoppedBannerReason = null;
          syncManualStopButtonInPlace();
          banner.classList.remove('cadence-visible');
          postToBridge('COMMAND', { action: 'PLAY_NEXT_MANUAL' });
        },
        { signal: lifecycleSignal }
      );
      banner.querySelector('.cadence-home-btn').addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          cancelBannerCopyFade(banner);
          bannerProtectedUntil = 0;
          activeStoppedBannerReason = null;
          syncManualStopButtonInPlace();
          banner.classList.remove('cadence-visible');
          postToBridge('COMMAND', { action: 'GO_TO_YOUTUBE_HOME' });
        },
        { signal: lifecycleSignal }
      );
      banner.querySelector('.cadence-wl-btn').addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (watchLaterState.status === 'removing' || watchLaterState.status === 'removed') {
            return;
          }
          const targetVid =
            stoppedBannerVideoId ||
            (currentChannel && currentChannel.videoId) ||
            watchLaterState.videoId ||
            '';
          if (!targetVid) return;
          watchLaterState = { videoId: targetVid, status: 'removing' };
          syncStoppedBannerWatchLaterUi(banner);
          postToBridge('COMMAND', {
            action: 'REMOVE_FROM_WATCH_LATER',
            videoId: targetVid,
          });
        },
        { signal: lifecycleSignal }
      );
      banner.querySelector('.cadence-dismiss-btn').addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          cancelBannerCopyFade(banner);
          if (activeStoppedBannerReason === 'endcards') {
            postToBridge('COMMAND', {
              action: 'DISMISS_EARLY_ENDCARDS',
              videoId: stoppedBannerVideoId || (currentChannel && currentChannel.videoId) || '',
            });
          }
          bannerProtectedUntil = 0;
          activeStoppedBannerReason = null;
          syncManualStopButtonInPlace();
          banner.classList.remove('cadence-visible');
        },
        { signal: lifecycleSignal }
      );
      player.appendChild(banner);
    } else if (banner.parentElement !== player) {
      player.appendChild(banner);
    }

    const copyEl = banner.querySelector('.cadence-stopped-copy');
    const primaryEl = banner.querySelector('.cadence-stopped-primary');
    const savedWrapEl = banner.querySelector('.cadence-stopped-saved-wrap');
    const savedEl = banner.querySelector('.cadence-stopped-saved');

    const hasSavedTime =
      resolvedReason !== 'endcards' &&
      typeof remainingState.bankedSavedSec === 'number' &&
      remainingState.bankedSavedSec >= 1;
    const savedText = hasSavedTime
      ? \`You saved \${formatExactMinutesSeconds(remainingState.bankedSavedSec)} with Cadence!\`
      : '';
    const wlFeatureEnabled = !state.settings || state.settings.showWatchLaterRemoveAction !== false;
    const resolvedWlStatus = wlFeatureEnabled ? watchLaterState.status : 'idle';
    const bannerSig = [
      resolvedReason,
      hasPlaylist ? 'pl' : 'no',
      hasSavedTime ? '1' : '0',
      savedText,
      resolvedWlStatus,
    ].join('|');

    const applyBannerCopyContent = () => {
      if (primaryEl) {
        const nextPrimary =
          resolvedReason === 'manual'
            ? 'Manual stop commanded'
            : resolvedReason === 'endcards'
              ? 'End cards detected'
              : hasPlaylist
                ? 'Playlist advance prevented'
                : 'Autoplay prevented';
        if (primaryEl.textContent !== nextPrimary) {
          primaryEl.textContent = nextPrimary;
        }
      }
      const savedAttr = hasSavedTime ? '1' : '0';
      if (banner.getAttribute('data-has-saved-time') !== savedAttr) {
        banner.setAttribute('data-has-saved-time', savedAttr);
      }
      if (savedWrapEl && savedEl) {
        if (hasSavedTime) {
          if (savedEl.textContent !== savedText) savedEl.textContent = savedText;
          if (savedWrapEl.hidden) savedWrapEl.hidden = false;
        } else {
          if (savedEl.textContent !== '') savedEl.textContent = '';
          if (!savedWrapEl.hidden) savedWrapEl.hidden = true;
        }
      }
      banner.setAttribute('data-banner-patch-sig', bannerSig);
      updateStoppedBannerLayout(banner);
      requestAnimationFrame(() => updateStoppedBannerLayout(banner));
    };

    const prevWlAttr = banner.querySelector('.cadence-wl-btn')
      ? banner.querySelector('.cadence-wl-btn').getAttribute('data-wl-status')
      : null;
    syncStoppedBannerWatchLaterUi(banner);
    bannerProtectedUntil = Date.now() + 900;
    banner.classList.add('cadence-visible');
    ensureStoppedBannerResizeObserver(banner);

    if (wasVisible && prevReason === 'endcards' && resolvedReason === 'auto' && copyEl) {
      cancelBannerCopyFade(banner);
      const token = ++bannerCopyFadeToken;
      copyEl.classList.add('is-fading');
      bannerCopyFadeTimer = setTimeout(() => {
        bannerCopyFadeTimer = null;
        if (
          isDestroyed ||
          bannerCopyFadeToken !== token ||
          !banner.isConnected ||
          activeStoppedBannerReason !== 'auto'
        ) {
          return;
        }
        applyBannerCopyContent();
        if (!justBuiltBanner) domStats.bannerPatched += 1;
        copyEl.classList.remove('is-fading');
      }, 150);
    } else if (
      !justBuiltBanner &&
      wasVisible &&
      prevWlAttr === resolvedWlStatus &&
      banner.getAttribute('data-banner-patch-sig') === bannerSig
    ) {
      domStats.bannerSkipped += 1;
    } else {
      cancelBannerCopyFade(banner);
      applyBannerCopyContent();
      if (!justBuiltBanner) domStats.bannerPatched += 1;
    }
  }

  async function saveChannelSpeed(meta, speed, presetId = 'custom') {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return false;
    }
    if (!meta || !meta.channelName) return false;
    const cleanSpeed = clampSpeed(speed);
    const matchedPreset =
      presetId !== 'custom'
        ? state.presets.find((p) => p.id === presetId)
        : state.presets.find((p) => Math.abs(Number(p.speed) - cleanSpeed) < 0.01);
    const resolvedPresetId = matchedPreset ? matchedPreset.id : presetId;

    const existingIdx = state.rules.findIndex(
      (r) =>
        (meta.channelId && r.channelId && r.channelId === meta.channelId) ||
        (meta.handle && normalizeText(r.handle) === normalizeText(meta.handle)) ||
        normalizeText(r.channelName) === normalizeText(meta.channelName)
    );

    const updatedRule = {
      id: existingIdx >= 0 ? state.rules[existingIdx].id : 'rule-' + Date.now(),
      channelName: meta.channelName,
      handle: meta.handle || '@' + meta.channelName.toLowerCase().replace(/\\s+/g, ''),
      channelId: meta.channelId || '',
      presetId: resolvedPresetId,
      customSpeed: cleanSpeed,
      updatedAt: new Date().toISOString().slice(0, 10),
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
      postToBridge('COMMAND', { action: 'SET_SPEED', speed: fallbackSpeed });
      renderInPageBar();
      showPlayerToast(
        \`Cleared Rule · Default \${formatDisplaySpeed(fallbackSpeed)}×\`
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
      showBarToast('Skip locked during ad', 2400, 'ad');
      showPlayerToast('Skip locked during ad', true, true);
      return;
    }

    if (!currentChannel) {
      currentChannel = extractDomChannelFallback();
    }
    const liveAtHead = isLiveAtHeadForChannel(currentChannel);
    if (liveAtHead && delta > 0) {
      renderInPageBar();
      showBarToast('Stream is currently at live end', 2400, 'live');
      showPlayerToast('Stream is currently at live end', true, true);
      return;
    }
    if (remainingState.isLive && remainingState.isDvrSupported === false) {
      renderInPageBar();
      showBarToast('Rewind unavailable on this live stream', 2400, 'live');
      showPlayerToast('Rewind unavailable on this live stream', true, true);
      return;
    }

    hideBarToast();
    if (delta < 0) {
      const existingBanner = document.querySelector('.cadence-stopped-banner');
      if (existingBanner) {
        cancelBannerCopyFade(existingBanner);
        existingBanner.classList.remove('cadence-visible');
      }
      bannerProtectedUntil = 0;
      if (activeStoppedBannerReason !== 'endcards') {
        activeStoppedBannerReason = null;
      }
      if (
        !remainingState.isLive &&
        typeof remainingState.rawRemainingSec === 'number' &&
        Number.isFinite(remainingState.rawRemainingSec)
      ) {
        remainingState.rawRemainingSec = Math.max(0, remainingState.rawRemainingSec - delta);
      }
      syncManualStopButtonInPlace();
    }

    postToBridge('COMMAND', {
      action: 'SEEK_BY_SECONDS',
      deltaSec: delta,
    });
    showPlayerToast(delta < 0 ? \`Replay \${Math.abs(delta)}s\` : \`Skip +\${delta}s\`);
  }

  function applySessionSpeedFromBar(nextSpeed) {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    if (isCurrentAdActive()) {
      renderInPageBar();
      showBarToast('Speed locked during ad', 2400, 'ad');
      showPlayerToast('Speed locked during ad', true, true);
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
      remainingState.playbackRate = 1.0;
      pushConfigToBridge(1.0, true);
      postToBridge('COMMAND', { action: 'SET_SPEED', speed: 1.0 });
      renderInPageBar();
      showBarToast('Stream is currently at live end', 2400, 'live');
      showPlayerToast('Stream is currently at live end', true, true);
      return;
    }

    hideBarToast();
    nonDvrClampedVideoId = null;

    if (liveAtHead && Math.abs(cleanSpeed - 1.0) < 0.015) {
      if (remainingState.isLive && remainingState.isDvrSupported === false) {
        nonDvrClampedVideoId = currentChannel.videoId;
      }
      sessionOverride = { videoId: null, speed: null };
      remainingState.playbackRate = 1.0;
      pushConfigToBridge(1.0, true);
      postToBridge('COMMAND', { action: 'SET_SPEED', speed: 1.0, fromUserGesture: true });
      renderInPageBar();
      showPlayerToast('1.0× · Live');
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
        speed: null,
      };
      const effectiveBaseline = getEffectiveSpeedForChannel(currentChannel);
      remainingState.playbackRate = effectiveBaseline;
      pushConfigToBridge(effectiveBaseline, true);
      postToBridge('COMMAND', {
        action: 'SET_SPEED',
        speed: effectiveBaseline,
        fromUserGesture: true,
      });
      renderInPageBar();
      const baselineLabel = liveNow ? 'Live' : matchedRule ? 'Channel Rule' : 'Default';
      showPlayerToast(
        wasOverridden
          ? \`Restored \${formatDisplaySpeed(effectiveBaseline)}× (\${baselineLabel})\`
          : \`\${formatDisplaySpeed(effectiveBaseline)}× · \${baselineLabel}\`
      );
      return;
    }

    sessionOverride = {
      videoId: currentChannel.videoId,
      speed: cleanSpeed,
    };
    remainingState.playbackRate = cleanSpeed;

    pushConfigToBridge(cleanSpeed, true);
    postToBridge('COMMAND', {
      action: 'SET_SPEED',
      speed: cleanSpeed,
      fromUserGesture: true,
    });
    renderInPageBar();

    const suffix = liveNow
      ? matchedRule
        ? \`Live DVR · Rule \${formatDisplaySpeed(vodBaselineSpeed)}× unchanged\`
        : 'Live DVR'
      : matchedRule
        ? \`Rule \${formatDisplaySpeed(vodBaselineSpeed)}× unchanged\`
        : 'This video only';
    showPlayerToast(\`Session \${formatDisplaySpeed(cleanSpeed)}× · \${suffix}\`);
  }

  function resetSessionSpeedFromBar() {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    if (isCurrentAdActive()) {
      renderInPageBar();
      showBarToast('Speed locked during ad', 2400, 'ad');
      showPlayerToast('Speed locked during ad', true, true);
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
      speed: null,
    };
    const effectiveResetSpeed = getEffectiveSpeedForChannel(currentChannel);
    remainingState.playbackRate = effectiveResetSpeed;

    pushConfigToBridge(effectiveResetSpeed, true);
    postToBridge('COMMAND', {
      action: 'SET_SPEED',
      speed: effectiveResetSpeed,
      fromUserGesture: true,
    });
    renderInPageBar();
    showPlayerToast(
      \`Reset to \${formatDisplaySpeed(effectiveResetSpeed)}× (\${liveNow ? 'Live' : matchedRule ? 'Channel Rule' : 'Default'})\`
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
    const aboveTheFold =
      document.querySelector('ytd-watch-flexy ytd-watch-metadata #above-the-fold') ||
      document.querySelector('ytd-watch-metadata #above-the-fold');
    if (aboveTheFold) {
      const titleEl = aboveTheFold.querySelector(':scope > #title') || aboveTheFold.firstElementChild;
      return { container: aboveTheFold, beforeNode: titleEl || null };
    }
    const watchMetadata =
      document.querySelector('ytd-watch-flexy ytd-watch-metadata') ||
      document.querySelector('ytd-watch-metadata');
    if (watchMetadata) {
      const titleEl = watchMetadata.querySelector('#title') || watchMetadata.firstElementChild;
      return { container: watchMetadata, beforeNode: titleEl || null };
    }
    return null;
  }

  async function dismissUpdateNotice() {
    const dismissedVer = state.pendingUpdateNoticeVersion || CADENCE_EXT_VERSION;
    state.pendingUpdateNoticeVersion = '';
    const existingNotice = document.getElementById('cadence-update-notice');
    if (existingNotice) existingNotice.remove();
    await safeStorageSet({ dismissedUpdateNoticeVersion: dismissedVer });
    if (!isDestroyed && isExtensionContextValid()) {
      try {
        await chrome.storage.local.remove('pendingUpdateNoticeVersion');
      } catch (_) {}
    }
  }

  function renderUpdateNoticeBanner() {
    if (isDestroyed || !isExtensionContextValid()) {
      teardownInstance();
      return;
    }
    let existingNotice = document.getElementById('cadence-update-notice');
    if (existingNotice && existingNotice.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN) {
      existingNotice.remove();
      existingNotice = null;
    }
    const version = String(state.pendingUpdateNoticeVersion || '').trim();
    if (!isWatchLocation() || !state.settings || !state.settings.enabled || !version) {
      if (existingNotice) existingNotice.remove();
      return;
    }

    const mountPoint = resolveWatchBarMountPoint();
    if (!mountPoint || !mountPoint.container) return;

    const existingBar = document.getElementById('cadence-watch-bar');
    const anchorNode =
      existingBar && existingBar.parentElement === mountPoint.container
        ? existingBar
        : mountPoint.beforeNode && mountPoint.beforeNode.parentElement === mountPoint.container
          ? mountPoint.beforeNode
          : null;

    if (
      existingNotice &&
      existingNotice.getAttribute('data-notice-version') === version &&
      existingNotice.parentElement === mountPoint.container
    ) {
      if (anchorNode && existingNotice.nextElementSibling !== anchorNode) {
        mountPoint.container.insertBefore(existingNotice, anchorNode);
      }
      return;
    }

    const safeVersion = escapeHtml(version);
    const releaseEntry = findReleaseNote(version);
    const safeSummary = escapeHtml(
      (releaseEntry && releaseEntry.bannerSummary) ||
        'New features and improvements are ready in Cadence Options.'
    );
    const notice = document.createElement('div');
    notice.id = 'cadence-update-notice';
    notice.className = 'cadence-update-notice';
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-label', \`Cadence updated to v\${version}\`);
    notice.setAttribute('data-cadence-instance', INSTANCE_TOKEN);
    notice.setAttribute('data-notice-version', version);
    notice.innerHTML = \`
      <div class="cadence-update-notice-lead">
        \${CADENCE_EMBLEM_SVG}
        <p class="cadence-update-notice-copy">
          <strong class="cadence-update-notice-title">Cadence updated to v\${safeVersion}</strong>
          <span class="cadence-update-notice-sep" aria-hidden="true">·</span>
          <span class="cadence-update-notice-summary">\${safeSummary}</span>
        </p>
      </div>
      <div class="cadence-update-notice-actions">
        <button type="button" data-notice-action="options" class="cadence-update-btn is-primary">See Options</button>
        <button type="button" data-notice-action="dismiss" class="cadence-update-btn">Got it</button>
        <button type="button" data-notice-action="dismiss" class="cadence-update-close" aria-label="Dismiss update notice" title="Dismiss">\${CLOSE_ICON_SVG}</button>
      </div>
    \`;

    const optionsBtn = notice.querySelector('[data-notice-action="options"]');
    if (optionsBtn) {
      optionsBtn.addEventListener(
        'click',
        () => {
          dismissUpdateNotice();
          safeSendMessage({ type: 'CADENCE_OPEN_OPTIONS' });
        },
        { signal: lifecycleSignal }
      );
    }
    notice.querySelectorAll('[data-notice-action="dismiss"]').forEach((btn) => {
      btn.addEventListener(
        'click',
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
      if (el.getAttribute('aria-disabled') !== 'true') {
        el.setAttribute('aria-disabled', 'true');
      }
    } else if (el.hasAttribute('aria-disabled')) {
      el.removeAttribute('aria-disabled');
    }
  }

  function buildWatchBarSkeleton(isCollapsed) {
    const bar = document.createElement('div');
    const layoutKey = isCollapsed ? 'collapsed' : 'expanded';
    bar.id = 'cadence-watch-bar';
    bar.className = isCollapsed ? 'cadence-watch-bar is-collapsed' : 'cadence-watch-bar';
    bar.setAttribute('data-cadence-instance', INSTANCE_TOKEN);
    bar.setAttribute('data-bar-layout', layoutKey);

    const quickSpeeds = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
    const replaySteps = [-60, -30, -10];
    const skipSteps = [10, 30, 60];

    const stopBtnSkeleton = \`
      <button type="button" data-stop-mode="stop" class="cadence-manual-stop-btn" title="Stop playback now & suppress autoplay (Cadence Manual Stop)" aria-label="Manual Stop">
        <span class="cadence-stop-icon-stop" aria-hidden="true" style="display:inline-flex;">\${STOP_ICON_SVG}</span>
        <span class="cadence-stop-icon-play" aria-hidden="true" style="display:none;">\${PLAY_RESUME_ICON_SVG}</span>
        <span class="cadence-manual-stop-label">Stop</span>
      </button>\`;

    const brandRightSkeleton = \`
      <div class="cadence-row-top-right">
        <button type="button" class="cadence-brand-btn" title="Open Cadence Options">
          \${CADENCE_EMBLEM_SVG}
          <span class="cadence-brand-name">Cadence</span>
          <span class="cadence-brand-sep" aria-hidden="true"></span>
          <span class="cadence-brand-tagline">YOUTUBE AT YOUR SPEED</span>
        </button>
        <button type="button" class="cadence-collapse-btn" title="\${isCollapsed ? 'Expand Watch Bar' : 'Collapse Watch Bar'}" aria-label="\${isCollapsed ? 'Expand Watch Bar' : 'Collapse Watch Bar'}" aria-expanded="\${isCollapsed ? 'false' : 'true'}">
          \${isCollapsed ? CHEVRON_DOWN_ICON_SVG : CHEVRON_UP_ICON_SVG}
        </button>
      </div>\`;

    if (isCollapsed) {
      bar.innerHTML = \`
        <span class="cadence-brand-sizer" aria-hidden="true">
          \${CADENCE_EMBLEM_SVG}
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
              <span class="cadence-source-sep" aria-hidden="true">·</span>
              <span class="cadence-rate-grid">
                <span class="cadence-rate-sizer" aria-hidden="true">8.88×</span>
                <strong class="cadence-rate-value">1.0×</strong>
              </span>
            </span>
            <span class="cadence-bar-divider cadence-ad-paused-divider" aria-hidden="true" style="display:none;"></span>
            <span class="cadence-ad-paused-note" title="Controls paused until ad ends" style="display:none;">Controls paused until ad ends</span>
            <span class="cadence-remaining-wrap" style="display:none;">
              <span class="cadence-bar-divider" aria-hidden="true"></span>
              <button type="button" class="cadence-remaining-slot" disabled>
                <span class="cadence-live-dot" aria-hidden="true" style="display:none;"></span>
                <span class="cadence-remaining-warn-icon" aria-hidden="true" style="display:none;">\${WARNING_ICON_SVG}</span>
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
            <div class="cadence-compact-capsule cadence-compact-speed-capsule" role="group" aria-label="Adjust speed by 0.05×">
              <button type="button" data-step="-0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Decrease speed by 0.05× (this video)">−0.05</button>
              <button type="button" data-step="0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Increase speed by 0.05× (this video)">+0.05</button>
            </div>
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
            <div class="cadence-compact-capsule cadence-compact-seek-capsule" role="group" aria-label="Replay or skip ahead 10 seconds">
              <button type="button" data-seek="-10" class="cadence-seek-btn cadence-seek-btn-icon" title="Replay 10s" aria-label="Replay 10 seconds">\${REPLAY_ICON_SVG}<span>10</span></button>
              <button type="button" data-seek="10" class="cadence-seek-btn cadence-seek-btn-icon" title="Skip ahead 10s" aria-label="Skip ahead 10 seconds"><span>10</span>\${SKIP_ICON_SVG}</button>
            </div>
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
            \${stopBtnSkeleton}
            <span class="cadence-compact-group-sep" aria-hidden="true"></span>
          </div>

          \${brandRightSkeleton}
        </div>
      \`;
    } else {
      bar.innerHTML = \`
      <span class="cadence-brand-sizer" aria-hidden="true">
        \${CADENCE_EMBLEM_SVG}
        <span class="cadence-brand-name">Cadence</span>
        <span class="cadence-brand-sep"></span>
        <span class="cadence-brand-tagline">YOUTUBE AT YOUR SPEED</span>
      </span>

      <div class="cadence-row-top">
        <div class="cadence-row-top-left">
          <span class="cadence-source-readout is-default" title="Active playback speed source">
            <span class="cadence-source-label">Default</span>
            <span class="cadence-source-sep" aria-hidden="true">·</span>
            <span class="cadence-rate-grid">
              <span class="cadence-rate-sizer" aria-hidden="true">8.88×</span>
              <strong class="cadence-rate-value">1.0×</strong>
            </span>
          </span>
          <span class="cadence-bar-divider cadence-ad-paused-divider" aria-hidden="true" style="display:none;"></span>
          <span class="cadence-ad-paused-note" style="display:none;">Controls paused until ad ends</span>
          <span class="cadence-remaining-wrap" style="display:none;">
            <span class="cadence-bar-divider" aria-hidden="true"></span>
            <button type="button" class="cadence-remaining-slot" disabled>
              <span class="cadence-live-dot" aria-hidden="true" style="display:none;"></span>
              <span class="cadence-remaining-warn-icon" aria-hidden="true" style="display:none;">\${WARNING_ICON_SVG}</span>
              <span class="cadence-remaining-time-grid">
                <span class="cadence-remaining-sizer" aria-hidden="true"></span>
                <span class="cadence-remaining-time"></span>
              </span>
            </button>
          </span>
        </div>

        \${brandRightSkeleton}
      </div>

      <div class="cadence-row-mid">
        <span class="cadence-manual-stop-sizer" aria-hidden="true">Stop</span>
        <div class="cadence-bar-buttons">
          \${quickSpeeds
            .map(
              (spd) => \`
            <button type="button" data-speed="\${spd}" class="cadence-speed-chip" title="Set \${formatDisplaySpeed(spd)}× for this video session">\${formatDisplaySpeed(spd)}×</button>
          \`
            )
            .join('')}
        </div>

        <div class="cadence-seek-group">
          <div class="cadence-seek-capsule cadence-seek-capsule-back">
            <span class="cadence-seek-icon-cell" aria-hidden="true">\${REPLAY_ICON_SVG}</span>
            \${replaySteps
              .map(
                (sec) => \`
              <button type="button" data-seek="\${sec}" class="cadence-seek-btn" title="Replay \${Math.abs(sec)}s">\${Math.abs(sec)}</button>
            \`
              )
              .join('')}
          </div>
          <div class="cadence-seek-capsule cadence-seek-capsule-fwd">
            \${skipSteps
              .map(
                (sec) => \`
              <button type="button" data-seek="\${sec}" class="cadence-seek-btn" title="Skip ahead \${sec}s">\${sec}</button>
            \`
              )
              .join('')}
            <span class="cadence-seek-icon-cell" aria-hidden="true">\${SKIP_ICON_SVG}</span>
          </div>
          <span class="cadence-compact-group-sep" aria-hidden="true"></span>
          \${stopBtnSkeleton}
        </div>
      </div>

      <div class="cadence-row-bot">
        <span class="cadence-global-saved-sizer" aria-hidden="true"></span>
        <div class="cadence-fine-group">
          <div class="cadence-compact-capsule" role="group" aria-label="Adjust speed by 0.05×">
            <button type="button" data-step="-0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Decrease speed by 0.05× (this video)">−0.05</button>
            <button type="button" data-step="0.05" class="cadence-step-chip cadence-compact-capsule-btn" title="Increase speed by 0.05× (this video)">+0.05</button>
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
              <span class="cadence-rule-clear-x" aria-hidden="true" hidden>×</span>
            </button>
          </div>
        </div>
      </div>
    \`;
    }

    bar.addEventListener(
      'click',
      (e) => {
        const clickedBtn =
          e && e.target && e.target.closest ? e.target.closest('button') : null;
        if (clickedBtn && e.detail > 0 && typeof clickedBtn.blur === 'function') {
          clickedBtn.blur();
        }
      },
      { signal: lifecycleSignal }
    );

    const brandBtn = bar.querySelector('.cadence-brand-btn');
    if (brandBtn) {
      brandBtn.addEventListener(
        'click',
        (e) => {
          if (e && e.detail > 0 && typeof brandBtn.blur === 'function') {
            brandBtn.blur();
          }
          if (e && e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            toggleDebugHud();
            return;
          }
          safeSendMessage({ type: 'CADENCE_OPEN_OPTIONS' });
        },
        { signal: lifecycleSignal }
      );
    }

    const globalSavedBtn = bar.querySelector('.cadence-bar-global-saved');
    if (globalSavedBtn) {
      globalSavedBtn.addEventListener(
        'click',
        (e) => {
          if (e && e.detail > 0 && typeof globalSavedBtn.blur === 'function') {
            globalSavedBtn.blur();
          }
          safeSendMessage({ type: 'CADENCE_OPEN_OPTIONS', panel: '02' });
        },
        { signal: lifecycleSignal }
      );
    }

    const collapseBtn = bar.querySelector('.cadence-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener(
        'click',
        async (e) => {
          if (e && e.detail > 0 && typeof collapseBtn.blur === 'function') {
            collapseBtn.blur();
          }
          const nextCollapsed = !(state.settings && state.settings.watchBarCollapsed);
          state.settings = {
            ...state.settings,
            watchBarCollapsed: nextCollapsed,
            settingsSchemaVersion: 10,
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

    bar.querySelectorAll('.cadence-speed-chip').forEach((btn) => {
      btn.addEventListener(
        'click',
        () => {
          const chosen = Number(btn.getAttribute('data-speed'));
          applySessionSpeedFromBar(chosen);
        },
        { signal: lifecycleSignal }
      );
    });

    bar.querySelectorAll('.cadence-seek-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        () => {
          const delta = Number(btn.getAttribute('data-seek')) || 0;
          applySeekFromBar(delta);
        },
        { signal: lifecycleSignal }
      );
    });

    const manualStopBtn = bar.querySelector('.cadence-manual-stop-btn');
    if (manualStopBtn) {
      manualStopBtn.addEventListener(
        'click',
        () => {
          if (isCurrentAdActive()) {
            showBarToast('Stop locked during ad', 2400, 'ad');
            showPlayerToast('Stop locked during ad', true, true);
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
            const existingBanner = document.querySelector('.cadence-stopped-banner');
            if (existingBanner) {
              existingBanner.classList.remove('cadence-visible');
            }
            syncManualStopButtonInPlace();
            postToBridge('COMMAND', { action: 'RESUME_PLAYBACK' });
            return;
          }
          postToBridge('COMMAND', { action: 'MANUAL_AUTO_STOP' });
        },
        { signal: lifecycleSignal }
      );
    }

    bar.querySelectorAll('.cadence-step-chip').forEach((btn) => {
      btn.addEventListener(
        'click',
        () => {
          const delta = Number(btn.getAttribute('data-step')) || 0;
          const base = getEffectiveSpeedForChannel(currentChannel);
          applySessionSpeedFromBar(base + delta);
        },
        { signal: lifecycleSignal }
      );
    });

    const resetBtn = bar.querySelector('.cadence-reset-chip');
    if (resetBtn) {
      resetBtn.addEventListener(
        'click',
        () => {
          if (isCurrentAdActive()) {
            showBarToast('Speed locked during ad', 2400, 'ad');
            showPlayerToast('Speed locked during ad', true, true);
            return;
          }
          if (!hasActiveSessionOverride(currentChannel && currentChannel.videoId)) return;
          resetSessionSpeedFromBar();
        },
        { signal: lifecycleSignal }
      );
    }

    const ruleActionBtn = bar.querySelector('.cadence-rule-action-btn');
    if (ruleActionBtn) {
      ruleActionBtn.addEventListener(
        'click',
        async () => {
          if (isCurrentAdActive()) {
            showBarToast('Speed locked during ad', 2400, 'ad');
            showPlayerToast('Speed locked during ad', true, true);
            return;
          }
          if (!currentChannel) {
            currentChannel = extractDomChannelFallback();
          }
          if (!currentChannel) return;

          const action = ruleActionBtn.getAttribute('data-rule-action');
          if (action === 'clear') {
            await clearChannelRule(currentChannel);
            return;
          }
          if (action === 'save' || action === 'update') {
            const targetRate = clampSpeed(getEffectiveSpeedForChannel(currentChannel));
            const keepLiveCatchup =
              isLiveStreamForChannel(currentChannel) &&
              currentChannel.videoId &&
              Math.abs(targetRate - 1.0) > 0.015;
            sessionOverride = keepLiveCatchup
              ? { videoId: currentChannel.videoId, speed: targetRate }
              : { videoId: null, speed: null };
            const ok = await saveChannelSpeed(currentChannel, targetRate, 'custom');
            if (ok) {
              const applied = getEffectiveSpeedForChannel(currentChannel);
              remainingState.playbackRate = applied;
              pushConfigToBridge(applied, true);
              postToBridge('COMMAND', { action: 'SET_SPEED', speed: applied });
              renderInPageBar();
              showPlayerToast(
                action === 'update'
                  ? \`Updated Rule → \${formatDisplaySpeed(targetRate)}×\`
                  : \`Saved \${formatDisplaySpeed(targetRate)}× Rule\`
              );
            }
          }
        },
        { signal: lifecycleSignal }
      );
    }

    const remainingSlotBtn = bar.querySelector('.cadence-remaining-slot');
    if (remainingSlotBtn) {
      remainingSlotBtn.addEventListener(
        'mouseleave',
        () => {
          const pendingTitle = remainingSlotBtn.getAttribute('data-pending-title');
          if (pendingTitle !== null) {
            remainingSlotBtn.removeAttribute('data-pending-title');
            if (remainingSlotBtn.title !== pendingTitle) {
              remainingSlotBtn.title = pendingTitle;
            }
          }
        },
        { signal: lifecycleSignal }
      );
      remainingSlotBtn.addEventListener(
        'click',
        () => {
          if (remainingSlotBtn.disabled) return;
          hideBarToast();
          const isNoDvrLive = Boolean(
            remainingState.isLive && remainingState.isDvrSupported === false
          );
          if (currentChannel && hasActiveSessionOverride(currentChannel.videoId)) {
            if (sessionOverride.speed > 1.01 || (isNoDvrLive && sessionOverride.speed < 0.99)) {
              sessionOverride = { videoId: null, speed: null };
            }
          }
          if (isNoDvrLive && currentChannel && currentChannel.videoId) {
            nonDvrClampedVideoId = currentChannel.videoId;
          }
          remainingState.isAtLiveHead = true;
          remainingState.dvrLagSec = 0;
          remainingState.isPaused = false;
          remainingState.playbackRate = 1.0;
          const headSpeed = getEffectiveSpeedForChannel(currentChannel);
          pushConfigToBridge(headSpeed, true);
          postToBridge('COMMAND', { action: 'JUMP_TO_LIVE', clampSubOne: isNoDvrLive });
          renderInPageBar();
          showPlayerToast('Jumped to Live · 1.0×');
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
    const dvrUnsupported =
      !adActive && Boolean(remainingState.isLive && remainingState.isDvrSupported === false);
    const isStepUpLiveBlocked = !adActive && liveAtHead && effectiveSpeed + 0.05 > 1.01;
    const liveBlockedTooltip = 'Live edge locked — rewind stream to speed up';
    const dvrUnsupportedTooltip = 'Rewind disabled on this live stream';
    const adBlockedTooltip = 'Speed locked during ad';
    const adSkipBlockedTooltip = 'Skip locked during ad';

    const modePrefix = adActive
      ? 'Sponsored Ad'
      : isLiveStream
        ? 'Streaming'
        : isSessionActive
          ? 'Session Override'
          : matchedRule
            ? 'Channel Rule'
            : 'Default';
    const shortModePrefix = adActive
      ? 'Ad'
      : isLiveStream
        ? 'Live'
        : isSessionActive
          ? 'Session'
          : matchedRule
            ? 'Rule'
            : 'Default';
    const displayedBarRate = adActive ? 1.0 : effectiveSpeed;
    const tooltip = adActive
      ? 'Speed locked during ad'
      : isLiveStream
        ? liveAtHead
          ? 'Live stream — 1.0× at live edge'
          : isSessionActive
            ? 'Live DVR catch-up active'
            : 'Live DVR — 1.0× until accelerated'
        : isSessionActive
          ? \`Session Override — Baseline \${formatDisplaySpeed(baselineSpeed)}×\`
          : 'Active playback speed source';

    const durationModel = computeDurationSlotModel();
    const savedTimeModel = computeSavedTimeModel();
    const autoStopped = !adActive && isAutoStoppedDisabled();
    const resumeReady = !adActive && !autoStopped && isManualResumeReady();
    const stopMode = adActive ? 'ad' : autoStopped ? 'auto-stopped' : resumeReady ? 'play' : 'stop';
    const channelLabel = currentChannel.channelName || '';
    const uiModeSig = computeBarUiModeSignature();
    if (bar.getAttribute('data-bar-ui-mode') !== uiModeSig) {
      bar.setAttribute('data-bar-ui-mode', uiModeSig);
    }

    const patchSig = [
      isCollapsed ? 'collapsed' : 'expanded',
      currentChannel.videoId || '',
      modePrefix,
      shortModePrefix,
      formatCompactSpeed(displayedBarRate),
      formatDisplaySpeed(baselineSpeed),
      matchedRule ? matchedRule.id || 'rule' : 'none',
      ruleResolvedSpeed !== null ? formatDisplaySpeed(ruleResolvedSpeed) : '',
      adActive ? 'ad' : 'ok',
      isLiveStream ? 'live' : 'vod',
      liveAtHead ? 'head' : 'behind',
      dvrUnsupported ? 'nodvr' : 'dvr',
      isSessionActive ? 'sess' : 'base',
      adActive ? 'ad' : durationModel.mode,
      stopMode,
      channelLabel,
    ].join('|');

    if (!forcePatch && bar.getAttribute('data-bar-patch-sig') === patchSig) {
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

    bar.setAttribute('data-bar-patch-sig', patchSig);

    const sourceToneClass =
      adActive || isSessionActive
        ? 'is-highlighted'
        : isLiveStream
          ? 'is-live'
          : matchedRule
            ? 'is-rule'
            : 'is-default';
    const sourceReadout = bar.querySelector('.cadence-source-readout');
    if (sourceReadout) {
      const nextSourceClass = 'cadence-source-readout ' + sourceToneClass;
      if (sourceReadout.className !== nextSourceClass) {
        sourceReadout.className = nextSourceClass;
      }
      if (sourceReadout.title !== tooltip) {
        sourceReadout.title = tooltip;
      }
    }
    const sourceFullEl = bar.querySelector('.cadence-source-full');
    const sourceShortEl = bar.querySelector('.cadence-source-short');
    if (sourceFullEl && sourceShortEl) {
      if (sourceFullEl.textContent !== modePrefix) sourceFullEl.textContent = modePrefix;
      if (sourceShortEl.textContent !== shortModePrefix) sourceShortEl.textContent = shortModePrefix;
    } else {
      const sourceLabelEl = bar.querySelector('.cadence-source-label');
      if (sourceLabelEl && sourceLabelEl.textContent !== modePrefix) {
        sourceLabelEl.textContent = modePrefix;
      }
    }
    const rateValEl = bar.querySelector('.cadence-rate-value');
    const nextRateText = \`\${formatCompactSpeed(displayedBarRate)}×\`;
    if (rateValEl && rateValEl.textContent !== nextRateText) {
      rateValEl.textContent = nextRateText;
    }

    const adDividerEl = bar.querySelector('.cadence-ad-paused-divider');
    const adNoteEl = bar.querySelector('.cadence-ad-paused-note');
    const remainingWrapEl = bar.querySelector('.cadence-remaining-wrap');
    if (adDividerEl) {
      adDividerEl.style.display = adActive ? '' : 'none';
    }
    if (adNoteEl) {
      adNoteEl.style.display = adActive ? '' : 'none';
    }
    if (adActive) {
      if (remainingWrapEl && remainingWrapEl.style.display !== 'none') {
        remainingWrapEl.style.display = 'none';
      }
      applySavedTimeModelToBar(bar, { visible: false });
    } else {
      applyDurationModelToBar(bar, durationModel);
      applySavedTimeModelToBar(bar, savedTimeModel);
    }
    applyGlobalSavedTimeToBar(bar);

    const seekBackwardBlocked = adActive || dvrUnsupported;
    const seekForwardBlocked = adActive || liveAtHead || dvrUnsupported;

    bar.querySelectorAll('.cadence-speed-chip').forEach((chip) => {
      const spd = Number(chip.getAttribute('data-speed'));
      const isActive = !adActive && Math.abs(effectiveSpeed - spd) < 0.015;
      const isLiveBlocked = !adActive && liveAtHead && spd > 1.01;
      chip.classList.toggle('active', isActive);
      chip.classList.toggle('is-ad-blocked', adActive);
      chip.classList.toggle('is-live-blocked', isLiveBlocked);
      setAriaDisabledAttr(chip, adActive || isLiveBlocked);
      const chipTitle = adActive
        ? adBlockedTooltip
        : isLiveBlocked
          ? liveBlockedTooltip
          : \`Set \${formatDisplaySpeed(spd)}× for this video session\`;
      if (chip.title !== chipTitle) chip.title = chipTitle;
    });

    const backCapsule = bar.querySelector('.cadence-seek-capsule-back');
    if (backCapsule) {
      backCapsule.classList.toggle('is-ad-blocked', adActive);
      backCapsule.classList.toggle('is-live-blocked', !adActive && dvrUnsupported);
    }
    const fwdCapsule = bar.querySelector('.cadence-seek-capsule-fwd');
    if (fwdCapsule) {
      fwdCapsule.classList.toggle('is-ad-blocked', adActive);
      fwdCapsule.classList.toggle('is-live-blocked', !adActive && (liveAtHead || dvrUnsupported));
    }

    bar.querySelectorAll('.cadence-seek-btn').forEach((btn) => {
      const sec = Number(btn.getAttribute('data-seek')) || 0;
      const isBack = sec < 0;
      const blocked = isBack ? seekBackwardBlocked : seekForwardBlocked;
      if (isCollapsed) {
        btn.classList.toggle('is-ad-blocked', adActive);
        btn.classList.toggle(
          'is-live-blocked',
          !adActive && (isBack ? dvrUnsupported : liveAtHead || dvrUnsupported)
        );
      }
      setAriaDisabledAttr(btn, blocked);
      const seekTitle = adActive
        ? adSkipBlockedTooltip
        : dvrUnsupported
          ? dvrUnsupportedTooltip
          : !isBack && liveAtHead
            ? 'Stream is at live edge'
            : isBack
              ? \`Replay \${Math.abs(sec)}s\`
              : \`Skip ahead \${sec}s\`;
      if (btn.title !== seekTitle) btn.title = seekTitle;
    });

    bar.querySelectorAll('.cadence-step-chip').forEach((btn) => {
      const step = Number(btn.getAttribute('data-step')) || 0;
      const isUp = step > 0;
      const liveBlocked = isUp && isStepUpLiveBlocked;
      btn.classList.toggle('is-ad-blocked', adActive);
      btn.classList.toggle('is-live-blocked', liveBlocked);
      setAriaDisabledAttr(btn, adActive || liveBlocked);
      const stepTitle = adActive
        ? adBlockedTooltip
        : liveBlocked
          ? liveBlockedTooltip
          : isUp
            ? 'Increase speed by 0.05× (this video)'
            : 'Decrease speed by 0.05× (this video)';
      if (btn.title !== stepTitle) btn.title = stepTitle;
    });

    const resetBtn = bar.querySelector('.cadence-reset-chip');
    if (resetBtn) {
      resetBtn.classList.toggle('is-active', !adActive && isSessionActive);
      resetBtn.classList.toggle('is-ad-blocked', adActive);
      const shouldDisableReset = !adActive && !isSessionActive;
      if (resetBtn.disabled !== shouldDisableReset) {
        resetBtn.disabled = shouldDisableReset;
      }
      setAriaDisabledAttr(resetBtn, adActive);
      const resetTitle = adActive
        ? adBlockedTooltip
        : isLiveStream
          ? 'Reset to Live (1.0×)'
          : \`Reset to \${matchedRule ? 'Channel Rule' : 'Default'} (\${formatDisplaySpeed(baselineSpeed)}×)\`;
      if (resetBtn.title !== resetTitle) resetBtn.title = resetTitle;
    }

    const ruleStatusTextEl = bar.querySelector('.cadence-rule-status-text');
    const ruleRateEl = bar.querySelector('.cadence-rule-rate');
    const ruleBtn = bar.querySelector('.cadence-rule-action-btn');
    const rulePlusEl = bar.querySelector('.cadence-rule-plus');
    const ruleClearXEl = bar.querySelector('.cadence-rule-clear-x');
    const ruleBtnLabelEl = bar.querySelector('.cadence-rule-btn-label');
    if (ruleStatusTextEl && ruleRateEl && ruleBtn && rulePlusEl && ruleClearXEl && ruleBtnLabelEl) {
      const chTitle = channelLabel || 'this channel';
      const chShortTitle = channelLabel || 'channel';
      if (!matchedRule) {
        const saveTargetRate = adActive ? baselineSpeed : effectiveSpeed;
        if (ruleStatusTextEl.textContent !== 'No rule') ruleStatusTextEl.textContent = 'No rule';
        ruleRateEl.hidden = true;
        ruleBtn.setAttribute('data-rule-action', 'save');
        ruleBtn.classList.add('is-save');
        ruleBtn.classList.remove('is-update', 'is-clear');
        ruleBtn.classList.toggle('is-ad-blocked', adActive);
        setAriaDisabledAttr(ruleBtn, adActive);
        const nextTitle = adActive
          ? adBlockedTooltip
          : \`Save \${formatDisplaySpeed(saveTargetRate)}× Rule for \${chTitle}\`;
        if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
        rulePlusEl.hidden = false;
        ruleClearXEl.hidden = true;
        const nextLabel = \`Save \${formatDisplaySpeed(saveTargetRate)}× Rule\`;
        if (ruleBtnLabelEl.textContent !== nextLabel) ruleBtnLabelEl.textContent = nextLabel;
      } else if (isSessionActive && !adActive) {
        if (ruleStatusTextEl.textContent !== 'Channel Rule: ') {
          ruleStatusTextEl.textContent = 'Channel Rule: ';
        }
        const rateStr = \`\${formatDisplaySpeed(ruleResolvedSpeed)}×\`;
        if (ruleRateEl.textContent !== rateStr) ruleRateEl.textContent = rateStr;
        ruleRateEl.hidden = false;
        ruleBtn.setAttribute('data-rule-action', 'update');
        ruleBtn.classList.add('is-update');
        ruleBtn.classList.remove('is-save', 'is-clear', 'is-ad-blocked');
        setAriaDisabledAttr(ruleBtn, false);
        const nextTitle = \`Update \${chShortTitle} Rule (\${formatDisplaySpeed(ruleResolvedSpeed)}× → \${formatDisplaySpeed(effectiveSpeed)}×)\`;
        if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
        rulePlusEl.hidden = true;
        ruleClearXEl.hidden = true;
        const nextLabel = \`Update → \${formatDisplaySpeed(effectiveSpeed)}×\`;
        if (ruleBtnLabelEl.textContent !== nextLabel) ruleBtnLabelEl.textContent = nextLabel;
      } else {
        if (ruleStatusTextEl.textContent !== 'Channel Rule: ') {
          ruleStatusTextEl.textContent = 'Channel Rule: ';
        }
        const rateStr = \`\${formatDisplaySpeed(ruleResolvedSpeed)}×\`;
        if (ruleRateEl.textContent !== rateStr) ruleRateEl.textContent = rateStr;
        ruleRateEl.hidden = false;
        ruleBtn.setAttribute('data-rule-action', 'clear');
        ruleBtn.classList.add('is-clear');
        ruleBtn.classList.remove('is-save', 'is-update');
        ruleBtn.classList.toggle('is-ad-blocked', adActive);
        setAriaDisabledAttr(ruleBtn, adActive);
        const nextTitle = adActive
          ? adBlockedTooltip
          : \`Remove \${chShortTitle} Channel Rule\`;
        if (ruleBtn.title !== nextTitle) ruleBtn.title = nextTitle;
        rulePlusEl.hidden = true;
        ruleClearXEl.hidden = false;
        if (ruleBtnLabelEl.textContent !== 'Clear') ruleBtnLabelEl.textContent = 'Clear';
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
      // Clean up any legacy v1.3.5 #cadence-owner-bar element on hot-upgrade
      const legacyOwnerBar = document.getElementById('cadence-owner-bar');
      if (legacyOwnerBar) {
        legacyOwnerBar.remove();
      }

      let existing = document.getElementById('cadence-watch-bar');
      if (existing && existing.getAttribute('data-cadence-instance') !== INSTANCE_TOKEN) {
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
      const layoutKey = isCollapsed ? 'collapsed' : 'expanded';
      let bar = existing;
      let justBuilt = false;

      if (bar && bar.getAttribute('data-bar-layout') === layoutKey) {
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
      if (isCollapsed) {
        syncCompactBarLayout(bar);
      } else {
        syncRow1BrandCollapse(bar);
        syncRow2StopCollapse(bar);
        syncRow3SavedReadoutCollapse(bar);
      }
      if (barToastVisible) {
        positionBarToast();
      }
      if (debugHudEnabled && (justBuilt || domStats.barPatched > 0)) {
        ensureDebugHudDom();
        updateDebugHud();
      }
    } catch (err) {
      const orphan = document.getElementById('cadence-watch-bar');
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
    watchLaterState = { videoId: null, status: 'idle' };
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
      hidden: true,
    };
    lastToastedVideoId = null;
    clearBarMountRetry();
    hideBarToast(true);
    removeDebugHud(false);
    disconnectBarResizeObserver();
    disconnectStoppedBannerResizeObserver();

    const existingNotice = document.getElementById('cadence-update-notice');
    if (existingNotice) existingNotice.remove();
    const existingBar = document.getElementById('cadence-watch-bar');
    if (existingBar) existingBar.remove();
    const legacyBar = document.getElementById('cadence-owner-bar');
    if (legacyBar) legacyBar.remove();
    const existingBanner = document.querySelector('.cadence-stopped-banner');
    if (existingBanner) existingBanner.classList.remove('cadence-visible');

    activeSpeed = Number(state.settings.defaultSpeed) || 1.0;
    safeSendMessage({
      type: 'CADENCE_UPDATE_BADGE',
      enabled: false,
      speed: null,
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

    if (
      !state.settings.enabled ||
      (!state.settings.perChannelSpeedEnabled &&
        !hasActiveSessionOverride(currentChannel.videoId))
    ) {
      pushConfigToBridge(1.0, false);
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
        type: 'CADENCE_UPDATE_BADGE',
        enabled:
          isWatchLocation() &&
          Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
        speed: isWatchLocation() ? 1.0 : null,
      });
    }
    renderInPageBar();

    if (
      allowToast &&
      !adActive &&
      !currentChannel.isAd &&
      !currentChannel.isPreview &&
      currentChannel.videoId &&
      lastToastedVideoId !== currentChannel.videoId
    ) {
      lastToastedVideoId = currentChannel.videoId;
      if (hasActiveSessionOverride(currentChannel.videoId)) {
        const suffix = rule
          ? \`Rule \${formatDisplaySpeed(getBaselineSpeedForChannel(currentChannel))}× unchanged\`
          : isLiveStreamForChannel(currentChannel)
            ? 'Live DVR'
            : 'This video only';
        showPlayerToast(\`Session \${formatDisplaySpeed(speed)}× · \${suffix}\`);
      } else if (isLiveStreamForChannel(currentChannel)) {
        const vodBaseline = getBaselineSpeedForChannel(currentChannel);
        showPlayerToast(
          rule && Math.abs(vodBaseline - 1.0) > 0.015
            ? \`1.0× · Live (Rule \${formatDisplaySpeed(vodBaseline)}× for VOD)\`
            : '1.0× · Live'
        );
      } else {
        const presetObj =
          rule && rule.presetId !== 'custom'
            ? state.presets.find((p) => p.id === rule.presetId)
            : null;
        const suffix = presetObj ? \` · \${presetObj.label}\` : rule ? ' · Channel Rule' : ' · Default';
        showPlayerToast(\`\${formatDisplaySpeed(speed)}×\${suffix}\`);
      }
    }
  }

  window.addEventListener(
    'message',
    async (event) => {
      if (isDestroyed || !isExtensionContextValid()) {
        teardownInstance();
        return;
      }
      if (event.source !== window || !event.data || event.data.source !== 'CADENCE_MAIN_BRIDGE') {
        return;
      }
      try {
        const { type, payload } = event.data;
        if (type === 'LEFT_WATCH_PAGE') {
          handleLeftWatchPage();
        } else if (type === 'AD_STATE_CHANGE' && payload) {
          const adNow = Boolean(payload.isAd);
          remainingState.isAd = adNow;
          if (currentChannel) {
            currentChannel = { ...currentChannel, isAd: adNow };
          }
          if (adNow) {
            remainingState.hidden = true;
            if (barToastReason === 'live') {
              hideBarToast();
            }
            safeSendMessage({
              type: 'CADENCE_UPDATE_BADGE',
              enabled:
                isWatchLocation() &&
                Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
              speed: isWatchLocation() ? 1.0 : null,
            });
            renderInPageBar();
          } else {
            if (barToastReason === 'ad') {
              hideBarToast();
            }
            if (!currentChannel) {
              currentChannel = extractDomChannelFallback();
            }
            if (
              currentChannel &&
              state.settings.enabled &&
              (state.settings.perChannelSpeedEnabled ||
                hasActiveSessionOverride(currentChannel.videoId))
            ) {
              const restoredSpeed = getEffectiveSpeedForChannel(currentChannel);
              const restoredSession = hasActiveSessionOverride(currentChannel.videoId);
              remainingState.playbackRate = restoredSpeed;
              pushConfigToBridge(restoredSpeed, true);
              postToBridge('COMMAND', { action: 'SET_SPEED', speed: restoredSpeed });
              renderInPageBar();
              if (restoredSession) {
                showPlayerToast(\`Restored Session \${formatDisplaySpeed(restoredSpeed)}×\`);
              }
            } else {
              renderInPageBar();
            }
          }
        } else if (type === 'AD_SPEED_BLOCKED') {
          remainingState.isAd = true;
          if (currentChannel) {
            currentChannel = { ...currentChannel, isAd: true };
          }
          if (state.settings.enabled) {
            renderInPageBar();
            showBarToast('Speed locked during ad', 2400, 'ad');
            showPlayerToast('Speed locked during ad', true, true);
          }
        } else if (type === 'AD_SKIP_BLOCKED') {
          remainingState.isAd = true;
          if (currentChannel) {
            currentChannel = { ...currentChannel, isAd: true };
          }
          if (state.settings.enabled) {
            renderInPageBar();
            showBarToast('Skip locked during ad', 2400, 'ad');
            showPlayerToast('Skip locked during ad', true, true);
          }
        } else if (type === 'AD_STOP_BLOCKED') {
          remainingState.isAd = true;
          if (currentChannel) {
            currentChannel = { ...currentChannel, isAd: true };
          }
          if (state.settings.enabled) {
            renderInPageBar();
            showBarToast('Stop locked during ad', 2400, 'ad');
            showPlayerToast('Stop locked during ad', true, true);
          }
        } else if (type === 'LIVE_HEAD_SKIP_BLOCKED') {
          remainingState.isLive = true;
          remainingState.isAtLiveHead = true;
          if (state.settings.enabled) {
            renderInPageBar();
            showBarToast('Stream is currently at live end', 2400, 'live');
            showPlayerToast('Stream is currently at live end', true, true);
          }
        } else if (type === 'LIVE_DVR_UNAVAILABLE') {
          remainingState.isLive = true;
          remainingState.isDvrSupported = false;
          if (state.settings.enabled) {
            renderInPageBar();
            showBarToast('Rewind unavailable on this live stream', 2400, 'live');
            showPlayerToast('Rewind unavailable on this live stream', true, true);
          }
        } else if (type === 'NON_DVR_FORCED_CATCHUP') {
          sessionOverride = { videoId: null, speed: null };
          const caughtVid =
            (currentChannel && currentChannel.videoId) || (payload && payload.videoId) || null;
          if (caughtVid) {
            nonDvrClampedVideoId = caughtVid;
          }
          remainingState.isLive = true;
          remainingState.isAtLiveHead = true;
          remainingState.isDvrSupported = false;
          remainingState.dvrLagSec = 0;
          remainingState.isPaused = false;
          remainingState.playbackRate = 1.0;
          if (state.settings.enabled) {
            const headSpeed = currentChannel ? getEffectiveSpeedForChannel(currentChannel) : 1.0;
            pushConfigToBridge(headSpeed, Boolean(state.settings.perChannelSpeedEnabled));
            renderInPageBar();
            showPlayerToast('Caught up to Live · 1.0×', true, false);
          }
        } else if (type === 'LIVE_CAUGHT_UP') {
          const fromSeek = Boolean(payload && payload.fromSeek);
          const hadFastRate =
            activeSpeed > 1.01 ||
            Boolean(
              currentChannel &&
                hasActiveSessionOverride(currentChannel.videoId) &&
                sessionOverride.speed > 1.01
            );
          if (
            currentChannel &&
            hasActiveSessionOverride(currentChannel.videoId) &&
            sessionOverride.speed > 1.01
          ) {
            sessionOverride = { videoId: null, speed: null };
          }
          remainingState.isLive = true;
          remainingState.isAtLiveHead = true;
          remainingState.dvrLagSec = 0;
          remainingState.isPaused = false;
          remainingState.playbackRate = 1.0;
          if (state.settings.enabled) {
            const headSpeed = currentChannel ? getEffectiveSpeedForChannel(currentChannel) : 1.0;
            pushConfigToBridge(headSpeed, Boolean(state.settings.perChannelSpeedEnabled));
            renderInPageBar();
            if (fromSeek) {
              showPlayerToast('Synced to Live · 1.0×');
            } else if (hadFastRate) {
              showPlayerToast('Caught up to Live · 1.0×');
            }
          }
        } else if (type === 'TIME_REMAINING_UPDATE' && payload) {
          const prevAd = Boolean(remainingState.isAd);
          const prevLiveAtHead = Boolean(remainingState.isLive && remainingState.isAtLiveHead);
          const prevIsLive = Boolean(remainingState.isLive);
          const prevVideoId = remainingState.videoId;
          const isNewVideo = Boolean(payload.videoId && prevVideoId && payload.videoId !== prevVideoId);
          remainingState = {
            videoId: payload.videoId || null,
            rawRemainingSec:
              typeof payload.rawRemainingSec === 'number' ? payload.rawRemainingSec : null,
            rawDurationSec:
              typeof payload.rawDurationSec === 'number' ? payload.rawDurationSec : null,
            bankedSavedSec: isNewVideo
              ? (typeof payload.bankedSavedSec === 'number' ? payload.bankedSavedSec : 0)
              : (typeof payload.bankedSavedSec === 'number'
                ? payload.bankedSavedSec
                : remainingState.bankedSavedSec || 0),
            savedTimeModel:
              payload.savedTimeModel || {
                visible: false,
                tone: 'neutral',
                text: '',
                title: '',
              },
            playbackRate:
              typeof payload.playbackRate === 'number' ? payload.playbackRate : null,
            isAd: Boolean(payload.isAd),
            isLive: Boolean(payload.isLive),
            isAtLiveHead: Boolean(payload.isAtLiveHead),
            isDvrSupported: payload.isDvrSupported !== false,
            dvrLagSec: typeof payload.dvrLagSec === 'number' ? payload.dvrLagSec : null,
            isPaused: Boolean(payload.isPaused),
            hidden: Boolean(payload.hidden),
          };
          const existingBanner = document.querySelector('.cadence-stopped-banner');
          const isBannerVisible = Boolean(
            existingBanner && existingBanner.classList.contains('cadence-visible')
          );
          const isDifferentBannerVideo = Boolean(
            remainingState.videoId &&
              stoppedBannerVideoId &&
              remainingState.videoId !== stoppedBannerVideoId
          );
          if (isDifferentBannerVideo) {
            if (existingBanner) {
              cancelBannerCopyFade(existingBanner);
              existingBanner.classList.remove('cadence-visible');
            }
            stoppedBannerVideoId = null;
            activeStoppedBannerReason = null;
          } else if (activeStoppedBannerReason === 'manual') {
            if (!remainingState.isPaused && Date.now() > bannerProtectedUntil) {
              if (existingBanner) {
                cancelBannerCopyFade(existingBanner);
                existingBanner.classList.remove('cadence-visible');
              }
              activeStoppedBannerReason = null;
            }
          } else if (activeStoppedBannerReason === 'endcards') {
            // Stay visible while YouTube end cards are shown; END_CARDS_HIDDEN hides on rewind
          } else if (
            !remainingState.isLive &&
            typeof remainingState.rawRemainingSec === 'number' &&
            remainingState.rawRemainingSec > 1.5 &&
            Date.now() > bannerProtectedUntil
          ) {
            if (existingBanner && isBannerVisible) {
              cancelBannerCopyFade(existingBanner);
              existingBanner.classList.remove('cadence-visible');
            }
            activeStoppedBannerReason = null;
          }
          syncManualStopButtonInPlace();
          const nowLiveAtHead = Boolean(remainingState.isLive && remainingState.isAtLiveHead);
          const hasAboveOneOverride = Boolean(
            currentChannel &&
              hasActiveSessionOverride(currentChannel.videoId) &&
              sessionOverride.speed > 1.01
          );
          if (prevAd !== remainingState.isAd) {
            if (!remainingState.isAd && barToastReason === 'ad') {
              hideBarToast();
            }
            if (
              !remainingState.isAd &&
              currentChannel &&
              state.settings.enabled &&
              (state.settings.perChannelSpeedEnabled ||
                hasActiveSessionOverride(currentChannel.videoId))
            ) {
              const restoredSpeed = getEffectiveSpeedForChannel(currentChannel);
              pushConfigToBridge(restoredSpeed, true);
              postToBridge('COMMAND', { action: 'SET_SPEED', speed: restoredSpeed });
            }
            renderInPageBar();
          } else if (nowLiveAtHead && (!prevLiveAtHead || hasAboveOneOverride || activeSpeed > 1.01)) {
            if (hasAboveOneOverride) {
              sessionOverride = { videoId: null, speed: null };
            }
            if (
              currentChannel &&
              state.settings.enabled &&
              (state.settings.perChannelSpeedEnabled ||
                hasActiveSessionOverride(currentChannel.videoId))
            ) {
              const clampedSpeed = getEffectiveSpeedForChannel(currentChannel);
              remainingState.playbackRate = clampedSpeed;
              pushConfigToBridge(clampedSpeed, true);
            }
            renderInPageBar();
          } else if (prevLiveAtHead && !nowLiveAtHead && remainingState.isLive) {
            if (barToastReason === 'live') hideBarToast();
            if (
              currentChannel &&
              state.settings.enabled &&
              (state.settings.perChannelSpeedEnabled ||
                hasActiveSessionOverride(currentChannel.videoId))
            ) {
              const dvrSpeed = getEffectiveSpeedForChannel(currentChannel);
              remainingState.playbackRate = dvrSpeed;
              pushConfigToBridge(dvrSpeed, true);
              if (Math.abs(dvrSpeed - 1.0) > 0.015) {
                postToBridge('COMMAND', { action: 'SET_SPEED', speed: dvrSpeed });
              }
            }
            renderInPageBar();
          } else if (prevIsLive !== remainingState.isLive) {
            if (!remainingState.isLive && barToastReason === 'live') hideBarToast();
            if (
              currentChannel &&
              state.settings.enabled &&
              (state.settings.perChannelSpeedEnabled ||
                hasActiveSessionOverride(currentChannel.videoId))
            ) {
              const nextSpeed = getEffectiveSpeedForChannel(currentChannel);
              remainingState.playbackRate = nextSpeed;
              pushConfigToBridge(nextSpeed, true);
              postToBridge('COMMAND', { action: 'SET_SPEED', speed: nextSpeed });
            }
            renderInPageBar();
          } else {
            updateRemainingReadoutInPlace();
          }
        } else if (type === 'LIVE_HEAD_SPEED_BLOCKED') {
          if (
            currentChannel &&
            hasActiveSessionOverride(currentChannel.videoId) &&
            sessionOverride.speed > 1.01
          ) {
            sessionOverride = { videoId: null, speed: null };
          }
          remainingState.isLive = true;
          remainingState.isAtLiveHead = true;
          remainingState.playbackRate = 1.0;
          if (state.settings.enabled) {
            pushConfigToBridge(1.0, Boolean(state.settings.perChannelSpeedEnabled));
            renderInPageBar();
            showBarToast('Stream is currently at live end', 2400, 'live');
            showPlayerToast('Stream is currently at live end', true, true);
          }
        } else if (type === 'NAVIGATION_PREVIEW' && payload && payload.videoId) {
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
              hidden: true,
            };
          }
          const hasChannelHint = Boolean(
            payload.channelId || payload.handle || payload.channelName
          );
          let previewSpeed = Number(state.settings.defaultSpeed) || 1.0;
          if (!state.settings.enabled || !state.settings.perChannelSpeedEnabled) {
            previewSpeed = 1.0;
          } else if (hasChannelHint) {
            const rule = findMatchingRule(payload);
            previewSpeed = resolveSpeedForRule(rule);
          }
          activeSpeed = clampSpeed(previewSpeed);
          postToBridge('CONFIG_UPDATE', {
            enabled: state.settings.enabled,
            perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
            convertShortsToWatch: state.settings.convertShortsToWatch !== false,
            disableVideoPreviews: state.settings.disableVideoPreviews !== false,
            showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
            showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
            stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
            defaultSpeed: Number(state.settings.defaultSpeed) || 1.0,
            targetSpeed: activeSpeed,
            debugHudEnabled: Boolean(debugHudEnabled),
          });
          if (isWatchLocation()) {
            safeSendMessage({
              type: 'CADENCE_UPDATE_BADGE',
              enabled: Boolean(state.settings.enabled && state.settings.perChannelSpeedEnabled),
              speed: activeSpeed,
            });
          }
        } else if (type === 'VIDEO_DETECTED' && payload) {
          const prevVideoId = currentChannel ? currentChannel.videoId : null;
          const wasChannelAd = Boolean(currentChannel && currentChannel.isAd);
          if (payload.videoId && payload.videoId !== prevVideoId) {
            hideBarToast();
            cancelBannerCopyFade();
            stoppedBannerVideoId = payload.videoId;
            activeStoppedBannerReason = null;
            watchLaterState = { videoId: payload.videoId, status: 'idle' };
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
                savedTimeModel: { visible: false, tone: 'neutral', text: '', title: '' },
                playbackRate: null,
                isAd: Boolean(payload.isAd),
                isLive: Boolean(!payload.isAd && payload.isLive),
                isAtLiveHead: false,
                isDvrSupported: true,
                dvrLagSec: null,
                isPaused: false,
                hidden: true,
              };
            }
            if (!payload.isAd && payload.isLive && !remainingState.isLive) {
              remainingState.isLive = true;
            }
            barMountAttempts = 0;
            const existingBanner = document.querySelector('.cadence-stopped-banner');
            if (existingBanner) {
              existingBanner.classList.remove('cadence-visible');
            }
          }
          remainingState.isAd = Boolean(payload.isAd);
          if (wasChannelAd && !payload.isAd && barToastReason === 'ad') {
            hideBarToast();
          }
          currentChannel = payload;
          applyForCurrentChannel(true);
        } else if (type === 'MANUAL_RATE_CHANGE' && payload) {
          if (!state.settings.enabled) return;
          if (isCurrentAdActive()) {
            renderInPageBar();
            showBarToast('Speed locked during ad', 2400, 'ad');
            showPlayerToast('Speed locked during ad', true, true);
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
            remainingState.playbackRate = 1.0;
            pushConfigToBridge(1.0, true);
            postToBridge('COMMAND', { action: 'SET_SPEED', speed: 1.0 });
            renderInPageBar();
            showBarToast('Stream is currently at live end', 2400, 'live');
            showPlayerToast('Stream is currently at live end', true, true);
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
          const activeVid = currentChannel.videoId || payload.videoId || 'active';
          const wasOverridden = hasActiveSessionOverride(activeVid);

          if (Math.abs(cleanManualSpeed - activeBaselineSpeed) < 0.015) {
            sessionOverride = { videoId: null, speed: null };
            const effectiveBaseline = getEffectiveSpeedForChannel(currentChannel);
            pushConfigToBridge(effectiveBaseline, true);
            renderInPageBar();
            const baselineLabel = liveNow ? 'Live' : matchedRule ? 'Channel Rule' : 'Default';
            showPlayerToast(
              wasOverridden
                ? \`Restored \${formatDisplaySpeed(effectiveBaseline)}× (\${baselineLabel})\`
                : \`\${formatDisplaySpeed(effectiveBaseline)}× · \${baselineLabel}\`
            );
          } else {
            sessionOverride = {
              videoId: activeVid,
              speed: cleanManualSpeed,
            };
            pushConfigToBridge(sessionOverride.speed, true);
            renderInPageBar();
            const suffix = liveNow
              ? matchedRule
                ? \`Live DVR · Rule \${formatDisplaySpeed(vodBaselineSpeed)}× unchanged\`
                : 'Live DVR'
              : matchedRule
                ? \`Rule \${formatDisplaySpeed(vodBaselineSpeed)}× unchanged\`
                : 'This video only';
            showPlayerToast(
              \`Session \${formatDisplaySpeed(sessionOverride.speed)}× · \${suffix}\`
            );
          }
        } else if (type === 'DEBUG_HUD_TICK' && payload) {
          latestBridgeDebugSnapshot = payload;
          if (debugHudEnabled) {
            updateDebugHud();
          }
        } else if (type === 'TIME_SAVED_DELTA' && payload && payload.deltaSec) {
          safeSendMessage({
            type: 'CADENCE_ADD_TIME_SAVED',
            deltaSec: payload.deltaSec,
          });
        } else if (type === 'PLAYBACK_STOPPED') {
          if (payload && typeof payload.bankedSavedSec === 'number') {
            remainingState.bankedSavedSec = payload.bankedSavedSec;
          }
          const stoppedVid =
            (payload && payload.videoId) || (currentChannel && currentChannel.videoId) || null;
          if (stoppedVid) {
            stoppedBannerVideoId = stoppedVid;
            if (watchLaterState.videoId !== stoppedVid) {
              watchLaterState = { videoId: stoppedVid, status: 'idle' };
            }
          }
          if (state.settings && state.settings.showWatchLaterRemoveAction === false) {
            watchLaterState.status = 'idle';
          } else if (payload && payload.watchLaterRemoved) {
            watchLaterState.status = 'removed';
          } else if (payload && payload.inWatchLater && watchLaterState.status !== 'removed') {
            watchLaterState.status = 'available';
          }
          if ((payload && payload.stopReason) === 'manual' || !payload || !payload.stopReason || payload.stopReason === 'auto') {
            remainingState.isPaused = true;
          }
          showStoppedBanner(
            Boolean(payload && payload.hasPlaylist),
            stoppedVid,
            (payload && payload.stopReason) || 'auto'
          );
          syncManualStopButtonInPlace();
        } else if (type === 'END_CARDS_HIDDEN') {
          if (activeStoppedBannerReason === 'endcards') {
            const existingBanner = document.querySelector('.cadence-stopped-banner');
            cancelBannerCopyFade(existingBanner);
            if (existingBanner) {
              existingBanner.classList.remove('cadence-visible');
            }
            activeStoppedBannerReason = null;
            syncManualStopButtonInPlace();
          }
        } else if (type === 'WATCH_LATER_STATUS' && payload) {
          const eventVid = payload.videoId || null;
          const activeBannerVid =
            stoppedBannerVideoId || (currentChannel && currentChannel.videoId) || null;
          if (eventVid && activeBannerVid && eventVid !== activeBannerVid) {
            return;
          }
          const targetVid = eventVid || activeBannerVid;
          if (state.settings && state.settings.showWatchLaterRemoveAction === false) {
            watchLaterState = { videoId: targetVid, status: 'idle' };
          } else if (payload.removed) {
            watchLaterState = { videoId: targetVid, status: 'removed' };
          } else if (payload.error) {
            watchLaterState = { videoId: targetVid, status: 'error' };
          } else if (payload.inWatchLater) {
            watchLaterState = { videoId: targetVid, status: 'available' };
          } else if (watchLaterState.status !== 'removed') {
            watchLaterState = { videoId: targetVid, status: 'idle' };
          }
          const existingBanner = document.querySelector('.cadence-stopped-banner');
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
      if (msg && msg.type === 'CADENCE_GET_ACTIVE_CHANNEL') {
        if (!isWatchLocation()) {
          sendResponse({ channel: null });
          return false;
        }
        if (!currentChannel || !currentChannel.channelName) {
          currentChannel = extractDomChannelFallback();
        }
        const video =
          document.querySelector('ytd-watch-flexy video.html5-main-video') ||
          document.querySelector('#movie_player video.html5-main-video') ||
          document.querySelector('video.html5-main-video');
        const adActive = isCurrentAdActive();
        const baseline = getBaselineSpeedForChannel(currentChannel);
        const liveAtHead = !adActive && isLiveAtHeadForChannel(currentChannel);
        const liveClampedOrPaused =
          adActive ||
          (remainingState.isLive && (remainingState.isAtLiveHead || remainingState.isPaused));
        const liveVideoSpeed = liveClampedOrPaused
          ? getEffectiveSpeedForChannel(currentChannel)
          : video
            ? Math.round(video.playbackRate * 100) / 100
            : activeSpeed;
        if (
          !adActive &&
          !liveClampedOrPaused &&
          currentChannel &&
          hasActiveSessionOverride(currentChannel.videoId) &&
          Math.abs(liveVideoSpeed - baseline) < 0.015
        ) {
          sessionOverride = { videoId: null, speed: null };
          renderInPageBar();
        } else {
          clearSessionOverrideIfMatchesBaseline(currentChannel);
        }
        const rule = findMatchingRule(currentChannel);
        const isSession = hasActiveSessionOverride(currentChannel && currentChannel.videoId);
        const reportedSpeed = adActive
          ? 1.0
          : state.settings.enabled
            ? getEffectiveSpeedForChannel(currentChannel)
            : liveVideoSpeed || activeSpeed;
        sendResponse({
          channel: currentChannel,
          activeSpeed: reportedSpeed,
          matchedRule: rule,
          baselineSpeed: baseline,
          sessionOverrideSpeed: isSession ? sessionOverride.speed : null,
          isAd: adActive,
          isLive: Boolean(!adActive && (remainingState.isLive || liveAtHead)),
          isAtLiveHead: liveAtHead,
          isDvrSupported: remainingState.isDvrSupported !== false,
        });
        return false;
      }
      if (msg && msg.type === 'CADENCE_ENFORCE_AD_LOCK_NOTICE') {
        remainingState.isAd = true;
        renderInPageBar();
        showBarToast('Speed locked during ad', 2400, 'ad');
        showPlayerToast('Speed locked during ad', true, true);
        sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'CADENCE_ENFORCE_LIVE_HEAD_LOCK') {
        if (
          currentChannel &&
          hasActiveSessionOverride(currentChannel.videoId) &&
          sessionOverride.speed > 1.01
        ) {
          sessionOverride = { videoId: null, speed: null };
        }
        remainingState.isLive = true;
        remainingState.isAtLiveHead = true;
        remainingState.playbackRate = 1.0;
        pushConfigToBridge(1.0, true);
        postToBridge('COMMAND', { action: 'SET_SPEED', speed: 1.0 });
        renderInPageBar();
        showBarToast('Stream is currently at live end', 2400, 'live');
        showPlayerToast('Stream is currently at live end', true, true);
        sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'CADENCE_SET_CHANNEL_SPEED') {
        if (isCurrentAdActive()) {
          renderInPageBar();
          showBarToast('Speed locked during ad', 2400, 'ad');
          showPlayerToast('Speed locked during ad', true, true);
          sendResponse({ ok: false, blockedDuringAd: true });
          return false;
        }
        const targetMeta = msg.channel || currentChannel || extractDomChannelFallback();
        if (targetMeta) {
          currentChannel = targetMeta;
          const requestedSpeed = clampSpeed(msg.speed);
          if (isLiveAtHeadForChannel(targetMeta) && requestedSpeed > 1.01) {
            sessionOverride = { videoId: null, speed: null };
            remainingState.playbackRate = 1.0;
            pushConfigToBridge(1.0, true);
            postToBridge('COMMAND', { action: 'SET_SPEED', speed: 1.0 });
            renderInPageBar();
            showBarToast('Stream is currently at live end', 2400, 'live');
            showPlayerToast('Stream is currently at live end', true, true);
            sendResponse({ ok: false, blockedAtLiveHead: true });
            return false;
          }
          hideBarToast();
          nonDvrClampedVideoId = null;
          const keepLiveCatchup =
            isLiveStreamForChannel(targetMeta) &&
            targetMeta.videoId &&
            Math.abs(requestedSpeed - 1.0) > 0.015;
          sessionOverride = keepLiveCatchup
            ? { videoId: targetMeta.videoId, speed: requestedSpeed }
            : { videoId: null, speed: null };
          remainingState.playbackRate = requestedSpeed;
          pushConfigToBridge(requestedSpeed, true);
          postToBridge('COMMAND', {
            action: 'SET_SPEED',
            speed: requestedSpeed,
            fromUserGesture: true,
          });
          renderInPageBar();
          saveChannelSpeed(targetMeta, requestedSpeed, msg.presetId || 'custom').then((ok) => {
            if (ok) {
              const appliedSpeed = getEffectiveSpeedForChannel(targetMeta);
              remainingState.playbackRate = appliedSpeed;
              renderInPageBar();
              showPlayerToast(\`Saved \${formatDisplaySpeed(requestedSpeed)}× for \${targetMeta.channelName}\`);
            }
            try {
              sendResponse({ ok: Boolean(ok) });
            } catch (_) {}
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
      if (area !== 'local') return;
      let shouldUpdateBarOnly = false;
      let shouldReapplyChannel = false;

      if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === 'number') {
        state.totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
        shouldUpdateBarOnly = true;
      }
      if (changes.savedTimeByDay && typeof changes.savedTimeByDay.newValue === 'object') {
        state.savedTimeByDay = changes.savedTimeByDay.newValue || {};
        shouldUpdateBarOnly = true;
      }
      if (changes.pendingUpdateNoticeVersion) {
        state.pendingUpdateNoticeVersion =
          typeof changes.pendingUpdateNoticeVersion.newValue === 'string'
            ? changes.pendingUpdateNoticeVersion.newValue
            : '';
        renderUpdateNoticeBanner();
      }

      if (changes.settings) {
        state.settings = changes.settings.newValue;
        syncPreviewBlockerStyle();
        const existingBanner = document.querySelector('.cadence-stopped-banner');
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

        postToBridge('CONFIG_UPDATE', {
          enabled: state.settings.enabled,
          perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
          convertShortsToWatch: state.settings.convertShortsToWatch !== false,
          disableVideoPreviews: state.settings.disableVideoPreviews !== false,
          showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
          showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
          defaultTheaterMode:
            state.settings.defaultTheaterMode === 'shorts' ||
            state.settings.defaultTheaterMode === 'always'
              ? state.settings.defaultTheaterMode
              : 'off',
          hasSessionOverride: Boolean(
            currentChannel && hasActiveSessionOverride(currentChannel.videoId)
          ),
          stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
          defaultSpeed: Number(state.settings.defaultSpeed) || 1.0,
          targetSpeed: activeSpeed,
          debugHudEnabled: Boolean(debugHudEnabled),
        });
        applyForCurrentChannel(false);
      } else if (shouldUpdateBarOnly) {
        const bar = document.getElementById('cadence-watch-bar');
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
    'settings',
    'presets',
    'rules',
    'totalTimeSavedSec',
    'savedTimeByDay',
    'pendingUpdateNoticeVersion',
  ]).then((stored) => {
    if (!stored || isDestroyed || !isExtensionContextValid()) return;
    if (stored.settings) state.settings = stored.settings;
    if (stored.presets) state.presets = stored.presets;
    if (stored.rules) state.rules = stored.rules;
    if (typeof stored.totalTimeSavedSec === 'number') {
      state.totalTimeSavedSec = Math.max(0, Math.floor(stored.totalTimeSavedSec));
    }
    if (stored.savedTimeByDay && typeof stored.savedTimeByDay === 'object') {
      state.savedTimeByDay = stored.savedTimeByDay;
    }
    state.pendingUpdateNoticeVersion =
      typeof stored.pendingUpdateNoticeVersion === 'string' ? stored.pendingUpdateNoticeVersion : '';

    syncPreviewBlockerStyle();

    if (maybeRedirectShortsInContent()) return;

    postToBridge('CONFIG_UPDATE', {
      enabled: state.settings.enabled,
      perChannelSpeedEnabled: state.settings.perChannelSpeedEnabled,
      convertShortsToWatch: state.settings.convertShortsToWatch !== false,
      disableVideoPreviews: state.settings.disableVideoPreviews !== false,
      showWatchLaterRemoveAction: state.settings.showWatchLaterRemoveAction !== false,
      showEndBannerOnEndCards: Boolean(state.settings.showEndBannerOnEndCards),
      defaultTheaterMode:
        state.settings.defaultTheaterMode === 'shorts' ||
        state.settings.defaultTheaterMode === 'always'
          ? state.settings.defaultTheaterMode
          : 'off',
      stopAfterVideoEnds: state.settings.stopAfterVideoEnds,
      defaultSpeed: Number(state.settings.defaultSpeed) || 1.0,
      targetSpeed: activeSpeed,
      debugHudEnabled: Boolean(debugHudEnabled),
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
    postToBridge('COMMAND', { action: 'FORCE_DETECT' });
  });
})();
`;

  const contentCss = `.cadence-update-notice {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  margin: 2px 0 6px 0;
  padding: 7px 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  font-family: Roboto, Arial, sans-serif;
  font-size: 12px;
  color: #0f172a;
}

.cadence-update-notice::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    #dc2626 0%,
    rgba(220, 38, 38, 0.7) 42%,
    rgba(220, 38, 38, 0.14) 78%,
    rgba(220, 38, 38, 0) 100%
  );
  pointer-events: none;
}

html[dark] .cadence-update-notice {
  background: #0b0f19;
  border-color: rgba(51, 65, 85, 0.9);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
  color: #cbd5e1;
}

.cadence-update-notice-lead {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1 1 auto;
}

.cadence-update-notice-lead .cadence-brand-emblem {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.cadence-update-notice-copy {
  margin: 0;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  line-height: 1.35;
}

.cadence-update-notice-title {
  font-weight: 600;
  color: #0f172a;
}

html[dark] .cadence-update-notice-title {
  color: #f1f5f9;
}

.cadence-update-notice-sep {
  margin: 0 6px;
  color: #64748b;
}

.cadence-update-notice-summary {
  color: #475569;
}

html[dark] .cadence-update-notice-summary {
  color: #94a3b8;
}

.cadence-update-notice-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cadence-update-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.42);
  background: rgba(255, 255, 255, 0.85);
  color: #1e293b;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.cadence-update-btn:hover {
  background: rgba(15, 23, 42, 0.08);
  color: #0f172a;
}

html[dark] .cadence-update-btn {
  border-color: #334155;
  background: #111827;
  color: #e2e8f0;
}

html[dark] .cadence-update-btn:hover {
  background: #1e293b;
  color: #ffffff;
}

.cadence-update-btn.is-primary {
  border-color: rgba(225, 29, 72, 0.72);
  background: rgba(255, 241, 242, 0.92);
  color: #9f1239;
  font-weight: 600;
}

.cadence-update-btn.is-primary:hover {
  background: #ffe4e6;
  border-color: #be123c;
  color: #881337;
}

html[dark] .cadence-update-btn.is-primary {
  border-color: rgba(251, 113, 133, 0.78);
  background: rgba(30, 41, 59, 0.9);
  color: #ffe4e6;
}

html[dark] .cadence-update-btn.is-primary:hover {
  background: rgba(51, 65, 85, 0.95);
  border-color: #fda4af;
  color: #ffffff;
}

.cadence-update-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.cadence-update-close:hover {
  background: rgba(15, 23, 42, 0.08);
  color: #0f172a;
}

html[dark] .cadence-update-close {
  color: #94a3b8;
}

html[dark] .cadence-update-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #f8fafc;
}

.cadence-watch-bar {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  box-sizing: border-box;
  margin: 2px 0 6px 0;
  padding: 7px 14px 6px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  font-family: Roboto, Arial, sans-serif;
  font-size: 12px;
  color: #0f172a;
}

.cadence-watch-bar button,
.cadence-update-notice button {
  box-sizing: border-box;
}

.cadence-watch-bar.is-collapsed {
  padding: 5px 12px 4px;
  gap: 0;
}

.cadence-watch-bar::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: linear-gradient(
    270deg,
    #dc2626 0%,
    rgba(220, 38, 38, 0.72) 32%,
    rgba(220, 38, 38, 0.14) 68%,
    rgba(220, 38, 38, 0) 100%
  );
  pointer-events: none;
}

html[dark] .cadence-watch-bar {
  background: #0b0f19;
  border-color: rgba(51, 65, 85, 0.9);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  color: #f1f5f9;
}

html[dark] .cadence-watch-bar.is-collapsed {
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
}

.cadence-brand-sizer {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
  pointer-events: none;
  user-select: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  white-space: nowrap;
}

.cadence-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 3px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
}

html[dark] .cadence-row-top {
  border-bottom-color: rgba(30, 41, 59, 0.95);
}

.cadence-row-top-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}

.cadence-source-readout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.cadence-source-label {
  font-weight: 500;
  color: #475569;
}

html[dark] .cadence-source-label {
  color: #94a3b8;
}

.cadence-source-sep {
  color: #94a3b8;
}

html[dark] .cadence-source-sep {
  color: #475569;
}

.cadence-rate-grid {
  display: inline-grid;
  align-items: center;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.cadence-rate-sizer,
.cadence-rate-value {
  grid-area: 1 / 1;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.cadence-rate-sizer {
  visibility: hidden;
  pointer-events: none;
  user-select: none;
}

.cadence-source-readout.is-live .cadence-source-label {
  color: #334155;
}

html[dark] .cadence-source-readout.is-live .cadence-source-label {
  color: #cbd5e1;
}

.cadence-source-readout.is-rule .cadence-source-label {
  color: #0369a1;
}

html[dark] .cadence-source-readout.is-rule .cadence-source-label {
  color: rgba(125, 211, 252, 0.95);
}

.cadence-source-readout.is-rule .cadence-rate-value {
  color: #0284c7;
}

html[dark] .cadence-source-readout.is-rule .cadence-rate-value {
  color: #7dd3fc;
}

.cadence-source-readout.is-highlighted .cadence-source-label {
  color: #b45309;
}

html[dark] .cadence-source-readout.is-highlighted .cadence-source-label {
  color: rgba(252, 211, 77, 0.9);
}

.cadence-source-readout.is-highlighted .cadence-rate-value {
  color: #ea580c;
}

html[dark] .cadence-source-readout.is-highlighted .cadence-rate-value {
  color: #fdba74;
}

.cadence-ad-paused-note {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 500;
  color: #b45309;
  white-space: nowrap;
}

html[dark] .cadence-ad-paused-note {
  color: rgba(252, 211, 77, 0.9);
}

.cadence-row-top-right {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cadence-brand-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 20px;
  border: none;
  border-radius: 5px;
  background: transparent;
  padding: 0 6px;
  color: rgba(71, 85, 105, 0.92);
  font-family: inherit;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}

html[dark] .cadence-brand-btn {
  color: #cbd5e1;
}

.cadence-brand-btn:hover {
  background: rgba(148, 163, 184, 0.14);
  color: #0f172a;
}

html[dark] .cadence-brand-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #ffffff;
}

.cadence-brand-emblem {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.cadence-brand-name {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #0f172a;
  transition: color 140ms ease;
}

html[dark] .cadence-brand-name {
  color: #f8fafc;
}

.cadence-brand-btn:hover .cadence-brand-name {
  color: #020617;
}

html[dark] .cadence-brand-btn:hover .cadence-brand-name {
  color: #ffffff;
}

.cadence-brand-sep {
  display: inline-block;
  width: 1.5px;
  height: 12px;
  border-radius: 999px;
  background: #dc2626;
  margin: 0 1px;
  flex-shrink: 0;
}

.cadence-brand-tagline {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  font-style: italic;
  color: #64748b;
}

html[dark] .cadence-brand-tagline {
  color: #94a3b8;
}

html[dark] .cadence-brand-btn:hover .cadence-brand-tagline {
  color: #cbd5e1;
}

.cadence-brand-btn.is-tagline-collapsed .cadence-brand-sep,
.cadence-brand-btn.is-tagline-collapsed .cadence-brand-tagline {
  display: none;
}

.cadence-watch-bar.is-collapsed.is-compact-emblem-only .cadence-brand-name {
  display: none;
}

.cadence-collapse-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid rgba(148, 163, 184, 0.34);
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.04);
  color: #475569;
  flex-shrink: 0;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

html[dark] .cadence-collapse-btn {
  border-color: rgba(51, 65, 85, 0.85);
  background: rgba(7, 10, 18, 0.9);
  color: #cbd5e1;
}

.cadence-collapse-btn:hover {
  background: rgba(148, 163, 184, 0.2);
  border-color: rgba(100, 116, 139, 0.45);
  color: #0f172a;
}

html[dark] .cadence-collapse-btn:hover {
  background: #1e293b;
  border-color: #64748b;
  color: #ffffff;
}

.cadence-collapse-icon {
  width: 12px;
  height: 12px;
  display: block;
}

.cadence-row-compact {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 20px;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
}

.cadence-compact-left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 0 1 auto;
  white-space: nowrap;
  overflow: hidden;
}

.cadence-row-compact .cadence-ad-paused-note {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cadence-source-short {
  display: none;
}

.cadence-watch-bar.is-collapsed.is-compact-abbreviated .cadence-source-full {
  display: none;
}

.cadence-watch-bar.is-collapsed.is-compact-abbreviated .cadence-source-short {
  display: inline;
}

.cadence-compact-saved-wrap,
.cadence-row3-saved-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  white-space: nowrap;
}

.cadence-watch-bar.is-collapsed .cadence-saved-time,
.cadence-row3-saved-wrap .cadence-saved-time {
  margin-left: 0;
}

.cadence-watch-bar.is-collapsed.is-compact-saved-hidden .cadence-compact-saved-wrap {
  display: none !important;
}

.cadence-compact-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  margin-left: auto;
}

.cadence-compact-group-sep {
  width: 1px;
  height: 14px;
  background: rgba(148, 163, 184, 0.34);
  flex-shrink: 0;
}

html[dark] .cadence-compact-group-sep {
  background: rgba(51, 65, 85, 0.9);
}

.cadence-compact-capsule {
  display: inline-flex;
  align-items: center;
  height: 20px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  overflow: hidden;
  flex-shrink: 0;
}

html[dark] .cadence-compact-capsule {
  border-color: rgba(51, 65, 85, 0.75);
  background: rgba(7, 10, 18, 0.9);
}

.cadence-compact-capsule > * + * {
  border-left: 1px solid rgba(148, 163, 184, 0.25) !important;
}

html[dark] .cadence-compact-capsule > * + * {
  border-left-color: #1e293b !important;
}

.cadence-compact-capsule-btn {
  height: 100%;
  border: none !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: inherit;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 600;
}

.cadence-compact-capsule-btn:not(.is-ad-blocked):not(.is-live-blocked):hover,
.cadence-compact-capsule .cadence-seek-btn:not(.is-ad-blocked):not(.is-live-blocked):hover {
  background: rgba(148, 163, 184, 0.22) !important;
}

html[dark] .cadence-compact-capsule-btn:not(.is-ad-blocked):not(.is-live-blocked):hover,
html[dark] .cadence-compact-capsule .cadence-seek-btn:not(.is-ad-blocked):not(.is-live-blocked):hover {
  background: rgba(255, 255, 255, 0.1) !important;
  color: #ffffff;
}

.cadence-seek-btn-icon {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 100%;
  padding: 0 7px;
}

.cadence-row-compact .cadence-row-top-right {
  margin-left: 0;
}

.cadence-row-compact:not(.is-stop-compact) .cadence-manual-stop-btn {
  min-width: 54px;
  justify-content: center;
}

.cadence-row-compact.is-stop-compact .cadence-manual-stop-label {
  display: none;
}

.cadence-row-compact.is-stop-compact .cadence-manual-stop-btn {
  padding: 0 6px;
  gap: 0;
}

.cadence-row-mid {
  position: relative;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cadence-manual-stop-sizer {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
  pointer-events: none;
  user-select: none;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  padding-left: 6px;
}

.cadence-row-bot {
  position: relative;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 5px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
}

html[dark] .cadence-row-bot {
  border-top-color: rgba(30, 41, 59, 0.8);
}

.cadence-global-saved-sizer {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
  pointer-events: none;
  user-select: none;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  padding-right: 16px;
}

.cadence-bar-buttons {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.cadence-fine-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cadence-row-bot-right {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  flex-shrink: 0;
}

.cadence-bar-global-saved-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  flex-shrink: 0;
}

.cadence-bar-global-saved {
  border: none;
  background: transparent;
  padding: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  font-style: normal;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: #059669;
  cursor: pointer;
  transition: color 140ms ease;
}

.cadence-bar-global-saved:hover {
  color: #047857;
}

html[dark] .cadence-bar-global-saved {
  color: #34d399;
}

html[dark] .cadence-bar-global-saved:hover {
  color: #6ee7b7;
}

.cadence-row3-sep {
  width: 1px;
  height: 12px;
  background: rgba(148, 163, 184, 0.34);
  flex-shrink: 0;
}

html[dark] .cadence-row3-sep {
  background: rgba(51, 65, 85, 0.9);
}

.cadence-row-bot.is-global-saved-hidden .cadence-bar-global-saved-wrap {
  display: none !important;
}

.cadence-bar-divider {
  width: 1px;
  height: 12px;
  background: rgba(148, 163, 184, 0.34);
  flex-shrink: 0;
}

html[dark] .cadence-bar-divider {
  background: rgba(51, 65, 85, 0.9);
}

.cadence-remaining-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.cadence-remaining-slot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  padding: 0;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 1.2;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  cursor: default;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

html[dark] .cadence-remaining-slot {
  color: #94a3b8;
}

.cadence-remaining-slot:disabled {
  cursor: default;
}

.cadence-remaining-slot.is-live-head:disabled {
  color: #0f172a;
  font-weight: 600;
}

html[dark] .cadence-remaining-slot.is-live-head:disabled {
  color: #f1f5f9;
}

.cadence-remaining-slot.is-clickable {
  height: 20px;
  padding: 0 7px;
  border-color: rgba(148, 163, 184, 0.36);
  background: rgba(15, 23, 42, 0.04);
  color: #0f172a;
  cursor: pointer;
}

html[dark] .cadence-remaining-slot.is-clickable {
  border-color: #334155;
  background: rgba(7, 10, 18, 0.9);
  color: #e2e8f0;
}

.cadence-remaining-slot.is-clickable:hover {
  background: rgba(148, 163, 184, 0.2);
  border-color: rgba(14, 165, 233, 0.6);
}

html[dark] .cadence-remaining-slot.is-clickable:hover {
  background: #1e293b;
  border-color: rgba(56, 189, 248, 0.6);
}

.cadence-remaining-slot.is-nodvr-warning {
  font-family: Roboto, Arial, sans-serif;
  font-weight: 500;
  color: #b45309;
  background: rgba(245, 158, 11, 0.1);
  border-color: rgba(245, 158, 11, 0.38);
}

html[dark] .cadence-remaining-slot.is-nodvr-warning {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.44);
}

.cadence-remaining-slot.is-nodvr-warning:hover {
  background: rgba(245, 158, 11, 0.22);
  border-color: rgba(245, 158, 11, 0.65);
}

html[dark] .cadence-remaining-slot.is-nodvr-warning:hover {
  background: rgba(245, 158, 11, 0.24);
  border-color: rgba(251, 191, 36, 0.7);
}

.cadence-remaining-warn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #d97706;
}

html[dark] .cadence-remaining-warn-icon {
  color: #fbbf24;
}

.cadence-remaining-warn-icon .cadence-toast-warn-icon {
  width: 12px;
  height: 12px;
}

.cadence-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.cadence-live-dot.is-head {
  background: #ef4444;
}

.cadence-live-dot.is-behind {
  background: #fbbf24;
}

.cadence-remaining-time-grid {
  display: inline-grid;
  align-items: center;
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.cadence-remaining-sizer,
.cadence-remaining-time {
  grid-area: 1 / 1;
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.cadence-remaining-sizer {
  visibility: hidden;
  pointer-events: none;
  user-select: none;
}

.cadence-speed-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.025);
  color: #475569;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease;
}

html[dark] .cadence-speed-chip {
  border-color: rgba(51, 65, 85, 0.4);
  background: rgba(30, 41, 59, 0.35);
  color: #94a3b8;
}

.cadence-speed-chip:hover {
  background: rgba(15, 23, 42, 0.08);
  border-color: rgba(100, 116, 139, 0.45);
  color: #0f172a;
}

html[dark] .cadence-speed-chip:hover {
  background: rgba(30, 41, 59, 0.85);
  border-color: rgba(100, 116, 139, 0.8);
  color: #ffffff;
}

.cadence-speed-chip.active {
  border: 1.5px solid rgba(225, 29, 72, 0.72);
  background: rgba(255, 241, 242, 0.92);
  color: #9f1239;
}

html[dark] .cadence-speed-chip.active {
  border: 1.5px solid rgba(251, 113, 133, 0.8);
  background: rgba(30, 41, 59, 0.9);
  color: #ffe4e6;
}

.cadence-speed-chip.active:hover {
  background: #ffe4e6;
  border-color: #be123c;
  color: #881337;
}

html[dark] .cadence-speed-chip.active:hover {
  background: rgba(51, 65, 85, 0.95);
  border-color: #fda4af;
  color: #ffffff;
}

.cadence-seek-group {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cadence-seek-capsule {
  display: inline-flex;
  align-items: center;
  height: 20px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  overflow: hidden;
  transition: opacity 140ms ease;
}

html[dark] .cadence-seek-capsule {
  border-color: rgba(51, 65, 85, 0.75);
  background: rgba(7, 10, 18, 0.9);
}

.cadence-seek-capsule > * + * {
  border-left: 1px solid rgba(148, 163, 184, 0.25);
}

html[dark] .cadence-seek-capsule > * + * {
  border-left-color: #1e293b;
}

.cadence-seek-icon-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 6px;
  color: #64748b;
  user-select: none;
}

html[dark] .cadence-seek-icon-cell {
  color: #94a3b8;
}

.cadence-seek-icon {
  width: 12px;
  height: 12px;
  display: block;
}

.cadence-seek-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  border: none;
  background: transparent;
  color: #1e293b;
  padding: 0 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

html[dark] .cadence-seek-btn {
  color: #e2e8f0;
}

.cadence-seek-capsule:not(.is-ad-blocked):not(.is-live-blocked) .cadence-seek-btn:hover {
  background: rgba(148, 163, 184, 0.22);
}

html[dark] .cadence-seek-capsule:not(.is-ad-blocked):not(.is-live-blocked) .cadence-seek-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

.cadence-manual-stop-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  gap: 4px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.36);
  background: rgba(15, 23, 42, 0.05);
  color: #0f172a;
  padding: 0 8px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease;
}

html[dark] .cadence-manual-stop-btn {
  border-color: rgba(71, 85, 105, 0.8);
  background: rgba(15, 23, 42, 0.9);
  color: #f1f5f9;
}

.cadence-manual-stop-btn.is-resume-play {
  border-color: rgba(16, 185, 129, 0.48);
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
}

html[dark] .cadence-manual-stop-btn.is-resume-play {
  border-color: rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.1);
  color: #a7f3d0;
}

.cadence-manual-stop-btn.is-resume-play:not(:disabled):hover {
  background: rgba(16, 185, 129, 0.2);
}

.cadence-manual-stop-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

html[dark] .cadence-manual-stop-btn:disabled {
  border-color: #1e293b;
  background: rgba(15, 23, 42, 0.6);
  color: #64748b;
}

.cadence-manual-stop-btn:not(.is-ad-blocked):not(.is-resume-play):not(:disabled):hover {
  border-color: rgba(239, 68, 68, 0.55);
  background: rgba(239, 68, 68, 0.12);
}

html[dark] .cadence-manual-stop-btn:not(.is-ad-blocked):not(.is-resume-play):not(:disabled):hover {
  border-color: rgba(239, 68, 68, 0.6);
  background: rgba(239, 68, 68, 0.12);
  color: #ffffff;
}

.cadence-stop-icon {
  width: 10px;
  height: 10px;
  display: block;
  flex-shrink: 0;
}

.cadence-row-mid.is-stop-compact .cadence-manual-stop-label {
  display: none;
}

.cadence-row-mid.is-stop-compact .cadence-manual-stop-btn {
  padding: 0 6px;
  gap: 0;
}

.cadence-step-chip {
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  color: #1e293b;
  padding: 0 6px;
  height: 20px;
  border-radius: 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background 140ms ease, opacity 140ms ease, border-color 140ms ease, color 140ms ease;
}

html[dark] .cadence-step-chip {
  color: #e2e8f0;
}

.cadence-reset-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: transparent;
  color: #64748b;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background 140ms ease, opacity 140ms ease, border-color 140ms ease, color 140ms ease;
}

html[dark] .cadence-reset-chip {
  border-color: #1e293b;
  color: #64748b;
}

.cadence-step-chip:hover {
  background: rgba(148, 163, 184, 0.22);
}

html[dark] .cadence-step-chip:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

.cadence-reset-chip.is-active {
  border-color: rgba(217, 119, 6, 0.5);
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
  opacity: 1;
}

html[dark] .cadence-reset-chip.is-active {
  border-color: rgba(251, 191, 36, 0.55);
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
}

.cadence-reset-chip.is-active:hover {
  background: rgba(245, 158, 11, 0.2);
}

.cadence-saved-time {
  margin-left: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: #64748b;
}

.cadence-saved-time.is-saved {
  color: #059669;
  font-weight: 600;
}

html[dark] .cadence-saved-time.is-saved {
  color: #34d399;
}

.cadence-rule-slot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-style: italic;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.cadence-rule-status {
  font-size: 11px;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}

html[dark] .cadence-rule-status {
  color: #94a3b8;
}

.cadence-rule-rate {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-style: normal;
  font-weight: 600;
  color: #0284c7;
}

html[dark] .cadence-rule-rate {
  color: #7dd3fc;
}

.cadence-rule-action-btn {
  display: inline-flex;
  align-items: center;
  height: 20px;
  gap: 4px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.04);
  color: #334155;
  font-family: inherit;
  font-style: italic;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease;
}

html[dark] .cadence-rule-action-btn {
  border-color: rgba(51, 65, 85, 0.85);
  background: rgba(7, 10, 18, 0.8);
  color: #cbd5e1;
}

.cadence-rule-action-btn:hover {
  background: rgba(148, 163, 184, 0.2);
}

html[dark] .cadence-rule-action-btn.is-clear:hover {
  border-color: rgba(239, 68, 68, 0.5);
  background: rgba(239, 68, 68, 0.1);
  color: #fecaca;
}

.cadence-rule-action-btn.is-save {
  border-color: rgba(14, 165, 233, 0.42);
  background: rgba(14, 165, 233, 0.1);
  color: #0369a1;
}

html[dark] .cadence-rule-action-btn.is-save {
  border-color: rgba(56, 189, 248, 0.4);
  background: rgba(14, 165, 233, 0.1);
  color: #bae6fd;
}

.cadence-rule-action-btn.is-save:not(.is-ad-blocked):hover {
  background: rgba(14, 165, 233, 0.18);
  border-color: rgba(14, 165, 233, 0.6);
}

html[dark] .cadence-rule-action-btn.is-save:not(.is-ad-blocked):hover {
  background: rgba(14, 165, 233, 0.2);
  border-color: rgba(125, 211, 252, 0.6);
  color: #e0f2fe;
}

.cadence-rule-action-btn.is-update {
  border-color: rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.1);
  color: #b45309;
}

html[dark] .cadence-rule-action-btn.is-update {
  border-color: rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.1);
  color: #fde68a;
}

.cadence-rule-action-btn.is-update:hover {
  background: rgba(245, 158, 11, 0.2);
}

.cadence-rule-plus {
  color: #0284c7;
  font-style: normal;
  font-weight: 700;
}

html[dark] .cadence-rule-plus {
  color: #38bdf8;
}

.cadence-rule-clear-x {
  font-style: normal;
  opacity: 0.72;
}

.cadence-speed-chip.is-live-blocked:not(.active),
.cadence-step-chip.is-live-blocked,
.cadence-seek-btn.is-live-blocked,
.cadence-seek-capsule.is-live-blocked,
.cadence-seek-capsule.is-live-blocked .cadence-seek-btn,
.cadence-speed-chip.is-ad-blocked,
.cadence-step-chip.is-ad-blocked,
.cadence-seek-btn.is-ad-blocked,
.cadence-reset-chip.is-ad-blocked,
.cadence-seek-capsule.is-ad-blocked,
.cadence-seek-capsule.is-ad-blocked .cadence-seek-btn,
.cadence-manual-stop-btn.is-ad-blocked,
.cadence-rule-action-btn.is-ad-blocked {
  opacity: 0.4;
  cursor: not-allowed;
}

html[dark] .cadence-speed-chip.is-live-blocked:not(.active),
html[dark] .cadence-speed-chip.is-ad-blocked {
  border-color: rgba(30, 41, 59, 0.75);
  background: rgba(15, 23, 42, 0.4);
  color: #64748b;
}

.cadence-speed-chip.is-live-blocked:not(.active):hover,
.cadence-step-chip.is-live-blocked:hover,
.cadence-seek-btn.is-live-blocked:hover,
.cadence-seek-capsule.is-live-blocked:hover,
.cadence-speed-chip.is-ad-blocked:hover,
.cadence-step-chip.is-ad-blocked:hover,
.cadence-seek-btn.is-ad-blocked:hover,
.cadence-reset-chip.is-ad-blocked:hover,
.cadence-seek-capsule.is-ad-blocked:hover,
.cadence-manual-stop-btn.is-ad-blocked:hover,
.cadence-rule-action-btn.is-ad-blocked:hover {
  opacity: 0.7;
  background: rgba(245, 158, 11, 0.12) !important;
}

.cadence-reset-chip:disabled {
  opacity: 0.55;
  cursor: default;
}

.cadence-toast-warn-icon {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  color: #f59e0b;
}

.cadence-bar-toast {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2200;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 6px;
  background: #111827;
  border: 1px solid rgba(245, 158, 11, 0.52);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.36);
  color: #fde68a;
  font-family: Roboto, Arial, sans-serif;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
              transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
}

.cadence-bar-toast.cadence-visible {
  opacity: 1;
  transform: translateY(0);
}

.cadence-player-toast {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
  font-family: Roboto, Arial, sans-serif;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1),
              transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
}

.cadence-player-toast.is-warning {
  background: rgba(17, 24, 39, 0.95);
  border-color: rgba(245, 158, 11, 0.52);
  color: #fde68a;
}

.cadence-player-toast.cadence-visible {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .cadence-bar-toast,
  .cadence-player-toast {
    transition: none;
  }
}

.cadence-debug-hud {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 1205;
  width: min(392px, calc(100% - 28px));
  border-radius: 8px;
  overflow: hidden;
  background: rgba(10, 14, 23, 0.91);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.52);
  color: #e2e8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 1.38;
  font-variant-numeric: tabular-nums;
  pointer-events: auto;
  user-select: text;
}

.cadence-debug-hud::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    #dc2626 0%,
    rgba(220, 38, 38, 0.65) 50%,
    rgba(220, 38, 38, 0.1) 85%,
    rgba(220, 38, 38, 0) 100%
  );
  pointer-events: none;
}

.cadence-hud-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
}

.cadence-hud-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #f8fafc;
}

.cadence-hud-dot {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: #ef4444;
  flex-shrink: 0;
}

.cadence-hud-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cadence-hud-btn {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #f1f5f9;
  border-radius: 4px;
  padding: 2px 7px;
  font-family: inherit;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}

.cadence-hud-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.28);
}

.cadence-hud-btn.is-copied {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.6);
  color: #6ee7b7;
}

.cadence-hud-close {
  padding: 2px 6px;
  font-size: 12px;
  line-height: 1.15;
}

.cadence-hud-body {
  padding: 7px 10px 8px;
}

.cadence-hud-sec {
  margin-top: 6px;
  margin-bottom: 2px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #94a3b8;
}

.cadence-hud-sec:first-child {
  margin-top: 0;
}

.cadence-hud-grid {
  display: grid;
  grid-template-columns: 112px 1fr;
  gap: 1.5px 8px;
}

.cadence-hud-k {
  color: #94a3b8;
  white-space: nowrap;
}

.cadence-hud-v {
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cadence-hud-v.is-ok {
  color: #34d399;
}

.cadence-hud-v.is-warn {
  color: #fbbf24;
}

.cadence-hud-v.is-alert {
  color: #f87171;
}

.cadence-hud-v.is-dim {
  color: #94a3b8;
}

.cadence-watch-bar button:focus,
.cadence-stopped-banner button:focus {
  outline: none;
}

.cadence-watch-bar button:focus:not(:focus-visible),
.cadence-stopped-banner button:focus:not(:focus-visible) {
  outline: none;
  box-shadow: none;
}

.cadence-watch-bar button:focus-visible,
.cadence-stopped-banner button:focus-visible {
  outline: 2px solid rgba(248, 113, 113, 0.85);
  outline-offset: 1px;
}

.cadence-watch-bar .cadence-brand-btn:focus-visible,
.cadence-watch-bar .cadence-collapse-btn:focus-visible {
  outline-offset: -1px;
  border-radius: 4px;
}

.cadence-stopped-banner {
  position: absolute;
  left: clamp(20px, 4.5%, 56px);
  right: clamp(20px, 4.5%, 56px);
  bottom: 68px;
  z-index: 1200;
  overflow: hidden;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px clamp(12px, 2.2%, 24px) 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #f8fafc;
  font-family: Roboto, Arial, sans-serif;
  font-size: 13px;
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 160ms ease, transform 160ms ease;
}

.cadence-stopped-banner::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: linear-gradient(
    90deg,
    #dc2626 0%,
    rgba(220, 38, 38, 0.72) 45%,
    rgba(220, 38, 38, 0.16) 80%,
    rgba(220, 38, 38, 0) 100%
  );
  pointer-events: none;
}

.cadence-stopped-banner.cadence-visible {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}

.cadence-stopped-text {
  flex: 1 1 auto;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  line-height: 1.35;
}

.cadence-stopped-emblem {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.cadence-stopped-emblem .cadence-brand-emblem {
  width: 15px;
  height: 15px;
  display: block;
}

.cadence-stopped-copy {
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  opacity: 1;
  transition: opacity 160ms ease;
}

.cadence-stopped-copy.is-fading {
  opacity: 0;
}

.cadence-stopped-saved-wrap[hidden] {
  display: none;
}

.cadence-stopped-saved {
  color: #34d399;
  font-weight: 700;
  font-size: 13.5px;
  font-variant-numeric: tabular-nums;
}

.cadence-stopped-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 10px;
  margin-left: auto;
  flex-shrink: 0;
}

.cadence-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  padding: 5px 9px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease;
}

.cadence-btn[hidden] {
  display: none;
}

.cadence-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
}

.cadence-banner-icon,
.cadence-stopped-banner .cadence-seek-icon {
  width: 13px;
  height: 13px;
  display: block;
  flex-shrink: 0;
}

.cadence-wl-label-short {
  display: none;
}

.cadence-stopped-banner:not([data-banner-tier='0']) {
  gap: 10px;
}

.cadence-stopped-banner:not([data-banner-tier='0']) .cadence-stopped-actions {
  gap: 6px;
}

.cadence-stopped-banner[data-banner-tier='1'] .cadence-stopped-saved-wrap {
  display: none;
}

.cadence-stopped-banner[data-banner-tier='2'] .cadence-stopped-saved-wrap,
.cadence-stopped-banner[data-banner-tier='2'] .cadence-nav-label {
  display: none;
}

.cadence-stopped-banner[data-banner-tier='2'] .cadence-replay-btn,
.cadence-stopped-banner[data-banner-tier='2'] .cadence-play-next-btn,
.cadence-stopped-banner[data-banner-tier='2'] .cadence-home-btn {
  padding: 5px 7px;
  gap: 0;
}

.cadence-stopped-banner[data-banner-tier='3'] .cadence-stopped-saved-wrap,
.cadence-stopped-banner[data-banner-tier='3'] .cadence-nav-label,
.cadence-stopped-banner[data-banner-tier='3'] .cadence-wl-label-full {
  display: none;
}

.cadence-stopped-banner[data-banner-tier='3'] .cadence-wl-label-short {
  display: inline;
}

.cadence-stopped-banner[data-banner-tier='3'] .cadence-replay-btn,
.cadence-stopped-banner[data-banner-tier='3'] .cadence-play-next-btn,
.cadence-stopped-banner[data-banner-tier='3'] .cadence-home-btn {
  padding: 5px 7px;
  gap: 0;
}

.cadence-stopped-banner[data-banner-tier='4'] {
  justify-content: center;
}

.cadence-stopped-banner[data-banner-tier='4'] .cadence-stopped-text,
.cadence-stopped-banner[data-banner-tier='4'] .cadence-nav-label,
.cadence-stopped-banner[data-banner-tier='4'] .cadence-wl-label-full {
  display: none;
}

.cadence-stopped-banner[data-banner-tier='4'] .cadence-wl-label-short {
  display: inline;
}

.cadence-stopped-banner[data-banner-tier='4'] .cadence-stopped-actions {
  margin-left: 0;
}

.cadence-stopped-banner[data-banner-tier='4'] .cadence-replay-btn,
.cadence-stopped-banner[data-banner-tier='4'] .cadence-play-next-btn,
.cadence-stopped-banner[data-banner-tier='4'] .cadence-home-btn {
  padding: 5px 7px;
  gap: 0;
}

.cadence-stopped-banner[data-banner-tier='5'] {
  justify-content: center;
}

.cadence-stopped-banner[data-banner-tier='5'] .cadence-stopped-text,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-nav-label,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-wl-label-full,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-wl-label-short {
  display: none;
}

.cadence-stopped-banner[data-banner-tier='5'] .cadence-stopped-actions {
  margin-left: 0;
}

.cadence-stopped-banner[data-banner-tier='5'] .cadence-replay-btn,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-play-next-btn,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-home-btn,
.cadence-stopped-banner[data-banner-tier='5'] .cadence-wl-btn {
  padding: 5px 7px;
  gap: 0;
}

.cadence-home-btn {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}

.cadence-home-btn:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
}

.cadence-wl-btn {
  background: rgba(30, 41, 59, 0.88);
  border: 1.5px solid rgba(251, 113, 133, 0.82);
  color: #ffe4e6;
}

.cadence-wl-btn:hover:not(:disabled) {
  background: rgba(51, 65, 85, 0.94);
  border-color: #fda4af;
  color: #ffffff;
}

.cadence-wl-btn.is-removing {
  opacity: 0.7;
  cursor: wait;
}

.cadence-wl-btn.is-removed {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
  cursor: default;
}

.cadence-wl-btn.is-error {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.52);
  color: #fde68a;
}

.cadence-dismiss-btn {
  padding: 5px 6px;
  margin-left: 2px;
  background: transparent;
  border-color: rgba(255, 255, 255, 0.14);
  color: rgba(226, 232, 240, 0.85);
}

.cadence-dismiss-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.cadence-dismiss-icon {
  width: 13px;
  height: 13px;
  display: block;
}
`;

  const popupHtml = `<!doctype html>
<html lang="en" style="color-scheme: dark;">
  <head>
    <meta charset="UTF-8" />
    <title>Cadence - YouTube at your speed</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        position: relative;
        width: 356px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #0b0f19;
        color: #f1f5f9;
        padding: 0;
      }
      .header {
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #111827;
        padding: 12px 16px 10px;
        border-bottom: 1px solid #1e293b;
      }
      .header::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2.5px;
        background: linear-gradient(
          90deg,
          #dc2626 0%,
          rgba(220, 38, 38, 0.72) 45%,
          rgba(220, 38, 38, 0.16) 80%,
          rgba(220, 38, 38, 0) 100%
        );
        pointer-events: none;
      }
      .brand-wrap {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }
      .brand-emblem {
        width: 30px;
        height: 30px;
        flex-shrink: 0;
      }
      .brand-stack {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }
      .brand { font-size: 15px; font-weight: 700; letter-spacing: -0.015em; color: #f8fafc; }
      .brand-tagline {
        font-size: 9.5px;
        font-weight: 600;
        letter-spacing: 0.09em;
        font-style: italic;
        color: #94a3b8;
        margin-top: 2px;
      }
      .header-actions {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        flex-shrink: 0;
      }
      .header-new-flag {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #fb7185;
      }
      .header-new-sep {
        color: #475569;
        font-size: 11px;
      }
      .popup-main {
        padding: 14px 16px 10px;
      }
      .update-card {
        position: relative;
        overflow: hidden;
        margin: 0 0 14px;
        padding: 10px 12px;
        border: 1px solid rgba(51, 65, 85, 0.9);
        border-radius: 8px;
        background: #111827;
      }
      .update-card::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2px;
        background: linear-gradient(
          90deg,
          #dc2626 0%,
          rgba(220, 38, 38, 0.72) 50%,
          rgba(220, 38, 38, 0) 100%
        );
        pointer-events: none;
      }
      .update-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 7px;
      }
      .update-card-title {
        font-size: 12px;
        font-weight: 600;
        color: #f1f5f9;
        font-variant-numeric: tabular-nums;
      }
      .update-card-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px;
        border: none;
        border-radius: 4px;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        transition: color 0.15s, background-color 0.15s;
      }
      .update-card-close:hover {
        color: #f8fafc;
        background: rgba(255, 255, 255, 0.08);
      }
      .update-card-close svg {
        width: 13px;
        height: 13px;
        display: block;
      }
      .update-card-list {
        margin: 0 0 9px;
        padding-left: 16px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 11px;
        line-height: 1.45;
        color: #cbd5e1;
      }
      .update-card-list li::marker {
        color: #64748b;
      }
      .update-card-list strong {
        font-weight: 600;
        color: #f1f5f9;
      }
      .update-card-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 7px;
      }
      .update-card-btn {
        padding: 4px 10px;
        border-radius: 5px;
        border: 1px solid #334155;
        background: #0b0f19;
        color: #cbd5e1;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s, color 0.15s, border-color 0.15s;
      }
      .update-card-btn:hover {
        background: #1e293b;
        color: #f1f5f9;
      }
      .update-card-btn.is-primary {
        border-color: rgba(251, 113, 133, 0.78);
        background: rgba(30, 41, 59, 0.9);
        color: #ffe4e6;
        font-weight: 600;
      }
      .update-card-btn.is-primary:hover {
        background: #334155;
        color: #ffffff;
      }
      .version-meta-btn {
        border: none;
        background: transparent;
        padding: 2px 4px;
        margin: -2px -4px;
        border-radius: 4px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-weight: 500;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        transition: color 0.15s, background-color 0.15s;
      }
      .version-meta-btn:hover {
        color: #f8fafc;
        background: rgba(30, 41, 59, 0.7);
        text-decoration: underline;
        text-underline-offset: 3px;
      }
      .version-meta-btn:focus-visible {
        outline: 2px solid #94a3b8;
        outline-offset: 2px;
      }
      .footer-left {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .footer-sep {
        color: #475569;
        font-size: 11px;
      }
      .footer-rules-meta {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
      }
      .footer-saved-btn {
        border: none;
        background: none;
        padding: 0;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11.5px;
        font-weight: 600;
        color: #34d399;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        white-space: nowrap;
        transition: color 0.15s;
      }
      .footer-saved-btn:hover { color: #6ee7b7; }
      .link-btn {
        border: none;
        background: none;
        color: #e2e8f0;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 2px;
        padding: 0;
      }
      .link-btn:hover { color: #ffffff; }
      .now-playing-box {
        position: relative;
        margin: 4px 0 6px;
        padding: 14px 12px 12px;
        border: 1.5px solid rgba(51, 65, 85, 0.9);
        border-radius: 8px;
        background: rgba(17, 24, 39, 0.55);
        transition: border-color 0.15s ease, background-color 0.15s ease;
      }
      .now-playing-box.is-active {
        border-color: rgba(244, 63, 94, 0.55);
        background: rgba(136, 19, 55, 0.1);
      }
      .now-playing-legend {
        position: absolute;
        top: -8px;
        left: 10px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 0 6px;
        background: #0b0f19;
        color: #64748b;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        line-height: 1.3;
        transition: color 0.15s ease;
      }
      .now-playing-box.is-active .now-playing-legend {
        color: #fda4af;
      }
      .now-playing-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #475569;
        flex-shrink: 0;
        transition: background-color 0.15s ease;
      }
      .now-playing-box.is-active .now-playing-dot {
        background: #dc2626;
      }
      .section {
        padding-top: 4px;
      }
      .meta-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 4px;
      }
      .kicker { font-size: 11px; font-weight: 500; color: #94a3b8; }
      .kicker.tone-rule { color: #7dd3fc; }
      .kicker.tone-override { color: #fcd34d; }
      .kicker.tone-ad { color: #fda4af; }
      .speed-readout {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #f8fafc;
        font-variant-numeric: tabular-nums;
      }
      .speed-readout.tone-rule { color: #7dd3fc; }
      .speed-readout.tone-override { color: #fcd34d; }
      .speed-readout.tone-ad { color: #fda4af; }
      .channel-title {
        font-size: 14px;
        font-weight: 600;
        color: #f8fafc;
        word-break: break-word;
      }
      .channel-handle {
        font-size: 11px;
        color: #94a3b8;
        margin-top: 2px;
      }
      .popup-toast {
        position: absolute;
        top: 46px;
        left: 12px;
        right: 12px;
        z-index: 30;
        pointer-events: none;
        display: none;
        align-items: center;
        gap: 7px;
        padding: 6px 10px;
        border-radius: 8px;
        background: rgba(17, 24, 39, 0.96);
        border: 1px solid rgba(16, 185, 129, 0.45);
        color: #f1f5f9;
        font-size: 11px;
        font-weight: 500;
        line-height: 1.3;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.7);
      }
      .popup-toast.visible {
        display: flex;
      }
      .popup-toast.is-warning {
        border-color: rgba(245, 158, 11, 0.5);
        color: #fde68a;
      }
      .popup-toast svg {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
      }
      .popup-toast-msg {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .controls-wrap {
        margin-top: 10px;
        display: none;
        flex-direction: column;
        gap: 10px;
      }
      .preset-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .preset-btn {
        padding: 8px;
        border: 1px solid rgba(51, 65, 85, 0.9);
        background: #111827;
        color: #e2e8f0;
        border-radius: 6px;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.15s, border-color 0.15s, color 0.15s;
      }
      .preset-btn:hover { background: #1e293b; border-color: #64748b; }
      .preset-btn.active {
        background: rgba(30, 41, 59, 0.9);
        border: 1.5px solid rgba(251, 113, 133, 0.8);
        color: #ffe4e6;
      }
      .preset-name { font-size: 11px; font-weight: 500; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .preset-spd {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #7dd3fc;
        margin-top: 2px;
        display: block;
        font-variant-numeric: tabular-nums;
      }
      .preset-btn.active .preset-spd {
        color: #ffe4e6;
      }
      .stepper-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 2px;
      }
      .stepper-label { font-size: 11px; color: #94a3b8; }
      .stepper-controls {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .step-btn {
        padding: 4px 8px;
        border: 1px solid #334155;
        background: #111827;
        color: #e2e8f0;
        border-radius: 5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        font-variant-numeric: tabular-nums;
        transition: background-color 0.15s, border-color 0.15s;
      }
      .step-btn:hover { background: #1e293b; }
      .preset-btn.is-blocked:not(.active),
      .step-btn.is-blocked {
        opacity: 0.45;
      }
      .step-val {
        min-width: 48px;
        text-align: center;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #f8fafc;
        font-variant-numeric: tabular-nums;
      }
      .step-val.tone-rule { color: #7dd3fc; }
      .step-val.tone-override { color: #fcd34d; }
      .step-val.tone-ad { color: #fda4af; }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 8px 0;
      }
      .row + .row,
      .row-theater {
        border-top: 1px solid rgba(30, 41, 59, 0.8);
      }
      .row-theater {
        padding: 9px 0 4px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .row-label { font-size: 13px; font-weight: 500; color: #f1f5f9; }
      .row-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
      .theater-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 2px;
        padding: 4px;
        background: #111827;
        border: 1px solid #1e293b;
        border-radius: 8px;
      }
      .theater-btn {
        border: 1px solid transparent;
        background: transparent;
        color: #94a3b8;
        padding: 4px 6px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s, color 0.15s, border-color 0.15s;
      }
      .theater-btn:hover { color: #e2e8f0; }
      .theater-btn.active-off {
        background: #1e293b;
        border-color: rgba(100, 116, 139, 0.8);
        color: #f1f5f9;
        font-weight: 600;
      }
      .theater-btn.active-accent {
        background: rgba(30, 41, 59, 0.9);
        border: 1.5px solid rgba(251, 113, 133, 0.8);
        color: #ffe4e6;
        font-weight: 600;
      }
      .switch {
        position: relative;
        display: inline-block;
        width: 42px;
        height: 24px;
        flex-shrink: 0;
      }
      .switch input { opacity: 0; width: 0; height: 0; }
      .slider {
        position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
        background-color: #334155; transition: .2s; border-radius: 24px;
      }
      .slider:before {
        position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px;
        background-color: white; transition: .2s; border-radius: 50%;
      }
      input:checked + .slider { background-color: #dc2626; }
      input:checked + .slider:before { transform: translateX(18px); }
      .footer-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #111827;
        padding: 12px 16px;
        border-top: 1px solid #1e293b;
      }
      .popup-coffee {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 6px;
        background: rgba(245, 158, 11, 0.1);
        border: 1px solid rgba(245, 158, 11, 0.3);
        text-decoration: none;
        font-size: 12px;
        line-height: 1;
        transition: border-color 0.15s, background-color 0.15s;
      }
      .popup-coffee:hover {
        background: rgba(245, 158, 11, 0.2);
        border-color: rgba(251, 191, 36, 0.55);
      }
    </style>
  </head>
  <body>
    <div class="header">
      <div class="brand-wrap">
        <svg class="brand-emblem" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#0F172A" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
          <path d="M7.1 4.1L14.3 8.2L7.1 12.3V4.1Z" fill="#EF4444"/>
          <rect x="3.5" y="14.2" width="13" height="2.4" rx="1.2" fill="#F8FAFC"/>
          <path d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z" fill="#DC2626"/>
        </svg>
        <div class="brand-stack">
          <span class="brand">Cadence</span>
          <span class="brand-tagline">YOUTUBE AT YOUR SPEED</span>
        </div>
      </div>
      <div class="header-actions">
        <a href="https://buymeacoffee.com/jayseatea" target="_blank" rel="noopener noreferrer" class="popup-coffee" title="Support Cadence on Buy Me a Coffee">☕</a>
        <span class="header-new-flag" id="header-new-flag" style="display:none;">NEW</span>
        <span class="header-new-sep" id="header-new-sep" style="display:none;" aria-hidden="true">·</span>
        <button type="button" class="version-meta-btn" id="header-version" title="View version history &amp; release notes in Options"></button>
      </div>
    </div>

    <div class="popup-main">
      <div class="update-card" id="popup-update-card" style="display:none;">
        <div class="update-card-head">
          <span class="update-card-title" id="popup-update-title">What's New</span>
          <button type="button" class="update-card-close" id="popup-update-close" title="Dismiss" aria-label="Dismiss What's New">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M4 4L12 12"/>
              <path d="M12 4L4 12"/>
            </svg>
          </button>
        </div>
        <ul class="update-card-list" id="popup-update-list"></ul>
        <div class="update-card-actions">
          <button type="button" class="update-card-btn" id="popup-update-dismiss">Dismiss</button>
          <button type="button" class="update-card-btn is-primary" id="popup-update-options">Explore in Options</button>
        </div>
      </div>

      <div class="now-playing-box" id="active-channel-box">
        <span class="now-playing-legend"><span class="now-playing-dot" aria-hidden="true"></span>Now Playing</span>
        <div class="meta-row">
          <span class="kicker" id="channel-status">Active YouTube Tab</span>
          <span class="speed-readout" id="active-speed-readout"></span>
        </div>
        <div class="channel-title" id="channel-name">Open a YouTube video</div>
        <div class="channel-handle" id="channel-handle"></div>

        <div class="controls-wrap" id="controls-wrap">
          <div class="preset-grid" id="preset-buttons"></div>
          <div class="stepper-row">
            <span class="stepper-label">Channel Rule Fine Stepper</span>
            <div class="stepper-controls">
              <button type="button" class="step-btn" id="step-down">−0.05×</button>
              <span class="step-val" id="stepper-value">1.0×</span>
              <button type="button" class="step-btn" id="step-up">+0.05×</button>
            </div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="row">
          <div>
            <div class="row-label">Stop Playback After Video Ends</div>
            <div class="row-sub">Blocks Up Next, Watch Later &amp; Playlists</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="toggle-stop" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="row">
          <div>
            <div class="row-label">Disable Video Previews</div>
            <div class="row-sub">Blocks hover previews across all YouTube pages</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="toggle-previews" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="row">
          <div>
            <div class="row-label">Convert Shorts to Standard Player</div>
            <div class="row-sub">Auto-redirect /shorts/ &amp; rewrite feed links</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="toggle-shorts" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="row-theater">
          <div>
            <div class="row-label">Default Theater Mode</div>
            <div class="row-sub">Auto-Theater for converted Shorts or all watch videos</div>
          </div>
          <div class="theater-grid" id="theater-mode-controls" role="group" aria-label="Default Theater Mode">
            <button type="button" class="theater-btn" data-theater-mode="off">Off</button>
            <button type="button" class="theater-btn" data-theater-mode="shorts">Shorts Only</button>
            <button type="button" class="theater-btn" data-theater-mode="always">Always</button>
          </div>
        </div>
      </div>
    </div>

    <div class="popup-toast" id="popup-toast" role="status" aria-live="polite"></div>

    <div class="footer-row">
      <div class="footer-left">
        <button type="button" id="open-options" class="link-btn" title="Open Cadence Options">All Cadence Options</button>
        <span class="footer-sep" aria-hidden="true">·</span>
        <span class="footer-rules-meta" id="footer-rules-count">0 rules</span>
      </div>
      <button type="button" id="footer-saved-time" class="footer-saved-btn" style="display:none;"></button>
    </div>

    <script src="popup.js"></script>
  </body>
</html>
`;

  const popupJs = `(async () => {
  function formatSpeed(val) {
    return Number(val).toFixed(2).replace(/\\.00$/, '.0').replace(/(\\.\\d)0$/, '$1');
  }

  function normalizeText(str) {
    return (str || '').trim().toLowerCase();
  }

  function getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return \`\${y}-\${m}-\${d}\`;
  }

  function formatCompactSavedDuration(rawSec) {
    const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
    if (safeSec === 0) return '0s';
    if (safeSec < 60) return \`\${safeSec}s\`;
    const totalMins = Math.round(safeSec / 60);
    if (totalMins < 60) return \`\${totalMins}m\`;
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return mins > 0 ? \`\${hrs}h \${mins}m\` : \`\${hrs}h\`;
  }

  const RELEASE_NOTES = ${releaseNotesJson};

  function findReleaseNote(ver) {
    const clean = String(ver || '').trim();
    if (!clean) return null;
    const exact = RELEASE_NOTES.find((n) => n.version === clean);
    if (exact) return exact;
    const match = clean.match(/(\\d+)\\.(\\d+)\\.(\\d+)/);
    if (!match) return null;
    const targetPrefix = match[1] + '.' + match[2] + '.' + match[3];
    return RELEASE_NOTES.find((n) => String(n.version || '').indexOf(targetPrefix) === 0) || null;
  }

  const manifestVersion =
    chrome.runtime && typeof chrome.runtime.getManifest === 'function'
      ? chrome.runtime.getManifest().version
      : '';
  const headerVersionEl = document.getElementById('header-version');
  if (headerVersionEl && manifestVersion) {
    headerVersionEl.textContent = \`v\${manifestVersion}\`;
  }

  const stored = await chrome.storage.local.get([
    'settings',
    'rules',
    'presets',
    'totalTimeSavedSec',
    'savedTimeByDay',
    'pendingUpdateNoticeVersion',
  ]);
  const settings = stored.settings || {
    enabled: true,
    perChannelSpeedEnabled: true,
    stopAfterVideoEnds: true,
    showInPageControlBar: true,
    convertShortsToWatch: true,
    disableVideoPreviews: true,
    showWatchLaterRemoveAction: true,
    showEndBannerOnEndCards: false,
    defaultTheaterMode: 'off',
    watchBarCollapsed: false,
    showSpeedToast: true,
    popupTimeSavedDisplay: 'daily',
    barTimeSavedDisplay: 'daily',
    defaultSpeed: 1.0,
    settingsSchemaVersion: 10,
  };
  let rules = Array.isArray(stored.rules) ? stored.rules : [];
  let totalTimeSavedSec = Math.max(0, Math.floor(Number(stored.totalTimeSavedSec) || 0));
  let savedTimeByDay =
    stored.savedTimeByDay && typeof stored.savedTimeByDay === 'object'
      ? stored.savedTimeByDay
      : {};
  let pendingUpdateNoticeVersion =
    typeof stored.pendingUpdateNoticeVersion === 'string'
      ? stored.pendingUpdateNoticeVersion.trim()
      : '';
  const presets = Array.isArray(stored.presets) && stored.presets.length > 0
    ? stored.presets
    : [
        { id: 'music', label: 'Music & Performance', speed: 1.0 },
        { id: 'educational', label: 'Educational & Explainer', speed: 1.5 },
        { id: 'podcast', label: 'Podcast & Lecture', speed: 2.0 },
      ];

  const headerNewFlagEl = document.getElementById('header-new-flag');
  const headerNewSepEl = document.getElementById('header-new-sep');
  const popupUpdateCardEl = document.getElementById('popup-update-card');
  const popupUpdateTitleEl = document.getElementById('popup-update-title');
  const popupUpdateListEl = document.getElementById('popup-update-list');
  const popupUpdateCloseBtn = document.getElementById('popup-update-close');
  const popupUpdateDismissBtn = document.getElementById('popup-update-dismiss');
  const popupUpdateOptionsBtn = document.getElementById('popup-update-options');
  const toggleStop = document.getElementById('toggle-stop');
  const togglePreviews = document.getElementById('toggle-previews');
  const toggleShorts = document.getElementById('toggle-shorts');
  const theaterModeControlsEl = document.getElementById('theater-mode-controls');
  const activeChannelBoxEl = document.getElementById('active-channel-box');
  const statusEl = document.getElementById('channel-status');
  const readoutEl = document.getElementById('active-speed-readout');
  const channelNameEl = document.getElementById('channel-name');
  const channelHandleEl = document.getElementById('channel-handle');
  const popupToastEl = document.getElementById('popup-toast');
  const controlsWrapEl = document.getElementById('controls-wrap');
  const presetGridEl = document.getElementById('preset-buttons');
  const stepperValEl = document.getElementById('stepper-value');
  const stepDownBtn = document.getElementById('step-down');
  const stepUpBtn = document.getElementById('step-up');
  const footerRulesCountEl = document.getElementById('footer-rules-count');
  const footerSavedBtnEl = document.getElementById('footer-saved-time');
  let popupToastTimer = null;

  function renderUpdateNoticeUI() {
    const showNotice = Boolean(pendingUpdateNoticeVersion);
    if (headerNewFlagEl) headerNewFlagEl.style.display = showNotice ? 'inline' : 'none';
    if (headerNewSepEl) headerNewSepEl.style.display = showNotice ? 'inline' : 'none';
    if (popupUpdateCardEl) popupUpdateCardEl.style.display = showNotice ? 'block' : 'none';
    if (popupUpdateTitleEl && showNotice) {
      popupUpdateTitleEl.textContent = \`What's New in v\${pendingUpdateNoticeVersion}\`;
    }
    if (popupUpdateListEl) {
      popupUpdateListEl.textContent = '';
      if (showNotice) {
        const releaseEntry = findReleaseNote(pendingUpdateNoticeVersion);
        const items =
          releaseEntry && Array.isArray(releaseEntry.highlights) && releaseEntry.highlights.length > 0
            ? releaseEntry.highlights
            : [
                {
                  title: 'Feature Update',
                  detail: 'Open Cadence Options to inspect new controls and version release notes.',
                },
              ];
        items.forEach((item) => {
          const li = document.createElement('li');
          if (item.title) {
            const strong = document.createElement('strong');
            strong.textContent = \`\${item.title}: \`;
            li.appendChild(strong);
          }
          li.appendChild(document.createTextNode(item.detail || ''));
          popupUpdateListEl.appendChild(li);
        });
      }
    }
    if (popupUpdateCloseBtn && showNotice) {
      popupUpdateCloseBtn.setAttribute('aria-label', \`Dismiss What's New in v\${pendingUpdateNoticeVersion}\`);
    }
  }

  async function dismissUpdateNotice() {
    const dismissedVer = pendingUpdateNoticeVersion || manifestVersion;
    pendingUpdateNoticeVersion = '';
    renderUpdateNoticeUI();
    try {
      if (dismissedVer) {
        await chrome.storage.local.set({ dismissedUpdateNoticeVersion: dismissedVer });
      }
      await chrome.storage.local.remove('pendingUpdateNoticeVersion');
    } catch (_) {}
  }

  const CHECK_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const WARN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

  function renderFooterMeta() {
    if (footerRulesCountEl) {
      footerRulesCountEl.textContent = \`\${rules.length} \${rules.length === 1 ? 'rule' : 'rules'}\`;
    }
    if (!footerSavedBtnEl) return;
    const mode = settings.popupTimeSavedDisplay || 'daily';
    if (mode === 'off') {
      footerSavedBtnEl.style.display = 'none';
      return;
    }
    footerSavedBtnEl.style.display = 'inline-block';
    if (mode === 'total') {
      footerSavedBtnEl.textContent = \`Saved \${formatCompactSavedDuration(totalTimeSavedSec)}\`;
      footerSavedBtnEl.title = 'Lifetime time saved — Click to open analytics';
    } else {
      const todaySec = Math.max(0, Math.floor(Number(savedTimeByDay[getLocalDateKey()]) || 0));
      footerSavedBtnEl.textContent = \`Saved \${formatCompactSavedDuration(todaySec)} today\`;
      footerSavedBtnEl.title = 'Daily time saved today — Click to open analytics';
    }
  }

  function renderTheaterControls() {
    if (!theaterModeControlsEl) return;
    const mode =
      settings.defaultTheaterMode === 'shorts' || settings.defaultTheaterMode === 'always'
        ? settings.defaultTheaterMode
        : 'off';
    theaterModeControlsEl.querySelectorAll('button[data-theater-mode]').forEach((btn) => {
      const val = btn.getAttribute('data-theater-mode');
      const active = val === mode;
      btn.classList.toggle('active-off', active && val === 'off');
      btn.classList.toggle('active-accent', active && val !== 'off');
    });
  }

  renderUpdateNoticeUI();
  renderFooterMeta();
  renderTheaterControls();

  function showPopupToast(message, tone = 'success') {
    if (!popupToastEl) return;
    popupToastEl.classList.toggle('is-warning', tone === 'warning');
    const safeMsg = String(message || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    popupToastEl.innerHTML = \`\${tone === 'warning' ? WARN_SVG : CHECK_SVG}<span class="popup-toast-msg">\${safeMsg}</span>\`;
    popupToastEl.classList.add('visible');
    clearTimeout(popupToastTimer);
    popupToastTimer = setTimeout(() => {
      popupToastEl.classList.remove('visible');
    }, 2200);
  }

  if (toggleStop) {
    toggleStop.checked = Boolean(settings.stopAfterVideoEnds);
  }
  if (togglePreviews) {
    togglePreviews.checked = settings.disableVideoPreviews !== false;
  }
  if (toggleShorts) {
    toggleShorts.checked = settings.convertShortsToWatch !== false;
  }

  async function updateSetting(patch) {
    Object.assign(settings, patch);
    await chrome.storage.local.set({ settings: { ...settings } });
  }

  if (toggleStop) {
    toggleStop.addEventListener('change', async () => {
      await updateSetting({ stopAfterVideoEnds: toggleStop.checked });
      showPopupToast(\`Stop Playback After Video Ends: \${toggleStop.checked ? 'Enabled' : 'Disabled'}\`);
    });
  }
  if (togglePreviews) {
    togglePreviews.addEventListener('change', async () => {
      await updateSetting({ disableVideoPreviews: togglePreviews.checked });
      showPopupToast(\`Disable Video Previews: \${togglePreviews.checked ? 'Enabled' : 'Disabled'}\`);
    });
  }
  if (toggleShorts) {
    toggleShorts.addEventListener('change', async () => {
      await updateSetting({ convertShortsToWatch: toggleShorts.checked });
      showPopupToast(\`Convert Shorts to Standard Player: \${toggleShorts.checked ? 'Enabled' : 'Disabled'}\`);
    });
  }
  if (theaterModeControlsEl) {
    const theaterLabels = { off: 'Off', shorts: 'Shorts Only', always: 'Always' };
    theaterModeControlsEl.querySelectorAll('button[data-theater-mode]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mode = btn.getAttribute('data-theater-mode');
        if (mode !== 'off' && mode !== 'shorts' && mode !== 'always') return;
        await updateSetting({ defaultTheaterMode: mode });
        renderTheaterControls();
        showPopupToast(\`Default Theater Mode: \${theaterLabels[mode]}\`);
      });
    });
  }

  if (popupUpdateCloseBtn) {
    popupUpdateCloseBtn.addEventListener('click', () => {
      dismissUpdateNotice();
    });
  }
  if (popupUpdateDismissBtn) {
    popupUpdateDismissBtn.addEventListener('click', () => {
      dismissUpdateNotice();
    });
  }
  if (headerVersionEl) {
    headerVersionEl.addEventListener('click', () => {
      chrome.storage.local
        .remove('pendingOptionsExpandPanel')
        .catch(() => {})
        .finally(() => {
          chrome.storage.local
            .set({ pendingOptionsAction: { action: 'release-notes', requestedAt: Date.now() } })
            .catch(() => {})
            .finally(() => {
              chrome.runtime.openOptionsPage();
            });
        });
    });
  }

  if (popupUpdateOptionsBtn) {
    popupUpdateOptionsBtn.addEventListener('click', async () => {
      await dismissUpdateNotice();
      chrome.storage.local.remove(['pendingOptionsExpandPanel', 'pendingOptionsAction']).catch(() => {});
      chrome.runtime.openOptionsPage();
    });
  }

  const openOptionsBtn = document.getElementById('open-options');
  if (openOptionsBtn) {
    openOptionsBtn.addEventListener('click', () => {
      chrome.storage.local.remove(['pendingOptionsExpandPanel', 'pendingOptionsAction']).catch(() => {});
      chrome.runtime.openOptionsPage();
    });
  }
  if (footerSavedBtnEl) {
    footerSavedBtnEl.addEventListener('click', () => {
      chrome.storage.local
        .remove('pendingOptionsAction')
        .catch(() => {})
        .finally(() => {
          chrome.storage.local
            .set({ pendingOptionsExpandPanel: { panel: '02', requestedAt: Date.now() } })
            .catch(() => {})
            .finally(() => {
              chrome.runtime.openOptionsPage();
            });
        });
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let shouldRenderFooter = false;
    if (changes.pendingUpdateNoticeVersion) {
      pendingUpdateNoticeVersion =
        typeof changes.pendingUpdateNoticeVersion.newValue === 'string'
          ? changes.pendingUpdateNoticeVersion.newValue.trim()
          : '';
      renderUpdateNoticeUI();
    }
    if (changes.settings && typeof changes.settings.newValue === 'object') {
      Object.assign(settings, changes.settings.newValue);
      if (toggleStop) toggleStop.checked = Boolean(settings.stopAfterVideoEnds);
      if (togglePreviews) togglePreviews.checked = settings.disableVideoPreviews !== false;
      if (toggleShorts) toggleShorts.checked = settings.convertShortsToWatch !== false;
      renderTheaterControls();
      shouldRenderFooter = true;
    }
    if (changes.rules && Array.isArray(changes.rules.newValue)) {
      rules = changes.rules.newValue;
      shouldRenderFooter = true;
    }
    if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === 'number') {
      totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
      shouldRenderFooter = true;
    }
    if (changes.savedTimeByDay && typeof changes.savedTimeByDay === 'object') {
      savedTimeByDay = changes.savedTimeByDay.newValue || {};
      shouldRenderFooter = true;
    }
    if (shouldRenderFooter) {
      renderFooterMeta();
    }
  });

  function findRuleForChannel(meta) {
    if (!meta) return null;
    const chId = meta.channelId || '';
    const handle = normalizeText(meta.handle);
    const name = normalizeText(meta.channelName);
    return (
      rules.find((r) => chId && r.channelId && r.channelId === chId) ||
      rules.find((r) => handle && normalizeText(r.handle) === handle) ||
      rules.find((r) => name && normalizeText(r.channelName) === name) ||
      null
    );
  }

  async function probeTabDirectlyWithScripting(tabId) {
    try {
      await chrome.scripting.insertCSS({ target: { tabId }, files: ['content.css'] }).catch(() => {});
      await chrome.scripting.executeScript({ target: { tabId }, files: ['page-bridge.js'], world: 'MAIN' }).catch(() => {});
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }).catch(() => {});

      const results = await chrome.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        func: () => {
          const player =
            document.querySelector('ytd-watch-flexy #movie_player') ||
            document.querySelector('#ytd-player #movie_player') ||
            document.getElementById('movie_player');
          const video =
            document.querySelector('ytd-watch-flexy video.html5-main-video') ||
            document.querySelector('#movie_player video.html5-main-video') ||
            document.querySelector('video.html5-main-video');
          const urlVideoId = new URLSearchParams(location.search).get('v') || '';
          let videoId = urlVideoId;
          let channelId = '';
          let channelName = '';
          let handle = '';
          let isAd = Boolean(
            player &&
              player.classList &&
              (player.classList.contains('ad-showing') ||
                player.classList.contains('ad-interrupting'))
          );
          let isLive = false;
          let isAtLiveHead = false;
          let isDvrSupported = true;

          try {
            if (player && typeof player.getPlayerResponse === 'function') {
              const resp = player.getPlayerResponse();
              if (
                resp &&
                resp.videoDetails &&
                resp.videoDetails.videoId &&
                (!urlVideoId || resp.videoDetails.videoId === urlVideoId)
              ) {
                videoId = resp.videoDetails.videoId;
                channelId = resp.videoDetails.channelId || '';
                channelName = resp.videoDetails.author || '';
                if (!isAd && resp.videoDetails.isLive === true) {
                  isLive = true;
                  if (resp.videoDetails.isLiveDvrEnabled === false) {
                    isDvrSupported = false;
                  }
                }
              }
            }
            if (player && typeof player.getVideoData === 'function') {
              const vd = player.getVideoData();
              if (vd && vd.video_id && (!urlVideoId || vd.video_id === urlVideoId)) {
                videoId = vd.video_id;
                if (!channelName) channelName = vd.author || '';
                if (!isAd && vd.isLive === true) isLive = true;
              }
            }
            const hasPlayerLiveClass = Boolean(
              player && player.classList && player.classList.contains('ytp-live')
            );
            if (!hasPlayerLiveClass && video && Number.isFinite(video.duration) && video.duration > 0) {
              isLive = false;
            } else if (!isAd && hasPlayerLiveClass) {
              const badge = document.querySelector('.ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge');
              const liveTime = document.querySelector('.ytp-time-display.ytp-live');
              if (badge && liveTime && !badge.hasAttribute('hidden') && badge.offsetParent !== null) {
                isLive = true;
                isAtLiveHead = Boolean(
                  badge.classList.contains('ytp-live-badge-is-livehead') ||
                    badge.classList.contains('ytp-livehead') ||
                    badge.disabled === true ||
                    badge.hasAttribute('disabled') ||
                    badge.getAttribute('aria-disabled') === 'true'
                );
              }
              if (isLive && player && typeof player.getProgressState === 'function') {
                const ps = player.getProgressState();
                if (ps && ps.allowSeeking === false) {
                  isDvrSupported = false;
                }
                if (!isAtLiveHead && ps && ps.isAtLiveHead === true && !(video && video.paused)) {
                  isAtLiveHead = true;
                }
              }
              if (isLive && !isDvrSupported) {
                isAtLiveHead = true;
              }
            }
          } catch (_) {}

          const flexy = document.querySelector('ytd-watch-flexy');
          const flexyVid = flexy ? flexy.getAttribute('video-id') || '' : '';
          if (!urlVideoId || !flexyVid || flexyVid === urlVideoId) {
            const ownerLink =
              document.querySelector('ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]') ||
              document.querySelector('ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]') ||
              document.querySelector('#owner ytd-channel-name a[href]');

            if (ownerLink) {
              const href = ownerLink.getAttribute('href') || '';
              const hMatch = href.match(/\\/(@[^/?#]+)/);
              if (hMatch) handle = hMatch[1].toLowerCase();
              const cMatch = href.match(/\\/channel\\/(UC[^/?#]+)/);
              if (cMatch && !channelId) channelId = cMatch[1];
              const txt = (ownerLink.textContent || '').trim();
              if (txt && !isAd) channelName = txt;
            }
          }

          if (!channelName && !handle && !channelId) return null;
          const rawRate = video ? Math.round(video.playbackRate * 100) / 100 : 1.0;
          return {
            channel: {
              videoId: videoId || 'active',
              channelId,
              channelName: channelName || handle,
              handle,
            },
            activeSpeed: isAd || (isLive && isAtLiveHead && rawRate > 1.01) ? 1.0 : rawRate,
            isAd,
            isLive,
            isAtLiveHead,
            isDvrSupported,
          };
        },
      });
      if (results && results[0] && results[0].result) {
        return results[0].result;
      }
    } catch (_) {}
    return null;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isYouTubeVideoUrl = Boolean(
    tab &&
      tab.id &&
      tab.url &&
      /^https?:\\/\\/([a-z0-9-]+\\.)?youtube\\.com\\/watch/i.test(tab.url)
  );

  if (!isYouTubeVideoUrl) {
    if (tab && tab.id) {
      chrome.runtime
        .sendMessage({
          type: 'CADENCE_UPDATE_BADGE',
          tabId: tab.id,
          enabled: false,
          speed: null,
        })
        .catch(() => {});
    }
    return;
  }

  let detected = null;
  try {
    const resp = await chrome.tabs.sendMessage(tab.id, { type: 'CADENCE_GET_ACTIVE_CHANNEL' });
    if (resp && resp.channel && resp.channel.channelName) {
      detected = resp;
    }
  } catch (_) {}

  if (!detected) {
    detected = await probeTabDirectlyWithScripting(tab.id);
  }

  if (!detected || !detected.channel || !detected.channel.channelName) {
    channelNameEl.textContent = 'Loading YouTube channel metadata...';
    return;
  }

  const activeChannel = detected.channel;
  let isAd = Boolean(detected.isAd);
  const isLive = Boolean(!isAd && detected.isLive);
  const isDvrSupported = detected.isDvrSupported !== false;
  let isAtLiveHead = Boolean(!isAd && detected.isLive && detected.isAtLiveHead);
  let currentRule = findRuleForChannel(activeChannel);
  let sessionOverrideSpeed =
    typeof detected.sessionOverrideSpeed === 'number' ? detected.sessionOverrideSpeed : null;
  let currentSpeed = isAd ? 1.0 : Number(detected.activeSpeed) || 1.0;
  if (isLive && isAtLiveHead && currentSpeed > 1.01) {
    currentSpeed = 1.0;
  }

  function resolveRuleBaseline(rule) {
    if (!settings.enabled || !settings.perChannelSpeedEnabled) return 1.0;
    if (!rule) return Number(settings.defaultSpeed) || 1.0;
    if (rule.presetId === 'custom') return Number(rule.customSpeed) || 1.0;
    const found = presets.find((p) => p.id === rule.presetId);
    return found ? Number(found.speed) : Number(rule.customSpeed) || 1.0;
  }

  const initialBaseline = isLive ? 1.0 : resolveRuleBaseline(currentRule);
  if (
    !isAd &&
    sessionOverrideSpeed !== null &&
    Math.abs(sessionOverrideSpeed - initialBaseline) < 0.015
  ) {
    sessionOverrideSpeed = null;
  }

  if (
    !isAd &&
    !isLive &&
    sessionOverrideSpeed === null &&
    currentRule &&
    settings.enabled &&
    settings.perChannelSpeedEnabled
  ) {
    const resolvedRuleSpeed = resolveRuleBaseline(currentRule);
    if (resolvedRuleSpeed && Math.abs(currentSpeed - resolvedRuleSpeed) > 0.02) {
      currentSpeed = resolvedRuleSpeed;
      chrome.scripting
        .executeScript({
          target: { tabId: tab.id },
          world: 'MAIN',
          args: [currentSpeed],
          func: (spd) => {
            const p =
              document.querySelector('ytd-watch-flexy #movie_player') ||
              document.querySelector('#ytd-player #movie_player') ||
              document.getElementById('movie_player');
            if (p && p.classList && (p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting'))) {
              return;
            }
            const v =
              document.querySelector('ytd-watch-flexy video.html5-main-video') ||
              document.querySelector('#movie_player video.html5-main-video') ||
              document.querySelector('video.html5-main-video');
            if (v) v.playbackRate = spd;
            try {
              if (
                p &&
                typeof p.setPlaybackRate === 'function' &&
                spd <= 2.0 &&
                Math.abs(Math.round(spd * 20) - spd * 20) < 0.001
              ) {
                const avail =
                  typeof p.getAvailablePlaybackRates === 'function'
                    ? p.getAvailablePlaybackRates()
                    : null;
                if (!Array.isArray(avail) || avail.some((r) => Math.abs(Number(r) - spd) < 0.01)) {
                  p.setPlaybackRate(spd);
                }
              }
            } catch (_) {}
          },
        })
        .catch(() => {});
    }
  }

  if (activeChannelBoxEl) {
    activeChannelBoxEl.classList.add('is-active');
  }
  controlsWrapEl.style.display = 'flex';
  channelNameEl.textContent = activeChannel.channelName;
  channelHandleEl.textContent = activeChannel.handle || activeChannel.channelId || '';

  const shortPresetLabels = {
    music: 'Music',
    educational: 'Educational',
    podcast: 'Podcast',
  };

  presetGridEl.innerHTML = presets
    .map(
      (p) => \`
      <button type="button" class="preset-btn" data-preset-id="\${p.id}" data-preset-label="\${p.label}" data-speed="\${p.speed}">
        <span class="preset-name">\${shortPresetLabels[p.id] || p.label}</span>
        <span class="preset-spd">\${formatSpeed(p.speed)}×</span>
      </button>
    \`
    )
    .join('');

  function applyToneClass(el, toneClass) {
    if (!el) return;
    el.classList.remove('tone-rule', 'tone-override', 'tone-ad');
    if (toneClass) el.classList.add(toneClass);
  }

  function renderActiveSpeedUI() {
    currentRule = findRuleForChannel(activeChannel);
    const baseline = resolveRuleBaseline(currentRule);
    const activeBaseline = isLive ? 1.0 : baseline;
    if (!isAd && sessionOverrideSpeed !== null && Math.abs(sessionOverrideSpeed - activeBaseline) < 0.015) {
      sessionOverrideSpeed = null;
    }

    let toneClass = '';
    if (isAd) {
      toneClass = 'tone-ad';
      statusEl.textContent =
        sessionOverrideSpeed !== null
          ? \`Ad Playing (1.0×) · Session \${formatSpeed(sessionOverrideSpeed)}× queued\`
          : currentRule
            ? \`Ad Playing (1.0×) · Rule \${formatSpeed(baseline)}× queued\`
            : 'Ad Playing · Speed Locked (1.0×)';
      readoutEl.textContent = '1.0×';
      stepperValEl.textContent = '1.0×';
    } else if (isLive && isAtLiveHead) {
      toneClass = sessionOverrideSpeed !== null ? 'tone-override' : '';
      statusEl.textContent =
        !isDvrSupported && currentSpeed < 0.99
          ? 'Rewind Unavailable · Resets to 1.0× on Catch-Up'
          : currentRule && Math.abs(baseline - 1.0) > 0.015
            ? \`Live End (1.0×) · Rule \${formatSpeed(baseline)}× for VOD\`
            : !isDvrSupported
              ? 'Live Broadcast · Rewind Disabled'
              : 'Live Broadcast · At Live End';
      readoutEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
      stepperValEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
    } else if (isLive) {
      toneClass = sessionOverrideSpeed !== null ? 'tone-override' : '';
      if (sessionOverrideSpeed !== null) {
        statusEl.textContent = currentRule
          ? \`Live DVR Catch-Up · Rule \${formatSpeed(baseline)}× for VOD\`
          : 'Live DVR Catch-Up · This Stream Only';
      } else {
        statusEl.textContent =
          currentRule && Math.abs(baseline - 1.0) > 0.015
            ? \`Live DVR (1.0×) · Rule \${formatSpeed(baseline)}× for VOD\`
            : 'Live Broadcast · DVR Mode (1.0×)';
      }
      readoutEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
      stepperValEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
    } else if (sessionOverrideSpeed !== null) {
      toneClass = 'tone-override';
      statusEl.textContent = currentRule
        ? \`Session Override · Rule is \${formatSpeed(baseline)}×\`
        : \`Session Override · Default \${formatSpeed(baseline)}×\`;
      readoutEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
      stepperValEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
    } else {
      toneClass = currentRule ? 'tone-rule' : '';
      statusEl.textContent = currentRule ? 'Saved Channel Rule' : 'Detected Channel · Default';
      readoutEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
      stepperValEl.textContent = \`\${formatSpeed(currentSpeed)}×\`;
    }

    applyToneClass(statusEl, toneClass);
    applyToneClass(readoutEl, toneClass);
    applyToneClass(stepperValEl, toneClass);

    presetGridEl.querySelectorAll('.preset-btn').forEach((btn) => {
      const pid = btn.getAttribute('data-preset-id');
      const pLabel = btn.getAttribute('data-preset-label') || pid;
      const pspd = Number(btn.getAttribute('data-speed'));
      const isSelected =
        !isAd &&
        (isLive
          ? Math.abs(currentSpeed - pspd) < 0.02
          : sessionOverrideSpeed === null &&
            currentRule &&
            currentRule.presetId === pid &&
            Math.abs(currentSpeed - pspd) < 0.02);
      const liveBlocked = !isAd && isLive && isAtLiveHead && pspd > 1.01;
      const blocked = isAd || liveBlocked;
      btn.classList.toggle('active', Boolean(isSelected));
      btn.classList.toggle('is-blocked', Boolean(blocked));
      btn.title = isAd
        ? 'Speed locked during ad'
        : liveBlocked
          ? 'Live edge locked — rewind stream to speed up'
          : \`Assign \${pLabel} (\${formatSpeed(pspd)}×) to \${activeChannel.channelName}\`;
      if (blocked) {
        btn.setAttribute('aria-disabled', 'true');
      } else {
        btn.removeAttribute('aria-disabled');
      }
    });

    if (stepDownBtn) {
      stepDownBtn.classList.toggle('is-blocked', Boolean(isAd));
      stepDownBtn.title = isAd ? 'Speed locked during ad' : 'Decrease Channel Rule by 0.05×';
      if (isAd) stepDownBtn.setAttribute('aria-disabled', 'true');
      else stepDownBtn.removeAttribute('aria-disabled');
    }
    if (stepUpBtn) {
      const upLiveBlocked = !isAd && isLive && isAtLiveHead && currentSpeed + 0.05 > 1.01;
      const upBlocked = isAd || upLiveBlocked;
      stepUpBtn.classList.toggle('is-blocked', Boolean(upBlocked));
      stepUpBtn.title = isAd
        ? 'Speed locked during ad'
        : upLiveBlocked
          ? 'Live edge locked — rewind stream to speed up'
          : 'Increase Channel Rule by 0.05×';
      if (upBlocked) stepUpBtn.setAttribute('aria-disabled', 'true');
      else stepUpBtn.removeAttribute('aria-disabled');
    }
  }

  async function assignSpeedFromPopup(newSpeed, presetId, sourceLabel) {
    if (isAd) {
      renderActiveSpeedUI();
      showPopupToast('Speed locked during ad', 'warning');
      chrome.tabs
        .sendMessage(tab.id, { type: 'CADENCE_ENFORCE_AD_LOCK_NOTICE' })
        .catch(() => {});
      return;
    }

    const clean = Math.round(Math.min(4.0, Math.max(0.25, Number(newSpeed) || 1.0)) * 100) / 100;
    if (isLive && isAtLiveHead && clean > 1.01) {
      currentSpeed = 1.0;
      sessionOverrideSpeed = null;
      renderActiveSpeedUI();
      showPopupToast('Live edge locked — rewind stream to speed up', 'warning');
      chrome.tabs
        .sendMessage(tab.id, { type: 'CADENCE_ENFORCE_LIVE_HEAD_LOCK' })
        .catch(() => {});
      chrome.runtime
        .sendMessage({
          type: 'CADENCE_UPDATE_BADGE',
          tabId: tab.id,
          enabled: Boolean(settings.enabled && settings.perChannelSpeedEnabled),
          speed: 1.0,
        })
        .catch(() => {});
      return;
    }

    try {
      const preCheck = await chrome.tabs.sendMessage(tab.id, { type: 'CADENCE_GET_ACTIVE_CHANNEL' });
      if (preCheck && preCheck.isAd) {
        isAd = true;
        currentSpeed = 1.0;
        renderActiveSpeedUI();
        showPopupToast('Speed locked during ad', 'warning');
        chrome.tabs
          .sendMessage(tab.id, { type: 'CADENCE_ENFORCE_AD_LOCK_NOTICE' })
          .catch(() => {});
        return;
      }
    } catch (_) {}

    currentSpeed = clean;
    sessionOverrideSpeed = isLive && Math.abs(clean - 1.0) > 0.015 ? clean : null;
    if (isLive && clean < 0.99 && isDvrSupported) {
      isAtLiveHead = false;
    }

    const existingIdx = rules.findIndex(
      (r) =>
        (activeChannel.channelId && r.channelId && r.channelId === activeChannel.channelId) ||
        (activeChannel.handle && normalizeText(r.handle) === normalizeText(activeChannel.handle)) ||
        normalizeText(r.channelName) === normalizeText(activeChannel.channelName)
    );

    const updatedRule = {
      id: existingIdx >= 0 ? rules[existingIdx].id : 'rule-' + Date.now(),
      channelName: activeChannel.channelName,
      handle: activeChannel.handle || '@' + activeChannel.channelName.toLowerCase().replace(/\\s+/g, ''),
      channelId: activeChannel.channelId || '',
      presetId: presetId || 'custom',
      customSpeed: clean,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    if (existingIdx >= 0) {
      rules[existingIdx] = updatedRule;
    } else {
      rules = [updatedRule, ...rules];
    }

    await chrome.storage.local.set({ rules });
    renderActiveSpeedUI();
    renderFooterMeta();
    showPopupToast(\`Channel Rule saved: \${formatSpeed(clean)}× (\${sourceLabel || 'Custom'})\`, 'success');

    chrome.tabs
      .sendMessage(tab.id, {
        type: 'CADENCE_SET_CHANNEL_SPEED',
        channel: activeChannel,
        speed: clean,
        presetId: presetId || 'custom',
      })
      .catch(() => {});

    chrome.scripting
      .executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        args: [clean],
        func: (spd) => {
          const p =
            document.querySelector('ytd-watch-flexy #movie_player') ||
            document.querySelector('#ytd-player #movie_player') ||
            document.getElementById('movie_player');
          if (p && p.classList && (p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting'))) {
            return;
          }
          const v =
            document.querySelector('ytd-watch-flexy video.html5-main-video') ||
            document.querySelector('#movie_player video.html5-main-video') ||
            document.querySelector('video.html5-main-video');
          if (v) v.playbackRate = spd;
          try {
            if (
              p &&
              typeof p.setPlaybackRate === 'function' &&
              spd >= 0.25 &&
              spd <= 2.0 &&
              Math.abs(Math.round(spd * 20) - spd * 20) < 0.001
            ) {
              const avail =
                typeof p.getAvailablePlaybackRates === 'function'
                  ? p.getAvailablePlaybackRates()
                  : null;
              if (!Array.isArray(avail) || avail.some((r) => Math.abs(Number(r) - spd) < 0.01)) {
                p.setPlaybackRate(spd);
              }
            }
          } catch (_) {}
        },
      })
      .catch(() => {});

    chrome.runtime
      .sendMessage({
        type: 'CADENCE_UPDATE_BADGE',
        tabId: tab.id,
        enabled: true,
        speed: clean,
      })
      .catch(() => {});
  }

  presetGridEl.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-preset-id');
      const pLabel = btn.getAttribute('data-preset-label') || pid;
      const spd = Number(btn.getAttribute('data-speed'));
      assignSpeedFromPopup(spd, pid, pLabel);
    });
  });

  stepDownBtn.addEventListener('click', () => {
    assignSpeedFromPopup(Math.max(0.25, currentSpeed - 0.05), 'custom', 'Fine Stepper');
  });

  stepUpBtn.addEventListener('click', () => {
    assignSpeedFromPopup(Math.min(4.0, currentSpeed + 0.05), 'custom', 'Fine Stepper');
  });

  renderActiveSpeedUI();
})();
`;

  const defaultPresetsJson = JSON.stringify(DEFAULT_PRESETS, null, 2);

  const optionsHtml = `<!doctype html>
<html lang="en" style="color-scheme: dark;">
  <head>
    <meta charset="UTF-8" />
    <title>Cadence - YouTube at your speed · Options</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #0b0f19;
        color: #f1f5f9;
        padding: 36px 24px;
      }
      .container { max-width: 900px; margin: 0 auto; }
      .top-header {
        position: relative;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
        padding-bottom: 20px;
        margin-bottom: 24px;
      }
      .top-header::after {
        content: '';
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 2.5px;
        border-radius: 999px;
        background: linear-gradient(
          90deg,
          #dc2626 0%,
          rgba(220, 38, 38, 0.72) 45%,
          rgba(220, 38, 38, 0.16) 80%,
          rgba(220, 38, 38, 0) 100%
        );
        pointer-events: none;
      }
      .title-row {
        display: flex;
        align-items: center;
        gap: 14px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }
      .title-emblem {
        width: 44px;
        height: 44px;
        flex-shrink: 0;
      }
      .title-stack {
        display: flex;
        flex-direction: column;
      }
      .title-main-line {
        display: flex;
        align-items: baseline;
        gap: 10px;
        flex-wrap: wrap;
      }
      h1 { font-size: 27px; font-weight: 700; color: #f8fafc; letter-spacing: -0.02em; line-height: 1; }
      .title-tagline {
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: 0.11em;
        font-style: italic;
        color: #94a3b8;
        margin-top: 6px;
      }
      .version-meta-btn {
        border: none;
        background: transparent;
        padding: 3px 6px;
        margin: -3px -6px;
        border-radius: 5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13px;
        font-weight: 500;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        transition: color 0.15s, background-color 0.15s;
      }
      .version-meta-btn:hover {
        color: #f8fafc;
        background: rgba(30, 41, 59, 0.75);
        text-decoration: underline;
        text-underline-offset: 4px;
      }
      .version-meta-btn:focus-visible {
        outline: 2px solid #94a3b8;
        outline-offset: 2px;
      }

      /* Release Notes Overlay Modal */
      .rn-modal-backdrop[hidden] { display: none; }
      .rn-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 80;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(2, 6, 23, 0.76);
        backdrop-filter: blur(3px);
      }
      .rn-modal-card {
        position: relative;
        width: 100%;
        max-width: 680px;
        max-height: 82vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: #0f172a;
        border: 1px solid #1e293b;
        border-radius: 12px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
      }
      .rn-modal-card::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2.5px;
        background: linear-gradient(
          90deg,
          #dc2626 0%,
          rgba(220, 38, 38, 0.72) 45%,
          rgba(220, 38, 38, 0.16) 80%,
          rgba(220, 38, 38, 0) 100%
        );
        pointer-events: none;
      }
      .rn-modal-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        padding: 18px 22px 15px;
        border-bottom: 1px solid #1e293b;
        background: #0b0f19;
      }
      .rn-modal-title {
        font-size: 18px;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: -0.015em;
      }
      .rn-modal-subtitle {
        margin-top: 3px;
        font-size: 12px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
      }
      .rn-modal-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border: 1px solid #1e293b;
        border-radius: 6px;
        background: #111827;
        color: #94a3b8;
        cursor: pointer;
        flex-shrink: 0;
        transition: color 0.15s, background-color 0.15s, border-color 0.15s;
      }
      .rn-modal-close:hover {
        color: #f8fafc;
        background: #1e293b;
        border-color: #334155;
      }
      .rn-modal-close:focus-visible {
        outline: 2px solid #94a3b8;
        outline-offset: 2px;
      }
      .rn-modal-close svg {
        width: 15px;
        height: 15px;
      }
      .rn-modal-body {
        flex: 1;
        overflow-y: auto;
        padding: 6px 22px 18px;
      }
      .rn-entry {
        padding: 16px 0;
        border-bottom: 1px solid #1e293b;
      }
      .rn-entry:last-child {
        border-bottom: none;
        padding-bottom: 4px;
      }
      .rn-entry-meta {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 7px;
        font-size: 12.5px;
        margin-bottom: 5px;
      }
      .rn-entry-version {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
        color: #f8fafc;
        font-variant-numeric: tabular-nums;
      }
      .rn-entry-sep {
        color: #475569;
      }
      .rn-entry-date {
        color: #94a3b8;
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .rn-entry-tier {
        font-size: 11.5px;
        font-weight: 600;
        color: #94a3b8;
      }
      .rn-entry-tier.is-feature {
        color: #fda4af;
      }
      .rn-entry-current {
        font-size: 11.5px;
        font-weight: 600;
        color: #34d399;
      }
      .rn-entry-summary {
        font-size: 12.5px;
        color: #cbd5e1;
        line-height: 1.5;
        margin-bottom: 8px;
      }
      .rn-highlights {
        margin: 0;
        padding-left: 18px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 12.5px;
        line-height: 1.5;
        color: #94a3b8;
      }
      .rn-highlights li::marker {
        color: #475569;
      }
      .rn-highlights strong {
        color: #e2e8f0;
        font-weight: 600;
      }
      .rn-modal-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 22px;
        border-top: 1px solid #1e293b;
        background: #0b0f19;
      }
      .rn-modal-foot-note {
        font-size: 11.5px;
        color: #64748b;
      }
      .sub { color: #94a3b8; font-size: 14px; max-width: 580px; line-height: 1.5; }
      .toolbar-actions {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .expand-all-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: rgba(30, 41, 59, 0.9);
        color: #f8fafc;
        border: 1px solid #475569;
        padding: 9px 15px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
        transition: background-color 0.15s, border-color 0.15s;
      }
      .expand-all-btn:hover { background: #334155; border-color: #64748b; }
      .expand-all-btn svg { width: 15px; height: 15px; color: #cbd5e1; flex-shrink: 0; }
      .status-banner {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 60;
        pointer-events: none;
        display: none;
        align-items: center;
        gap: 8px;
        padding: 10px 15px;
        border-radius: 8px;
        background: rgba(17, 24, 39, 0.96);
        border: 1px solid rgba(16, 185, 129, 0.45);
        color: #f1f5f9;
        font-size: 12.5px;
        font-weight: 500;
        box-shadow: 0 18px 38px rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(8px);
      }
      .status-banner.visible { display: inline-flex; }
      .status-banner svg { width: 15px; height: 15px; flex-shrink: 0; color: #34d399; }

      /* Collapsible Panel Chrome */
      .panel {
        background: #111827;
        border: 1px solid #1e293b;
        border-radius: 10px;
        margin-bottom: 16px;
        overflow: hidden;
        scroll-margin-top: 18px;
      }
      .panel-header-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding: 15px 20px;
        background: transparent;
        border: none;
        color: inherit;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.15s ease;
      }
      .panel-header-btn:hover { background: rgba(30, 41, 59, 0.45); }
      .panel-header-btn:focus-visible { outline: 2px solid #475569; outline-offset: -2px; }
      .panel-header-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1;
      }
      .panel-icon {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .panel-icon svg { width: 16px; height: 16px; }
      .panel-icon.icon-red { background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.28); color: #f87171; }
      .panel-icon.icon-emerald { background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.28); color: #34d399; }
      .panel-icon.icon-sky { background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.28); color: #38bdf8; }
      .panel-icon.icon-amber { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.28); color: #fbbf24; }
      .panel-title-wrap { min-width: 0; flex: 1; }
      .panel-title-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
      h2 { font-size: 16px; font-weight: 600; color: #f8fafc; }
      .panel-sub { font-size: 12px; color: #64748b; font-variant-numeric: tabular-nums; }
      .panel-summary {
        margin-top: 3px;
        font-size: 12px;
        color: #94a3b8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-variant-numeric: tabular-nums;
      }
      .panel.is-expanded .panel-summary { display: none; }
      .text-emerald { color: #34d399; font-weight: 600; }
      .text-sky { color: #7dd3fc; font-weight: 600; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      .text-muted { color: #64748b; }
      .panel-expand-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 6px;
        border: 1px solid #1e293b;
        background: #0b0f19;
        color: #94a3b8;
        font-size: 11px;
        font-weight: 600;
        flex-shrink: 0;
        transition: color 0.15s, border-color 0.15s;
      }
      .panel-header-btn:hover .panel-expand-pill { color: #f8fafc; border-color: #334155; }
      .panel-chevron { width: 14px; height: 14px; transition: transform 0.15s ease; }
      .panel.is-expanded .panel-chevron { transform: rotate(180deg); }
      .panel-body {
        display: none;
        padding: 18px 20px 20px;
        border-top: 1px solid rgba(30, 41, 59, 0.85);
      }
      .panel.is-expanded .panel-body { display: block; }

      /* Toggle switch styles & grouped separation */
      .options-group {
        background: #0b0f19;
        border: 1px solid #1e293b;
        border-radius: 8px;
        padding: 4px 16px;
      }
      .options-group + .options-group {
        margin-top: 14px;
      }
      .options-group-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 0 8px;
        border-bottom: 1px solid #1e293b;
      }
      .options-group-title {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #94a3b8;
      }
      .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 0;
        border-top: 1px solid #1e293b;
      }
      .toggle-row.toggle-row-wrap {
        flex-wrap: wrap;
      }
      .toggle-row.toggle-row-wrap .toggle-info {
        flex: 1 1 280px;
      }
      .toggle-row .segmented-control {
        flex-shrink: 0;
      }
      .options-group-head + .toggle-row { border-top: none; }
      .toggle-info h3 { font-size: 13px; font-weight: 600; color: #f1f5f9; }
      .toggle-info p { font-size: 12px; color: #94a3b8; margin-top: 2px; }
      .switch {
        position: relative;
        display: inline-block;
        width: 42px;
        height: 24px;
        flex-shrink: 0;
      }
      .switch input { opacity: 0; width: 0; height: 0; }
      .slider {
        position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
        background-color: #334155; transition: .2s; border-radius: 24px;
      }
      .slider:before {
        position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px;
        background-color: white; transition: .2s; border-radius: 50%;
      }
      input:checked + .slider { background-color: #dc2626; }
      input:checked + .slider:before { transform: translateX(18px); }

      /* Panel 02: Lifetime Hero Metric Band, Unified Chart Stage & Readout Cards */
      .readout-toolbar {
        display: grid;
        grid-template-columns: 1fr;
        gap: 12px;
        margin-top: 14px;
      }
      @media (min-width: 680px) {
        .readout-toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .readout-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 14px;
        background: #0b0f19;
        border: 1px solid #1e293b;
        border-radius: 8px;
      }
      .readout-card-meta { min-width: 0; }
      .readout-label {
        font-size: 12px;
        font-weight: 600;
        color: #f1f5f9;
      }
      .readout-preview {
        margin-top: 2px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        color: #34d399;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .readout-preview.is-off { color: #64748b; font-weight: 500; }
      .segmented-control {
        display: inline-flex;
        padding: 3px;
        border-radius: 7px;
        background: #111827;
        border: 1px solid #1e293b;
        gap: 2px;
        flex-shrink: 0;
      }
      .seg-btn {
        border: 1px solid transparent;
        background: transparent;
        color: #94a3b8;
        padding: 4px 10px;
        border-radius: 5px;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s, color 0.15s, border-color 0.15s;
      }
      .seg-btn:hover { color: #f8fafc; }
      .seg-btn.active {
        background: #1e293b;
        border-color: rgba(100, 116, 139, 0.8);
        color: #f1f5f9;
        font-weight: 600;
      }
      #theater-mode-controls .seg-btn[data-theater-mode="off"].active {
        background: #1e293b;
        border-color: rgba(100, 116, 139, 0.8);
        color: #f1f5f9;
      }
      #theater-mode-controls .seg-btn[data-theater-mode="shorts"].active,
      #theater-mode-controls .seg-btn[data-theater-mode="always"].active {
        background: rgba(30, 41, 59, 0.9);
        border: 1.5px solid rgba(251, 113, 133, 0.8);
        color: #ffe4e6;
      }

      .inline-confirm-box {
        margin-bottom: 14px;
        padding: 14px;
        background: #181216;
        border: 1px solid rgba(127, 29, 29, 0.8);
        border-radius: 8px;
        display: none;
      }
      .inline-confirm-box.visible { display: block; }
      .confirm-prompt { font-size: 12px; color: #cbd5e1; line-height: 1.45; margin-bottom: 10px; }
      .confirm-prompt code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        color: #fcd34d;
        font-weight: 600;
      }
      .confirm-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

      .metric-band {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
        background: #0b0f19;
        border: 1px solid #1e293b;
        border-radius: 8px;
        padding: 14px 16px;
        margin-bottom: 14px;
      }
      @media (min-width: 720px) {
        .metric-band { grid-template-columns: 295px minmax(0, 1fr); align-items: center; }
      }
      .hero-meta-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }
      .hero-meta-kicker {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #94a3b8;
      }
      .stat-val {
        font-size: 26px;
        font-weight: 700;
        color: #34d399;
        font-variant-numeric: tabular-nums;
        line-height: 1.15;
        margin-top: 2px;
      }
      .stat-since { font-size: 12px; font-weight: 500; color: #94a3b8; margin-top: 4px; }
      .stat-sub { font-size: 11px; color: #64748b; margin-top: 2px; font-variant-numeric: tabular-nums; }
      .stat-legacy-note {
        font-size: 11px;
        color: #fbbf24;
        margin-top: 6px;
        line-height: 1.35;
      }

      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        padding-top: 12px;
        border-top: 1px solid #1e293b;
      }
      @media (min-width: 520px) {
        .kpi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      }
      @media (min-width: 720px) {
        .kpi-grid { padding-top: 0; padding-left: 16px; border-top: none; border-left: 1px solid #1e293b; }
      }
      .kpi-label {
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #94a3b8;
      }
      .kpi-value {
        font-size: 18px;
        font-weight: 700;
        color: #f8fafc;
        font-variant-numeric: tabular-nums;
        margin-top: 3px;
      }
      .kpi-sub { font-size: 11px; color: #64748b; margin-top: 2px; font-variant-numeric: tabular-nums; }

      .chart-stage {
        background: #0b0f19;
        border: 1px solid #1e293b;
        border-radius: 8px;
        padding: 14px 16px;
      }
      .chart-header {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px 14px;
        margin-bottom: 12px;
      }
      .chart-title-block { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
      .chart-select-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      .chart-view-select {
        appearance: none;
        background: #111827;
        border: 1px solid #334155;
        border-radius: 6px;
        padding: 5px 28px 5px 10px;
        font-size: 13px;
        font-weight: 600;
        color: #f8fafc;
        cursor: pointer;
        outline: none;
        transition: border-color 0.15s ease, background-color 0.15s ease;
      }
      .chart-view-select:hover { border-color: #475569; background: #1e293b; }
      .chart-view-select:focus,
      .chart-view-select:focus-visible { outline: none; border-color: #64748b; }
      .chart-select-chevron {
        position: absolute;
        right: 8px;
        width: 14px;
        height: 14px;
        color: #94a3b8;
        pointer-events: none;
      }
      .chart-breadcrumb {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        color: #64748b;
        flex-wrap: wrap;
      }
      .crumb-btn {
        border: none;
        background: none;
        padding: 0;
        color: #94a3b8;
        font-size: 11px;
        cursor: pointer;
      }
      .crumb-btn:hover { color: #f8fafc; text-decoration: underline; }
      .crumb-current { color: #cbd5e1; font-weight: 600; }
      .chart-controls-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .chart-hint-inline { font-size: 11px; color: #64748b; font-variant-numeric: tabular-nums; }
      .nav-capsule {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        background: #111827;
        border: 1px solid #1e293b;
        border-radius: 6px;
        padding: 2px;
      }
      .nav-step-btn {
        border: none;
        background: transparent;
        color: #94a3b8;
        padding: 3px 7px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .nav-step-btn:hover:not(:disabled) { color: #f8fafc; background: #1e293b; }
      .nav-step-btn:disabled { opacity: 0.32; cursor: not-allowed; }
      .nav-period-btn {
        border: none;
        background: transparent;
        color: #cbd5e1;
        padding: 3px 8px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        min-width: 76px;
        text-align: center;
        cursor: pointer;
      }
      .nav-period-btn:hover:not(:disabled) { color: #ffffff; background: #1e293b; }

      .chart-range-sub {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
        font-size: 11px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
      }
      .empty-bucket-notice {
        margin-bottom: 12px;
        padding: 10px 12px;
        border-radius: 7px;
        background: rgba(30, 41, 59, 0.5);
        border: 1px solid #1e293b;
        font-size: 12px;
        line-height: 1.45;
        color: #cbd5e1;
      }

      /* Bar plot layout */
      .bar-plot {
        display: grid;
        gap: 8px;
        align-items: end;
      }
      .bar-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
        min-width: 0;
        background: transparent;
        border: none;
        padding: 0;
        color: inherit;
        font-family: inherit;
        cursor: pointer;
      }
      .bar-col.is-non-interactive { cursor: default; }
      .bar-top-val {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 10px;
        font-variant-numeric: tabular-nums;
        color: #64748b;
        white-space: nowrap;
        min-height: 14px;
        transition: color 0.12s;
      }
      .bar-track {
        width: 100%;
        height: 120px;
        border-radius: 6px;
        background: rgba(17, 24, 39, 0.72);
        border: 1px solid rgba(30, 41, 59, 0.7);
        display: flex;
        align-items: flex-end;
        padding: 4px;
        transition: border-color 0.12s, background-color 0.12s;
      }
      .bar-col.is-hovered .bar-track {
        border-color: rgba(100, 116, 139, 0.85);
        background: rgba(30, 41, 59, 0.55);
      }
      .bar-col.is-hovered .bar-top-val { color: #f8fafc; }
      .bar-fill {
        width: 100%;
        border-radius: 3px;
        transition: height 0.25s ease, background-color 0.15s ease;
      }
      .bar-axis {
        text-align: center;
        line-height: 1.25;
      }
      .bar-axis-main {
        display: block;
        font-size: 11px;
        font-weight: 600;
        color: #94a3b8;
        transition: color 0.12s;
      }
      .bar-axis-sub {
        display: block;
        font-size: 10px;
        color: #64748b;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .bar-col.is-current-emerald .bar-axis-main { color: #34d399; }
      .bar-col.is-current-sky .bar-axis-main { color: #38bdf8; }
      .bar-col.is-current-amber .bar-axis-main { color: #fbbf24; }
      .bar-col.is-hovered:not(.is-current-emerald):not(.is-current-sky):not(.is-current-amber) .bar-axis-main {
        color: #f8fafc;
      }

      /* Consistency Heatmap + Weekday Pace */
      .consistency-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
      }
      @media (min-width: 720px) {
        .consistency-grid { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); }
      }
      .heatmap-wrap { overflow-x: auto; padding-bottom: 4px; }
      .heatmap-inner { display: inline-flex; flex-direction: column; gap: 4px; min-width: max-content; }
      .heatmap-months {
        display: grid;
        grid-template-columns: 28px repeat(12, 18px);
        gap: 4px;
        font-size: 10px;
        color: #64748b;
        margin-bottom: 2px;
      }
      .heatmap-row {
        display: grid;
        grid-template-columns: 28px repeat(12, 18px);
        gap: 4px;
        align-items: center;
      }
      .heatmap-day-label { font-size: 10px; color: #64748b; }
      .heat-cell {
        width: 16px;
        height: 16px;
        border-radius: 3px;
        border: 1px solid rgba(30, 41, 59, 0.65);
        background: #111827;
        cursor: pointer;
        padding: 0;
        transition: transform 0.1s;
      }
      .heat-cell:hover { transform: scale(1.1); }
      .heat-cell.is-future { border-color: rgba(30, 41, 59, 0.35); background: rgba(17, 24, 39, 0.35); opacity: 0.4; cursor: default; }
      .heat-cell.lvl-1 { background: rgba(6, 78, 59, 0.8); border-color: rgba(6, 95, 70, 0.9); }
      .heat-cell.lvl-2 { background: rgba(4, 120, 87, 0.85); border-color: rgba(5, 150, 105, 0.9); }
      .heat-cell.lvl-3 { background: rgba(16, 185, 129, 0.88); border-color: rgba(52, 211, 153, 0.9); }
      .heat-cell.lvl-4 { background: #34d399; border-color: #6ee7b7; }
      .heat-cell.is-today { box-shadow: 0 0 0 1px rgba(248, 250, 252, 0.85); }
      .legend-scale { display: inline-flex; align-items: center; gap: 3px; font-size: 10px; color: #64748b; }
      .legend-box { width: 10px; height: 10px; border-radius: 2px; border: 1px solid #1e293b; }

      .rhythm-panel {
        border-top: 1px solid #1e293b;
        padding-top: 12px;
      }
      @media (min-width: 720px) {
        .rhythm-panel { border-top: none; padding-top: 0; border-left: 1px solid #1e293b; padding-left: 16px; }
      }
      .rhythm-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        color: #94a3b8;
        margin-bottom: 8px;
      }
      .rhythm-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 3px 4px;
        border-radius: 4px;
        font-size: 11px;
      }
      .rhythm-row.is-hovered { background: rgba(30, 41, 59, 0.7); }
      .rhythm-day { width: 28px; color: #94a3b8; font-weight: 500; flex-shrink: 0; }
      .rhythm-bar-bg {
        flex: 1;
        height: 8px;
        border-radius: 4px;
        background: #111827;
        border: 1px solid rgba(30, 41, 59, 0.7);
        overflow: hidden;
      }
      .rhythm-bar-fill { height: 100%; border-radius: 4px; background: rgba(56, 189, 248, 0.72); }
      .rhythm-bar-fill.is-top { background: #34d399; }
      .rhythm-val {
        width: 58px;
        text-align: right;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 10.5px;
        font-variant-numeric: tabular-nums;
        color: #cbd5e1;
      }

      .chart-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid rgba(30, 41, 59, 0.85);
        font-size: 11.5px;
        font-variant-numeric: tabular-nums;
      }
      .chart-footer-inspect { color: #cbd5e1; font-weight: 500; }
      .chart-footer-muted { color: #64748b; }
      .chart-footer-stats { color: #64748b; }
      .chart-footer-stats strong { color: #e2e8f0; }

      /* Panel 03 Unified 4-Row Category & Fallback Speed Inputs */
      .panel-intro {
        font-size: 12px;
        color: #94a3b8;
        margin-bottom: 12px;
        line-height: 1.45;
      }
      .options-group-note {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
      }
      .options-group-head + #presets-list .toggle-row:first-child {
        border-top: none;
      }
      .speed-input-unit {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .speed-num-input {
        width: 82px;
        text-align: right;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13px;
        font-weight: 600;
        color: #f8fafc;
        font-variant-numeric: tabular-nums;
      }
      .speed-num-input:focus {
        outline: none;
        border-color: rgba(251, 113, 133, 0.8);
      }
      .speed-unit-suffix {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 600;
        color: #94a3b8;
      }

      /* Bottom Data & Setup Bar */
      .bottom-data-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 20px;
        padding-top: 14px;
        border-top: 1px solid rgba(30, 41, 59, 0.8);
      }
      .bottom-data-caption { font-size: 12px; color: #64748b; }
      .bottom-data-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

      /* Rows & inputs */
      .rule-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 0;
        border-top: 1px solid #1e293b;
      }
      .rule-row:first-of-type { border-top: none; }
      .rule-speed-val {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13.5px;
        font-weight: 600;
        color: #7dd3fc;
        font-variant-numeric: tabular-nums;
      }
      input[type="text"], input[type="number"], select {
        padding: 7px 10px;
        background: #0b0f19;
        color: #f1f5f9;
        border: 1px solid #334155;
        border-radius: 6px;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
      }
      .add-form { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
      .add-form input[type="text"] { flex: 1; min-width: 180px; }

      /* Filter & Pagination Controls */
      .filter-toolbar {
        background: #0b0f19;
        border: 1px solid #1e293b;
        border-radius: 8px;
        padding: 12px;
        margin-bottom: 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .filter-row-top {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        align-items: center;
      }
      .filter-search-input { flex: 1; min-width: 220px; }
      .pill-group { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
      .pill-btn {
        background: #111827;
        color: #94a3b8;
        border: 1px solid #334155;
        padding: 5px 11px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s;
      }
      .pill-btn:hover { color: #f8fafc; border-color: #475569; }
      .pill-btn.active {
        background: rgba(14, 165, 233, 0.15);
        color: #bae6fd;
        border-color: rgba(56, 189, 248, 0.6);
        font-weight: 600;
      }
      .filter-row-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding-top: 8px;
        border-top: 1px solid #1e293b;
        font-size: 12px;
        color: #94a3b8;
      }
      .sort-controls { display: flex; align-items: center; gap: 8px; }
      .pagination-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid #1e293b;
        font-size: 12px;
        color: #94a3b8;
      }
      .page-btn-group { display: flex; gap: 4px; align-items: center; }
      .page-btn {
        background: #0b0f19;
        color: #cbd5e1;
        border: 1px solid #334155;
        padding: 5px 10px;
        border-radius: 6px;
        font-size: 12px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        transition: all 0.15s;
      }
      .page-btn:hover:not(:disabled) { background: #1e293b; color: #fff; }
      .page-btn.active {
        background: rgba(30, 41, 59, 0.9);
        color: #ffe4e6;
        border: 1.5px solid rgba(251, 113, 133, 0.8);
        font-weight: 600;
      }
      .page-btn:disabled { opacity: 0.35; cursor: not-allowed; }

      /* Buttons */
      button.primary {
        background: #dc2626;
        color: #ffffff;
        border: none;
        padding: 8px 14px;
        border-radius: 6px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      button.primary:hover { background: #ef4444; }
      button.ghost {
        background: #111827;
        color: #cbd5e1;
        border: 1px solid #334155;
        padding: 8px 12px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s, border-color 0.15s, color 0.15s;
      }
      button.ghost:hover { color: #f8fafc; background: #1e293b; border-color: #475569; }
      button.row-remove {
        background: transparent;
        color: #94a3b8;
        border: 1px solid #334155;
        padding: 5px 10px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: color 0.15s, border-color 0.15s;
      }
      button.row-remove:hover { color: #fda4af; border-color: rgba(251, 113, 133, 0.7); }
      button.danger-btn {
        background: #dc2626;
        color: #ffffff;
        border: 1px solid #ef4444;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      button.danger-btn:hover:not(:disabled) { background: #b91c1c; }
      button.danger-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      .coffee-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: rgba(245, 158, 11, 0.1);
        color: #fcd34d;
        border: 1px solid rgba(245, 158, 11, 0.3);
        font-weight: 600;
        font-size: 12px;
        padding: 9px 14px;
        border-radius: 8px;
        text-decoration: none;
        white-space: nowrap;
        transition: background-color 0.15s, border-color 0.15s, color 0.15s;
      }
      .coffee-btn:hover {
        background: rgba(245, 158, 11, 0.2);
        border-color: rgba(251, 191, 36, 0.55);
        color: #fde68a;
      }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="top-header">
        <div>
          <div class="title-row">
            <svg class="title-emblem" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="18.5" height="18.5" rx="4.5" fill="#0F172A" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
              <path d="M7.1 4.1L14.3 8.2L7.1 12.3V4.1Z" fill="#EF4444"/>
              <rect x="3.5" y="14.2" width="13" height="2.4" rx="1.2" fill="#F8FAFC"/>
              <path d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z" fill="#DC2626"/>
            </svg>
            <div class="title-stack">
              <div class="title-main-line">
                <h1>Cadence</h1>
                <button type="button" id="ext-version" class="version-meta-btn" title="View release notes &amp; version history" aria-haspopup="dialog"></button>
              </div>
              <span class="title-tagline">YOUTUBE AT YOUR SPEED</span>
            </div>
          </div>
          <p class="sub">Configure category speed profiles, inspect your daily and monthly time saved analytics, manage per-channel rules, or back up your setup as JSON.</p>
        </div>
        <div class="toolbar-actions">
          <button type="button" id="btn-toggle-expand-all" class="expand-all-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>
            <span id="expand-all-label">Expand All Settings Panels</span>
          </button>
          <a href="https://buymeacoffee.com/jayseatea" target="_blank" rel="noopener noreferrer" class="coffee-btn" title="Support Cadence on Buy Me a Coffee">☕ Buy Me a Coffee</a>
        </div>
      </div>

      <!-- Panel 01: Playback & Feed Controls -->
      <section class="panel" data-panel="01">
        <button type="button" class="panel-header-btn" data-panel-toggle="01" aria-expanded="false">
          <span class="panel-header-left">
            <span class="panel-icon icon-red" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
                <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
                <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
                <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
              </svg>
            </span>
            <span class="panel-title-wrap">
              <span class="panel-title-row">
                <h2>01. Playback &amp; Feed Controls</h2>
                <span class="panel-sub">Global player defaults</span>
              </span>
              <span id="summary-01" class="panel-summary"></span>
            </span>
          </span>
          <span class="panel-expand-pill">
            <span class="panel-toggle-label">Expand</span>
            <svg class="panel-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>
        <div class="panel-body">
          <div class="options-group">
            <div class="options-group-head">
              <span class="options-group-title">Quick Playback &amp; Feed Toggles</span>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Stop Playback After Video Ends</h3>
                <p>Pause when current video completes and prevent autoplay queues, Watch Later, or playlist leaps.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-stop" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Disable Video Previews</h3>
                <p>Blocks autoplay video previews across YouTube — including Home, Search, subscriptions, and channel pages.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-previews" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Convert Shorts to Standard Player</h3>
                <p>Automatically redirect vertical Shorts into YouTube's full-featured desktop player and rewrite feed links.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-shorts" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row toggle-row-wrap">
              <div class="toggle-info">
                <h3>Default Theater Mode</h3>
                <p>Automatically switch to Theater view on converted Shorts and vertical 9:16 videos (restoring standard view on 16:9 videos), or enable Always Theater.</p>
              </div>
              <div class="segmented-control" id="theater-mode-controls" role="group" aria-label="Default Theater Mode">
                <button type="button" class="seg-btn" data-theater-mode="off">Off</button>
                <button type="button" class="seg-btn" data-theater-mode="shorts">Converted Shorts Only</button>
                <button type="button" class="seg-btn" data-theater-mode="always">Always</button>
              </div>
            </div>
          </div>

          <div class="options-group">
            <div class="options-group-head">
              <span class="options-group-title">Core Cadence &amp; End-of-Video Controls</span>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Per-Channel Playback Speed</h3>
                <p>Remember and restore custom playback speeds automatically for individual creators.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-speed" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Show Speed Bar Below Video</h3>
                <p>Enable the interactive, collapsible Cadence speed and skip toolbar above the video title.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-bar" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Show &ldquo;Remove from Watch Later&rdquo; on Video End</h3>
                <p>Checks your signed-in YouTube Watch Later list when a video ends so you can remove it from the player pop-up. Turn off to stop these checks.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-watch-later" />
                <span class="slider"></span>
              </label>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Show End-of-Video Banner Early on End Cards</h3>
                <p>Pop up the End-of-Video action bar as soon as YouTube displays end-screen cards while the video finishes playing.</p>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-end-cards" />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <!-- Panel 02: Lifetime Time Saved & Analytics -->
      <section class="panel" data-panel="02">
        <button type="button" class="panel-header-btn" data-panel-toggle="02" aria-expanded="false">
          <span class="panel-header-left">
            <span class="panel-icon icon-emerald" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </span>
            <span class="panel-title-wrap">
              <span class="panel-title-row">
                <h2>02. Lifetime Time Saved</h2>
                <span class="panel-sub">Accelerated playback analytics &amp; readout</span>
              </span>
              <span id="summary-02" class="panel-summary"></span>
            </span>
          </span>
          <span class="panel-expand-pill">
            <span class="panel-toggle-label">Expand</span>
            <svg class="panel-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>
        <div class="panel-body">
          <div class="metric-band">
            <div>
              <div class="hero-meta-top">
                <div>
                  <div class="hero-meta-kicker">Lifetime Time Saved</div>
                  <div id="stat-saved-value" class="stat-val">0s</div>
                </div>
                <button type="button" id="btn-open-reset" class="row-remove" title="Erase Global Lifetime Saved Count and daily history">Reset Counter</button>
              </div>
              <div id="stat-since-line" class="stat-since">Since —</div>
              <div id="stat-store-line" class="stat-sub">0 tracked days - 0.1 KB local store</div>
              <div id="stat-legacy-line" class="stat-legacy-note" style="display:none;"></div>
            </div>
            <div class="kpi-grid">
              <div>
                <div class="kpi-label">Today</div>
                <div id="kpi-today-val" class="kpi-value">0s</div>
                <div id="kpi-today-sub" class="kpi-sub">Active session</div>
              </div>
              <div>
                <div class="kpi-label">This Week</div>
                <div id="kpi-week-val" class="kpi-value">0s</div>
                <div id="kpi-week-sub" class="kpi-sub">Avg 0s / day</div>
              </div>
              <div>
                <div class="kpi-label">This Month</div>
                <div id="kpi-month-val" class="kpi-value">0s</div>
                <div id="kpi-month-sub" class="kpi-sub">0 active days</div>
              </div>
              <div>
                <div class="kpi-label">Streak</div>
                <div id="kpi-streak-val" class="kpi-value">0d</div>
                <div id="kpi-streak-sub" class="kpi-sub">Best day —</div>
              </div>
            </div>
          </div>

          <div id="reset-confirm-box" class="inline-confirm-box">
            <div class="confirm-prompt">This permanently erases your Global Lifetime Saved Count and daily history unless you have a JSON backup. Type <code>Forget Time Saved</code> to confirm:</div>
            <div class="confirm-row">
              <input type="text" id="input-confirm-forget" placeholder='Type "Forget Time Saved"' style="flex:1;min-width:200px;" autocomplete="off" />
              <button type="button" id="btn-confirm-forget" class="danger-btn" disabled>Confirm Reset</button>
              <button type="button" id="btn-cancel-forget" class="ghost">Cancel</button>
            </div>
          </div>

          <div id="chart-stage" class="chart-stage">
            <div class="chart-header">
              <div class="chart-title-block">
                <div class="chart-select-wrap">
                  <select id="select-chart-view" class="chart-view-select" aria-label="Select Saved Time Graph">
                    <option value="weekly">Weekly Breakdown (Mon–Sun)</option>
                    <option value="four_week">4-Week History (Mon–Sun Weeks)</option>
                    <option value="monthly_trend">Long-Term Monthly Trend</option>
                    <option value="consistency">12-Week Rhythm &amp; Weekday Pace</option>
                  </select>
                  <svg class="chart-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                </div>
                <div id="chart-breadcrumb" class="chart-breadcrumb"></div>
              </div>
              <div id="chart-controls-right" class="chart-controls-right"></div>
            </div>
            <div id="chart-sub-row" class="chart-range-sub"></div>
            <div id="chart-empty-notice" class="empty-bucket-notice" style="display:none;"></div>
            <div id="chart-body"></div>
            <div id="chart-footer" class="chart-footer"></div>
          </div>

          <div class="readout-toolbar">
            <div class="readout-card">
              <div class="readout-card-meta">
                <div class="readout-label">Toolbar Popup Readout</div>
                <div id="preview-popup-readout" class="readout-preview" title="Shown in the bottom-right of the Toolbar Popup">Saved 0s today</div>
              </div>
              <div class="segmented-control" id="popup-mode-controls" role="group" aria-label="Toolbar Popup Readout">
                <button type="button" class="seg-btn" data-popup-mode="total">Total</button>
                <button type="button" class="seg-btn" data-popup-mode="daily">Daily</button>
                <button type="button" class="seg-btn" data-popup-mode="off">Off</button>
              </div>
            </div>
            <div class="readout-card">
              <div class="readout-card-meta">
                <div class="readout-label">Below-Video Bar Readout</div>
                <div id="preview-bar-readout" class="readout-preview" title="Shown next to Channel Rule status in the Watch Bar">Saved 0s today</div>
              </div>
              <div class="segmented-control" id="bar-mode-controls" role="group" aria-label="Below-Video Bar Readout">
                <button type="button" class="seg-btn" data-bar-mode="total">Total</button>
                <button type="button" class="seg-btn" data-bar-mode="daily">Daily</button>
                <button type="button" class="seg-btn" data-bar-mode="off">Off</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Panel 03: Category Speed Profiles -->
      <section class="panel" data-panel="03">
        <button type="button" class="panel-header-btn" data-panel-toggle="03" aria-expanded="false">
          <span class="panel-header-left">
            <span class="panel-icon icon-sky" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>
              </svg>
            </span>
            <span class="panel-title-wrap">
              <span class="panel-title-row">
                <h2>03. Category Speed Profiles</h2>
                <span class="panel-sub">Applies to linked channels</span>
              </span>
              <span id="summary-03" class="panel-summary"></span>
            </span>
          </span>
          <span class="panel-expand-pill">
            <span class="panel-toggle-label">Expand</span>
            <svg class="panel-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>
        <div class="panel-body">
          <p class="panel-intro">Updating a category speed automatically updates every channel assigned to that profile.</p>
          <div class="options-group">
            <div class="options-group-head">
              <span class="options-group-title">Category &amp; Fallback Speeds</span>
              <span class="options-group-note">0.25× – 4.0× in 0.05× steps</span>
            </div>
            <div id="presets-list"></div>
            <div class="toggle-row">
              <div class="toggle-info">
                <h3>Unlisted Channel Default</h3>
                <p>Fallback playback speed applied to any channel without a saved rule.</p>
              </div>
              <div class="speed-input-unit">
                <input type="number" id="input-default-speed" class="speed-num-input" step="0.05" min="0.25" max="4" value="1.0" aria-label="Unlisted Channel Default speed" />
                <span class="speed-unit-suffix" aria-hidden="true">×</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Panel 04: Saved Channel Speed Rules -->
      <section class="panel" data-panel="04">
        <button type="button" class="panel-header-btn" data-panel-toggle="04" aria-expanded="false">
          <span class="panel-header-left">
            <span class="panel-icon icon-amber" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
                <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
              </svg>
            </span>
            <span class="panel-title-wrap">
              <span class="panel-title-row">
                <h2>04. Saved Channel Speed Rules</h2>
                <span id="rules-count" class="panel-sub">0 rules</span>
              </span>
              <span id="summary-04" class="panel-summary"></span>
            </span>
          </span>
          <span class="panel-expand-pill">
            <span class="panel-toggle-label">Expand</span>
            <svg class="panel-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>
        <div class="panel-body">
          <form id="add-rule-form" class="add-form">
            <input type="text" id="input-name" placeholder="Channel name (e.g. Veritasium)" required />
            <input type="text" id="input-handle" placeholder="@handle (optional)" />
            <select id="input-preset">
              <option value="music">Music (1.0×)</option>
              <option value="educational" selected>Educational (1.5×)</option>
              <option value="podcast">Podcast &amp; Lecture (2.0×)</option>
              <option value="custom">Custom Speed</option>
            </select>
            <input type="number" id="input-speed" step="0.05" min="0.25" max="4" value="1.5" style="width: 88px;" />
            <button type="submit" class="primary">Save Channel</button>
          </form>

          <div class="filter-toolbar">
            <div class="filter-row-top">
              <input type="text" id="input-rule-search" class="filter-search-input" placeholder="Search channel name or @handle..." />
              <div class="pill-group" id="category-pills">
                <button type="button" class="pill-btn active" data-category="all">All</button>
                <button type="button" class="pill-btn" data-category="educational">Educational</button>
                <button type="button" class="pill-btn" data-category="podcast">Podcast</button>
                <button type="button" class="pill-btn" data-category="music">Music</button>
                <button type="button" class="pill-btn" data-category="custom">Custom</button>
              </div>
            </div>
            <div class="filter-row-bottom">
              <div class="sort-controls">
                <label for="select-sort">Sort by:</label>
                <select id="select-sort">
                  <option value="recent">Recently updated</option>
                  <option value="name">Channel Name A–Z</option>
                  <option value="speed">Speed (Highest to Lowest)</option>
                </select>
              </div>
              <div class="sort-controls">
                <label for="select-page-size">Show:</label>
                <select id="select-page-size">
                  <option value="10" selected>10 per page</option>
                  <option value="25">25 per page</option>
                  <option value="50">50 per page</option>
                  <option value="all">All rules</option>
                </select>
              </div>
            </div>
          </div>

          <div id="rules-list"></div>

          <div id="pagination-bar" class="pagination-bar">
            <span id="rules-range">Showing 0–0 of 0 rules</span>
            <div class="page-btn-group" id="page-buttons"></div>
          </div>
        </div>
      </section>

      <div class="bottom-data-bar">
        <span class="bottom-data-caption">Backup, restore, or reset your local Cadence configuration</span>
        <div class="bottom-data-actions">
          <input type="file" id="import-json-input" accept="application/json,.json" style="display:none;" />
          <button type="button" id="btn-import-json" class="ghost">Import JSON</button>
          <button type="button" id="btn-export-json" class="ghost">Backup JSON</button>
          <button type="button" id="btn-reset-presets" class="ghost" title="Resets settings and category profiles to defaults. Preserves Saved Channel Rules and Lifetime Saved Count.">Reset to Default Settings</button>
        </div>
      </div>
    </div>

    <div id="release-notes-modal" class="rn-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rn-modal-title" hidden>
      <div class="rn-modal-card">
        <div class="rn-modal-head">
          <div>
            <h2 id="rn-modal-title" class="rn-modal-title">Release Notes</h2>
            <p id="rn-modal-subtitle" class="rn-modal-subtitle"></p>
          </div>
          <button type="button" id="rn-modal-close" class="rn-modal-close" aria-label="Close release notes" title="Close (Esc)">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M4 4L12 12"/>
              <path d="M12 4L4 12"/>
            </svg>
          </button>
        </div>
        <div id="rn-modal-list" class="rn-modal-body"></div>
        <div class="rn-modal-foot">
          <span class="rn-modal-foot-note">Release history back to v1.5.0 · Stored locally</span>
          <button type="button" id="rn-modal-done" class="ghost">Close</button>
        </div>
      </div>
    </div>

    <div id="status-banner" class="status-banner" role="status" aria-live="polite"></div>

    <script src="options.js"></script>
  </body>
</html>
`;

  const optionsJs = `(async () => {
  const DEFAULT_PRESETS = ${defaultPresetsJson};
  const RELEASE_NOTES = ${releaseNotesJson};
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAY_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const DEFAULT_SETTINGS = {
    enabled: true,
    perChannelSpeedEnabled: true,
    stopAfterVideoEnds: true,
    showInPageControlBar: true,
    convertShortsToWatch: true,
    disableVideoPreviews: true,
    showWatchLaterRemoveAction: true,
    showEndBannerOnEndCards: false,
    defaultTheaterMode: 'off',
    watchBarCollapsed: false,
    showSpeedToast: true,
    popupTimeSavedDisplay: 'daily',
    barTimeSavedDisplay: 'daily',
    defaultSpeed: 1.0,
    settingsSchemaVersion: 10
  };

  function isValidDisplayMode(val) {
    return val === 'total' || val === 'daily' || val === 'off';
  }

  function isValidDefaultTheaterMode(val) {
    return val === 'off' || val === 'shorts' || val === 'always';
  }

  function sanitizeSavedTimeByDay(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw)) {
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(k)) continue;
      const sec = Math.floor(Number(v) || 0);
      if (Number.isFinite(sec) && sec > 0) {
        out[k] = sec;
      }
    }
    return out;
  }

  function normalizeOptionsSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const prevSchema = Number(src.settingsSchemaVersion) || 1;
    const merged = {
      ...DEFAULT_SETTINGS,
      ...src,
      perChannelSpeedEnabled:
        typeof src.perChannelSpeedEnabled === 'boolean'
          ? src.perChannelSpeedEnabled
          : typeof src.perChannelSpeed === 'boolean'
            ? src.perChannelSpeed
            : DEFAULT_SETTINGS.perChannelSpeedEnabled,
      stopAfterVideoEnds:
        typeof src.stopAfterVideoEnds === 'boolean'
          ? src.stopAfterVideoEnds
          : typeof src.stopAfterVideo === 'boolean'
            ? src.stopAfterVideo
            : DEFAULT_SETTINGS.stopAfterVideoEnds,
      showInPageControlBar:
        typeof src.showInPageControlBar === 'boolean'
          ? src.showInPageControlBar
          : typeof src.showSpeedBar === 'boolean'
            ? src.showSpeedBar
            : DEFAULT_SETTINGS.showInPageControlBar,
      convertShortsToWatch:
        typeof src.convertShortsToWatch === 'boolean'
          ? src.convertShortsToWatch
          : typeof src.convertShorts === 'boolean'
            ? src.convertShorts
            : DEFAULT_SETTINGS.convertShortsToWatch,
      disableVideoPreviews:
        typeof src.disableVideoPreviews === 'boolean'
          ? src.disableVideoPreviews
          : DEFAULT_SETTINGS.disableVideoPreviews,
      showWatchLaterRemoveAction:
        typeof src.showWatchLaterRemoveAction === 'boolean'
          ? src.showWatchLaterRemoveAction
          : DEFAULT_SETTINGS.showWatchLaterRemoveAction,
      showEndBannerOnEndCards:
        typeof src.showEndBannerOnEndCards === 'boolean'
          ? src.showEndBannerOnEndCards
          : DEFAULT_SETTINGS.showEndBannerOnEndCards,
      defaultTheaterMode: isValidDefaultTheaterMode(src.defaultTheaterMode)
        ? src.defaultTheaterMode
        : DEFAULT_SETTINGS.defaultTheaterMode,
      watchBarCollapsed:
        typeof src.watchBarCollapsed === 'boolean'
          ? src.watchBarCollapsed
          : DEFAULT_SETTINGS.watchBarCollapsed,
      popupTimeSavedDisplay:
        prevSchema >= 7 && isValidDisplayMode(src.popupTimeSavedDisplay)
          ? src.popupTimeSavedDisplay
          : 'daily',
      barTimeSavedDisplay:
        prevSchema >= 7 && isValidDisplayMode(src.barTimeSavedDisplay)
          ? src.barTimeSavedDisplay
          : 'daily',
      settingsSchemaVersion: 10,
    };
    delete merged.perChannelSpeed;
    delete merged.stopAfterVideo;
    delete merged.showSpeedBar;
    delete merged.convertShorts;
    delete merged.autoRememberManualSpeed;
    return merged;
  }

  const manifestVersion =
    chrome.runtime && typeof chrome.runtime.getManifest === 'function'
      ? chrome.runtime.getManifest().version
      : '';
  const versionEl = document.getElementById('ext-version');
  if (versionEl && manifestVersion) {
    versionEl.textContent = \`· v\${manifestVersion}\`;
  }

  let stored = await chrome.storage.local.get([
    'settings',
    'presets',
    'rules',
    'totalTimeSavedSec',
    'timeSavedSince',
    'savedTimeByDay',
    'pendingOptionsExpandPanel',
    'pendingOptionsAction',
  ]);
  let settings = normalizeOptionsSettings(stored.settings);
  let presets = Array.isArray(stored.presets) && stored.presets.length > 0
    ? stored.presets
    : DEFAULT_PRESETS.map((p) => ({ ...p }));
  let rules = Array.isArray(stored.rules) ? stored.rules : [];
  let totalTimeSavedSec = Math.max(0, Math.floor(Number(stored.totalTimeSavedSec) || 0));
  let savedTimeByDay = sanitizeSavedTimeByDay(stored.savedTimeByDay);
  let timeSavedSince =
    typeof stored.timeSavedSince === 'number' &&
    Number.isFinite(stored.timeSavedSince) &&
    stored.timeSavedSince > 0
      ? stored.timeSavedSince
      : Date.now();

  if (
    !stored.savedTimeByDay ||
    typeof stored.savedTimeByDay !== 'object' ||
    !stored.settings ||
    Number(stored.settings.settingsSchemaVersion) < 10
  ) {
    chrome.storage.local
      .set({ settings, savedTimeByDay, timeSavedSince })
      .catch(() => {});
  }

  // Filter & Pagination State
  let searchQuery = '';
  let filterCategory = 'all';
  let sortBy = 'recent';
  let pageSize = 10;
  let currentPage = 1;

  // Analytics & Panel Expansion State (All 4 start collapsed)
  const expandedPanels = { '01': false, '02': false, '03': false, '04': false };
  let chartView = 'weekly';
  let weekOffset = 0;
  let endWeekOffset = 0;
  let trendMonths = 6;
  let drillMonthLabel = null;
  let drillWeekLabel = null;
  let activeBarHoverIndex = null;
  let currentBarMetaList = [];
  let currentBarDefaultFooterHtml = '';
  let heatmapMetaMap = {};
  let hoveredHeatDateKey = null;

  // DOM elements
  const expandAllBtnEl = document.getElementById('btn-toggle-expand-all');
  const expandAllLabelEl = document.getElementById('expand-all-label');
  const defaultSpeedInputEl = document.getElementById('input-default-speed');
  const presetsEl = document.getElementById('presets-list');
  const rulesEl = document.getElementById('rules-list');
  const rulesCountEl = document.getElementById('rules-count');
  const rulesRangeEl = document.getElementById('rules-range');
  const pageButtonsEl = document.getElementById('page-buttons');
  const searchInputEl = document.getElementById('input-rule-search');
  const categoryPillsEl = document.getElementById('category-pills');
  const sortSelectEl = document.getElementById('select-sort');
  const pageSizeSelectEl = document.getElementById('select-page-size');

  const form = document.getElementById('add-rule-form');
  const presetSelectEl = document.getElementById('input-preset');
  const speedInputEl = document.getElementById('input-speed');
  const importInputEl = document.getElementById('import-json-input');
  const importBtnEl = document.getElementById('btn-import-json');
  const exportBtnEl = document.getElementById('btn-export-json');
  const resetBtnEl = document.getElementById('btn-reset-presets');
  const statusBannerEl = document.getElementById('status-banner');

  const summary01El = document.getElementById('summary-01');
  const summary02El = document.getElementById('summary-02');
  const summary03El = document.getElementById('summary-03');
  const summary04El = document.getElementById('summary-04');

  const toggleSpeedEl = document.getElementById('toggle-speed');
  const toggleStopEl = document.getElementById('toggle-stop');
  const toggleWatchLaterEl = document.getElementById('toggle-watch-later');
  const toggleEndCardsEl = document.getElementById('toggle-end-cards');
  const toggleBarEl = document.getElementById('toggle-bar');
  const toggleShortsEl = document.getElementById('toggle-shorts');
  const togglePreviewsEl = document.getElementById('toggle-previews');
  const theaterModeControlsEl = document.getElementById('theater-mode-controls');

  // Panel 02 DOM
  const popupModeControlsEl = document.getElementById('popup-mode-controls');
  const barModeControlsEl = document.getElementById('bar-mode-controls');
  const previewPopupEl = document.getElementById('preview-popup-readout');
  const previewBarEl = document.getElementById('preview-bar-readout');
  const btnOpenResetEl = document.getElementById('btn-open-reset');
  const resetConfirmBoxEl = document.getElementById('reset-confirm-box');
  const inputConfirmForgetEl = document.getElementById('input-confirm-forget');
  const btnConfirmForgetEl = document.getElementById('btn-confirm-forget');
  const btnCancelForgetEl = document.getElementById('btn-cancel-forget');

  const statSavedValueEl = document.getElementById('stat-saved-value');
  const statSinceLineEl = document.getElementById('stat-since-line');
  const statStoreLineEl = document.getElementById('stat-store-line');
  const statLegacyLineEl = document.getElementById('stat-legacy-line');
  const kpiTodayValEl = document.getElementById('kpi-today-val');
  const kpiTodaySubEl = document.getElementById('kpi-today-sub');
  const kpiWeekValEl = document.getElementById('kpi-week-val');
  const kpiWeekSubEl = document.getElementById('kpi-week-sub');
  const kpiMonthValEl = document.getElementById('kpi-month-val');
  const kpiMonthSubEl = document.getElementById('kpi-month-sub');
  const kpiStreakValEl = document.getElementById('kpi-streak-val');
  const kpiStreakSubEl = document.getElementById('kpi-streak-sub');

  const chartStageEl = document.getElementById('chart-stage');
  const selectChartViewEl = document.getElementById('select-chart-view');
  const chartBreadcrumbEl = document.getElementById('chart-breadcrumb');
  const chartControlsRightEl = document.getElementById('chart-controls-right');
  const chartSubRowEl = document.getElementById('chart-sub-row');
  const chartEmptyNoticeEl = document.getElementById('chart-empty-notice');
  const chartBodyEl = document.getElementById('chart-body');
  const chartFooterEl = document.getElementById('chart-footer');

  let statusTimer = null;

  // Date & Duration helpers (DST-safe Mon–Sun Alignment 1)
  function formatLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return \`\${y}-\${m}-\${d}\`;
  }

  function parseLocalDateKey(key) {
    const parts = String(key || '').split('-').map((n) => parseInt(n, 10));
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }

  function atLocalMidnight(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  }

  function addLocalDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 0, 0, 0, 0);
  }

  function getMondayBasedDayIndex(date) {
    return (date.getDay() + 6) % 7;
  }

  function getStartOfMondayWeek(date) {
    return addLocalDays(atLocalMidnight(date), -getMondayBasedDayIndex(date));
  }

  function diffLocalCalendarDays(dateA, dateB) {
    const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
    const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
    return Math.round((utcB - utcA) / 86400000);
  }

  function diffLocalCalendarWeeks(mondayA, mondayB) {
    return Math.round(diffLocalCalendarDays(mondayA, mondayB) / 7);
  }

  function formatSpeed(val) {
    return Number(val).toFixed(2).replace(/\\.00$/, '.0').replace(/(\\.\\d)0$/, '$1');
  }

  function formatFullSavedTime(sec) {
    const safe = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const remS = safe % 60;
    if (hrs > 0) return \`\${hrs}h \${mins}m \${remS}s\`;
    if (mins > 0) return \`\${mins}m \${remS}s\`;
    return \`\${remS}s\`;
  }

  function formatCompactSavedTime(sec) {
    const safe = Math.max(0, Math.round(sec || 0));
    if (safe === 0) return '0s';
    if (safe < 60) return \`\${safe}s\`;
    const totalMins = Math.round(safe / 60);
    if (totalMins < 60) return \`\${totalMins}m\`;
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return mins > 0 ? \`\${hrs}h \${mins}m\` : \`\${hrs}h\`;
  }

  function formatDateMMDDYYYY(d) {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const yyyy = d.getFullYear();
    return \`\${mm}/\${dd}/\${yyyy}\`;
  }

  function getTrackingStartDateFormatted() {
    const positiveKeys = Object.entries(savedTimeByDay)
      .filter(([, val]) => Number(val) > 0)
      .map(([k]) => k)
      .sort();
    let candidate = positiveKeys.length > 0 ? parseLocalDateKey(positiveKeys[0]) : null;
    if (typeof timeSavedSince === 'number' && Number.isFinite(timeSavedSince) && timeSavedSince > 0) {
      const sinceDate = atLocalMidnight(new Date(timeSavedSince));
      if (!candidate || sinceDate.getTime() < candidate.getTime()) {
        candidate = sinceDate;
      }
    }
    return formatDateMMDDYYYY(candidate || new Date());
  }

  function sumSavedTimeMap(byDay) {
    let sum = 0;
    for (const val of Object.values(byDay || {})) {
      const n = Number(val);
      if (Number.isFinite(n) && n > 0) sum += Math.floor(n);
    }
    return sum;
  }

  function getTodaySavedSec(now = new Date()) {
    const key = formatLocalDateKey(now);
    return Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
  }

  function estimateStorageBytes(byDay) {
    const txt = JSON.stringify({ savedTimeByDay: byDay || {} });
    try {
      return new Blob([txt]).size;
    } catch (_) {
      return txt.length;
    }
  }

  function getWeekDailySeries(offset = 0, now = new Date()) {
    const todayMid = atLocalMidnight(now);
    const todayKey = formatLocalDateKey(todayMid);
    const currentWeekStart = getStartOfMondayWeek(todayMid);
    const weekStart = addLocalDays(currentWeekStart, offset * 7);
    const weekEnd = addLocalDays(weekStart, 6);
    const points = [];
    let totalSec = 0;
    let elapsedDaysInWeek = 0;
    let activeDays = 0;

    for (let i = 0; i < 7; i++) {
      const d = addLocalDays(weekStart, i);
      const key = formatLocalDateKey(d);
      const isFuture = d.getTime() > todayMid.getTime();
      const sec = isFuture ? 0 : Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
      if (!isFuture) {
        elapsedDaysInWeek += 1;
        totalSec += sec;
        if (sec > 0) activeDays += 1;
      }
      points.push({
        dateKey: key,
        dayShort: WEEKDAY_MON_FIRST[i],
        dateLabel: \`\${MONTH_SHORT[d.getMonth()]} \${d.getDate()}\`,
        fullDateLabel: \`\${WEEKDAY_MON_FIRST[i]}, \${MONTH_SHORT[d.getMonth()]} \${d.getDate()}\`,
        seconds: sec,
        isToday: key === todayKey,
        isFuture,
      });
    }

    const startStr = \`\${MONTH_SHORT[weekStart.getMonth()]} \${weekStart.getDate()}\`;
    const endStr =
      weekStart.getMonth() === weekEnd.getMonth()
        ? \`\${weekEnd.getDate()}, \${weekEnd.getFullYear()}\`
        : \`\${MONTH_SHORT[weekEnd.getMonth()]} \${weekEnd.getDate()}, \${weekEnd.getFullYear()}\`;

    return {
      points,
      rangeLabel: \`\${startStr} – \${endStr}\`,
      totalSec,
      dailyAvgSec: elapsedDaysInWeek > 0 ? Math.round(totalSec / elapsedDaysInWeek) : 0,
      activeDays,
      isCurrentWeek: offset === 0,
    };
  }

  function getAlignedFourWeekSeries(endOffset = 0, now = new Date()) {
    const todayMid = atLocalMidnight(now);
    const currentWeekStart = getStartOfMondayWeek(todayMid);
    const points = [];
    let totalSec = 0;
    let totalActiveDays = 0;

    for (let i = 0; i < 4; i++) {
      const offset = endOffset - (3 - i);
      const start = addLocalDays(currentWeekStart, offset * 7);
      const end = addLocalDays(start, 6);
      let weekSec = 0;
      let weekActive = 0;
      for (let dOffset = 0; dOffset < 7; dOffset++) {
        const d = addLocalDays(start, dOffset);
        if (d.getTime() <= todayMid.getTime()) {
          const key = formatLocalDateKey(d);
          const sec = Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
          weekSec += sec;
          if (sec > 0) weekActive += 1;
        }
      }
      const rangeLabel =
        start.getMonth() === end.getMonth()
          ? \`\${MONTH_SHORT[start.getMonth()]} \${start.getDate()}–\${end.getDate()}\`
          : \`\${MONTH_SHORT[start.getMonth()]} \${start.getDate()}–\${MONTH_SHORT[end.getMonth()]} \${end.getDate()}\`;

      points.push({
        weekIndex: i + 1,
        label: \`Wk \${i + 1}\`,
        rangeLabel,
        seconds: weekSec,
        activeDays: weekActive,
        weekOffsetFromCurrent: offset,
        isCurrentWeek: offset === 0,
      });
      totalSec += weekSec;
      totalActiveDays += weekActive;
    }

    const windowStart = addLocalDays(currentWeekStart, (endOffset - 3) * 7);
    const windowEnd = addLocalDays(currentWeekStart, endOffset * 7 + 6);
    const startStr = \`\${MONTH_SHORT[windowStart.getMonth()]} \${windowStart.getDate()}\`;
    const endStr = \`\${MONTH_SHORT[windowEnd.getMonth()]} \${windowEnd.getDate()}, \${windowEnd.getFullYear()}\`;

    return {
      points,
      monthLabel: \`\${startStr} – \${endStr}\`,
      totalSec,
      weeklyAvgSec: Math.round(totalSec / 4),
      activeDays: totalActiveDays,
      isCurrentMonth: endOffset === 0,
    };
  }

  function getEndWeekOffsetForMonth(monthKey, now = new Date()) {
    const parts = String(monthKey || '').split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    if (Number.isNaN(y) || Number.isNaN(m)) return 0;
    if (y === now.getFullYear() && m === now.getMonth()) return 0;
    const currentWeekStart = getStartOfMondayWeek(atLocalMidnight(now));
    const lastDayOfTargetMonth = new Date(y, m + 1, 0, 0, 0, 0, 0);
    const targetWeekStart = getStartOfMondayWeek(lastDayOfTargetMonth);
    return Math.min(0, diffLocalCalendarWeeks(currentWeekStart, targetWeekStart));
  }

  function getMultiMonthSeries(monthCount = 6, now = new Date()) {
    const safeCount = Math.max(1, monthCount);
    const raw = [];
    for (let offset = -(safeCount - 1); offset <= 0; offset++) {
      const start = new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
      const y = start.getFullYear();
      const m = start.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      let secTotal = 0;
      let activeDays = 0;
      for (let day = 1; day <= daysInMonth; day++) {
        const key = \`\${y}-\${String(m + 1).padStart(2, '0')}-\${String(day).padStart(2, '0')}\`;
        const sec = Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
        secTotal += sec;
        if (sec > 0) activeDays += 1;
      }
      raw.push({
        monthKey: \`\${y}-\${String(m + 1).padStart(2, '0')}\`,
        shortLabel: MONTH_SHORT[m],
        fullLabel: \`\${MONTH_SHORT[m]} \${y}\`,
        seconds: secTotal,
        activeDays,
      });
    }
    return raw.map((item, idx) => {
      if (idx === 0 || raw[idx - 1].seconds <= 0) {
        return { ...item, deltaPercent: null };
      }
      const prev = raw[idx - 1].seconds;
      return { ...item, deltaPercent: Math.round(((item.seconds - prev) / prev) * 100) };
    });
  }

  function getCurrentMonthKpiSummary(now = new Date()) {
    const y = now.getFullYear();
    const m = now.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    let totalSec = 0;
    let activeDays = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(y, m, day, 0, 0, 0, 0);
      if (d.getTime() > atLocalMidnight(now).getTime()) break;
      const key = formatLocalDateKey(d);
      const sec = Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
      totalSec += sec;
      if (sec > 0) activeDays += 1;
    }
    return { totalSec, activeDays };
  }

  function getDayOfWeekRhythm(lookbackDays = 90, now = new Date()) {
    const todayMid = atLocalMidnight(now);
    const sums = new Array(7).fill(0);
    const counts = new Array(7).fill(0);
    for (let offset = 0; offset < lookbackDays; offset++) {
      const d = addLocalDays(todayMid, -offset);
      const key = formatLocalDateKey(d);
      const idx = getMondayBasedDayIndex(d);
      sums[idx] += Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
      counts[idx] += 1;
    }
    return WEEKDAY_MON_FIRST.map((label, dayIndex) => ({
      dayIndex,
      label,
      totalSec: sums[dayIndex],
      avgSec: counts[dayIndex] > 0 ? Math.round(sums[dayIndex] / counts[dayIndex]) : 0,
    }));
  }

  function getActivityHeatmapGrid(numWeeks = 12, now = new Date()) {
    const todayMid = atLocalMidnight(now);
    const todayKey = formatLocalDateKey(todayMid);
    const currentWeekStart = getStartOfMondayWeek(todayMid);
    const gridStart = addLocalDays(currentWeekStart, -(numWeeks - 1) * 7);

    let maxDaySec = 0;
    for (let w = 0; w < numWeeks; w++) {
      for (let r = 0; r < 7; r++) {
        const d = addLocalDays(gridStart, w * 7 + r);
        if (d.getTime() > todayMid.getTime()) continue;
        const sec = Math.max(0, Math.floor(Number(savedTimeByDay[formatLocalDateKey(d)]) || 0));
        if (sec > maxDaySec) maxDaySec = sec;
      }
    }

    const weeks = [];
    const weekMonthLabels = [];
    let prevLabeledMonth = -1;
    for (let w = 0; w < numWeeks; w++) {
      const col = [];
      const colStartDate = addLocalDays(gridStart, w * 7);
      const colMonth = colStartDate.getMonth();
      if (colMonth !== prevLabeledMonth) {
        weekMonthLabels.push(MONTH_SHORT[colMonth]);
        prevLabeledMonth = colMonth;
      } else {
        weekMonthLabels.push('');
      }
      for (let r = 0; r < 7; r++) {
        const d = addLocalDays(gridStart, w * 7 + r);
        const key = formatLocalDateKey(d);
        const isFuture = d.getTime() > todayMid.getTime();
        const sec = isFuture ? 0 : Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
        let level = 0;
        if (!isFuture && sec > 0 && maxDaySec > 0) {
          const ratio = sec / maxDaySec;
          if (ratio >= 0.72) level = 4;
          else if (ratio >= 0.46) level = 3;
          else if (ratio >= 0.22) level = 2;
          else level = 1;
        }
        col.push({
          dateKey: key,
          label: \`\${MONTH_SHORT[d.getMonth()]} \${d.getDate()}, \${d.getFullYear()}\`,
          seconds: sec,
          level,
          isToday: key === todayKey,
          isFuture,
        });
      }
      weeks.push(col);
    }

    const allEntries = Object.entries(savedTimeByDay)
      .map(([dateKey, val]) => ({ dateKey, seconds: Math.max(0, Math.floor(Number(val) || 0)) }))
      .filter((entry) => entry.seconds > 0)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

    let bestDay = null;
    for (const entry of allEntries) {
      if (!bestDay || entry.seconds > bestDay.seconds) {
        const d = parseLocalDateKey(entry.dateKey);
        bestDay = {
          dateKey: entry.dateKey,
          label: \`\${MONTH_SHORT[d.getMonth()]} \${d.getDate()}\`,
          seconds: entry.seconds,
        };
      }
    }

    let currentStreakDays = 0;
    for (let back = 0; back < 3650; back++) {
      const d = addLocalDays(todayMid, -back);
      const sec = Math.max(0, Math.floor(Number(savedTimeByDay[formatLocalDateKey(d)]) || 0));
      if (sec > 0) {
        currentStreakDays += 1;
      } else if (back === 0) {
        continue;
      } else {
        break;
      }
    }

    let longestStreakDays = 0;
    let running = 0;
    let prevTime = null;
    for (const entry of allEntries) {
      const t = parseLocalDateKey(entry.dateKey).getTime();
      if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > longestStreakDays) longestStreakDays = running;
      prevTime = t;
    }

    return {
      weeks,
      weekMonthLabels,
      currentStreakDays,
      longestStreakDays,
      bestDay,
      totalActiveDays: allEntries.length,
    };
  }

  function normalizeHandle(raw, fallbackName = '') {
    const cleaned = String(raw || '').trim();
    if (cleaned) {
      const urlMatch = cleaned.match(/\\/(@[^/?#]+)/);
      if (urlMatch) return urlMatch[1].toLowerCase();
      return cleaned.startsWith('@') ? cleaned.toLowerCase() : '@' + cleaned.toLowerCase().replace(/\\s+/g, '');
    }
    return '@' + String(fallbackName || 'channel').toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  }

  const TOAST_CHECK_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  function showStatus(message) {
    if (!statusBannerEl) return;
    const safeMsg = String(message || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    statusBannerEl.innerHTML = \`\${TOAST_CHECK_SVG}<span>\${safeMsg}</span>\`;
    statusBannerEl.classList.add('visible');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusBannerEl.classList.remove('visible');
    }, 3400);
  }

  // Panel collapse / expand controls
  function syncPanelDom(panelId) {
    const sectionEl = document.querySelector(\`section.panel[data-panel="\${panelId}"]\`);
    const btnEl = document.querySelector(\`button[data-panel-toggle="\${panelId}"]\`);
    if (!sectionEl || !btnEl) return;
    const isExpanded = Boolean(expandedPanels[panelId]);
    sectionEl.classList.toggle('is-expanded', isExpanded);
    btnEl.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    const lblEl = btnEl.querySelector('.panel-toggle-label');
    if (lblEl) lblEl.textContent = isExpanded ? 'Collapse' : 'Expand';
  }

  function syncExpandAllBtn() {
    if (!expandAllBtnEl) return;
    const allExpanded = Object.values(expandedPanels).every(Boolean);
    const labelText = allExpanded ? 'Collapse All Settings Panels' : 'Expand All Settings Panels';
    if (expandAllLabelEl) {
      expandAllLabelEl.textContent = labelText;
    } else {
      expandAllBtnEl.textContent = labelText;
    }
  }

  document.querySelectorAll('button[data-panel-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-panel-toggle');
      if (!pid) return;
      expandedPanels[pid] = !expandedPanels[pid];
      syncPanelDom(pid);
      syncExpandAllBtn();
    });
  });

  if (expandAllBtnEl) {
    expandAllBtnEl.addEventListener('click', () => {
      const allExpanded = Object.values(expandedPanels).every(Boolean);
      const next = !allExpanded;
      Object.keys(expandedPanels).forEach((pid) => {
        expandedPanels[pid] = next;
        syncPanelDom(pid);
      });
      syncExpandAllBtn();
    });
  }

  Object.keys(expandedPanels).forEach(syncPanelDom);
  syncExpandAllBtn();

  function focusRequestedPanel(pendingReq) {
    if (!pendingReq || typeof pendingReq !== 'object') return;
    const pid = pendingReq.panel;
    const requestedAt = Number(pendingReq.requestedAt) || 0;
    if (!pid || !Object.prototype.hasOwnProperty.call(expandedPanels, pid)) return;
    if (Date.now() - requestedAt > 15000) return;

    chrome.storage.local.remove('pendingOptionsExpandPanel').catch(() => {});
    expandedPanels[pid] = true;
    syncPanelDom(pid);
    syncExpandAllBtn();

    const targetSection = document.querySelector(\`section.panel[data-panel="\${pid}"]\`);
    if (targetSection && typeof targetSection.scrollIntoView === 'function') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }
  }

  focusRequestedPanel(stored.pendingOptionsExpandPanel);

  // Release Notes Overlay Modal
  const releaseNotesModalEl = document.getElementById('release-notes-modal');
  const releaseNotesSubtitleEl = document.getElementById('rn-modal-subtitle');
  const releaseNotesListEl = document.getElementById('rn-modal-list');
  const releaseNotesCloseBtnEl = document.getElementById('rn-modal-close');
  const releaseNotesDoneBtnEl = document.getElementById('rn-modal-done');
  let releaseNotesRendered = false;

  function renderReleaseNotesModal() {
    if (releaseNotesSubtitleEl) {
      releaseNotesSubtitleEl.textContent = \`Cadence v\${manifestVersion || '${EXTENSION_VERSION}'} · Major milestones trigger update notices\`;
    }
    if (!releaseNotesListEl || releaseNotesRendered) return;
    releaseNotesRendered = true;
    releaseNotesListEl.textContent = '';

    RELEASE_NOTES.forEach((entry, idx) => {
      const article = document.createElement('article');
      article.className = 'rn-entry';

      const meta = document.createElement('div');
      meta.className = 'rn-entry-meta';

      const verSpan = document.createElement('span');
      verSpan.className = 'rn-entry-version';
      verSpan.textContent = \`v\${entry.version}\`;
      meta.appendChild(verSpan);

      const sep1 = document.createElement('span');
      sep1.className = 'rn-entry-sep';
      sep1.setAttribute('aria-hidden', 'true');
      sep1.textContent = '·';
      meta.appendChild(sep1);

      const dateSpan = document.createElement('span');
      dateSpan.className = 'rn-entry-date';
      dateSpan.textContent = entry.date;
      meta.appendChild(dateSpan);

      const sep2 = document.createElement('span');
      sep2.className = 'rn-entry-sep';
      sep2.setAttribute('aria-hidden', 'true');
      sep2.textContent = '·';
      meta.appendChild(sep2);

      const tierSpan = document.createElement('span');
      tierSpan.className = entry.tier === 'patch' ? 'rn-entry-tier' : 'rn-entry-tier is-feature';
      tierSpan.textContent =
        entry.tier === 'major'
          ? 'Major Release'
          : entry.tier === 'feature'
            ? 'Feature Update'
            : 'Patch Fix';
      meta.appendChild(tierSpan);

      if (idx === 0) {
        const sep3 = document.createElement('span');
        sep3.className = 'rn-entry-sep';
        sep3.setAttribute('aria-hidden', 'true');
        sep3.textContent = '·';
        meta.appendChild(sep3);

        const currSpan = document.createElement('span');
        currSpan.className = 'rn-entry-current';
        currSpan.textContent = 'Current';
        meta.appendChild(currSpan);
      }

      article.appendChild(meta);

      if (entry.bannerSummary) {
        const summaryP = document.createElement('p');
        summaryP.className = 'rn-entry-summary';
        summaryP.textContent = entry.bannerSummary;
        article.appendChild(summaryP);
      }

      if (Array.isArray(entry.highlights) && entry.highlights.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'rn-highlights';
        entry.highlights.forEach((hl) => {
          const li = document.createElement('li');
          if (hl.title) {
            const strong = document.createElement('strong');
            strong.textContent = \`\${hl.title}: \`;
            li.appendChild(strong);
          }
          li.appendChild(document.createTextNode(hl.detail || ''));
          ul.appendChild(li);
        });
        article.appendChild(ul);
      }

      releaseNotesListEl.appendChild(article);
    });
  }

  function openReleaseNotesModal() {
    if (!releaseNotesModalEl) return;
    renderReleaseNotesModal();
    releaseNotesModalEl.hidden = false;
    if (releaseNotesCloseBtnEl && typeof releaseNotesCloseBtnEl.focus === 'function') {
      releaseNotesCloseBtnEl.focus();
    }
  }

  function closeReleaseNotesModal() {
    if (!releaseNotesModalEl || releaseNotesModalEl.hidden) return;
    releaseNotesModalEl.hidden = true;
    if (versionEl && typeof versionEl.focus === 'function') {
      versionEl.focus();
    }
  }

  function handlePendingOptionsAction(pendingAction) {
    if (!pendingAction || typeof pendingAction !== 'object') return;
    const requestedAt = Number(pendingAction.requestedAt) || 0;
    if (pendingAction.action !== 'release-notes') return;
    if (Date.now() - requestedAt > 15000) return;
    chrome.storage.local.remove('pendingOptionsAction').catch(() => {});
    openReleaseNotesModal();
  }

  if (versionEl) {
    versionEl.addEventListener('click', openReleaseNotesModal);
  }
  if (releaseNotesCloseBtnEl) {
    releaseNotesCloseBtnEl.addEventListener('click', closeReleaseNotesModal);
  }
  if (releaseNotesDoneBtnEl) {
    releaseNotesDoneBtnEl.addEventListener('click', closeReleaseNotesModal);
  }
  if (releaseNotesModalEl) {
    releaseNotesModalEl.addEventListener('click', (e) => {
      if (e.target === releaseNotesModalEl) {
        closeReleaseNotesModal();
      }
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && releaseNotesModalEl && !releaseNotesModalEl.hidden) {
      closeReleaseNotesModal();
    }
  });

  handlePendingOptionsAction(stored.pendingOptionsAction);

  function renderCollapsedSummaries() {
    if (summary01El) {
      const theaterMode = isValidDefaultTheaterMode(settings.defaultTheaterMode)
        ? settings.defaultTheaterMode
        : 'off';
      const enabledCount = [
        Boolean(settings.stopAfterVideoEnds),
        settings.convertShortsToWatch !== false,
        settings.disableVideoPreviews !== false,
        Boolean(settings.perChannelSpeedEnabled),
        settings.showInPageControlBar !== false,
        settings.showWatchLaterRemoveAction !== false,
        Boolean(settings.showEndBannerOnEndCards),
      ].filter(Boolean).length;
      const stopTxt = settings.stopAfterVideoEnds ? 'On' : 'Off';
      const barTxt = settings.showInPageControlBar !== false ? 'Shown' : 'Hidden';
      const theaterTxt =
        theaterMode === 'always'
          ? ' · Theater: Always'
          : theaterMode === 'shorts'
            ? ' · Theater: Shorts Only'
            : '';
      summary01El.textContent = \`\${enabledCount}/7 features active · Stop after end: \${stopTxt} · Control bar: \${barTxt}\${theaterTxt}\`;
    }

    if (summary02El) {
      const totalStr = formatCompactSavedTime(totalTimeSavedSec);
      const todayStr = formatCompactSavedTime(getTodaySavedSec());
      const pMode = settings.popupTimeSavedDisplay || 'daily';
      const bMode = settings.barTimeSavedDisplay || 'daily';
      const pLabel = pMode === 'total' ? 'Total' : pMode === 'daily' ? 'Daily' : 'Off';
      const bLabel = bMode === 'total' ? 'Total' : bMode === 'daily' ? 'Daily' : 'Off';
      summary02El.innerHTML = \`<span class="text-emerald">\${totalStr}</span> total · <span class="text-emerald">\${todayStr}</span> today · Popup: \${pLabel} · Bar: \${bLabel}\`;
    }

    if (summary03El) {
      const defSpd = Math.min(4.0, Math.max(0.25, Number(settings.defaultSpeed) || 1.0));
      const presetsLine = presets
        .map((p) => \`\${p.id === 'podcast' ? 'Podcast' : p.id === 'educational' ? 'Educational' : p.id === 'music' ? 'Music' : p.label} \${formatSpeed(p.speed)}×\`)
        .join(' · ');
      summary03El.textContent = \`\${presetsLine} · Unlisted Default \${formatSpeed(defSpd)}×\`;
    }

    if (summary04El) {
      if (rules.length === 0) {
        summary04El.innerHTML = '<span style="font-weight:500;">Recently added:</span> No rules saved yet — add a channel or import JSON';
      } else {
        const recentSorted = rules
          .map((r, index) => ({ r, index, ts: r.updatedAt ? new Date(r.updatedAt).getTime() : 0 }))
          .sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : a.index - b.index))
          .map((item) => item.r);
        const preview = recentSorted
          .slice(0, 3)
          .map((r) => {
            const safeName = String(r.channelName || '')
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            return \`\${safeName} <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">(\${formatSpeed(resolveSpeed(r))}×)</span>\`;
          })
          .join(', ');
        const extra = recentSorted.length > 3 ? \` <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">+\${recentSorted.length - 3} more</span>\` : '';
        summary04El.innerHTML = \`<span style="font-weight:500;">Recently added:</span> \${preview}\${extra}\`;
      }
    }
  }

  function renderToggles() {
    if (toggleStopEl) toggleStopEl.checked = Boolean(settings.stopAfterVideoEnds);
    if (togglePreviewsEl) togglePreviewsEl.checked = settings.disableVideoPreviews !== false;
    if (toggleShortsEl) toggleShortsEl.checked = settings.convertShortsToWatch !== false;
    if (toggleSpeedEl) toggleSpeedEl.checked = Boolean(settings.perChannelSpeedEnabled);
    if (toggleBarEl) toggleBarEl.checked = settings.showInPageControlBar !== false;
    if (toggleWatchLaterEl) toggleWatchLaterEl.checked = settings.showWatchLaterRemoveAction !== false;
    if (toggleEndCardsEl) toggleEndCardsEl.checked = Boolean(settings.showEndBannerOnEndCards);
    if (defaultSpeedInputEl) {
      defaultSpeedInputEl.value = formatSpeed(Math.min(4.0, Math.max(0.25, Number(settings.defaultSpeed) || 1.0)));
    }
    if (theaterModeControlsEl) {
      const theaterMode = isValidDefaultTheaterMode(settings.defaultTheaterMode)
        ? settings.defaultTheaterMode
        : 'off';
      theaterModeControlsEl.querySelectorAll('button[data-theater-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-theater-mode') === theaterMode);
      });
    }
    renderCollapsedSummaries();
  }

  const SETTING_STATUS_LABELS = {
    stopAfterVideoEnds: 'Stop Playback After Video Ends',
    convertShortsToWatch: 'Convert Shorts to Standard Player',
    defaultTheaterMode: 'Default Theater Mode',
    disableVideoPreviews: 'Disable Video Previews',
    perChannelSpeedEnabled: 'Per-Channel Playback Speed',
    showInPageControlBar: 'Show Speed Bar Below Video',
    showWatchLaterRemoveAction: 'Show "Remove from Watch Later" on Video End',
    showEndBannerOnEndCards: 'Show End-of-Video Banner Early on End Cards',
    popupTimeSavedDisplay: 'Toolbar Popup Readout',
    barTimeSavedDisplay: 'Below-Video Bar Readout',
    defaultSpeed: 'Unlisted Channel Default',
  };

  async function updateSetting(key, val) {
    settings[key] = val;
    settings.settingsSchemaVersion = 10;
    await chrome.storage.local.set({ settings });
    renderToggles();
    renderTimeSavedAnalytics();
    const displayVal =
      key === 'defaultTheaterMode'
        ? val === 'always'
          ? 'Always'
          : val === 'shorts'
            ? 'Converted Shorts Only'
            : 'Off'
        : key === 'defaultSpeed'
          ? \`\${formatSpeed(val)}×\`
          : key === 'popupTimeSavedDisplay' || key === 'barTimeSavedDisplay'
            ? val === 'total'
              ? 'Total'
              : val === 'daily'
                ? 'Daily'
                : 'Off'
            : typeof val === 'boolean'
              ? val
                ? 'Enabled'
                : 'Disabled'
              : val;
    showStatus(\`Updated \${SETTING_STATUS_LABELS[key] || key}: \${displayVal}\`);
  }

  if (toggleStopEl) toggleStopEl.addEventListener('change', () => updateSetting('stopAfterVideoEnds', toggleStopEl.checked));
  if (togglePreviewsEl) togglePreviewsEl.addEventListener('change', () => updateSetting('disableVideoPreviews', togglePreviewsEl.checked));
  if (toggleShortsEl) toggleShortsEl.addEventListener('change', () => updateSetting('convertShortsToWatch', toggleShortsEl.checked));
  if (toggleSpeedEl) toggleSpeedEl.addEventListener('change', () => updateSetting('perChannelSpeedEnabled', toggleSpeedEl.checked));
  if (toggleBarEl) toggleBarEl.addEventListener('change', () => updateSetting('showInPageControlBar', toggleBarEl.checked));
  if (toggleWatchLaterEl) toggleWatchLaterEl.addEventListener('change', () => updateSetting('showWatchLaterRemoveAction', toggleWatchLaterEl.checked));
  if (toggleEndCardsEl) toggleEndCardsEl.addEventListener('change', () => updateSetting('showEndBannerOnEndCards', toggleEndCardsEl.checked));
  if (defaultSpeedInputEl) {
    defaultSpeedInputEl.addEventListener('change', () => {
      const parsed = Number(defaultSpeedInputEl.value);
      const clean = Math.round(Math.min(4.0, Math.max(0.25, Number.isFinite(parsed) && defaultSpeedInputEl.value.trim() !== '' ? parsed : 1.0)) * 100) / 100;
      defaultSpeedInputEl.value = formatSpeed(clean);
      updateSetting('defaultSpeed', clean);
    });
    defaultSpeedInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        defaultSpeedInputEl.blur();
      }
    });
  }

  if (theaterModeControlsEl) {
    theaterModeControlsEl.querySelectorAll('button[data-theater-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-theater-mode');
        if (isValidDefaultTheaterMode(mode)) updateSetting('defaultTheaterMode', mode);
      });
    });
  }

  if (popupModeControlsEl) {
    popupModeControlsEl.querySelectorAll('button[data-popup-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-popup-mode');
        if (isValidDisplayMode(mode)) updateSetting('popupTimeSavedDisplay', mode);
      });
    });
  }

  if (barModeControlsEl) {
    barModeControlsEl.querySelectorAll('button[data-bar-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-bar-mode');
        if (isValidDisplayMode(mode)) updateSetting('barTimeSavedDisplay', mode);
      });
    });
  }

  function setBarFooterHighlight(idx) {
    activeBarHoverIndex = idx;
    if (!chartBodyEl) return;
    chartBodyEl.querySelectorAll('.bar-col[data-bar-index]').forEach((colEl) => {
      const cIdx = Number(colEl.getAttribute('data-bar-index'));
      colEl.classList.toggle('is-hovered', idx !== null && cIdx === idx);
    });
    if (!chartFooterEl) return;
    const inspectEl = chartFooterEl.querySelector('#chart-footer-inspect');
    if (!inspectEl) return;
    if (idx !== null && currentBarMetaList[idx]) {
      inspectEl.className = 'chart-footer-inspect';
      inspectEl.textContent = currentBarMetaList[idx].footerText;
    } else {
      inspectEl.className = 'chart-footer-muted';
      inspectEl.textContent = currentBarDefaultFooterHtml;
    }
  }

  function bindBarHoverHandlers(defaultFooterText) {
    currentBarDefaultFooterHtml = defaultFooterText;
    activeBarHoverIndex = null;
    if (!chartBodyEl) return;
    chartBodyEl.querySelectorAll('.bar-col[data-bar-index]').forEach((colEl) => {
      const idx = Number(colEl.getAttribute('data-bar-index'));
      colEl.addEventListener('mouseenter', () => setBarFooterHighlight(idx));
      colEl.addEventListener('focus', () => setBarFooterHighlight(idx));
      colEl.addEventListener('mouseleave', () => setBarFooterHighlight(null));
      colEl.addEventListener('blur', () => setBarFooterHighlight(null));
      colEl.addEventListener('click', () => {
        const item = currentBarMetaList[idx];
        if (item && typeof item.onClick === 'function') item.onClick();
      });
    });
  }

  if (chartStageEl) {
    chartStageEl.addEventListener('mouseleave', () => {
      if (chartView !== 'consistency') {
        setBarFooterHighlight(null);
      } else {
        hoveredHeatDateKey = null;
        const inspectEl = chartFooterEl ? chartFooterEl.querySelector('#chart-footer-inspect') : null;
        if (inspectEl) {
          inspectEl.className = 'chart-footer-muted';
          inspectEl.textContent = 'Hover any day square for date total · Click a bar in Trend or 4-Week History to drill down';
        }
        chartStageEl.querySelectorAll('.rhythm-row.is-hovered').forEach((r) => r.classList.remove('is-hovered'));
      }
    });
  }

  function renderChartStage() {
    if (!chartBodyEl || !chartFooterEl || !chartControlsRightEl || !chartSubRowEl || !chartBreadcrumbEl) return;
    const now = new Date();
    const todaySec = getTodaySavedSec(now);
    const attributedTotalSec = sumSavedTimeMap(savedTimeByDay);
    const unattributedPriorSec = Math.max(0, totalTimeSavedSec - attributedTotalSec);

    if (selectChartViewEl && selectChartViewEl.value !== chartView) {
      selectChartViewEl.value = chartView;
    }

    if (chartEmptyNoticeEl) {
      if (attributedTotalSec === 0) {
        chartEmptyNoticeEl.style.display = 'block';
        chartEmptyNoticeEl.textContent = unattributedPriorSec > 0
          ? \`Daily breakdown starts collecting from today (\${formatCompactSavedTime(unattributedPriorSec)} was recorded prior to v1.7.1 without per-day buckets, so earlier days appear blank instead of guessing past dates).\`
          : 'No daily playback acceleration recorded yet. Speed up any YouTube video (>1.0×) and your daily, weekly, and monthly bars will populate automatically.';
      } else {
        chartEmptyNoticeEl.style.display = 'none';
      }
    }

    // Breadcrumbs
    let crumbsHtml = '';
    if (chartView === 'four_week' && drillMonthLabel) {
      crumbsHtml = \`
        <button type="button" class="crumb-btn" data-crumb="trend">Monthly Trend</button>
        <span>›</span>
        <span class="crumb-current">\${drillMonthLabel}</span>
      \`;
    } else if (chartView === 'weekly' && drillWeekLabel) {
      crumbsHtml = drillMonthLabel
        ? \`
          <button type="button" class="crumb-btn" data-crumb="trend">Monthly Trend</button>
          <span>›</span>
          <button type="button" class="crumb-btn" data-crumb="four_week">\${drillMonthLabel}</button>
          <span>›</span>
          <span class="crumb-current">\${drillWeekLabel}</span>
        \`
        : \`
          <button type="button" class="crumb-btn" data-crumb="four_week">4-Week History</button>
          <span>›</span>
          <span class="crumb-current">\${drillWeekLabel}</span>
        \`;
    }
    chartBreadcrumbEl.innerHTML = crumbsHtml;
    chartBreadcrumbEl.querySelectorAll('button[data-crumb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dest = btn.getAttribute('data-crumb');
        if (dest === 'trend') {
          chartView = 'monthly_trend';
          drillMonthLabel = null;
          drillWeekLabel = null;
        } else if (dest === 'four_week') {
          chartView = 'four_week';
          drillWeekLabel = null;
        }
        renderChartStage();
      });
    });

    if (chartView === 'weekly') {
      const summary = getWeekDailySeries(weekOffset, now);
      const maxSec = Math.max(1, ...summary.points.map((p) => p.seconds));
      chartControlsRightEl.innerHTML = \`
        <span class="chart-hint-inline">\${summary.rangeLabel}</span>
        <div class="nav-capsule">
          <button type="button" class="nav-step-btn" id="btn-prev-week" title="Previous week">&lt;</button>
          <button type="button" class="nav-period-btn" id="btn-curr-week" \${weekOffset === 0 ? 'disabled' : ''}>\${weekOffset === 0 ? 'This Week' : 'Current'}</button>
          <button type="button" class="nav-step-btn" id="btn-next-week" \${weekOffset >= 0 ? 'disabled' : ''} title="Next week">&gt;</button>
        </div>
      \`;
      chartSubRowEl.innerHTML = \`<span>7 daily bars · Mon–Sun</span><span>\${summary.activeDays}/7 active days</span>\`;

      currentBarMetaList = summary.points.map((pt) => ({
        footerText: pt.isFuture
          ? \`\${pt.fullDateLabel} — Upcoming\`
          : \`\${pt.fullDateLabel} — \${formatFullSavedTime(pt.seconds)} saved\${pt.isToday ? ' · Today' : ''}\`,
        onClick: null,
      }));

      chartBodyEl.innerHTML = \`
        <div class="bar-plot" style="grid-template-columns: repeat(7, minmax(0, 1fr));">
          \${summary.points.map((pt, idx) => {
            const pct = pt.seconds > 0 ? Math.max(8, Math.round((pt.seconds / maxSec) * 100)) : 4;
            const fillColor = pt.isToday
              ? 'rgba(52, 211, 153, 0.92)'
              : pt.seconds > 0
                ? 'rgba(52, 211, 153, 0.72)'
                : pt.isFuture
                  ? 'rgba(30, 41, 59, 0.45)'
                  : 'rgba(51, 65, 85, 0.65)';
            return \`
              <button type="button" class="bar-col is-non-interactive \${pt.isToday ? 'is-current-emerald' : ''}" data-bar-index="\${idx}" aria-label="\${pt.fullDateLabel}: \${formatCompactSavedTime(pt.seconds)}">
                <span class="bar-top-val">\${pt.seconds > 0 ? formatCompactSavedTime(pt.seconds) : '—'}</span>
                <span class="bar-track"><span class="bar-fill" style="height:\${pct}%;background:\${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">\${pt.dayShort}</span>
                  <span class="bar-axis-sub">\${pt.dateLabel}</span>
                </span>
              </button>
            \`;
          }).join('')}
        </div>
      \`;

      chartFooterEl.innerHTML = \`
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover any bar for exact day breakdown</span>
        <span class="chart-footer-stats">Week total: <strong>\${formatFullSavedTime(summary.totalSec)}</strong> · Daily avg: <strong>\${formatCompactSavedTime(summary.dailyAvgSec)}</strong></span>
      \`;
      bindBarHoverHandlers('Hover any bar for exact day breakdown');

      const prevBtn = document.getElementById('btn-prev-week');
      const currBtn = document.getElementById('btn-curr-week');
      const nextBtn = document.getElementById('btn-next-week');
      if (prevBtn) prevBtn.addEventListener('click', () => { weekOffset -= 1; drillWeekLabel = null; renderChartStage(); });
      if (currBtn) currBtn.addEventListener('click', () => { weekOffset = 0; drillMonthLabel = null; drillWeekLabel = null; renderChartStage(); });
      if (nextBtn) nextBtn.addEventListener('click', () => { if (weekOffset < 0) { weekOffset += 1; drillWeekLabel = null; renderChartStage(); } });
    } else if (chartView === 'four_week') {
      const summary = getAlignedFourWeekSeries(endWeekOffset, now);
      const maxSec = Math.max(1, ...summary.points.map((p) => p.seconds));
      chartControlsRightEl.innerHTML = \`
        <span class="chart-hint-inline">\${summary.monthLabel}</span>
        <div class="nav-capsule">
          <button type="button" class="nav-step-btn" id="btn-prev-4wk" title="Previous 4 weeks">&lt;</button>
          <button type="button" class="nav-period-btn" id="btn-curr-4wk" \${endWeekOffset === 0 ? 'disabled' : ''}>\${endWeekOffset === 0 ? 'Last 4 Wks' : 'Latest 4 Wks'}</button>
          <button type="button" class="nav-step-btn" id="btn-next-4wk" \${endWeekOffset >= 0 ? 'disabled' : ''} title="Next 4 weeks">&gt;</button>
        </div>
      \`;
      chartSubRowEl.innerHTML = \`<span>4 consecutive Mon–Sun calendar weeks · Click any bar to inspect its 7 days</span><span>\${summary.activeDays} active days</span>\`;

      currentBarMetaList = summary.points.map((wk) => ({
        footerText: \`\${wk.label} (\${wk.rangeLabel}) — \${formatFullSavedTime(wk.seconds)} across \${wk.activeDays} \${wk.activeDays === 1 ? 'day' : 'days'} · Click to inspect days\`,
        onClick: () => {
          weekOffset = typeof wk.weekOffsetFromCurrent === 'number' ? wk.weekOffsetFromCurrent : 0;
          drillWeekLabel = \`\${wk.label} (\${wk.rangeLabel})\`;
          chartView = 'weekly';
          renderChartStage();
        },
      }));

      chartBodyEl.innerHTML = \`
        <div class="bar-plot" style="grid-template-columns: repeat(4, minmax(0, 1fr));">
          \${summary.points.map((wk, idx) => {
            const pct = wk.seconds > 0 ? Math.max(10, Math.round((wk.seconds / maxSec) * 100)) : 5;
            const fillColor = wk.isCurrentWeek
              ? 'rgba(56, 189, 248, 0.92)'
              : wk.seconds > 0
                ? 'rgba(56, 189, 248, 0.72)'
                : 'rgba(51, 65, 85, 0.65)';
            return \`
              <button type="button" class="bar-col \${wk.isCurrentWeek ? 'is-current-sky' : ''}" data-bar-index="\${idx}" aria-label="\${wk.label} (\${wk.rangeLabel}): \${formatCompactSavedTime(wk.seconds)}">
                <span class="bar-top-val">\${wk.seconds > 0 ? formatCompactSavedTime(wk.seconds) : '—'}</span>
                <span class="bar-track"><span class="bar-fill" style="height:\${pct}%;background:\${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">\${wk.label}</span>
                  <span class="bar-axis-sub">\${wk.rangeLabel}</span>
                </span>
              </button>
            \`;
          }).join('')}
        </div>
      \`;

      chartFooterEl.innerHTML = \`
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover or click any week bar to drill down into daily bars</span>
        <span class="chart-footer-stats">4-week total: <strong>\${formatFullSavedTime(summary.totalSec)}</strong> · Avg: <strong>\${formatCompactSavedTime(summary.weeklyAvgSec)}/wk</strong></span>
      \`;
      bindBarHoverHandlers('Hover or click any week bar to drill down into daily bars');

      const prev4Btn = document.getElementById('btn-prev-4wk');
      const curr4Btn = document.getElementById('btn-curr-4wk');
      const next4Btn = document.getElementById('btn-next-4wk');
      if (prev4Btn) prev4Btn.addEventListener('click', () => { endWeekOffset -= 4; drillMonthLabel = null; renderChartStage(); });
      if (curr4Btn) curr4Btn.addEventListener('click', () => { endWeekOffset = 0; drillMonthLabel = null; renderChartStage(); });
      if (next4Btn) next4Btn.addEventListener('click', () => { if (endWeekOffset < 0) { endWeekOffset = Math.min(0, endWeekOffset + 4); drillMonthLabel = null; renderChartStage(); } });
    } else if (chartView === 'monthly_trend') {
      const series = getMultiMonthSeries(trendMonths, now);
      const maxSec = Math.max(1, ...series.map((m) => m.seconds));
      const totalWindowSec = series.reduce((acc, m) => acc + m.seconds, 0);
      chartControlsRightEl.innerHTML = \`
        <span class="chart-hint-inline">Click any month bar to drill down</span>
        <div class="segmented-control">
          <button type="button" class="seg-btn \${trendMonths === 6 ? 'active' : ''}" id="btn-trend-6m">6M</button>
          <button type="button" class="seg-btn \${trendMonths === 12 ? 'active' : ''}" id="btn-trend-12m">12M</button>
        </div>
      \`;
      chartSubRowEl.innerHTML = \`<span>Last \${trendMonths} calendar months</span><span>\${formatFullSavedTime(totalWindowSec)} window total</span>\`;

      currentBarMetaList = series.map((m) => {
        const deltaText = m.deltaPercent !== null ? \` (\${m.deltaPercent >= 0 ? '+' : ''}\${m.deltaPercent}% vs prev mo)\` : '';
        return {
          footerText: \`\${m.fullLabel} — \${formatFullSavedTime(m.seconds)} across \${m.activeDays} days\${deltaText} · Click for 4-week view\`,
          onClick: () => {
            endWeekOffset = getEndWeekOffsetForMonth(m.monthKey, now);
            drillMonthLabel = m.fullLabel;
            drillWeekLabel = null;
            chartView = 'four_week';
            renderChartStage();
          },
        };
      });

      chartBodyEl.innerHTML = \`
        <div class="bar-plot" style="grid-template-columns: repeat(\${series.length}, minmax(0, 1fr));">
          \${series.map((m, idx) => {
            const pct = m.seconds > 0 ? Math.max(8, Math.round((m.seconds / maxSec) * 100)) : 4;
            const isCurr = idx === series.length - 1;
            const fillColor = isCurr
              ? 'rgba(251, 191, 36, 0.92)'
              : m.seconds > 0
                ? 'rgba(251, 191, 36, 0.62)'
                : 'rgba(51, 65, 85, 0.65)';
            return \`
              <button type="button" class="bar-col \${isCurr ? 'is-current-amber' : ''}" data-bar-index="\${idx}" aria-label="\${m.fullLabel}: \${formatCompactSavedTime(m.seconds)}">
                <span class="bar-top-val">\${m.seconds > 0 ? formatCompactSavedTime(m.seconds) : '—'}</span>
                <span class="bar-track"><span class="bar-fill" style="height:\${pct}%;background:\${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">\${m.shortLabel}</span>
                </span>
              </button>
            \`;
          }).join('')}
        </div>
      \`;

      chartFooterEl.innerHTML = \`
        <span id="chart-footer-inspect" class="chart-footer-muted">Click any month bar to open its 4-week breakdown</span>
        <span class="chart-footer-stats">\${trendMonths}-month total: <strong>\${formatFullSavedTime(totalWindowSec)}</strong></span>
      \`;
      bindBarHoverHandlers('Click any month bar to open its 4-week breakdown');

      const btn6 = document.getElementById('btn-trend-6m');
      const btn12 = document.getElementById('btn-trend-12m');
      if (btn6) btn6.addEventListener('click', () => { trendMonths = 6; renderChartStage(); });
      if (btn12) btn12.addEventListener('click', () => { trendMonths = 12; renderChartStage(); });
    } else {
      // Consistency: 12-week Heatmap + 90-day Weekday Pace
      const heatmap = getActivityHeatmapGrid(12, now);
      const rhythm = getDayOfWeekRhythm(90, now);
      const maxRhythmAvg = Math.max(1, ...rhythm.map((d) => d.avgSec));
      const peakRhythmDay = rhythm.reduce((best, cur) => (cur.avgSec > best.avgSec ? cur : best), rhythm[0]);

      chartControlsRightEl.innerHTML = \`
        <span class="legend-scale">
          <span>Less</span>
          <span class="legend-box" style="background:#111827;"></span>
          <span class="legend-box" style="background:rgba(6,78,59,0.8);"></span>
          <span class="legend-box" style="background:rgba(4,120,87,0.85);"></span>
          <span class="legend-box" style="background:rgba(16,185,129,0.88);"></span>
          <span class="legend-box" style="background:#34d399;"></span>
          <span>More</span>
        </span>
      \`;
      chartSubRowEl.innerHTML = \`
        <span>12-week daily heatmap (Mon–Sun rows) + 90-day weekday averages</span>
        <span>Current streak: \${heatmap.currentStreakDays}d · Longest: \${heatmap.longestStreakDays}d</span>
      \`;

      heatmapMetaMap = {};
      for (let w = 0; w < heatmap.weeks.length; w++) {
        for (let r = 0; r < 7; r++) {
          const cell = heatmap.weeks[w][r];
          heatmapMetaMap[cell.dateKey] = cell;
        }
      }

      const monthRowHtml = \`
        <div class="heatmap-months">
          <span></span>
          \${heatmap.weekMonthLabels.map((lbl) => \`<span>\${lbl}</span>\`).join('')}
        </div>
      \`;

      const rowIndices = [0, 1, 2, 3, 4, 5, 6];
      const heatRowsHtml = rowIndices.map((r) => \`
        <div class="heatmap-row">
          <span class="heatmap-day-label">\${r % 2 === 0 ? WEEKDAY_MON_FIRST[r] : ''}</span>
          \${heatmap.weeks.map((weekCol) => {
            const c = weekCol[r];
            const classes = [
              'heat-cell',
              c.isFuture ? 'is-future' : \`lvl-\${c.level}\`,
              c.isToday ? 'is-today' : '',
            ].filter(Boolean).join(' ');
            return \`<button type="button" class="\${classes}" data-heat-key="\${c.dateKey}" aria-label="\${c.label}: \${formatCompactSavedTime(c.seconds)}"></button>\`;
          }).join('')}
        </div>
      \`).join('');

      const rhythmHtml = rhythm.map((d) => {
        const pct = d.avgSec > 0 ? Math.max(4, Math.round((d.avgSec / maxRhythmAvg) * 100)) : 0;
        const isTop = d.dayIndex === peakRhythmDay.dayIndex && d.avgSec > 0;
        return \`
          <div class="rhythm-row" data-rhythm-day="\${d.dayIndex}">
            <span class="rhythm-day">\${d.label}</span>
            <div class="rhythm-bar-bg"><div class="rhythm-bar-fill \${isTop ? 'is-top' : ''}" style="width:\${pct}%;"></div></div>
            <span class="rhythm-val">\${formatCompactSavedTime(d.avgSec)} / day</span>
          </div>
        \`;
      }).join('');

      chartBodyEl.innerHTML = \`
        <div class="consistency-grid">
          <div class="heatmap-wrap">
            <div class="heatmap-inner">
              \${monthRowHtml}
              \${heatRowsHtml}
            </div>
          </div>
          <div class="rhythm-panel">
            <div class="rhythm-heading">
              <span>90-Day Weekday Averages</span>
              <span>Peak: <strong style="color:#34d399;">\${peakRhythmDay.avgSec > 0 ? peakRhythmDay.label : '—'}</strong></span>
            </div>
            \${rhythmHtml}
          </div>
        </div>
      \`;

      chartFooterEl.innerHTML = \`
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover any day square for date total · Hover weekday rows to compare</span>
        <span class="chart-footer-stats">\${heatmap.bestDay ? \`Best day: <strong>\${heatmap.bestDay.label}</strong> (\${formatCompactSavedTime(heatmap.bestDay.seconds)})\` : 'No active days yet'}</span>
      \`;

      const inspectEl = chartFooterEl.querySelector('#chart-footer-inspect');
      chartBodyEl.querySelectorAll('button[data-heat-key]').forEach((btn) => {
        btn.addEventListener('mouseenter', () => {
          const k = btn.getAttribute('data-heat-key');
          const cell = heatmapMetaMap[k];
          if (!cell || !inspectEl) return;
          hoveredHeatDateKey = k;
          const d = parseLocalDateKey(k);
          const dow = getMondayBasedDayIndex(d);
          chartBodyEl.querySelectorAll('.rhythm-row').forEach((rEl) => {
            rEl.classList.toggle('is-hovered', Number(rEl.getAttribute('data-rhythm-day')) === dow);
          });
          inspectEl.className = 'chart-footer-inspect';
          inspectEl.textContent = cell.isFuture
            ? \`\${cell.label} — Upcoming\`
            : \`\${cell.label} — \${formatFullSavedTime(cell.seconds)} saved\${cell.isToday ? ' · Today' : ''}\`;
        });
        btn.addEventListener('mouseleave', () => {
          hoveredHeatDateKey = null;
          chartBodyEl.querySelectorAll('.rhythm-row.is-hovered').forEach((rEl) => rEl.classList.remove('is-hovered'));
          if (inspectEl) {
            inspectEl.className = 'chart-footer-muted';
            inspectEl.textContent = 'Hover any day square for date total · Hover weekday rows to compare';
          }
        });
      });
    }
  }

  function renderTimeSavedAnalytics() {
    const now = new Date();
    const popupMode = settings.popupTimeSavedDisplay || 'daily';
    const barMode = settings.barTimeSavedDisplay || 'daily';
    const todaySec = getTodaySavedSec(now);
    const attributedTotalSec = sumSavedTimeMap(savedTimeByDay);
    const unattributedPriorSec = Math.max(0, totalTimeSavedSec - attributedTotalSec);

    if (popupModeControlsEl) {
      popupModeControlsEl.querySelectorAll('button[data-popup-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-popup-mode') === popupMode);
      });
    }
    if (barModeControlsEl) {
      barModeControlsEl.querySelectorAll('button[data-bar-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-bar-mode') === barMode);
      });
    }
    if (previewPopupEl) {
      previewPopupEl.classList.toggle('is-off', popupMode === 'off');
      previewPopupEl.textContent =
        popupMode === 'off'
          ? 'Hidden'
          : popupMode === 'total'
            ? \`Saved \${formatCompactSavedTime(totalTimeSavedSec)}\`
            : \`Saved \${formatCompactSavedTime(todaySec)} today\`;
    }
    if (previewBarEl) {
      previewBarEl.classList.toggle('is-off', barMode === 'off');
      previewBarEl.textContent =
        barMode === 'off'
          ? 'Hidden'
          : barMode === 'total'
            ? \`Saved \${formatCompactSavedTime(totalTimeSavedSec)}\`
            : \`Saved \${formatCompactSavedTime(todaySec)} today\`;
    }

    const heatmap = getActivityHeatmapGrid(12, now);
    const currentWeek = getWeekDailySeries(0, now);
    const currentMonth = getCurrentMonthKpiSummary(now);
    const bytes = estimateStorageBytes(savedTimeByDay);
    const kb = Math.max(0.1, bytes / 1024).toFixed(1);

    if (statSavedValueEl) statSavedValueEl.textContent = formatFullSavedTime(totalTimeSavedSec);
    if (statSinceLineEl) statSinceLineEl.textContent = \`Since \${getTrackingStartDateFormatted()}\`;
    if (statStoreLineEl) statStoreLineEl.textContent = \`\${heatmap.totalActiveDays} tracked days - \${kb} KB local store\`;
    if (statLegacyLineEl) {
      if (unattributedPriorSec > 0) {
        statLegacyLineEl.style.display = 'block';
        statLegacyLineEl.textContent = \`Includes \${formatCompactSavedTime(unattributedPriorSec)} recorded prior to daily tracking.\`;
      } else {
        statLegacyLineEl.style.display = 'none';
      }
    }

    if (kpiTodayValEl) kpiTodayValEl.textContent = formatCompactSavedTime(todaySec);
    if (kpiTodaySubEl) {
      const m = now.getMonth();
      const d = now.getDate();
      kpiTodaySubEl.textContent = todaySec > 0 ? \`\${MONTH_SHORT[m]} \${d} · Active\` : \`\${MONTH_SHORT[m]} \${d}\`;
    }
    if (kpiWeekValEl) kpiWeekValEl.textContent = formatCompactSavedTime(currentWeek.totalSec);
    if (kpiWeekSubEl) kpiWeekSubEl.textContent = \`Avg \${formatCompactSavedTime(currentWeek.dailyAvgSec)} / day\`;
    if (kpiMonthValEl) kpiMonthValEl.textContent = formatCompactSavedTime(currentMonth.totalSec);
    if (kpiMonthSubEl) kpiMonthSubEl.textContent = \`\${currentMonth.activeDays} active \${currentMonth.activeDays === 1 ? 'day' : 'days'}\`;
    if (kpiStreakValEl) kpiStreakValEl.textContent = \`\${heatmap.currentStreakDays}d\`;
    if (kpiStreakSubEl) {
      kpiStreakSubEl.textContent = heatmap.bestDay
        ? \`Best: \${formatCompactSavedTime(heatmap.bestDay.seconds)} (\${heatmap.bestDay.label})\`
        : 'Longest: 0d';
    }

    renderChartStage();
    renderCollapsedSummaries();
  }

  if (selectChartViewEl) {
    selectChartViewEl.addEventListener('change', () => {
      chartView = selectChartViewEl.value;
      drillMonthLabel = null;
      drillWeekLabel = null;
      renderChartStage();
    });
  }

  btnOpenResetEl.addEventListener('click', () => {
    resetConfirmBoxEl.classList.add('visible');
    btnOpenResetEl.style.display = 'none';
    inputConfirmForgetEl.value = '';
    btnConfirmForgetEl.disabled = true;
    inputConfirmForgetEl.focus();
  });

  btnCancelForgetEl.addEventListener('click', () => {
    resetConfirmBoxEl.classList.remove('visible');
    btnOpenResetEl.style.display = '';
    inputConfirmForgetEl.value = '';
    btnConfirmForgetEl.disabled = true;
  });

  inputConfirmForgetEl.addEventListener('input', () => {
    btnConfirmForgetEl.disabled = inputConfirmForgetEl.value.trim() !== 'Forget Time Saved';
  });

  btnConfirmForgetEl.addEventListener('click', async () => {
    if (inputConfirmForgetEl.value.trim() !== 'Forget Time Saved') return;
    totalTimeSavedSec = 0;
    savedTimeByDay = {};
    timeSavedSince = Date.now();
    await chrome.storage.local.set({ totalTimeSavedSec: 0, savedTimeByDay: {}, timeSavedSince });
    if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      chrome.runtime.sendMessage({ type: 'CADENCE_RESET_TIME_SAVED', timeSavedSince }, () => {});
    }
    renderTimeSavedAnalytics();
    resetConfirmBoxEl.classList.remove('visible');
    btnOpenResetEl.style.display = '';
    inputConfirmForgetEl.value = '';
    btnConfirmForgetEl.disabled = true;
    showStatus(\`Lifetime and daily saved-time counters reset to 0s (since \${getTrackingStartDateFormatted()}).\`);
  });

  function syncPresetSelectLabels() {
    if (!presetSelectEl) return;
    const musicSpd = (presets.find((p) => p.id === 'music') || { speed: 1.0 }).speed;
    const eduSpd = (presets.find((p) => p.id === 'educational') || { speed: 1.5 }).speed;
    const podSpd = (presets.find((p) => p.id === 'podcast') || { speed: 2.0 }).speed;
    const opts = presetSelectEl.options;
    if (opts[0]) opts[0].textContent = \`Music (\${formatSpeed(musicSpd)}×)\`;
    if (opts[1]) opts[1].textContent = \`Educational (\${formatSpeed(eduSpd)}×)\`;
    if (opts[2]) opts[2].textContent = \`Podcast & Lecture (\${formatSpeed(podSpd)}×)\`;
  }

  presetSelectEl.addEventListener('change', () => {
    const chosen = presets.find((p) => p.id === presetSelectEl.value);
    if (chosen && speedInputEl) {
      speedInputEl.value = String(chosen.speed);
    }
  });

  function renderPresets() {
    syncPresetSelectLabels();
    if (defaultSpeedInputEl) {
      defaultSpeedInputEl.value = formatSpeed(Math.min(4.0, Math.max(0.25, Number(settings.defaultSpeed) || 1.0)));
    }
    presetsEl.innerHTML = presets
      .map(
        (p) => \`
      <div class="toggle-row">
        <div class="toggle-info">
          <h3>\${p.label}</h3>
          <p>\${p.description}</p>
        </div>
        <div class="speed-input-unit">
          <input type="number" class="speed-num-input" data-preset-input="\${p.id}" step="0.05" min="0.25" max="4" value="\${formatSpeed(p.speed)}" aria-label="\${p.label} speed" />
          <span class="speed-unit-suffix" aria-hidden="true">×</span>
        </div>
      </div>
    \`
      )
      .join('');

    presetsEl.querySelectorAll('input[data-preset-input]').forEach((inputEl) => {
      inputEl.addEventListener('change', async () => {
        const id = inputEl.getAttribute('data-preset-input');
        const parsed = Number(inputEl.value);
        const nextVal =
          Math.round(
            Math.min(4.0, Math.max(0.25, Number.isFinite(parsed) && inputEl.value.trim() !== '' ? parsed : 1.0)) *
              100
          ) / 100;
        inputEl.value = formatSpeed(nextVal);
        const target = presets.find((p) => p.id === id);
        presets = presets.map((p) => (p.id === id ? { ...p, speed: nextVal } : p));
        await chrome.storage.local.set({ presets });
        syncPresetSelectLabels();
        renderRules();
        renderCollapsedSummaries();
        showStatus(\`Updated \${target ? target.label : id} speed to \${formatSpeed(nextVal)}×\`);
      });
      inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          inputEl.blur();
        }
      });
    });
    renderCollapsedSummaries();
  }

  function resolveSpeed(rule) {
    if (rule.presetId === 'custom') return rule.customSpeed;
    const found = presets.find((p) => p.id === rule.presetId);
    return found ? found.speed : rule.customSpeed;
  }

  function getFilteredAndSortedRules() {
    let list = [...rules];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          (r.channelName && r.channelName.toLowerCase().includes(q)) ||
          (r.handle && r.handle.toLowerCase().includes(q))
      );
    }
    if (filterCategory !== 'all') {
      list = list.filter((r) => r.presetId === filterCategory);
    }
    if (sortBy === 'name') {
      list.sort((a, b) => a.channelName.localeCompare(b.channelName));
    } else if (sortBy === 'speed') {
      list.sort((a, b) => resolveSpeed(b) - resolveSpeed(a));
    } else {
      list.sort((a, b) => {
        const da = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const db = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return db - da;
      });
    }
    return list;
  }

  function renderRules() {
    if (rulesCountEl) {
      rulesCountEl.textContent = \`\${rules.length} \${rules.length === 1 ? 'rule' : 'rules'}\`;
    }

    const filtered = getFilteredAndSortedRules();
    const totalCount = filtered.length;

    const limit = pageSize === -1 ? totalCount : pageSize;
    const totalPages = limit > 0 ? Math.max(1, Math.ceil(totalCount / limit)) : 1;
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = limit > 0 ? (currentPage - 1) * limit : 0;
    const endIdx = limit > 0 ? Math.min(startIdx + limit, totalCount) : totalCount;
    const visibleRules = filtered.slice(startIdx, endIdx);

    if (rulesRangeEl) {
      if (totalCount === 0) {
        rulesRangeEl.textContent = 'Showing 0–0 of 0 rules';
      } else {
        rulesRangeEl.textContent = \`Showing \${startIdx + 1}–\${endIdx} of \${totalCount} \${totalCount === 1 ? 'rule' : 'rules'}\${rules.length !== totalCount ? \` (\${rules.length} total)\` : ''}\`;
      }
    }

    if (visibleRules.length === 0) {
      if (rules.length === 0) {
        rulesEl.innerHTML = '<p style="font-size:13px;color:#94a3b8;padding:12px 0;">No channel rules saved yet. Add a channel above or import a JSON backup.</p>';
      } else {
        rulesEl.innerHTML = '<p style="font-size:13px;color:#94a3b8;padding:12px 0;">No channel rules match your search or filter.</p>';
      }
    } else {
      const presetDisplay = {
        music: 'Music & Performance',
        educational: 'Educational & Explainer',
        podcast: 'Podcast & Lecture',
        custom: 'Custom Speed',
      };
      rulesEl.innerHTML = visibleRules
        .map((r) => {
          const safeName = String(r.channelName || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
          const safeHandle = String(r.handle || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          const catLabel = presetDisplay[r.presetId] || r.presetId || 'Custom Speed';
          return \`
        <div class="rule-row">
          <div>
            <strong>\${safeName}</strong>
            <span style="font-size:12px;color:#94a3b8;margin-left:6px;">\${safeHandle} · \${catLabel}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="rule-speed-val">\${formatSpeed(resolveSpeed(r))}×</span>
            <button type="button" class="row-remove" data-del-id="\${r.id}" title="Remove \${safeName} Channel Rule" aria-label="Remove \${safeName} Channel Rule">Remove</button>
          </div>
        </div>
      \`;
        })
        .join('');

      rulesEl.querySelectorAll('button[data-del-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-id');
          const removedRule = rules.find((r) => r.id === id);
          rules = rules.filter((r) => r.id !== id);
          await chrome.storage.local.set({ rules });
          renderRules();
          if (removedRule) {
            showStatus(\`Removed rule for \${removedRule.channelName}\`);
          }
        });
      });
    }

    if (pageButtonsEl) {
      if (totalPages <= 1 || pageSize === -1) {
        pageButtonsEl.innerHTML = '';
      } else {
        let btns = '';
        btns += \`<button type="button" class="page-btn" id="btn-prev-page" \${currentPage === 1 ? 'disabled' : ''}>Prev</button>\`;
        for (let p = 1; p <= totalPages; p++) {
          btns += \`<button type="button" class="page-btn \${p === currentPage ? 'active' : ''}" data-page="\${p}">\${p}</button>\`;
        }
        btns += \`<button type="button" class="page-btn" id="btn-next-page" \${currentPage === totalPages ? 'disabled' : ''}>Next</button>\`;
        pageButtonsEl.innerHTML = btns;

        const prevBtn = pageButtonsEl.querySelector('#btn-prev-page');
        if (prevBtn) {
          prevBtn.addEventListener('click', () => {
            if (currentPage > 1) {
              currentPage--;
              renderRules();
            }
          });
        }
        const nextBtn = pageButtonsEl.querySelector('#btn-next-page');
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            if (currentPage < totalPages) {
              currentPage++;
              renderRules();
            }
          });
        }
        pageButtonsEl.querySelectorAll('button[data-page]').forEach((b) => {
          b.addEventListener('click', () => {
            currentPage = Number(b.getAttribute('data-page')) || 1;
            renderRules();
          });
        });
      }
    }
    renderCollapsedSummaries();
  }

  if (searchInputEl) {
    searchInputEl.addEventListener('input', () => {
      searchQuery = searchInputEl.value;
      currentPage = 1;
      renderRules();
    });
  }

  if (categoryPillsEl) {
    categoryPillsEl.querySelectorAll('button[data-category]').forEach((btn) => {
      btn.addEventListener('click', () => {
        categoryPillsEl.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        filterCategory = btn.getAttribute('data-category') || 'all';
        currentPage = 1;
        renderRules();
      });
    });
  }

  if (sortSelectEl) {
    sortSelectEl.addEventListener('change', () => {
      sortBy = sortSelectEl.value;
      renderRules();
    });
  }

  if (pageSizeSelectEl) {
    pageSizeSelectEl.addEventListener('change', () => {
      const val = pageSizeSelectEl.value;
      pageSize = val === 'all' ? -1 : Number(val) || 10;
      currentPage = 1;
      renderRules();
    });
  }

  function mergeRuleLists(incoming, existing) {
    const merged = [...incoming];
    for (const candidate of existing) {
      const duplicate = merged.some(
        (r) =>
          (candidate.channelId && r.channelId && r.channelId === candidate.channelId) ||
          (candidate.handle && r.handle && r.handle.toLowerCase() === candidate.handle.toLowerCase()) ||
          r.channelName.toLowerCase() === candidate.channelName.toLowerCase()
      );
      if (!duplicate) {
        merged.push(candidate);
      }
    }
    return merged;
  }

  exportBtnEl.addEventListener('click', () => {
    const payload = JSON.stringify(
      {
        version: manifestVersion || '${EXTENSION_VERSION}',
        exportedAt: new Date().toISOString(),
        totalTimeSavedSec,
        timeSavedSince,
        savedTimeByDay,
        settings,
        presets,
        rules
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = \`cadence-backup-v\${manifestVersion || '${EXTENSION_VERSION}'}.json\`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showStatus(\`Exported \${rules.length} channel \${rules.length === 1 ? 'rule' : 'rules'} to backup JSON\`);
  });

  importBtnEl.addEventListener('click', () => {
    importInputEl.click();
  });

  importInputEl.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (parsed && typeof parsed.settings === 'object') {
        settings = normalizeOptionsSettings(Object.assign({}, settings, parsed.settings));
        renderToggles();
      }

      if (parsed && typeof parsed.savedTimeByDay === 'object' && parsed.savedTimeByDay !== null && !Array.isArray(parsed.savedTimeByDay)) {
        savedTimeByDay = sanitizeSavedTimeByDay(parsed.savedTimeByDay);
        const daySum = sumSavedTimeMap(savedTimeByDay);
        const incomingTotal =
          typeof parsed.totalTimeSavedSec === 'number' && parsed.totalTimeSavedSec >= 0
            ? Math.floor(parsed.totalTimeSavedSec)
            : daySum;
        totalTimeSavedSec = Math.max(incomingTotal, daySum);
      } else if (parsed && typeof parsed.totalTimeSavedSec === 'number' && parsed.totalTimeSavedSec >= 0) {
        totalTimeSavedSec = Math.floor(parsed.totalTimeSavedSec);
        savedTimeByDay = {};
      }

      if (
        parsed &&
        typeof parsed.timeSavedSince === 'number' &&
        Number.isFinite(parsed.timeSavedSince) &&
        parsed.timeSavedSince > 0
      ) {
        timeSavedSince = Math.floor(parsed.timeSavedSince);
      }

      const rawRules = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed && parsed.rules)
          ? parsed.rules
          : [];

      const sanitizedRules = rawRules
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => {
          const channelName = String(item.channelName || 'Unnamed Channel').trim();
          const validPreset =
            item.presetId === 'music' ||
            item.presetId === 'educational' ||
            item.presetId === 'podcast' ||
            item.presetId === 'custom'
              ? item.presetId
              : 'custom';
          return {
            id: typeof item.id === 'string' && item.id ? item.id : \`imported-\${Date.now()}-\${idx}\`,
            channelName,
            handle: normalizeHandle(item.handle, channelName),
            channelId: typeof item.channelId === 'string' ? item.channelId : '',
            presetId: validPreset,
            customSpeed: Math.round(Math.min(4.0, Math.max(0.25, Number(item.customSpeed) || 1.0)) * 100) / 100,
            updatedAt: new Date().toISOString().slice(0, 10),
          };
        });

      if (Array.isArray(parsed && parsed.presets)) {
        presets = presets.map((existingPreset) => {
          const incomingPreset = parsed.presets.find((p) => p && p.id === existingPreset.id);
          if (!incomingPreset) return existingPreset;
          return {
            ...existingPreset,
            speed: Math.round(Math.min(4.0, Math.max(0.25, Number(incomingPreset.speed) || existingPreset.speed)) * 100) / 100,
          };
        });
      }

      if (sanitizedRules.length > 0) {
        rules = mergeRuleLists(sanitizedRules, rules);
      }

      await chrome.storage.local.set({ settings, presets, rules, totalTimeSavedSec, savedTimeByDay, timeSavedSince });
      renderToggles();
      renderTimeSavedAnalytics();
      renderPresets();
      renderRules();
      showStatus(\`Imported backup (\${rules.length} total channel rules, \${formatFullSavedTime(totalTimeSavedSec)} time saved)\`);
    } catch (_) {
      showStatus('Could not parse JSON file. Please select a valid Cadence JSON backup.');
    } finally {
      importInputEl.value = '';
    }
  });

  resetBtnEl.addEventListener('click', async () => {
    settings = { ...DEFAULT_SETTINGS };
    presets = DEFAULT_PRESETS.map((p) => ({ ...p }));
    await chrome.storage.local.set({ settings, presets });
    renderToggles();
    renderTimeSavedAnalytics();
    renderPresets();
    renderRules();
    showStatus('Restored default settings & category profiles (Channel Rules and Lifetime Saved Count preserved).');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('input-name');
    const handleInput = document.getElementById('input-handle');
    const presetSelect = document.getElementById('input-preset');
    const speedInput = document.getElementById('input-speed');

    const channelName = nameInput.value.trim();
    if (!channelName) return;
    const handle = normalizeHandle(handleInput.value, channelName);
    const cleanSpeed = Math.round(Math.min(4.0, Math.max(0.25, Number(speedInput.value) || 1.0)) * 100) / 100;

    const existingIdx = rules.findIndex(
      (r) =>
        (r.handle && r.handle.toLowerCase() === handle.toLowerCase()) ||
        r.channelName.toLowerCase() === channelName.toLowerCase()
    );

    const newRule = {
      id: existingIdx >= 0 ? rules[existingIdx].id : 'rule-' + Date.now(),
      channelName,
      handle,
      channelId: existingIdx >= 0 ? rules[existingIdx].channelId || '' : '',
      presetId: presetSelect.value,
      customSpeed: cleanSpeed,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    if (existingIdx >= 0) {
      rules[existingIdx] = newRule;
    } else {
      rules = [newRule, ...rules];
    }

    await chrome.storage.local.set({ rules });
    nameInput.value = '';
    handleInput.value = '';
    renderRules();
    showStatus(\`Saved \${channelName} (\${formatSpeed(resolveSpeed(newRule))}×)\`);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let shouldRenderSaved = false;
    if (changes.settings && typeof changes.settings.newValue === 'object') {
      settings = normalizeOptionsSettings(changes.settings.newValue);
      renderToggles();
      shouldRenderSaved = true;
    }
    if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === 'number') {
      totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
      shouldRenderSaved = true;
    }
    if (changes.savedTimeByDay && typeof changes.savedTimeByDay.newValue === 'object') {
      savedTimeByDay = sanitizeSavedTimeByDay(changes.savedTimeByDay.newValue);
      shouldRenderSaved = true;
    }
    if (
      changes.timeSavedSince &&
      typeof changes.timeSavedSince.newValue === 'number' &&
      changes.timeSavedSince.newValue > 0
    ) {
      timeSavedSince = changes.timeSavedSince.newValue;
      shouldRenderSaved = true;
    }
    if (shouldRenderSaved) {
      renderTimeSavedAnalytics();
    }
    if (changes.presets && Array.isArray(changes.presets.newValue)) {
      presets = changes.presets.newValue;
      renderPresets();
    }
    if (changes.rules && Array.isArray(changes.rules.newValue)) {
      rules = changes.rules.newValue;
      renderRules();
    }
    if (changes.pendingOptionsExpandPanel && changes.pendingOptionsExpandPanel.newValue) {
      focusRequestedPanel(changes.pendingOptionsExpandPanel.newValue);
    }
    if (changes.pendingOptionsAction && changes.pendingOptionsAction.newValue) {
      handlePendingOptionsAction(changes.pendingOptionsAction.newValue);
    }
  });

  renderToggles();
  renderTimeSavedAnalytics();
  renderPresets();
  renderRules();
})();
`;

  return [
    {
      path: 'manifest.json',
      language: 'json',
      description:
        target === 'firefox'
          ? `Firefox Manifest V3 (v${EXTENSION_VERSION}) with background event scripts, Gecko ID cadence-youtube@jayseatea.github.io (128.0+), and zero data collection declaration.`
          : `Manifest V3 (v${EXTENSION_VERSION}) with minimal storage + scripting permissions, minimum_chrome_version 111, and YouTube host access.`,
      content: manifestJson,
    },
    {
      path: 'page-bridge.js',
      language: 'javascript',
      description:
        'MAIN-world bridge with 10/30/60s transport seek, reversible Shorts link rewriter & history-safe redirect, Live DVR catch-up, and ad-lock guardrails.',
      content: pageBridgeJs,
    },
    {
      path: 'content.js',
      language: 'javascript',
      description:
        'Isolated content script mounting the collapsible below-video Watch Bar above #title, one-time update banner, clickable global saved-time analytics link, and 1-click Rule slot.',
      content: contentJs,
    },
    {
      path: 'content.css',
      language: 'css',
      description:
        'Adaptive light/dark styles for the compact collapsible ~95px below-video Watch Bar above #title, update banner, Style B seek capsules, and subtle rose active rims.',
      content: contentCss,
    },
    {
      path: 'background.js',
      language: 'javascript',
      description:
        'Service worker handling schema migration, update notice initialization, Options panel deep-linking, badge updates, and zero-refresh YouTube tab attachment.',
      content: backgroundJs,
    },
    {
      path: 'popup.html',
      language: 'html',
      description:
        'Native dark-mode toolbar popup with NEW header indicator, dismissible What’s New card, semantic Now Playing card, 4 playback/Theater Mode controls, and analytics footer.',
      content: popupHtml,
    },
    {
      path: 'popup.js',
      language: 'javascript',
      description:
        'Popup controller syncing toggles, Default Theater Mode, and synchronized What’s New dismissal, enforcing ad/live guardrails, saving channel rules, and deep-linking to Panel 02.',
      content: popupJs,
    },
    {
      path: 'options.html',
      language: 'html',
      description:
        'Full-tab dark-mode Options page with simplified header, floating confirmation toast, Panel 02 lifetime analytics, 3-column category profiles, and bottom Import/Backup/Reset bar.',
      content: optionsHtml,
    },
    {
      path: 'options.js',
      language: 'javascript',
      description:
        'Options page controller supporting collapsible panels, Panel 02 deep-linking & historical charts, Unlisted Channel Default speed, JSON backup/import, and non-destructive settings reset.',
      content: optionsJs,
    },
  ];
}

async function renderExtensionIconBlob(size: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Blob([], { type: 'image/png' });
  }

  const radius = Math.round(size * 0.22);
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#EF4444';
  const left = size * 0.355;
  const top = size * 0.205;
  const bottom = size * 0.615;
  const tipX = size * 0.715;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(tipX, size * 0.41);
  ctx.lineTo(left, bottom);
  ctx.closePath();
  ctx.fill();

  const trackX = size * 0.175;
  const trackY = size * 0.71;
  const trackW = size * 0.65;
  const trackH = Math.max(2, size * 0.12);
  const trackR = trackH / 2;
  const fillW = trackW * 0.45;

  const drawPill = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  };

  ctx.save();
  drawPill(trackX, trackY, trackW, trackH, trackR);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(trackX, trackY, fillW, trackH);
  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob || new Blob([], { type: 'image/png' }));
    }, 'image/png');
  });
}

async function triggerZipDownload(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[],
  filename: string
): Promise<void> {
  const zip = new JSZip();
  const files = buildExtensionFiles(settings, presets, rules);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const iconSizes = [16, 32, 48, 128];
  for (const sz of iconSizes) {
    const iconBlob = await renderExtensionIconBlob(sz);
    zip.file(`icons/icon${sz}.png`, iconBlob);
  }

  const archiveBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  const downloadUrl = URL.createObjectURL(archiveBlob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);
}

export async function downloadExtensionZip(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[]
): Promise<void> {
  return triggerZipDownload(
    settings,
    presets,
    rules,
    'cadence-youtube-extension.zip'
  );
}

export async function downloadCwsExtensionZip(): Promise<void> {
  return triggerZipDownload(DEFAULT_SETTINGS, DEFAULT_PRESETS, [], 'CWS.zip');
}
