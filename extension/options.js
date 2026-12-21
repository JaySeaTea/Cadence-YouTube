(() => {
  // src/extension/options/index.ts
  (async () => {
    const DEFAULT_PRESETS = [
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
];
    const RELEASE_NOTES = [{"version":"1.8.2","date":"Dec 20, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR catch-up fix, faster Watch Bar patching, smarter Shorts sync & modularized builds.","highlights":[{"title":"Live DVR Catch-Up Completion (#53)","detail":"Kept catch-up active until YouTube confirms live head (with buffer-pin and 15s safety guards) instead of stopping slightly behind live."},{"title":"Smoother Watch Bar & Adaptive Scheduling","detail":"Switched to incremental DOM patching, batched rAF layout reads, adaptive heartbeat tiers, and disconnected the Shorts observer on /watch pages."},{"title":"Modular Build Pipeline & Unit Tests","detail":"Bundled readable MV3 extension scripts via esbuild at build time with automated unit tests and versioned release ZIP archives."}]},{"version":"1.8.1","date":"Dec 17, 2026","tier":"patch","notify":false,"bannerSummary":"Thumbnail click rescue, global video preview blocking & recycled Shorts card link fix.","highlights":[{"title":"Disable Video Previews Fixes","detail":"Fixed blocked thumbnail clicks when YouTube video previews are active and applied blocking across creator feeds."},{"title":"Recycled Shorts Link Protection","detail":"Validated converted Shorts hrefs during sweeps and clicks so recycled YouTube cards always open the clicked video."},{"title":"Security & Privacy Hardening","detail":"Escaped Watch Bar HTML attribute tooltips and clarified same-origin Watch Later requests in PRIVACY.md."}]},{"version":"1.8.0","date":"Dec 13, 2026","tier":"feature","notify":true,"bannerSummary":"Collapsible Watch Bar, Theater Mode Options, 1-Click Watch Later Removal & Time Saved Charts.","highlights":[{"title":"Collapsible Watch Bar","detail":"Shrink to a sleek single-row bar with speed, ±10s skip, and stop controls still anchored."},{"title":"Theater Mode Options","detail":"Automatically open videos in Theater Mode (Off · Shorts Only · Always)."},{"title":"1-Click Watch Later Removal","detail":"Remove watched videos right from the End-of-Video bar when detected in Watch Later."},{"title":"Time Saved Charts & Polish","detail":"Added Watch Bar analytics deep-links, manual-stop Watch Later fixes, and unified typography."}]},{"version":"1.7.3","date":"Dec 5, 2026","tier":"patch","notify":false,"bannerSummary":"Live DVR saved-time tracking, 1.0× default live lock & Premiere Replay-as-VOD fixes.","highlights":[{"title":"Live DVR Saved-Time Tracking","detail":"Accumulates time saved during active Live DVR catch-up with reliable session tail flushes."},{"title":"Live Streams Default to 1.0×","detail":"Active live streams and Live DVR rewinds open cleanly at 1.0× while VODs use Channel Rules and defaults."},{"title":"Diagnostic HUD & Premiere Fixes","detail":"Shift+Click the Watch Bar logo for live telemetry and seamless Premiere to Replay VOD handoff."}]},{"version":"1.7.2","date":"Nov 21, 2026","tier":"patch","notify":false,"bannerSummary":"Stabilized per-video savings readout, Popup analytics link & Firefox manifest update.","highlights":[{"title":"Stabilized Saves Readout","detail":"Eliminated 1-second ping-pong flicker on per-video saved-time counters during steady playback."},{"title":"Popup Analytics Deep-Link","detail":"Click the emerald Saved readout in the Toolbar Popup footer to jump straight to Panel 02 charts."},{"title":"Firefox Manifest Compliance","detail":"Shortened the Firefox display name to satisfy Mozilla Add-ons listing length requirements."}]},{"version":"1.7.1","date":"Nov 19, 2026","tier":"patch","notify":false,"bannerSummary":"Daily & monthly Time Saved charts, collapsible Options panels & dual readout settings.","highlights":[{"title":"Historical Time Saved Analytics","detail":"Added local daily tracking powering Weekly, 4-Week, Monthly Trend, and 12-Week Consistency views."},{"title":"4-Panel Collapsible Options","detail":"Streamlined Options into compact collapsible panels with live summaries and Expand All."},{"title":"Configurable Saved-Time Readouts","detail":"Set Daily, Total, or Off saved-time display independently for the Toolbar Popup and Watch Bar."}]},{"version":"1.7.0","date":"Nov 18, 2026","tier":"feature","notify":true,"bannerSummary":"Cadence visual re-brand, 45%-progress emblem & refined End-of-Video action hierarchy.","highlights":[{"title":"45%-Progress Cadence Emblem","detail":"Updated extension icons, Popup, Options, and Watch Bar with the signature red play and progress emblem."},{"title":"Crimson Accent Rules & Lockups","detail":"Added 2.5px gradient accent rules and muted YOUTUBE AT YOUR SPEED brand lockups across surfaces."},{"title":"End-of-Video Action Hierarchy","detail":"Promoted YouTube Home alongside neutral Replay/Play Next and coral-outlined Watch Later removal."}]},{"version":"1.6.0 - 1.6.2","date":"Nov 17, 2026","tier":"feature","notify":true,"bannerSummary":"Watch Later cleanup, Disable Video Previews, tracking start dates & Firefox MV3 build.","highlights":[{"title":"End-of-Video Watch Later Cleanup","detail":"Added 1-click YouTube Home navigation and Watch Later removal inside the stopped-playback overlay."},{"title":"Disable Video Previews Toggle","detail":"Added a feed control in Popup and Options to silence distracting hover previews across YouTube."},{"title":"Firefox MV3 & Tracking Dates","detail":"Introduced Firefox Manifest V3 packaging alongside Time Saved since timestamp tracking."}]},{"version":"1.5.1","date":"Nov 1, 2026","tier":"patch","notify":false,"bannerSummary":"Slowed playback support on non-DVR live streams with automatic catch-up reset.","highlights":[{"title":"Non-DVR Live Slowdown Support","detail":"Allowed <1.0× playback speeds on rewind-disabled live streams with an inline Row 1 warning."},{"title":"Automatic Live Catch-Up Reset","detail":"Resets cleanly back to 1.0× when playback reaches the live edge or when clicking the Row 1 notice."}]},{"version":"1.5.0","date":"Oct 31, 2026","tier":"feature","notify":true,"bannerSummary":"Minimal permissions, clean zero-rule fresh installs & 1-click Watch Bar rules.","highlights":[{"title":"Least-Privilege Permissions","detail":"Dropped tabs and activeTab permissions to remove browsing-history warnings on install."},{"title":"Clean Zero-Rule Fresh Installs","detail":"New installs start with zero pre-seeded channel rules while upgrading existing user rules safely."},{"title":"Explicit 1-Click Watch Bar Rules","detail":"Replaced background auto-remember mode with the explicit Watch Bar Rule slot so manual changes stay scoped."}]}];
    const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const WEEKDAY_MON_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const DEFAULT_SETTINGS = {
      enabled: true,
      perChannelSpeedEnabled: true,
      stopAfterVideoEnds: true,
      showInPageControlBar: true,
      convertShortsToWatch: true,
      disableVideoPreviews: true,
      showWatchLaterRemoveAction: true,
      showEndBannerOnEndCards: false,
      defaultTheaterMode: "off",
      watchBarCollapsed: false,
      showSpeedToast: true,
      popupTimeSavedDisplay: "daily",
      barTimeSavedDisplay: "daily",
      defaultSpeed: 1,
      settingsSchemaVersion: 10
    };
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
    function normalizeOptionsSettings(raw) {
      const src = raw && typeof raw === "object" ? raw : {};
      const prevSchema = Number(src.settingsSchemaVersion) || 1;
      const merged = {
        ...DEFAULT_SETTINGS,
        ...src,
        perChannelSpeedEnabled: typeof src.perChannelSpeedEnabled === "boolean" ? src.perChannelSpeedEnabled : typeof src.perChannelSpeed === "boolean" ? src.perChannelSpeed : DEFAULT_SETTINGS.perChannelSpeedEnabled,
        stopAfterVideoEnds: typeof src.stopAfterVideoEnds === "boolean" ? src.stopAfterVideoEnds : typeof src.stopAfterVideo === "boolean" ? src.stopAfterVideo : DEFAULT_SETTINGS.stopAfterVideoEnds,
        showInPageControlBar: typeof src.showInPageControlBar === "boolean" ? src.showInPageControlBar : typeof src.showSpeedBar === "boolean" ? src.showSpeedBar : DEFAULT_SETTINGS.showInPageControlBar,
        convertShortsToWatch: typeof src.convertShortsToWatch === "boolean" ? src.convertShortsToWatch : typeof src.convertShorts === "boolean" ? src.convertShorts : DEFAULT_SETTINGS.convertShortsToWatch,
        disableVideoPreviews: typeof src.disableVideoPreviews === "boolean" ? src.disableVideoPreviews : DEFAULT_SETTINGS.disableVideoPreviews,
        showWatchLaterRemoveAction: typeof src.showWatchLaterRemoveAction === "boolean" ? src.showWatchLaterRemoveAction : DEFAULT_SETTINGS.showWatchLaterRemoveAction,
        showEndBannerOnEndCards: typeof src.showEndBannerOnEndCards === "boolean" ? src.showEndBannerOnEndCards : DEFAULT_SETTINGS.showEndBannerOnEndCards,
        defaultTheaterMode: isValidDefaultTheaterMode(src.defaultTheaterMode) ? src.defaultTheaterMode : DEFAULT_SETTINGS.defaultTheaterMode,
        watchBarCollapsed: typeof src.watchBarCollapsed === "boolean" ? src.watchBarCollapsed : DEFAULT_SETTINGS.watchBarCollapsed,
        popupTimeSavedDisplay: prevSchema >= 7 && isValidDisplayMode(src.popupTimeSavedDisplay) ? src.popupTimeSavedDisplay : "daily",
        barTimeSavedDisplay: prevSchema >= 7 && isValidDisplayMode(src.barTimeSavedDisplay) ? src.barTimeSavedDisplay : "daily",
        settingsSchemaVersion: 10
      };
      delete merged.perChannelSpeed;
      delete merged.stopAfterVideo;
      delete merged.showSpeedBar;
      delete merged.convertShorts;
      delete merged.autoRememberManualSpeed;
      return merged;
    }
    const manifestVersion = chrome.runtime && typeof chrome.runtime.getManifest === "function" ? chrome.runtime.getManifest().version : "";
    const versionEl = document.getElementById("ext-version");
    if (versionEl && manifestVersion) {
      versionEl.textContent = `\xB7 v${manifestVersion}`;
    }
    let stored = await chrome.storage.local.get([
      "settings",
      "presets",
      "rules",
      "totalTimeSavedSec",
      "timeSavedSince",
      "savedTimeByDay",
      "pendingOptionsExpandPanel",
      "pendingOptionsAction"
    ]);
    let settings = normalizeOptionsSettings(stored.settings);
    let presets = Array.isArray(stored.presets) && stored.presets.length > 0 ? stored.presets : DEFAULT_PRESETS.map((p) => ({ ...p }));
    let rules = Array.isArray(stored.rules) ? stored.rules : [];
    let totalTimeSavedSec = Math.max(0, Math.floor(Number(stored.totalTimeSavedSec) || 0));
    let savedTimeByDay = sanitizeSavedTimeByDay(stored.savedTimeByDay);
    let timeSavedSince = typeof stored.timeSavedSince === "number" && Number.isFinite(stored.timeSavedSince) && stored.timeSavedSince > 0 ? stored.timeSavedSince : Date.now();
    if (!stored.savedTimeByDay || typeof stored.savedTimeByDay !== "object" || !stored.settings || Number(stored.settings.settingsSchemaVersion) < 10) {
      chrome.storage.local.set({ settings, savedTimeByDay, timeSavedSince }).catch(() => {
      });
    }
    let searchQuery = "";
    let filterCategory = "all";
    let sortBy = "recent";
    let pageSize = 10;
    let currentPage = 1;
    const expandedPanels = { "01": false, "02": false, "03": false, "04": false };
    let chartView = "weekly";
    let weekOffset = 0;
    let endWeekOffset = 0;
    let trendMonths = 6;
    let drillMonthLabel = null;
    let drillWeekLabel = null;
    let activeBarHoverIndex = null;
    let currentBarMetaList = [];
    let currentBarDefaultFooterHtml = "";
    let heatmapMetaMap = {};
    let hoveredHeatDateKey = null;
    const expandAllBtnEl = document.getElementById("btn-toggle-expand-all");
    const expandAllLabelEl = document.getElementById("expand-all-label");
    const defaultSpeedInputEl = document.getElementById("input-default-speed");
    const presetsEl = document.getElementById("presets-list");
    const rulesEl = document.getElementById("rules-list");
    const rulesCountEl = document.getElementById("rules-count");
    const rulesRangeEl = document.getElementById("rules-range");
    const pageButtonsEl = document.getElementById("page-buttons");
    const searchInputEl = document.getElementById("input-rule-search");
    const categoryPillsEl = document.getElementById("category-pills");
    const sortSelectEl = document.getElementById("select-sort");
    const pageSizeSelectEl = document.getElementById("select-page-size");
    const form = document.getElementById("add-rule-form");
    const presetSelectEl = document.getElementById("input-preset");
    const speedInputEl = document.getElementById("input-speed");
    const importInputEl = document.getElementById("import-json-input");
    const importBtnEl = document.getElementById("btn-import-json");
    const exportBtnEl = document.getElementById("btn-export-json");
    const resetBtnEl = document.getElementById("btn-reset-presets");
    const statusBannerEl = document.getElementById("status-banner");
    const summary01El = document.getElementById("summary-01");
    const summary02El = document.getElementById("summary-02");
    const summary03El = document.getElementById("summary-03");
    const summary04El = document.getElementById("summary-04");
    const toggleSpeedEl = document.getElementById("toggle-speed");
    const toggleStopEl = document.getElementById("toggle-stop");
    const toggleWatchLaterEl = document.getElementById("toggle-watch-later");
    const toggleEndCardsEl = document.getElementById("toggle-end-cards");
    const toggleBarEl = document.getElementById("toggle-bar");
    const toggleShortsEl = document.getElementById("toggle-shorts");
    const togglePreviewsEl = document.getElementById("toggle-previews");
    const theaterModeControlsEl = document.getElementById("theater-mode-controls");
    const popupModeControlsEl = document.getElementById("popup-mode-controls");
    const barModeControlsEl = document.getElementById("bar-mode-controls");
    const previewPopupEl = document.getElementById("preview-popup-readout");
    const previewBarEl = document.getElementById("preview-bar-readout");
    const btnOpenResetEl = document.getElementById("btn-open-reset");
    const resetConfirmBoxEl = document.getElementById("reset-confirm-box");
    const inputConfirmForgetEl = document.getElementById("input-confirm-forget");
    const btnConfirmForgetEl = document.getElementById("btn-confirm-forget");
    const btnCancelForgetEl = document.getElementById("btn-cancel-forget");
    const statSavedValueEl = document.getElementById("stat-saved-value");
    const statSinceLineEl = document.getElementById("stat-since-line");
    const statStoreLineEl = document.getElementById("stat-store-line");
    const statLegacyLineEl = document.getElementById("stat-legacy-line");
    const kpiTodayValEl = document.getElementById("kpi-today-val");
    const kpiTodaySubEl = document.getElementById("kpi-today-sub");
    const kpiWeekValEl = document.getElementById("kpi-week-val");
    const kpiWeekSubEl = document.getElementById("kpi-week-sub");
    const kpiMonthValEl = document.getElementById("kpi-month-val");
    const kpiMonthSubEl = document.getElementById("kpi-month-sub");
    const kpiStreakValEl = document.getElementById("kpi-streak-val");
    const kpiStreakSubEl = document.getElementById("kpi-streak-sub");
    const chartStageEl = document.getElementById("chart-stage");
    const selectChartViewEl = document.getElementById("select-chart-view");
    const chartBreadcrumbEl = document.getElementById("chart-breadcrumb");
    const chartControlsRightEl = document.getElementById("chart-controls-right");
    const chartSubRowEl = document.getElementById("chart-sub-row");
    const chartEmptyNoticeEl = document.getElementById("chart-empty-notice");
    const chartBodyEl = document.getElementById("chart-body");
    const chartFooterEl = document.getElementById("chart-footer");
    let statusTimer = null;
    function formatLocalDateKey(date) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    function parseLocalDateKey(key) {
      const parts = String(key || "").split("-").map((n) => parseInt(n, 10));
      if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return /* @__PURE__ */ new Date();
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
      return Math.round((utcB - utcA) / 864e5);
    }
    function diffLocalCalendarWeeks(mondayA, mondayB) {
      return Math.round(diffLocalCalendarDays(mondayA, mondayB) / 7);
    }
    function formatSpeed(val) {
      return Number(val).toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1");
    }
    function formatFullSavedTime(sec) {
      const safe = Math.max(0, Math.floor(sec || 0));
      const hrs = Math.floor(safe / 3600);
      const mins = Math.floor(safe % 3600 / 60);
      const remS = safe % 60;
      if (hrs > 0) return `${hrs}h ${mins}m ${remS}s`;
      if (mins > 0) return `${mins}m ${remS}s`;
      return `${remS}s`;
    }
    function formatCompactSavedTime(sec) {
      const safe = Math.max(0, Math.round(sec || 0));
      if (safe === 0) return "0s";
      if (safe < 60) return `${safe}s`;
      const totalMins = Math.round(safe / 60);
      if (totalMins < 60) return `${totalMins}m`;
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    }
    function formatDateMMDDYYYY(d) {
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${mm}/${dd}/${yyyy}`;
    }
    function getTrackingStartDateFormatted() {
      const positiveKeys = Object.entries(savedTimeByDay).filter(([, val]) => Number(val) > 0).map(([k]) => k).sort();
      let candidate = positiveKeys.length > 0 ? parseLocalDateKey(positiveKeys[0]) : null;
      if (typeof timeSavedSince === "number" && Number.isFinite(timeSavedSince) && timeSavedSince > 0) {
        const sinceDate = atLocalMidnight(new Date(timeSavedSince));
        if (!candidate || sinceDate.getTime() < candidate.getTime()) {
          candidate = sinceDate;
        }
      }
      return formatDateMMDDYYYY(candidate || /* @__PURE__ */ new Date());
    }
    function sumSavedTimeMap(byDay) {
      let sum = 0;
      for (const val of Object.values(byDay || {})) {
        const n = Number(val);
        if (Number.isFinite(n) && n > 0) sum += Math.floor(n);
      }
      return sum;
    }
    function getTodaySavedSec(now = /* @__PURE__ */ new Date()) {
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
    function getWeekDailySeries(offset = 0, now = /* @__PURE__ */ new Date()) {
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
          dateLabel: `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`,
          fullDateLabel: `${WEEKDAY_MON_FIRST[i]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`,
          seconds: sec,
          isToday: key === todayKey,
          isFuture
        });
      }
      const startStr = `${MONTH_SHORT[weekStart.getMonth()]} ${weekStart.getDate()}`;
      const endStr = weekStart.getMonth() === weekEnd.getMonth() ? `${weekEnd.getDate()}, ${weekEnd.getFullYear()}` : `${MONTH_SHORT[weekEnd.getMonth()]} ${weekEnd.getDate()}, ${weekEnd.getFullYear()}`;
      return {
        points,
        rangeLabel: `${startStr} \u2013 ${endStr}`,
        totalSec,
        dailyAvgSec: elapsedDaysInWeek > 0 ? Math.round(totalSec / elapsedDaysInWeek) : 0,
        activeDays,
        isCurrentWeek: offset === 0
      };
    }
    function getAlignedFourWeekSeries(endOffset = 0, now = /* @__PURE__ */ new Date()) {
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
        const rangeLabel = start.getMonth() === end.getMonth() ? `${MONTH_SHORT[start.getMonth()]} ${start.getDate()}\u2013${end.getDate()}` : `${MONTH_SHORT[start.getMonth()]} ${start.getDate()}\u2013${MONTH_SHORT[end.getMonth()]} ${end.getDate()}`;
        points.push({
          weekIndex: i + 1,
          label: `Wk ${i + 1}`,
          rangeLabel,
          seconds: weekSec,
          activeDays: weekActive,
          weekOffsetFromCurrent: offset,
          isCurrentWeek: offset === 0
        });
        totalSec += weekSec;
        totalActiveDays += weekActive;
      }
      const windowStart = addLocalDays(currentWeekStart, (endOffset - 3) * 7);
      const windowEnd = addLocalDays(currentWeekStart, endOffset * 7 + 6);
      const startStr = `${MONTH_SHORT[windowStart.getMonth()]} ${windowStart.getDate()}`;
      const endStr = `${MONTH_SHORT[windowEnd.getMonth()]} ${windowEnd.getDate()}, ${windowEnd.getFullYear()}`;
      return {
        points,
        monthLabel: `${startStr} \u2013 ${endStr}`,
        totalSec,
        weeklyAvgSec: Math.round(totalSec / 4),
        activeDays: totalActiveDays,
        isCurrentMonth: endOffset === 0
      };
    }
    function getEndWeekOffsetForMonth(monthKey, now = /* @__PURE__ */ new Date()) {
      const parts = String(monthKey || "").split("-");
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      if (Number.isNaN(y) || Number.isNaN(m)) return 0;
      if (y === now.getFullYear() && m === now.getMonth()) return 0;
      const currentWeekStart = getStartOfMondayWeek(atLocalMidnight(now));
      const lastDayOfTargetMonth = new Date(y, m + 1, 0, 0, 0, 0, 0);
      const targetWeekStart = getStartOfMondayWeek(lastDayOfTargetMonth);
      return Math.min(0, diffLocalCalendarWeeks(currentWeekStart, targetWeekStart));
    }
    function getMultiMonthSeries(monthCount = 6, now = /* @__PURE__ */ new Date()) {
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
          const key = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const sec = Math.max(0, Math.floor(Number(savedTimeByDay[key]) || 0));
          secTotal += sec;
          if (sec > 0) activeDays += 1;
        }
        raw.push({
          monthKey: `${y}-${String(m + 1).padStart(2, "0")}`,
          shortLabel: MONTH_SHORT[m],
          fullLabel: `${MONTH_SHORT[m]} ${y}`,
          seconds: secTotal,
          activeDays
        });
      }
      return raw.map((item, idx) => {
        if (idx === 0 || raw[idx - 1].seconds <= 0) {
          return { ...item, deltaPercent: null };
        }
        const prev = raw[idx - 1].seconds;
        return { ...item, deltaPercent: Math.round((item.seconds - prev) / prev * 100) };
      });
    }
    function getCurrentMonthKpiSummary(now = /* @__PURE__ */ new Date()) {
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
    function getDayOfWeekRhythm(lookbackDays = 90, now = /* @__PURE__ */ new Date()) {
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
        avgSec: counts[dayIndex] > 0 ? Math.round(sums[dayIndex] / counts[dayIndex]) : 0
      }));
    }
    function getActivityHeatmapGrid(numWeeks = 12, now = /* @__PURE__ */ new Date()) {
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
          weekMonthLabels.push("");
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
            label: `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`,
            seconds: sec,
            level,
            isToday: key === todayKey,
            isFuture
          });
        }
        weeks.push(col);
      }
      const allEntries = Object.entries(savedTimeByDay).map(([dateKey, val]) => ({ dateKey, seconds: Math.max(0, Math.floor(Number(val) || 0)) })).filter((entry) => entry.seconds > 0).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      let bestDay = null;
      for (const entry of allEntries) {
        if (!bestDay || entry.seconds > bestDay.seconds) {
          const d = parseLocalDateKey(entry.dateKey);
          bestDay = {
            dateKey: entry.dateKey,
            label: `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`,
            seconds: entry.seconds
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
        if (prevTime !== null && Math.round((t - prevTime) / 864e5) === 1) {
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
        totalActiveDays: allEntries.length
      };
    }
    function normalizeHandle(raw, fallbackName = "") {
      const cleaned = String(raw || "").trim();
      if (cleaned) {
        const urlMatch = cleaned.match(/\/(@[^/?#]+)/);
        if (urlMatch) return urlMatch[1].toLowerCase();
        return cleaned.startsWith("@") ? cleaned.toLowerCase() : "@" + cleaned.toLowerCase().replace(/\s+/g, "");
      }
      return "@" + String(fallbackName || "channel").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    }
    const TOAST_CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    function showStatus(message) {
      if (!statusBannerEl) return;
      const safeMsg = String(message || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      statusBannerEl.innerHTML = `${TOAST_CHECK_SVG}<span>${safeMsg}</span>`;
      statusBannerEl.classList.add("visible");
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => {
        statusBannerEl.classList.remove("visible");
      }, 3400);
    }
    function syncPanelDom(panelId) {
      const sectionEl = document.querySelector(`section.panel[data-panel="${panelId}"]`);
      const btnEl = document.querySelector(`button[data-panel-toggle="${panelId}"]`);
      if (!sectionEl || !btnEl) return;
      const isExpanded = Boolean(expandedPanels[panelId]);
      sectionEl.classList.toggle("is-expanded", isExpanded);
      btnEl.setAttribute("aria-expanded", isExpanded ? "true" : "false");
      const lblEl = btnEl.querySelector(".panel-toggle-label");
      if (lblEl) lblEl.textContent = isExpanded ? "Collapse" : "Expand";
    }
    function syncExpandAllBtn() {
      if (!expandAllBtnEl) return;
      const allExpanded = Object.values(expandedPanels).every(Boolean);
      const labelText = allExpanded ? "Collapse All Settings Panels" : "Expand All Settings Panels";
      if (expandAllLabelEl) {
        expandAllLabelEl.textContent = labelText;
      } else {
        expandAllBtnEl.textContent = labelText;
      }
    }
    document.querySelectorAll("button[data-panel-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-panel-toggle");
        if (!pid) return;
        expandedPanels[pid] = !expandedPanels[pid];
        syncPanelDom(pid);
        syncExpandAllBtn();
      });
    });
    if (expandAllBtnEl) {
      expandAllBtnEl.addEventListener("click", () => {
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
      if (!pendingReq || typeof pendingReq !== "object") return;
      const pid = pendingReq.panel;
      const requestedAt = Number(pendingReq.requestedAt) || 0;
      if (!pid || !Object.prototype.hasOwnProperty.call(expandedPanels, pid)) return;
      if (Date.now() - requestedAt > 15e3) return;
      chrome.storage.local.remove("pendingOptionsExpandPanel").catch(() => {
      });
      expandedPanels[pid] = true;
      syncPanelDom(pid);
      syncExpandAllBtn();
      const targetSection = document.querySelector(`section.panel[data-panel="${pid}"]`);
      if (targetSection && typeof targetSection.scrollIntoView === "function") {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        });
      }
    }
    focusRequestedPanel(stored.pendingOptionsExpandPanel);
    const releaseNotesModalEl = document.getElementById("release-notes-modal");
    const releaseNotesSubtitleEl = document.getElementById("rn-modal-subtitle");
    const releaseNotesListEl = document.getElementById("rn-modal-list");
    const releaseNotesCloseBtnEl = document.getElementById("rn-modal-close");
    const releaseNotesDoneBtnEl = document.getElementById("rn-modal-done");
    let releaseNotesRendered = false;
    function renderReleaseNotesModal() {
      if (releaseNotesSubtitleEl) {
        releaseNotesSubtitleEl.textContent = `Cadence v${manifestVersion || "1.8.2"} \xB7 Major milestones trigger update notices`;
      }
      if (!releaseNotesListEl || releaseNotesRendered) return;
      releaseNotesRendered = true;
      releaseNotesListEl.textContent = "";
      RELEASE_NOTES.forEach((entry, idx) => {
        const article = document.createElement("article");
        article.className = "rn-entry";
        const meta = document.createElement("div");
        meta.className = "rn-entry-meta";
        const verSpan = document.createElement("span");
        verSpan.className = "rn-entry-version";
        verSpan.textContent = `v${entry.version}`;
        meta.appendChild(verSpan);
        const sep1 = document.createElement("span");
        sep1.className = "rn-entry-sep";
        sep1.setAttribute("aria-hidden", "true");
        sep1.textContent = "\xB7";
        meta.appendChild(sep1);
        const dateSpan = document.createElement("span");
        dateSpan.className = "rn-entry-date";
        dateSpan.textContent = entry.date;
        meta.appendChild(dateSpan);
        const sep2 = document.createElement("span");
        sep2.className = "rn-entry-sep";
        sep2.setAttribute("aria-hidden", "true");
        sep2.textContent = "\xB7";
        meta.appendChild(sep2);
        const tierSpan = document.createElement("span");
        tierSpan.className = entry.tier === "patch" ? "rn-entry-tier" : "rn-entry-tier is-feature";
        tierSpan.textContent = entry.tier === "major" ? "Major Release" : entry.tier === "feature" ? "Feature Update" : "Patch Fix";
        meta.appendChild(tierSpan);
        if (idx === 0) {
          const sep3 = document.createElement("span");
          sep3.className = "rn-entry-sep";
          sep3.setAttribute("aria-hidden", "true");
          sep3.textContent = "\xB7";
          meta.appendChild(sep3);
          const currSpan = document.createElement("span");
          currSpan.className = "rn-entry-current";
          currSpan.textContent = "Current";
          meta.appendChild(currSpan);
        }
        article.appendChild(meta);
        if (entry.bannerSummary) {
          const summaryP = document.createElement("p");
          summaryP.className = "rn-entry-summary";
          summaryP.textContent = entry.bannerSummary;
          article.appendChild(summaryP);
        }
        if (Array.isArray(entry.highlights) && entry.highlights.length > 0) {
          const ul = document.createElement("ul");
          ul.className = "rn-highlights";
          entry.highlights.forEach((hl) => {
            const li = document.createElement("li");
            if (hl.title) {
              const strong = document.createElement("strong");
              strong.textContent = `${hl.title}: `;
              li.appendChild(strong);
            }
            li.appendChild(document.createTextNode(hl.detail || ""));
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
      if (releaseNotesCloseBtnEl && typeof releaseNotesCloseBtnEl.focus === "function") {
        releaseNotesCloseBtnEl.focus();
      }
    }
    function closeReleaseNotesModal() {
      if (!releaseNotesModalEl || releaseNotesModalEl.hidden) return;
      releaseNotesModalEl.hidden = true;
      if (versionEl && typeof versionEl.focus === "function") {
        versionEl.focus();
      }
    }
    function handlePendingOptionsAction(pendingAction) {
      if (!pendingAction || typeof pendingAction !== "object") return;
      const requestedAt = Number(pendingAction.requestedAt) || 0;
      if (pendingAction.action !== "release-notes") return;
      if (Date.now() - requestedAt > 15e3) return;
      chrome.storage.local.remove("pendingOptionsAction").catch(() => {
      });
      openReleaseNotesModal();
    }
    if (versionEl) {
      versionEl.addEventListener("click", openReleaseNotesModal);
    }
    if (releaseNotesCloseBtnEl) {
      releaseNotesCloseBtnEl.addEventListener("click", closeReleaseNotesModal);
    }
    if (releaseNotesDoneBtnEl) {
      releaseNotesDoneBtnEl.addEventListener("click", closeReleaseNotesModal);
    }
    if (releaseNotesModalEl) {
      releaseNotesModalEl.addEventListener("click", (e) => {
        if (e.target === releaseNotesModalEl) {
          closeReleaseNotesModal();
        }
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && releaseNotesModalEl && !releaseNotesModalEl.hidden) {
        closeReleaseNotesModal();
      }
    });
    handlePendingOptionsAction(stored.pendingOptionsAction);
    function renderCollapsedSummaries() {
      if (summary01El) {
        const theaterMode = isValidDefaultTheaterMode(settings.defaultTheaterMode) ? settings.defaultTheaterMode : "off";
        const enabledCount = [
          Boolean(settings.stopAfterVideoEnds),
          settings.convertShortsToWatch !== false,
          settings.disableVideoPreviews !== false,
          Boolean(settings.perChannelSpeedEnabled),
          settings.showInPageControlBar !== false,
          settings.showWatchLaterRemoveAction !== false,
          Boolean(settings.showEndBannerOnEndCards)
        ].filter(Boolean).length;
        const stopTxt = settings.stopAfterVideoEnds ? "On" : "Off";
        const barTxt = settings.showInPageControlBar !== false ? "Shown" : "Hidden";
        const theaterTxt = theaterMode === "always" ? " \xB7 Theater: Always" : theaterMode === "shorts" ? " \xB7 Theater: Shorts Only" : "";
        summary01El.textContent = `${enabledCount}/7 features active \xB7 Stop after end: ${stopTxt} \xB7 Control bar: ${barTxt}${theaterTxt}`;
      }
      if (summary02El) {
        const totalStr = formatCompactSavedTime(totalTimeSavedSec);
        const todayStr = formatCompactSavedTime(getTodaySavedSec());
        const pMode = settings.popupTimeSavedDisplay || "daily";
        const bMode = settings.barTimeSavedDisplay || "daily";
        const pLabel = pMode === "total" ? "Total" : pMode === "daily" ? "Daily" : "Off";
        const bLabel = bMode === "total" ? "Total" : bMode === "daily" ? "Daily" : "Off";
        summary02El.innerHTML = `<span class="text-emerald">${totalStr}</span> total \xB7 <span class="text-emerald">${todayStr}</span> today \xB7 Popup: ${pLabel} \xB7 Bar: ${bLabel}`;
      }
      if (summary03El) {
        const defSpd = Math.min(4, Math.max(0.25, Number(settings.defaultSpeed) || 1));
        const presetsLine = presets.map((p) => `${p.id === "podcast" ? "Podcast" : p.id === "educational" ? "Educational" : p.id === "music" ? "Music" : p.label} ${formatSpeed(p.speed)}\xD7`).join(" \xB7 ");
        summary03El.textContent = `${presetsLine} \xB7 Unlisted Default ${formatSpeed(defSpd)}\xD7`;
      }
      if (summary04El) {
        if (rules.length === 0) {
          summary04El.innerHTML = '<span style="font-weight:500;">Recently added:</span> No rules saved yet \u2014 add a channel or import JSON';
        } else {
          const recentSorted = rules.map((r, index) => ({ r, index, ts: r.updatedAt ? new Date(r.updatedAt).getTime() : 0 })).sort((a, b) => b.ts !== a.ts ? b.ts - a.ts : a.index - b.index).map((item) => item.r);
          const preview = recentSorted.slice(0, 3).map((r) => {
            const safeName = String(r.channelName || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            return `${safeName} <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">(${formatSpeed(resolveSpeed(r))}\xD7)</span>`;
          }).join(", ");
          const extra = recentSorted.length > 3 ? ` <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">+${recentSorted.length - 3} more</span>` : "";
          summary04El.innerHTML = `<span style="font-weight:500;">Recently added:</span> ${preview}${extra}`;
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
        defaultSpeedInputEl.value = formatSpeed(Math.min(4, Math.max(0.25, Number(settings.defaultSpeed) || 1)));
      }
      if (theaterModeControlsEl) {
        const theaterMode = isValidDefaultTheaterMode(settings.defaultTheaterMode) ? settings.defaultTheaterMode : "off";
        theaterModeControlsEl.querySelectorAll("button[data-theater-mode]").forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-theater-mode") === theaterMode);
        });
      }
      renderCollapsedSummaries();
    }
    const SETTING_STATUS_LABELS = {
      stopAfterVideoEnds: "Stop Playback After Video Ends",
      convertShortsToWatch: "Convert Shorts to Standard Player",
      defaultTheaterMode: "Default Theater Mode",
      disableVideoPreviews: "Disable Video Previews",
      perChannelSpeedEnabled: "Per-Channel Playback Speed",
      showInPageControlBar: "Show Speed Bar Below Video",
      showWatchLaterRemoveAction: 'Show "Remove from Watch Later" on Video End',
      showEndBannerOnEndCards: "Show End-of-Video Banner Early on End Cards",
      popupTimeSavedDisplay: "Toolbar Popup Readout",
      barTimeSavedDisplay: "Below-Video Bar Readout",
      defaultSpeed: "Unlisted Channel Default"
    };
    async function updateSetting(key, val) {
      settings[key] = val;
      settings.settingsSchemaVersion = 10;
      await chrome.storage.local.set({ settings });
      renderToggles();
      renderTimeSavedAnalytics();
      const displayVal = key === "defaultTheaterMode" ? val === "always" ? "Always" : val === "shorts" ? "Converted Shorts Only" : "Off" : key === "defaultSpeed" ? `${formatSpeed(val)}\xD7` : key === "popupTimeSavedDisplay" || key === "barTimeSavedDisplay" ? val === "total" ? "Total" : val === "daily" ? "Daily" : "Off" : typeof val === "boolean" ? val ? "Enabled" : "Disabled" : val;
      showStatus(`Updated ${SETTING_STATUS_LABELS[key] || key}: ${displayVal}`);
    }
    if (toggleStopEl) toggleStopEl.addEventListener("change", () => updateSetting("stopAfterVideoEnds", toggleStopEl.checked));
    if (togglePreviewsEl) togglePreviewsEl.addEventListener("change", () => updateSetting("disableVideoPreviews", togglePreviewsEl.checked));
    if (toggleShortsEl) toggleShortsEl.addEventListener("change", () => updateSetting("convertShortsToWatch", toggleShortsEl.checked));
    if (toggleSpeedEl) toggleSpeedEl.addEventListener("change", () => updateSetting("perChannelSpeedEnabled", toggleSpeedEl.checked));
    if (toggleBarEl) toggleBarEl.addEventListener("change", () => updateSetting("showInPageControlBar", toggleBarEl.checked));
    if (toggleWatchLaterEl) toggleWatchLaterEl.addEventListener("change", () => updateSetting("showWatchLaterRemoveAction", toggleWatchLaterEl.checked));
    if (toggleEndCardsEl) toggleEndCardsEl.addEventListener("change", () => updateSetting("showEndBannerOnEndCards", toggleEndCardsEl.checked));
    if (defaultSpeedInputEl) {
      defaultSpeedInputEl.addEventListener("change", () => {
        const parsed = Number(defaultSpeedInputEl.value);
        const clean = Math.round(Math.min(4, Math.max(0.25, Number.isFinite(parsed) && defaultSpeedInputEl.value.trim() !== "" ? parsed : 1)) * 100) / 100;
        defaultSpeedInputEl.value = formatSpeed(clean);
        updateSetting("defaultSpeed", clean);
      });
      defaultSpeedInputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          defaultSpeedInputEl.blur();
        }
      });
    }
    if (theaterModeControlsEl) {
      theaterModeControlsEl.querySelectorAll("button[data-theater-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-theater-mode");
          if (isValidDefaultTheaterMode(mode)) updateSetting("defaultTheaterMode", mode);
        });
      });
    }
    if (popupModeControlsEl) {
      popupModeControlsEl.querySelectorAll("button[data-popup-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-popup-mode");
          if (isValidDisplayMode(mode)) updateSetting("popupTimeSavedDisplay", mode);
        });
      });
    }
    if (barModeControlsEl) {
      barModeControlsEl.querySelectorAll("button[data-bar-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-bar-mode");
          if (isValidDisplayMode(mode)) updateSetting("barTimeSavedDisplay", mode);
        });
      });
    }
    function setBarFooterHighlight(idx) {
      activeBarHoverIndex = idx;
      if (!chartBodyEl) return;
      chartBodyEl.querySelectorAll(".bar-col[data-bar-index]").forEach((colEl) => {
        const cIdx = Number(colEl.getAttribute("data-bar-index"));
        colEl.classList.toggle("is-hovered", idx !== null && cIdx === idx);
      });
      if (!chartFooterEl) return;
      const inspectEl = chartFooterEl.querySelector("#chart-footer-inspect");
      if (!inspectEl) return;
      if (idx !== null && currentBarMetaList[idx]) {
        inspectEl.className = "chart-footer-inspect";
        inspectEl.textContent = currentBarMetaList[idx].footerText;
      } else {
        inspectEl.className = "chart-footer-muted";
        inspectEl.textContent = currentBarDefaultFooterHtml;
      }
    }
    function bindBarHoverHandlers(defaultFooterText) {
      currentBarDefaultFooterHtml = defaultFooterText;
      activeBarHoverIndex = null;
      if (!chartBodyEl) return;
      chartBodyEl.querySelectorAll(".bar-col[data-bar-index]").forEach((colEl) => {
        const idx = Number(colEl.getAttribute("data-bar-index"));
        colEl.addEventListener("mouseenter", () => setBarFooterHighlight(idx));
        colEl.addEventListener("focus", () => setBarFooterHighlight(idx));
        colEl.addEventListener("mouseleave", () => setBarFooterHighlight(null));
        colEl.addEventListener("blur", () => setBarFooterHighlight(null));
        colEl.addEventListener("click", () => {
          const item = currentBarMetaList[idx];
          if (item && typeof item.onClick === "function") item.onClick();
        });
      });
    }
    if (chartStageEl) {
      chartStageEl.addEventListener("mouseleave", () => {
        if (chartView !== "consistency") {
          setBarFooterHighlight(null);
        } else {
          hoveredHeatDateKey = null;
          const inspectEl = chartFooterEl ? chartFooterEl.querySelector("#chart-footer-inspect") : null;
          if (inspectEl) {
            inspectEl.className = "chart-footer-muted";
            inspectEl.textContent = "Hover any day square for date total \xB7 Click a bar in Trend or 4-Week History to drill down";
          }
          chartStageEl.querySelectorAll(".rhythm-row.is-hovered").forEach((r) => r.classList.remove("is-hovered"));
        }
      });
    }
    function renderChartStage() {
      if (!chartBodyEl || !chartFooterEl || !chartControlsRightEl || !chartSubRowEl || !chartBreadcrumbEl) return;
      const now = /* @__PURE__ */ new Date();
      const todaySec = getTodaySavedSec(now);
      const attributedTotalSec = sumSavedTimeMap(savedTimeByDay);
      const unattributedPriorSec = Math.max(0, totalTimeSavedSec - attributedTotalSec);
      if (selectChartViewEl && selectChartViewEl.value !== chartView) {
        selectChartViewEl.value = chartView;
      }
      if (chartEmptyNoticeEl) {
        if (attributedTotalSec === 0) {
          chartEmptyNoticeEl.style.display = "block";
          chartEmptyNoticeEl.textContent = unattributedPriorSec > 0 ? `Daily breakdown starts collecting from today (${formatCompactSavedTime(unattributedPriorSec)} was recorded prior to v1.7.1 without per-day buckets, so earlier days appear blank instead of guessing past dates).` : "No daily playback acceleration recorded yet. Speed up any YouTube video (>1.0\xD7) and your daily, weekly, and monthly bars will populate automatically.";
        } else {
          chartEmptyNoticeEl.style.display = "none";
        }
      }
      let crumbsHtml = "";
      if (chartView === "four_week" && drillMonthLabel) {
        crumbsHtml = `
        <button type="button" class="crumb-btn" data-crumb="trend">Monthly Trend</button>
        <span>\u203A</span>
        <span class="crumb-current">${drillMonthLabel}</span>
      `;
      } else if (chartView === "weekly" && drillWeekLabel) {
        crumbsHtml = drillMonthLabel ? `
          <button type="button" class="crumb-btn" data-crumb="trend">Monthly Trend</button>
          <span>\u203A</span>
          <button type="button" class="crumb-btn" data-crumb="four_week">${drillMonthLabel}</button>
          <span>\u203A</span>
          <span class="crumb-current">${drillWeekLabel}</span>
        ` : `
          <button type="button" class="crumb-btn" data-crumb="four_week">4-Week History</button>
          <span>\u203A</span>
          <span class="crumb-current">${drillWeekLabel}</span>
        `;
      }
      chartBreadcrumbEl.innerHTML = crumbsHtml;
      chartBreadcrumbEl.querySelectorAll("button[data-crumb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const dest = btn.getAttribute("data-crumb");
          if (dest === "trend") {
            chartView = "monthly_trend";
            drillMonthLabel = null;
            drillWeekLabel = null;
          } else if (dest === "four_week") {
            chartView = "four_week";
            drillWeekLabel = null;
          }
          renderChartStage();
        });
      });
      if (chartView === "weekly") {
        const summary = getWeekDailySeries(weekOffset, now);
        const maxSec = Math.max(1, ...summary.points.map((p) => p.seconds));
        chartControlsRightEl.innerHTML = `
        <span class="chart-hint-inline">${summary.rangeLabel}</span>
        <div class="nav-capsule">
          <button type="button" class="nav-step-btn" id="btn-prev-week" title="Previous week">&lt;</button>
          <button type="button" class="nav-period-btn" id="btn-curr-week" ${weekOffset === 0 ? "disabled" : ""}>${weekOffset === 0 ? "This Week" : "Current"}</button>
          <button type="button" class="nav-step-btn" id="btn-next-week" ${weekOffset >= 0 ? "disabled" : ""} title="Next week">&gt;</button>
        </div>
      `;
        chartSubRowEl.innerHTML = `<span>7 daily bars \xB7 Mon\u2013Sun</span><span>${summary.activeDays}/7 active days</span>`;
        currentBarMetaList = summary.points.map((pt) => ({
          footerText: pt.isFuture ? `${pt.fullDateLabel} \u2014 Upcoming` : `${pt.fullDateLabel} \u2014 ${formatFullSavedTime(pt.seconds)} saved${pt.isToday ? " \xB7 Today" : ""}`,
          onClick: null
        }));
        chartBodyEl.innerHTML = `
        <div class="bar-plot" style="grid-template-columns: repeat(7, minmax(0, 1fr));">
          ${summary.points.map((pt, idx) => {
          const pct = pt.seconds > 0 ? Math.max(8, Math.round(pt.seconds / maxSec * 100)) : 4;
          const fillColor = pt.isToday ? "rgba(52, 211, 153, 0.92)" : pt.seconds > 0 ? "rgba(52, 211, 153, 0.72)" : pt.isFuture ? "rgba(30, 41, 59, 0.45)" : "rgba(51, 65, 85, 0.65)";
          return `
              <button type="button" class="bar-col is-non-interactive ${pt.isToday ? "is-current-emerald" : ""}" data-bar-index="${idx}" aria-label="${pt.fullDateLabel}: ${formatCompactSavedTime(pt.seconds)}">
                <span class="bar-top-val">${pt.seconds > 0 ? formatCompactSavedTime(pt.seconds) : "\u2014"}</span>
                <span class="bar-track"><span class="bar-fill" style="height:${pct}%;background:${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">${pt.dayShort}</span>
                  <span class="bar-axis-sub">${pt.dateLabel}</span>
                </span>
              </button>
            `;
        }).join("")}
        </div>
      `;
        chartFooterEl.innerHTML = `
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover any bar for exact day breakdown</span>
        <span class="chart-footer-stats">Week total: <strong>${formatFullSavedTime(summary.totalSec)}</strong> \xB7 Daily avg: <strong>${formatCompactSavedTime(summary.dailyAvgSec)}</strong></span>
      `;
        bindBarHoverHandlers("Hover any bar for exact day breakdown");
        const prevBtn = document.getElementById("btn-prev-week");
        const currBtn = document.getElementById("btn-curr-week");
        const nextBtn = document.getElementById("btn-next-week");
        if (prevBtn) prevBtn.addEventListener("click", () => {
          weekOffset -= 1;
          drillWeekLabel = null;
          renderChartStage();
        });
        if (currBtn) currBtn.addEventListener("click", () => {
          weekOffset = 0;
          drillMonthLabel = null;
          drillWeekLabel = null;
          renderChartStage();
        });
        if (nextBtn) nextBtn.addEventListener("click", () => {
          if (weekOffset < 0) {
            weekOffset += 1;
            drillWeekLabel = null;
            renderChartStage();
          }
        });
      } else if (chartView === "four_week") {
        const summary = getAlignedFourWeekSeries(endWeekOffset, now);
        const maxSec = Math.max(1, ...summary.points.map((p) => p.seconds));
        chartControlsRightEl.innerHTML = `
        <span class="chart-hint-inline">${summary.monthLabel}</span>
        <div class="nav-capsule">
          <button type="button" class="nav-step-btn" id="btn-prev-4wk" title="Previous 4 weeks">&lt;</button>
          <button type="button" class="nav-period-btn" id="btn-curr-4wk" ${endWeekOffset === 0 ? "disabled" : ""}>${endWeekOffset === 0 ? "Last 4 Wks" : "Latest 4 Wks"}</button>
          <button type="button" class="nav-step-btn" id="btn-next-4wk" ${endWeekOffset >= 0 ? "disabled" : ""} title="Next 4 weeks">&gt;</button>
        </div>
      `;
        chartSubRowEl.innerHTML = `<span>4 consecutive Mon\u2013Sun calendar weeks \xB7 Click any bar to inspect its 7 days</span><span>${summary.activeDays} active days</span>`;
        currentBarMetaList = summary.points.map((wk) => ({
          footerText: `${wk.label} (${wk.rangeLabel}) \u2014 ${formatFullSavedTime(wk.seconds)} across ${wk.activeDays} ${wk.activeDays === 1 ? "day" : "days"} \xB7 Click to inspect days`,
          onClick: () => {
            weekOffset = typeof wk.weekOffsetFromCurrent === "number" ? wk.weekOffsetFromCurrent : 0;
            drillWeekLabel = `${wk.label} (${wk.rangeLabel})`;
            chartView = "weekly";
            renderChartStage();
          }
        }));
        chartBodyEl.innerHTML = `
        <div class="bar-plot" style="grid-template-columns: repeat(4, minmax(0, 1fr));">
          ${summary.points.map((wk, idx) => {
          const pct = wk.seconds > 0 ? Math.max(10, Math.round(wk.seconds / maxSec * 100)) : 5;
          const fillColor = wk.isCurrentWeek ? "rgba(56, 189, 248, 0.92)" : wk.seconds > 0 ? "rgba(56, 189, 248, 0.72)" : "rgba(51, 65, 85, 0.65)";
          return `
              <button type="button" class="bar-col ${wk.isCurrentWeek ? "is-current-sky" : ""}" data-bar-index="${idx}" aria-label="${wk.label} (${wk.rangeLabel}): ${formatCompactSavedTime(wk.seconds)}">
                <span class="bar-top-val">${wk.seconds > 0 ? formatCompactSavedTime(wk.seconds) : "\u2014"}</span>
                <span class="bar-track"><span class="bar-fill" style="height:${pct}%;background:${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">${wk.label}</span>
                  <span class="bar-axis-sub">${wk.rangeLabel}</span>
                </span>
              </button>
            `;
        }).join("")}
        </div>
      `;
        chartFooterEl.innerHTML = `
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover or click any week bar to drill down into daily bars</span>
        <span class="chart-footer-stats">4-week total: <strong>${formatFullSavedTime(summary.totalSec)}</strong> \xB7 Avg: <strong>${formatCompactSavedTime(summary.weeklyAvgSec)}/wk</strong></span>
      `;
        bindBarHoverHandlers("Hover or click any week bar to drill down into daily bars");
        const prev4Btn = document.getElementById("btn-prev-4wk");
        const curr4Btn = document.getElementById("btn-curr-4wk");
        const next4Btn = document.getElementById("btn-next-4wk");
        if (prev4Btn) prev4Btn.addEventListener("click", () => {
          endWeekOffset -= 4;
          drillMonthLabel = null;
          renderChartStage();
        });
        if (curr4Btn) curr4Btn.addEventListener("click", () => {
          endWeekOffset = 0;
          drillMonthLabel = null;
          renderChartStage();
        });
        if (next4Btn) next4Btn.addEventListener("click", () => {
          if (endWeekOffset < 0) {
            endWeekOffset = Math.min(0, endWeekOffset + 4);
            drillMonthLabel = null;
            renderChartStage();
          }
        });
      } else if (chartView === "monthly_trend") {
        const series = getMultiMonthSeries(trendMonths, now);
        const maxSec = Math.max(1, ...series.map((m) => m.seconds));
        const totalWindowSec = series.reduce((acc, m) => acc + m.seconds, 0);
        chartControlsRightEl.innerHTML = `
        <span class="chart-hint-inline">Click any month bar to drill down</span>
        <div class="segmented-control">
          <button type="button" class="seg-btn ${trendMonths === 6 ? "active" : ""}" id="btn-trend-6m">6M</button>
          <button type="button" class="seg-btn ${trendMonths === 12 ? "active" : ""}" id="btn-trend-12m">12M</button>
        </div>
      `;
        chartSubRowEl.innerHTML = `<span>Last ${trendMonths} calendar months</span><span>${formatFullSavedTime(totalWindowSec)} window total</span>`;
        currentBarMetaList = series.map((m) => {
          const deltaText = m.deltaPercent !== null ? ` (${m.deltaPercent >= 0 ? "+" : ""}${m.deltaPercent}% vs prev mo)` : "";
          return {
            footerText: `${m.fullLabel} \u2014 ${formatFullSavedTime(m.seconds)} across ${m.activeDays} days${deltaText} \xB7 Click for 4-week view`,
            onClick: () => {
              endWeekOffset = getEndWeekOffsetForMonth(m.monthKey, now);
              drillMonthLabel = m.fullLabel;
              drillWeekLabel = null;
              chartView = "four_week";
              renderChartStage();
            }
          };
        });
        chartBodyEl.innerHTML = `
        <div class="bar-plot" style="grid-template-columns: repeat(${series.length}, minmax(0, 1fr));">
          ${series.map((m, idx) => {
          const pct = m.seconds > 0 ? Math.max(8, Math.round(m.seconds / maxSec * 100)) : 4;
          const isCurr = idx === series.length - 1;
          const fillColor = isCurr ? "rgba(251, 191, 36, 0.92)" : m.seconds > 0 ? "rgba(251, 191, 36, 0.62)" : "rgba(51, 65, 85, 0.65)";
          return `
              <button type="button" class="bar-col ${isCurr ? "is-current-amber" : ""}" data-bar-index="${idx}" aria-label="${m.fullLabel}: ${formatCompactSavedTime(m.seconds)}">
                <span class="bar-top-val">${m.seconds > 0 ? formatCompactSavedTime(m.seconds) : "\u2014"}</span>
                <span class="bar-track"><span class="bar-fill" style="height:${pct}%;background:${fillColor};"></span></span>
                <span class="bar-axis">
                  <span class="bar-axis-main">${m.shortLabel}</span>
                </span>
              </button>
            `;
        }).join("")}
        </div>
      `;
        chartFooterEl.innerHTML = `
        <span id="chart-footer-inspect" class="chart-footer-muted">Click any month bar to open its 4-week breakdown</span>
        <span class="chart-footer-stats">${trendMonths}-month total: <strong>${formatFullSavedTime(totalWindowSec)}</strong></span>
      `;
        bindBarHoverHandlers("Click any month bar to open its 4-week breakdown");
        const btn6 = document.getElementById("btn-trend-6m");
        const btn12 = document.getElementById("btn-trend-12m");
        if (btn6) btn6.addEventListener("click", () => {
          trendMonths = 6;
          renderChartStage();
        });
        if (btn12) btn12.addEventListener("click", () => {
          trendMonths = 12;
          renderChartStage();
        });
      } else {
        const heatmap = getActivityHeatmapGrid(12, now);
        const rhythm = getDayOfWeekRhythm(90, now);
        const maxRhythmAvg = Math.max(1, ...rhythm.map((d) => d.avgSec));
        const peakRhythmDay = rhythm.reduce((best, cur) => cur.avgSec > best.avgSec ? cur : best, rhythm[0]);
        chartControlsRightEl.innerHTML = `
        <span class="legend-scale">
          <span>Less</span>
          <span class="legend-box" style="background:#111827;"></span>
          <span class="legend-box" style="background:rgba(6,78,59,0.8);"></span>
          <span class="legend-box" style="background:rgba(4,120,87,0.85);"></span>
          <span class="legend-box" style="background:rgba(16,185,129,0.88);"></span>
          <span class="legend-box" style="background:#34d399;"></span>
          <span>More</span>
        </span>
      `;
        chartSubRowEl.innerHTML = `
        <span>12-week daily heatmap (Mon\u2013Sun rows) + 90-day weekday averages</span>
        <span>Current streak: ${heatmap.currentStreakDays}d \xB7 Longest: ${heatmap.longestStreakDays}d</span>
      `;
        heatmapMetaMap = {};
        for (let w = 0; w < heatmap.weeks.length; w++) {
          for (let r = 0; r < 7; r++) {
            const cell = heatmap.weeks[w][r];
            heatmapMetaMap[cell.dateKey] = cell;
          }
        }
        const monthRowHtml = `
        <div class="heatmap-months">
          <span></span>
          ${heatmap.weekMonthLabels.map((lbl) => `<span>${lbl}</span>`).join("")}
        </div>
      `;
        const rowIndices = [0, 1, 2, 3, 4, 5, 6];
        const heatRowsHtml = rowIndices.map((r) => `
        <div class="heatmap-row">
          <span class="heatmap-day-label">${r % 2 === 0 ? WEEKDAY_MON_FIRST[r] : ""}</span>
          ${heatmap.weeks.map((weekCol) => {
          const c = weekCol[r];
          const classes = [
            "heat-cell",
            c.isFuture ? "is-future" : `lvl-${c.level}`,
            c.isToday ? "is-today" : ""
          ].filter(Boolean).join(" ");
          return `<button type="button" class="${classes}" data-heat-key="${c.dateKey}" aria-label="${c.label}: ${formatCompactSavedTime(c.seconds)}"></button>`;
        }).join("")}
        </div>
      `).join("");
        const rhythmHtml = rhythm.map((d) => {
          const pct = d.avgSec > 0 ? Math.max(4, Math.round(d.avgSec / maxRhythmAvg * 100)) : 0;
          const isTop = d.dayIndex === peakRhythmDay.dayIndex && d.avgSec > 0;
          return `
          <div class="rhythm-row" data-rhythm-day="${d.dayIndex}">
            <span class="rhythm-day">${d.label}</span>
            <div class="rhythm-bar-bg"><div class="rhythm-bar-fill ${isTop ? "is-top" : ""}" style="width:${pct}%;"></div></div>
            <span class="rhythm-val">${formatCompactSavedTime(d.avgSec)} / day</span>
          </div>
        `;
        }).join("");
        chartBodyEl.innerHTML = `
        <div class="consistency-grid">
          <div class="heatmap-wrap">
            <div class="heatmap-inner">
              ${monthRowHtml}
              ${heatRowsHtml}
            </div>
          </div>
          <div class="rhythm-panel">
            <div class="rhythm-heading">
              <span>90-Day Weekday Averages</span>
              <span>Peak: <strong style="color:#34d399;">${peakRhythmDay.avgSec > 0 ? peakRhythmDay.label : "\u2014"}</strong></span>
            </div>
            ${rhythmHtml}
          </div>
        </div>
      `;
        chartFooterEl.innerHTML = `
        <span id="chart-footer-inspect" class="chart-footer-muted">Hover any day square for date total \xB7 Hover weekday rows to compare</span>
        <span class="chart-footer-stats">${heatmap.bestDay ? `Best day: <strong>${heatmap.bestDay.label}</strong> (${formatCompactSavedTime(heatmap.bestDay.seconds)})` : "No active days yet"}</span>
      `;
        const inspectEl = chartFooterEl.querySelector("#chart-footer-inspect");
        chartBodyEl.querySelectorAll("button[data-heat-key]").forEach((btn) => {
          btn.addEventListener("mouseenter", () => {
            const k = btn.getAttribute("data-heat-key");
            const cell = heatmapMetaMap[k];
            if (!cell || !inspectEl) return;
            hoveredHeatDateKey = k;
            const d = parseLocalDateKey(k);
            const dow = getMondayBasedDayIndex(d);
            chartBodyEl.querySelectorAll(".rhythm-row").forEach((rEl) => {
              rEl.classList.toggle("is-hovered", Number(rEl.getAttribute("data-rhythm-day")) === dow);
            });
            inspectEl.className = "chart-footer-inspect";
            inspectEl.textContent = cell.isFuture ? `${cell.label} \u2014 Upcoming` : `${cell.label} \u2014 ${formatFullSavedTime(cell.seconds)} saved${cell.isToday ? " \xB7 Today" : ""}`;
          });
          btn.addEventListener("mouseleave", () => {
            hoveredHeatDateKey = null;
            chartBodyEl.querySelectorAll(".rhythm-row.is-hovered").forEach((rEl) => rEl.classList.remove("is-hovered"));
            if (inspectEl) {
              inspectEl.className = "chart-footer-muted";
              inspectEl.textContent = "Hover any day square for date total \xB7 Hover weekday rows to compare";
            }
          });
        });
      }
    }
    function renderTimeSavedAnalytics() {
      const now = /* @__PURE__ */ new Date();
      const popupMode = settings.popupTimeSavedDisplay || "daily";
      const barMode = settings.barTimeSavedDisplay || "daily";
      const todaySec = getTodaySavedSec(now);
      const attributedTotalSec = sumSavedTimeMap(savedTimeByDay);
      const unattributedPriorSec = Math.max(0, totalTimeSavedSec - attributedTotalSec);
      if (popupModeControlsEl) {
        popupModeControlsEl.querySelectorAll("button[data-popup-mode]").forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-popup-mode") === popupMode);
        });
      }
      if (barModeControlsEl) {
        barModeControlsEl.querySelectorAll("button[data-bar-mode]").forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-bar-mode") === barMode);
        });
      }
      if (previewPopupEl) {
        previewPopupEl.classList.toggle("is-off", popupMode === "off");
        previewPopupEl.textContent = popupMode === "off" ? "Hidden" : popupMode === "total" ? `Saved ${formatCompactSavedTime(totalTimeSavedSec)}` : `Saved ${formatCompactSavedTime(todaySec)} today`;
      }
      if (previewBarEl) {
        previewBarEl.classList.toggle("is-off", barMode === "off");
        previewBarEl.textContent = barMode === "off" ? "Hidden" : barMode === "total" ? `Saved ${formatCompactSavedTime(totalTimeSavedSec)}` : `Saved ${formatCompactSavedTime(todaySec)} today`;
      }
      const heatmap = getActivityHeatmapGrid(12, now);
      const currentWeek = getWeekDailySeries(0, now);
      const currentMonth = getCurrentMonthKpiSummary(now);
      const bytes = estimateStorageBytes(savedTimeByDay);
      const kb = Math.max(0.1, bytes / 1024).toFixed(1);
      if (statSavedValueEl) statSavedValueEl.textContent = formatFullSavedTime(totalTimeSavedSec);
      if (statSinceLineEl) statSinceLineEl.textContent = `Since ${getTrackingStartDateFormatted()}`;
      if (statStoreLineEl) statStoreLineEl.textContent = `${heatmap.totalActiveDays} tracked days - ${kb} KB local store`;
      if (statLegacyLineEl) {
        if (unattributedPriorSec > 0) {
          statLegacyLineEl.style.display = "block";
          statLegacyLineEl.textContent = `Includes ${formatCompactSavedTime(unattributedPriorSec)} recorded prior to daily tracking.`;
        } else {
          statLegacyLineEl.style.display = "none";
        }
      }
      if (kpiTodayValEl) kpiTodayValEl.textContent = formatCompactSavedTime(todaySec);
      if (kpiTodaySubEl) {
        const m = now.getMonth();
        const d = now.getDate();
        kpiTodaySubEl.textContent = todaySec > 0 ? `${MONTH_SHORT[m]} ${d} \xB7 Active` : `${MONTH_SHORT[m]} ${d}`;
      }
      if (kpiWeekValEl) kpiWeekValEl.textContent = formatCompactSavedTime(currentWeek.totalSec);
      if (kpiWeekSubEl) kpiWeekSubEl.textContent = `Avg ${formatCompactSavedTime(currentWeek.dailyAvgSec)} / day`;
      if (kpiMonthValEl) kpiMonthValEl.textContent = formatCompactSavedTime(currentMonth.totalSec);
      if (kpiMonthSubEl) kpiMonthSubEl.textContent = `${currentMonth.activeDays} active ${currentMonth.activeDays === 1 ? "day" : "days"}`;
      if (kpiStreakValEl) kpiStreakValEl.textContent = `${heatmap.currentStreakDays}d`;
      if (kpiStreakSubEl) {
        kpiStreakSubEl.textContent = heatmap.bestDay ? `Best: ${formatCompactSavedTime(heatmap.bestDay.seconds)} (${heatmap.bestDay.label})` : "Longest: 0d";
      }
      renderChartStage();
      renderCollapsedSummaries();
    }
    if (selectChartViewEl) {
      selectChartViewEl.addEventListener("change", () => {
        chartView = selectChartViewEl.value;
        drillMonthLabel = null;
        drillWeekLabel = null;
        renderChartStage();
      });
    }
    btnOpenResetEl.addEventListener("click", () => {
      resetConfirmBoxEl.classList.add("visible");
      btnOpenResetEl.style.display = "none";
      inputConfirmForgetEl.value = "";
      btnConfirmForgetEl.disabled = true;
      inputConfirmForgetEl.focus();
    });
    btnCancelForgetEl.addEventListener("click", () => {
      resetConfirmBoxEl.classList.remove("visible");
      btnOpenResetEl.style.display = "";
      inputConfirmForgetEl.value = "";
      btnConfirmForgetEl.disabled = true;
    });
    inputConfirmForgetEl.addEventListener("input", () => {
      btnConfirmForgetEl.disabled = inputConfirmForgetEl.value.trim() !== "Forget Time Saved";
    });
    btnConfirmForgetEl.addEventListener("click", async () => {
      if (inputConfirmForgetEl.value.trim() !== "Forget Time Saved") return;
      totalTimeSavedSec = 0;
      savedTimeByDay = {};
      timeSavedSince = Date.now();
      await chrome.storage.local.set({ totalTimeSavedSec: 0, savedTimeByDay: {}, timeSavedSince });
      if (chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
        chrome.runtime.sendMessage({ type: "CADENCE_RESET_TIME_SAVED", timeSavedSince }, () => {
        });
      }
      renderTimeSavedAnalytics();
      resetConfirmBoxEl.classList.remove("visible");
      btnOpenResetEl.style.display = "";
      inputConfirmForgetEl.value = "";
      btnConfirmForgetEl.disabled = true;
      showStatus(`Lifetime and daily saved-time counters reset to 0s (since ${getTrackingStartDateFormatted()}).`);
    });
    function syncPresetSelectLabels() {
      if (!presetSelectEl) return;
      const musicSpd = (presets.find((p) => p.id === "music") || { speed: 1 }).speed;
      const eduSpd = (presets.find((p) => p.id === "educational") || { speed: 1.5 }).speed;
      const podSpd = (presets.find((p) => p.id === "podcast") || { speed: 2 }).speed;
      const opts = presetSelectEl.options;
      if (opts[0]) opts[0].textContent = `Music (${formatSpeed(musicSpd)}\xD7)`;
      if (opts[1]) opts[1].textContent = `Educational (${formatSpeed(eduSpd)}\xD7)`;
      if (opts[2]) opts[2].textContent = `Podcast & Lecture (${formatSpeed(podSpd)}\xD7)`;
    }
    presetSelectEl.addEventListener("change", () => {
      const chosen = presets.find((p) => p.id === presetSelectEl.value);
      if (chosen && speedInputEl) {
        speedInputEl.value = String(chosen.speed);
      }
    });
    function renderPresets() {
      syncPresetSelectLabels();
      if (defaultSpeedInputEl) {
        defaultSpeedInputEl.value = formatSpeed(Math.min(4, Math.max(0.25, Number(settings.defaultSpeed) || 1)));
      }
      presetsEl.innerHTML = presets.map(
        (p) => `
      <div class="toggle-row">
        <div class="toggle-info">
          <h3>${p.label}</h3>
          <p>${p.description}</p>
        </div>
        <div class="speed-input-unit">
          <input type="number" class="speed-num-input" data-preset-input="${p.id}" step="0.05" min="0.25" max="4" value="${formatSpeed(p.speed)}" aria-label="${p.label} speed" />
          <span class="speed-unit-suffix" aria-hidden="true">\xD7</span>
        </div>
      </div>
    `
      ).join("");
      presetsEl.querySelectorAll("input[data-preset-input]").forEach((inputEl) => {
        inputEl.addEventListener("change", async () => {
          const id = inputEl.getAttribute("data-preset-input");
          const parsed = Number(inputEl.value);
          const nextVal = Math.round(
            Math.min(4, Math.max(0.25, Number.isFinite(parsed) && inputEl.value.trim() !== "" ? parsed : 1)) * 100
          ) / 100;
          inputEl.value = formatSpeed(nextVal);
          const target = presets.find((p) => p.id === id);
          presets = presets.map((p) => p.id === id ? { ...p, speed: nextVal } : p);
          await chrome.storage.local.set({ presets });
          syncPresetSelectLabels();
          renderRules();
          renderCollapsedSummaries();
          showStatus(`Updated ${target ? target.label : id} speed to ${formatSpeed(nextVal)}\xD7`);
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            inputEl.blur();
          }
        });
      });
      renderCollapsedSummaries();
    }
    function resolveSpeed(rule) {
      if (rule.presetId === "custom") return rule.customSpeed;
      const found = presets.find((p) => p.id === rule.presetId);
      return found ? found.speed : rule.customSpeed;
    }
    function getFilteredAndSortedRules() {
      let list = [...rules];
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        list = list.filter(
          (r) => r.channelName && r.channelName.toLowerCase().includes(q) || r.handle && r.handle.toLowerCase().includes(q)
        );
      }
      if (filterCategory !== "all") {
        list = list.filter((r) => r.presetId === filterCategory);
      }
      if (sortBy === "name") {
        list.sort((a, b) => a.channelName.localeCompare(b.channelName));
      } else if (sortBy === "speed") {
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
        rulesCountEl.textContent = `${rules.length} ${rules.length === 1 ? "rule" : "rules"}`;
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
          rulesRangeEl.textContent = "Showing 0\u20130 of 0 rules";
        } else {
          rulesRangeEl.textContent = `Showing ${startIdx + 1}\u2013${endIdx} of ${totalCount} ${totalCount === 1 ? "rule" : "rules"}${rules.length !== totalCount ? ` (${rules.length} total)` : ""}`;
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
          music: "Music & Performance",
          educational: "Educational & Explainer",
          podcast: "Podcast & Lecture",
          custom: "Custom Speed"
        };
        rulesEl.innerHTML = visibleRules.map((r) => {
          const safeName = String(r.channelName || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
          const safeHandle = String(r.handle || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const catLabel = presetDisplay[r.presetId] || r.presetId || "Custom Speed";
          return `
        <div class="rule-row">
          <div>
            <strong>${safeName}</strong>
            <span style="font-size:12px;color:#94a3b8;margin-left:6px;">${safeHandle} \xB7 ${catLabel}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="rule-speed-val">${formatSpeed(resolveSpeed(r))}\xD7</span>
            <button type="button" class="row-remove" data-del-id="${r.id}" title="Remove ${safeName} Channel Rule" aria-label="Remove ${safeName} Channel Rule">Remove</button>
          </div>
        </div>
      `;
        }).join("");
        rulesEl.querySelectorAll("button[data-del-id]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-del-id");
            const removedRule = rules.find((r) => r.id === id);
            rules = rules.filter((r) => r.id !== id);
            await chrome.storage.local.set({ rules });
            renderRules();
            if (removedRule) {
              showStatus(`Removed rule for ${removedRule.channelName}`);
            }
          });
        });
      }
      if (pageButtonsEl) {
        if (totalPages <= 1 || pageSize === -1) {
          pageButtonsEl.innerHTML = "";
        } else {
          let btns = "";
          btns += `<button type="button" class="page-btn" id="btn-prev-page" ${currentPage === 1 ? "disabled" : ""}>Prev</button>`;
          for (let p = 1; p <= totalPages; p++) {
            btns += `<button type="button" class="page-btn ${p === currentPage ? "active" : ""}" data-page="${p}">${p}</button>`;
          }
          btns += `<button type="button" class="page-btn" id="btn-next-page" ${currentPage === totalPages ? "disabled" : ""}>Next</button>`;
          pageButtonsEl.innerHTML = btns;
          const prevBtn = pageButtonsEl.querySelector("#btn-prev-page");
          if (prevBtn) {
            prevBtn.addEventListener("click", () => {
              if (currentPage > 1) {
                currentPage--;
                renderRules();
              }
            });
          }
          const nextBtn = pageButtonsEl.querySelector("#btn-next-page");
          if (nextBtn) {
            nextBtn.addEventListener("click", () => {
              if (currentPage < totalPages) {
                currentPage++;
                renderRules();
              }
            });
          }
          pageButtonsEl.querySelectorAll("button[data-page]").forEach((b) => {
            b.addEventListener("click", () => {
              currentPage = Number(b.getAttribute("data-page")) || 1;
              renderRules();
            });
          });
        }
      }
      renderCollapsedSummaries();
    }
    if (searchInputEl) {
      searchInputEl.addEventListener("input", () => {
        searchQuery = searchInputEl.value;
        currentPage = 1;
        renderRules();
      });
    }
    if (categoryPillsEl) {
      categoryPillsEl.querySelectorAll("button[data-category]").forEach((btn) => {
        btn.addEventListener("click", () => {
          categoryPillsEl.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          filterCategory = btn.getAttribute("data-category") || "all";
          currentPage = 1;
          renderRules();
        });
      });
    }
    if (sortSelectEl) {
      sortSelectEl.addEventListener("change", () => {
        sortBy = sortSelectEl.value;
        renderRules();
      });
    }
    if (pageSizeSelectEl) {
      pageSizeSelectEl.addEventListener("change", () => {
        const val = pageSizeSelectEl.value;
        pageSize = val === "all" ? -1 : Number(val) || 10;
        currentPage = 1;
        renderRules();
      });
    }
    function mergeRuleLists(incoming, existing) {
      const merged = [...incoming];
      for (const candidate of existing) {
        const duplicate = merged.some(
          (r) => candidate.channelId && r.channelId && r.channelId === candidate.channelId || candidate.handle && r.handle && r.handle.toLowerCase() === candidate.handle.toLowerCase() || r.channelName.toLowerCase() === candidate.channelName.toLowerCase()
        );
        if (!duplicate) {
          merged.push(candidate);
        }
      }
      return merged;
    }
    exportBtnEl.addEventListener("click", () => {
      const payload = JSON.stringify(
        {
          version: manifestVersion || "1.8.2",
          exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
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
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cadence-backup-v${manifestVersion || "1.8.2"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showStatus(`Exported ${rules.length} channel ${rules.length === 1 ? "rule" : "rules"} to backup JSON`);
    });
    importBtnEl.addEventListener("click", () => {
      importInputEl.click();
    });
    importInputEl.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed.settings === "object") {
          settings = normalizeOptionsSettings(Object.assign({}, settings, parsed.settings));
          renderToggles();
        }
        if (parsed && typeof parsed.savedTimeByDay === "object" && parsed.savedTimeByDay !== null && !Array.isArray(parsed.savedTimeByDay)) {
          savedTimeByDay = sanitizeSavedTimeByDay(parsed.savedTimeByDay);
          const daySum = sumSavedTimeMap(savedTimeByDay);
          const incomingTotal = typeof parsed.totalTimeSavedSec === "number" && parsed.totalTimeSavedSec >= 0 ? Math.floor(parsed.totalTimeSavedSec) : daySum;
          totalTimeSavedSec = Math.max(incomingTotal, daySum);
        } else if (parsed && typeof parsed.totalTimeSavedSec === "number" && parsed.totalTimeSavedSec >= 0) {
          totalTimeSavedSec = Math.floor(parsed.totalTimeSavedSec);
          savedTimeByDay = {};
        }
        if (parsed && typeof parsed.timeSavedSince === "number" && Number.isFinite(parsed.timeSavedSince) && parsed.timeSavedSince > 0) {
          timeSavedSince = Math.floor(parsed.timeSavedSince);
        }
        const rawRules = Array.isArray(parsed) ? parsed : Array.isArray(parsed && parsed.rules) ? parsed.rules : [];
        const sanitizedRules = rawRules.filter((item) => item && typeof item === "object").map((item, idx) => {
          const channelName = String(item.channelName || "Unnamed Channel").trim();
          const validPreset = item.presetId === "music" || item.presetId === "educational" || item.presetId === "podcast" || item.presetId === "custom" ? item.presetId : "custom";
          return {
            id: typeof item.id === "string" && item.id ? item.id : `imported-${Date.now()}-${idx}`,
            channelName,
            handle: normalizeHandle(item.handle, channelName),
            channelId: typeof item.channelId === "string" ? item.channelId : "",
            presetId: validPreset,
            customSpeed: Math.round(Math.min(4, Math.max(0.25, Number(item.customSpeed) || 1)) * 100) / 100,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
          };
        });
        if (Array.isArray(parsed && parsed.presets)) {
          presets = presets.map((existingPreset) => {
            const incomingPreset = parsed.presets.find((p) => p && p.id === existingPreset.id);
            if (!incomingPreset) return existingPreset;
            return {
              ...existingPreset,
              speed: Math.round(Math.min(4, Math.max(0.25, Number(incomingPreset.speed) || existingPreset.speed)) * 100) / 100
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
        showStatus(`Imported backup (${rules.length} total channel rules, ${formatFullSavedTime(totalTimeSavedSec)} time saved)`);
      } catch (_) {
        showStatus("Could not parse JSON file. Please select a valid Cadence JSON backup.");
      } finally {
        importInputEl.value = "";
      }
    });
    resetBtnEl.addEventListener("click", async () => {
      settings = { ...DEFAULT_SETTINGS };
      presets = DEFAULT_PRESETS.map((p) => ({ ...p }));
      await chrome.storage.local.set({ settings, presets });
      renderToggles();
      renderTimeSavedAnalytics();
      renderPresets();
      renderRules();
      showStatus("Restored default settings & category profiles (Channel Rules and Lifetime Saved Count preserved).");
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("input-name");
      const handleInput = document.getElementById("input-handle");
      const presetSelect = document.getElementById("input-preset");
      const speedInput = document.getElementById("input-speed");
      const channelName = nameInput.value.trim();
      if (!channelName) return;
      const handle = normalizeHandle(handleInput.value, channelName);
      const cleanSpeed = Math.round(Math.min(4, Math.max(0.25, Number(speedInput.value) || 1)) * 100) / 100;
      const existingIdx = rules.findIndex(
        (r) => r.handle && r.handle.toLowerCase() === handle.toLowerCase() || r.channelName.toLowerCase() === channelName.toLowerCase()
      );
      const newRule = {
        id: existingIdx >= 0 ? rules[existingIdx].id : "rule-" + Date.now(),
        channelName,
        handle,
        channelId: existingIdx >= 0 ? rules[existingIdx].channelId || "" : "",
        presetId: presetSelect.value,
        customSpeed: cleanSpeed,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
      if (existingIdx >= 0) {
        rules[existingIdx] = newRule;
      } else {
        rules = [newRule, ...rules];
      }
      await chrome.storage.local.set({ rules });
      nameInput.value = "";
      handleInput.value = "";
      renderRules();
      showStatus(`Saved ${channelName} (${formatSpeed(resolveSpeed(newRule))}\xD7)`);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      let shouldRenderSaved = false;
      if (changes.settings && typeof changes.settings.newValue === "object") {
        settings = normalizeOptionsSettings(changes.settings.newValue);
        renderToggles();
        shouldRenderSaved = true;
      }
      if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === "number") {
        totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
        shouldRenderSaved = true;
      }
      if (changes.savedTimeByDay && typeof changes.savedTimeByDay.newValue === "object") {
        savedTimeByDay = sanitizeSavedTimeByDay(changes.savedTimeByDay.newValue);
        shouldRenderSaved = true;
      }
      if (changes.timeSavedSince && typeof changes.timeSavedSince.newValue === "number" && changes.timeSavedSince.newValue > 0) {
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
})();
