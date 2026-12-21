(() => {
  // src/extension/popup/index.ts
  (async () => {
    function formatSpeed(val) {
      return Number(val).toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1");
    }
    function normalizeText(str) {
      return (str || "").trim().toLowerCase();
    }
    function getLocalDateKey(date = /* @__PURE__ */ new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    function formatCompactSavedDuration(rawSec) {
      const safeSec = Math.max(0, Math.round(Number(rawSec) || 0));
      if (safeSec === 0) return "0s";
      if (safeSec < 60) return `${safeSec}s`;
      const totalMins = Math.round(safeSec / 60);
      if (totalMins < 60) return `${totalMins}m`;
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    }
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
    const manifestVersion = chrome.runtime && typeof chrome.runtime.getManifest === "function" ? chrome.runtime.getManifest().version : "";
    const headerVersionEl = document.getElementById("header-version");
    if (headerVersionEl && manifestVersion) {
      headerVersionEl.textContent = `v${manifestVersion}`;
    }
    const stored = await chrome.storage.local.get([
      "settings",
      "rules",
      "presets",
      "totalTimeSavedSec",
      "savedTimeByDay",
      "pendingUpdateNoticeVersion"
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
      defaultTheaterMode: "off",
      watchBarCollapsed: false,
      showSpeedToast: true,
      popupTimeSavedDisplay: "daily",
      barTimeSavedDisplay: "daily",
      defaultSpeed: 1,
      settingsSchemaVersion: 10
    };
    let rules = Array.isArray(stored.rules) ? stored.rules : [];
    let totalTimeSavedSec = Math.max(0, Math.floor(Number(stored.totalTimeSavedSec) || 0));
    let savedTimeByDay = stored.savedTimeByDay && typeof stored.savedTimeByDay === "object" ? stored.savedTimeByDay : {};
    let pendingUpdateNoticeVersion = typeof stored.pendingUpdateNoticeVersion === "string" ? stored.pendingUpdateNoticeVersion.trim() : "";
    const presets = Array.isArray(stored.presets) && stored.presets.length > 0 ? stored.presets : [
      { id: "music", label: "Music & Performance", speed: 1 },
      { id: "educational", label: "Educational & Explainer", speed: 1.5 },
      { id: "podcast", label: "Podcast & Lecture", speed: 2 }
    ];
    const headerNewFlagEl = document.getElementById("header-new-flag");
    const headerNewSepEl = document.getElementById("header-new-sep");
    const popupUpdateCardEl = document.getElementById("popup-update-card");
    const popupUpdateTitleEl = document.getElementById("popup-update-title");
    const popupUpdateListEl = document.getElementById("popup-update-list");
    const popupUpdateCloseBtn = document.getElementById("popup-update-close");
    const popupUpdateDismissBtn = document.getElementById("popup-update-dismiss");
    const popupUpdateOptionsBtn = document.getElementById("popup-update-options");
    const toggleStop = document.getElementById("toggle-stop");
    const togglePreviews = document.getElementById("toggle-previews");
    const toggleShorts = document.getElementById("toggle-shorts");
    const theaterModeControlsEl = document.getElementById("theater-mode-controls");
    const activeChannelBoxEl = document.getElementById("active-channel-box");
    const statusEl = document.getElementById("channel-status");
    const readoutEl = document.getElementById("active-speed-readout");
    const channelNameEl = document.getElementById("channel-name");
    const channelHandleEl = document.getElementById("channel-handle");
    const popupToastEl = document.getElementById("popup-toast");
    const controlsWrapEl = document.getElementById("controls-wrap");
    const presetGridEl = document.getElementById("preset-buttons");
    const stepperValEl = document.getElementById("stepper-value");
    const stepDownBtn = document.getElementById("step-down");
    const stepUpBtn = document.getElementById("step-up");
    const footerRulesCountEl = document.getElementById("footer-rules-count");
    const footerSavedBtnEl = document.getElementById("footer-saved-time");
    let popupToastTimer = null;
    function renderUpdateNoticeUI() {
      const showNotice = Boolean(pendingUpdateNoticeVersion);
      if (headerNewFlagEl) headerNewFlagEl.style.display = showNotice ? "inline" : "none";
      if (headerNewSepEl) headerNewSepEl.style.display = showNotice ? "inline" : "none";
      if (popupUpdateCardEl) popupUpdateCardEl.style.display = showNotice ? "block" : "none";
      if (popupUpdateTitleEl && showNotice) {
        popupUpdateTitleEl.textContent = `What's New in v${pendingUpdateNoticeVersion}`;
      }
      if (popupUpdateListEl) {
        popupUpdateListEl.textContent = "";
        if (showNotice) {
          const releaseEntry = findReleaseNote(pendingUpdateNoticeVersion);
          const items = releaseEntry && Array.isArray(releaseEntry.highlights) && releaseEntry.highlights.length > 0 ? releaseEntry.highlights : [
            {
              title: "Feature Update",
              detail: "Open Cadence Options to inspect new controls and version release notes."
            }
          ];
          items.forEach((item) => {
            const li = document.createElement("li");
            if (item.title) {
              const strong = document.createElement("strong");
              strong.textContent = `${item.title}: `;
              li.appendChild(strong);
            }
            li.appendChild(document.createTextNode(item.detail || ""));
            popupUpdateListEl.appendChild(li);
          });
        }
      }
      if (popupUpdateCloseBtn && showNotice) {
        popupUpdateCloseBtn.setAttribute("aria-label", `Dismiss What's New in v${pendingUpdateNoticeVersion}`);
      }
    }
    async function dismissUpdateNotice() {
      const dismissedVer = pendingUpdateNoticeVersion || manifestVersion;
      pendingUpdateNoticeVersion = "";
      renderUpdateNoticeUI();
      try {
        if (dismissedVer) {
          await chrome.storage.local.set({ dismissedUpdateNoticeVersion: dismissedVer });
        }
        await chrome.storage.local.remove("pendingUpdateNoticeVersion");
      } catch (_) {
      }
    }
    const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    const WARN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    function renderFooterMeta() {
      if (footerRulesCountEl) {
        footerRulesCountEl.textContent = `${rules.length} ${rules.length === 1 ? "rule" : "rules"}`;
      }
      if (!footerSavedBtnEl) return;
      const mode = settings.popupTimeSavedDisplay || "daily";
      if (mode === "off") {
        footerSavedBtnEl.style.display = "none";
        return;
      }
      footerSavedBtnEl.style.display = "inline-block";
      if (mode === "total") {
        footerSavedBtnEl.textContent = `Saved ${formatCompactSavedDuration(totalTimeSavedSec)}`;
        footerSavedBtnEl.title = "Lifetime time saved \u2014 Click to open analytics";
      } else {
        const todaySec = Math.max(0, Math.floor(Number(savedTimeByDay[getLocalDateKey()]) || 0));
        footerSavedBtnEl.textContent = `Saved ${formatCompactSavedDuration(todaySec)} today`;
        footerSavedBtnEl.title = "Daily time saved today \u2014 Click to open analytics";
      }
    }
    function renderTheaterControls() {
      if (!theaterModeControlsEl) return;
      const mode = settings.defaultTheaterMode === "shorts" || settings.defaultTheaterMode === "always" ? settings.defaultTheaterMode : "off";
      theaterModeControlsEl.querySelectorAll("button[data-theater-mode]").forEach((btn) => {
        const val = btn.getAttribute("data-theater-mode");
        const active = val === mode;
        btn.classList.toggle("active-off", active && val === "off");
        btn.classList.toggle("active-accent", active && val !== "off");
      });
    }
    renderUpdateNoticeUI();
    renderFooterMeta();
    renderTheaterControls();
    function showPopupToast(message, tone = "success") {
      if (!popupToastEl) return;
      popupToastEl.classList.toggle("is-warning", tone === "warning");
      const safeMsg = String(message || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      popupToastEl.innerHTML = `${tone === "warning" ? WARN_SVG : CHECK_SVG}<span class="popup-toast-msg">${safeMsg}</span>`;
      popupToastEl.classList.add("visible");
      clearTimeout(popupToastTimer);
      popupToastTimer = setTimeout(() => {
        popupToastEl.classList.remove("visible");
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
      toggleStop.addEventListener("change", async () => {
        await updateSetting({ stopAfterVideoEnds: toggleStop.checked });
        showPopupToast(`Stop Playback After Video Ends: ${toggleStop.checked ? "Enabled" : "Disabled"}`);
      });
    }
    if (togglePreviews) {
      togglePreviews.addEventListener("change", async () => {
        await updateSetting({ disableVideoPreviews: togglePreviews.checked });
        showPopupToast(`Disable Video Previews: ${togglePreviews.checked ? "Enabled" : "Disabled"}`);
      });
    }
    if (toggleShorts) {
      toggleShorts.addEventListener("change", async () => {
        await updateSetting({ convertShortsToWatch: toggleShorts.checked });
        showPopupToast(`Convert Shorts to Standard Player: ${toggleShorts.checked ? "Enabled" : "Disabled"}`);
      });
    }
    if (theaterModeControlsEl) {
      const theaterLabels = { off: "Off", shorts: "Shorts Only", always: "Always" };
      theaterModeControlsEl.querySelectorAll("button[data-theater-mode]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const mode = btn.getAttribute("data-theater-mode");
          if (mode !== "off" && mode !== "shorts" && mode !== "always") return;
          await updateSetting({ defaultTheaterMode: mode });
          renderTheaterControls();
          showPopupToast(`Default Theater Mode: ${theaterLabels[mode]}`);
        });
      });
    }
    if (popupUpdateCloseBtn) {
      popupUpdateCloseBtn.addEventListener("click", () => {
        dismissUpdateNotice();
      });
    }
    if (popupUpdateDismissBtn) {
      popupUpdateDismissBtn.addEventListener("click", () => {
        dismissUpdateNotice();
      });
    }
    if (headerVersionEl) {
      headerVersionEl.addEventListener("click", () => {
        chrome.storage.local.remove("pendingOptionsExpandPanel").catch(() => {
        }).finally(() => {
          chrome.storage.local.set({ pendingOptionsAction: { action: "release-notes", requestedAt: Date.now() } }).catch(() => {
          }).finally(() => {
            chrome.runtime.openOptionsPage();
          });
        });
      });
    }
    if (popupUpdateOptionsBtn) {
      popupUpdateOptionsBtn.addEventListener("click", async () => {
        await dismissUpdateNotice();
        chrome.storage.local.remove(["pendingOptionsExpandPanel", "pendingOptionsAction"]).catch(() => {
        });
        chrome.runtime.openOptionsPage();
      });
    }
    const openOptionsBtn = document.getElementById("open-options");
    if (openOptionsBtn) {
      openOptionsBtn.addEventListener("click", () => {
        chrome.storage.local.remove(["pendingOptionsExpandPanel", "pendingOptionsAction"]).catch(() => {
        });
        chrome.runtime.openOptionsPage();
      });
    }
    if (footerSavedBtnEl) {
      footerSavedBtnEl.addEventListener("click", () => {
        chrome.storage.local.remove("pendingOptionsAction").catch(() => {
        }).finally(() => {
          chrome.storage.local.set({ pendingOptionsExpandPanel: { panel: "02", requestedAt: Date.now() } }).catch(() => {
          }).finally(() => {
            chrome.runtime.openOptionsPage();
          });
        });
      });
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      let shouldRenderFooter = false;
      if (changes.pendingUpdateNoticeVersion) {
        pendingUpdateNoticeVersion = typeof changes.pendingUpdateNoticeVersion.newValue === "string" ? changes.pendingUpdateNoticeVersion.newValue.trim() : "";
        renderUpdateNoticeUI();
      }
      if (changes.settings && typeof changes.settings.newValue === "object") {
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
      if (changes.totalTimeSavedSec && typeof changes.totalTimeSavedSec.newValue === "number") {
        totalTimeSavedSec = Math.max(0, Math.floor(changes.totalTimeSavedSec.newValue));
        shouldRenderFooter = true;
      }
      if (changes.savedTimeByDay && typeof changes.savedTimeByDay === "object") {
        savedTimeByDay = changes.savedTimeByDay.newValue || {};
        shouldRenderFooter = true;
      }
      if (shouldRenderFooter) {
        renderFooterMeta();
      }
    });
    function findRuleForChannel(meta) {
      if (!meta) return null;
      const chId = meta.channelId || "";
      const handle = normalizeText(meta.handle);
      const name = normalizeText(meta.channelName);
      return rules.find((r) => chId && r.channelId && r.channelId === chId) || rules.find((r) => handle && normalizeText(r.handle) === handle) || rules.find((r) => name && normalizeText(r.channelName) === name) || null;
    }
    async function probeTabDirectlyWithScripting(tabId) {
      try {
        await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] }).catch(() => {
        });
        await chrome.scripting.executeScript({ target: { tabId }, files: ["page-bridge.js"], world: "MAIN" }).catch(() => {
        });
        await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).catch(() => {
        });
        const results = await chrome.scripting.executeScript({
          target: { tabId },
          world: "MAIN",
          func: () => {
            const player = document.querySelector("ytd-watch-flexy #movie_player") || document.querySelector("#ytd-player #movie_player") || document.getElementById("movie_player");
            const video = document.querySelector("ytd-watch-flexy video.html5-main-video") || document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video.html5-main-video");
            const urlVideoId = new URLSearchParams(location.search).get("v") || "";
            let videoId = urlVideoId;
            let channelId = "";
            let channelName = "";
            let handle = "";
            let isAd2 = Boolean(
              player && player.classList && (player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting"))
            );
            let isLive2 = false;
            let isAtLiveHead2 = false;
            let isDvrSupported2 = true;
            try {
              if (player && typeof player.getPlayerResponse === "function") {
                const resp = player.getPlayerResponse();
                if (resp && resp.videoDetails && resp.videoDetails.videoId && (!urlVideoId || resp.videoDetails.videoId === urlVideoId)) {
                  videoId = resp.videoDetails.videoId;
                  channelId = resp.videoDetails.channelId || "";
                  channelName = resp.videoDetails.author || "";
                  if (!isAd2 && resp.videoDetails.isLive === true) {
                    isLive2 = true;
                    if (resp.videoDetails.isLiveDvrEnabled === false) {
                      isDvrSupported2 = false;
                    }
                  }
                }
              }
              if (player && typeof player.getVideoData === "function") {
                const vd = player.getVideoData();
                if (vd && vd.video_id && (!urlVideoId || vd.video_id === urlVideoId)) {
                  videoId = vd.video_id;
                  if (!channelName) channelName = vd.author || "";
                  if (!isAd2 && vd.isLive === true) isLive2 = true;
                }
              }
              const hasPlayerLiveClass = Boolean(
                player && player.classList && player.classList.contains("ytp-live")
              );
              if (!hasPlayerLiveClass && video && Number.isFinite(video.duration) && video.duration > 0) {
                isLive2 = false;
              } else if (!isAd2 && hasPlayerLiveClass) {
                const badge = document.querySelector(".ytp-chrome-bottom .ytp-live-badge, .ytp-live-badge");
                const liveTime = document.querySelector(".ytp-time-display.ytp-live");
                if (badge && liveTime && !badge.hasAttribute("hidden") && badge.offsetParent !== null) {
                  isLive2 = true;
                  isAtLiveHead2 = Boolean(
                    badge.classList.contains("ytp-live-badge-is-livehead") || badge.classList.contains("ytp-livehead") || badge.disabled === true || badge.hasAttribute("disabled") || badge.getAttribute("aria-disabled") === "true"
                  );
                }
                if (isLive2 && player && typeof player.getProgressState === "function") {
                  const ps = player.getProgressState();
                  if (ps && ps.allowSeeking === false) {
                    isDvrSupported2 = false;
                  }
                  if (!isAtLiveHead2 && ps && ps.isAtLiveHead === true && !(video && video.paused)) {
                    isAtLiveHead2 = true;
                  }
                }
                if (isLive2 && !isDvrSupported2) {
                  isAtLiveHead2 = true;
                }
              }
            } catch (_) {
            }
            const flexy = document.querySelector("ytd-watch-flexy");
            const flexyVid = flexy ? flexy.getAttribute("video-id") || "" : "";
            if (!urlVideoId || !flexyVid || flexyVid === urlVideoId) {
              const ownerLink = document.querySelector("ytd-watch-flexy ytd-watch-metadata #owner ytd-channel-name a[href]") || document.querySelector("ytd-watch-flexy ytd-video-owner-renderer ytd-channel-name a[href]") || document.querySelector("#owner ytd-channel-name a[href]");
              if (ownerLink) {
                const href = ownerLink.getAttribute("href") || "";
                const hMatch = href.match(/\/(@[^/?#]+)/);
                if (hMatch) handle = hMatch[1].toLowerCase();
                const cMatch = href.match(/\/channel\/(UC[^/?#]+)/);
                if (cMatch && !channelId) channelId = cMatch[1];
                const txt = (ownerLink.textContent || "").trim();
                if (txt && !isAd2) channelName = txt;
              }
            }
            if (!channelName && !handle && !channelId) return null;
            const rawRate = video ? Math.round(video.playbackRate * 100) / 100 : 1;
            return {
              channel: {
                videoId: videoId || "active",
                channelId,
                channelName: channelName || handle,
                handle
              },
              activeSpeed: isAd2 || isLive2 && isAtLiveHead2 && rawRate > 1.01 ? 1 : rawRate,
              isAd: isAd2,
              isLive: isLive2,
              isAtLiveHead: isAtLiveHead2,
              isDvrSupported: isDvrSupported2
            };
          }
        });
        if (results && results[0] && results[0].result) {
          return results[0].result;
        }
      } catch (_) {
      }
      return null;
    }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isYouTubeVideoUrl = Boolean(
      tab && tab.id && tab.url && /^https?:\/\/([a-z0-9-]+\.)?youtube\.com\/watch/i.test(tab.url)
    );
    if (!isYouTubeVideoUrl) {
      if (tab && tab.id) {
        chrome.runtime.sendMessage({
          type: "CADENCE_UPDATE_BADGE",
          tabId: tab.id,
          enabled: false,
          speed: null
        }).catch(() => {
        });
      }
      return;
    }
    let detected = null;
    try {
      const resp = await chrome.tabs.sendMessage(tab.id, { type: "CADENCE_GET_ACTIVE_CHANNEL" });
      if (resp && resp.channel && resp.channel.channelName) {
        detected = resp;
      }
    } catch (_) {
    }
    if (!detected) {
      detected = await probeTabDirectlyWithScripting(tab.id);
    }
    if (!detected || !detected.channel || !detected.channel.channelName) {
      channelNameEl.textContent = "Loading YouTube channel metadata...";
      return;
    }
    const activeChannel = detected.channel;
    let isAd = Boolean(detected.isAd);
    const isLive = Boolean(!isAd && detected.isLive);
    const isDvrSupported = detected.isDvrSupported !== false;
    let isAtLiveHead = Boolean(!isAd && detected.isLive && detected.isAtLiveHead);
    let currentRule = findRuleForChannel(activeChannel);
    let sessionOverrideSpeed = typeof detected.sessionOverrideSpeed === "number" ? detected.sessionOverrideSpeed : null;
    let currentSpeed = isAd ? 1 : Number(detected.activeSpeed) || 1;
    if (isLive && isAtLiveHead && currentSpeed > 1.01) {
      currentSpeed = 1;
    }
    function resolveRuleBaseline(rule) {
      if (!settings.enabled || !settings.perChannelSpeedEnabled) return 1;
      if (!rule) return Number(settings.defaultSpeed) || 1;
      if (rule.presetId === "custom") return Number(rule.customSpeed) || 1;
      const found = presets.find((p) => p.id === rule.presetId);
      return found ? Number(found.speed) : Number(rule.customSpeed) || 1;
    }
    const initialBaseline = isLive ? 1 : resolveRuleBaseline(currentRule);
    if (!isAd && sessionOverrideSpeed !== null && Math.abs(sessionOverrideSpeed - initialBaseline) < 0.015) {
      sessionOverrideSpeed = null;
    }
    if (!isAd && !isLive && sessionOverrideSpeed === null && currentRule && settings.enabled && settings.perChannelSpeedEnabled) {
      const resolvedRuleSpeed = resolveRuleBaseline(currentRule);
      if (resolvedRuleSpeed && Math.abs(currentSpeed - resolvedRuleSpeed) > 0.02) {
        currentSpeed = resolvedRuleSpeed;
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          args: [currentSpeed],
          func: (spd) => {
            const p = document.querySelector("ytd-watch-flexy #movie_player") || document.querySelector("#ytd-player #movie_player") || document.getElementById("movie_player");
            if (p && p.classList && (p.classList.contains("ad-showing") || p.classList.contains("ad-interrupting"))) {
              return;
            }
            const v = document.querySelector("ytd-watch-flexy video.html5-main-video") || document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video.html5-main-video");
            if (v) v.playbackRate = spd;
            try {
              if (p && typeof p.setPlaybackRate === "function" && spd <= 2 && Math.abs(Math.round(spd * 20) - spd * 20) < 1e-3) {
                const avail = typeof p.getAvailablePlaybackRates === "function" ? p.getAvailablePlaybackRates() : null;
                if (!Array.isArray(avail) || avail.some((r) => Math.abs(Number(r) - spd) < 0.01)) {
                  p.setPlaybackRate(spd);
                }
              }
            } catch (_) {
            }
          }
        }).catch(() => {
        });
      }
    }
    if (activeChannelBoxEl) {
      activeChannelBoxEl.classList.add("is-active");
    }
    controlsWrapEl.style.display = "flex";
    channelNameEl.textContent = activeChannel.channelName;
    channelHandleEl.textContent = activeChannel.handle || activeChannel.channelId || "";
    const shortPresetLabels = {
      music: "Music",
      educational: "Educational",
      podcast: "Podcast"
    };
    presetGridEl.innerHTML = presets.map(
      (p) => `
      <button type="button" class="preset-btn" data-preset-id="${p.id}" data-preset-label="${p.label}" data-speed="${p.speed}">
        <span class="preset-name">${shortPresetLabels[p.id] || p.label}</span>
        <span class="preset-spd">${formatSpeed(p.speed)}\xD7</span>
      </button>
    `
    ).join("");
    function applyToneClass(el, toneClass) {
      if (!el) return;
      el.classList.remove("tone-rule", "tone-override", "tone-ad");
      if (toneClass) el.classList.add(toneClass);
    }
    function renderActiveSpeedUI() {
      currentRule = findRuleForChannel(activeChannel);
      const baseline = resolveRuleBaseline(currentRule);
      const activeBaseline = isLive ? 1 : baseline;
      if (!isAd && sessionOverrideSpeed !== null && Math.abs(sessionOverrideSpeed - activeBaseline) < 0.015) {
        sessionOverrideSpeed = null;
      }
      let toneClass = "";
      if (isAd) {
        toneClass = "tone-ad";
        statusEl.textContent = sessionOverrideSpeed !== null ? `Ad Playing (1.0\xD7) \xB7 Session ${formatSpeed(sessionOverrideSpeed)}\xD7 queued` : currentRule ? `Ad Playing (1.0\xD7) \xB7 Rule ${formatSpeed(baseline)}\xD7 queued` : "Ad Playing \xB7 Speed Locked (1.0\xD7)";
        readoutEl.textContent = "1.0\xD7";
        stepperValEl.textContent = "1.0\xD7";
      } else if (isLive && isAtLiveHead) {
        toneClass = sessionOverrideSpeed !== null ? "tone-override" : "";
        statusEl.textContent = !isDvrSupported && currentSpeed < 0.99 ? "Rewind Unavailable \xB7 Resets to 1.0\xD7 on Catch-Up" : currentRule && Math.abs(baseline - 1) > 0.015 ? `Live End (1.0\xD7) \xB7 Rule ${formatSpeed(baseline)}\xD7 for VOD` : !isDvrSupported ? "Live Broadcast \xB7 Rewind Disabled" : "Live Broadcast \xB7 At Live End";
        readoutEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
        stepperValEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
      } else if (isLive) {
        toneClass = sessionOverrideSpeed !== null ? "tone-override" : "";
        if (sessionOverrideSpeed !== null) {
          statusEl.textContent = currentRule ? `Live DVR Catch-Up \xB7 Rule ${formatSpeed(baseline)}\xD7 for VOD` : "Live DVR Catch-Up \xB7 This Stream Only";
        } else {
          statusEl.textContent = currentRule && Math.abs(baseline - 1) > 0.015 ? `Live DVR (1.0\xD7) \xB7 Rule ${formatSpeed(baseline)}\xD7 for VOD` : "Live Broadcast \xB7 DVR Mode (1.0\xD7)";
        }
        readoutEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
        stepperValEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
      } else if (sessionOverrideSpeed !== null) {
        toneClass = "tone-override";
        statusEl.textContent = currentRule ? `Session Override \xB7 Rule is ${formatSpeed(baseline)}\xD7` : `Session Override \xB7 Default ${formatSpeed(baseline)}\xD7`;
        readoutEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
        stepperValEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
      } else {
        toneClass = currentRule ? "tone-rule" : "";
        statusEl.textContent = currentRule ? "Saved Channel Rule" : "Detected Channel \xB7 Default";
        readoutEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
        stepperValEl.textContent = `${formatSpeed(currentSpeed)}\xD7`;
      }
      applyToneClass(statusEl, toneClass);
      applyToneClass(readoutEl, toneClass);
      applyToneClass(stepperValEl, toneClass);
      presetGridEl.querySelectorAll(".preset-btn").forEach((btn) => {
        const pid = btn.getAttribute("data-preset-id");
        const pLabel = btn.getAttribute("data-preset-label") || pid;
        const pspd = Number(btn.getAttribute("data-speed"));
        const isSelected = !isAd && (isLive ? Math.abs(currentSpeed - pspd) < 0.02 : sessionOverrideSpeed === null && currentRule && currentRule.presetId === pid && Math.abs(currentSpeed - pspd) < 0.02);
        const liveBlocked = !isAd && isLive && isAtLiveHead && pspd > 1.01;
        const blocked = isAd || liveBlocked;
        btn.classList.toggle("active", Boolean(isSelected));
        btn.classList.toggle("is-blocked", Boolean(blocked));
        btn.title = isAd ? "Speed locked during ad" : liveBlocked ? "Live edge locked \u2014 rewind stream to speed up" : `Assign ${pLabel} (${formatSpeed(pspd)}\xD7) to ${activeChannel.channelName}`;
        if (blocked) {
          btn.setAttribute("aria-disabled", "true");
        } else {
          btn.removeAttribute("aria-disabled");
        }
      });
      if (stepDownBtn) {
        stepDownBtn.classList.toggle("is-blocked", Boolean(isAd));
        stepDownBtn.title = isAd ? "Speed locked during ad" : "Decrease Channel Rule by 0.05\xD7";
        if (isAd) stepDownBtn.setAttribute("aria-disabled", "true");
        else stepDownBtn.removeAttribute("aria-disabled");
      }
      if (stepUpBtn) {
        const upLiveBlocked = !isAd && isLive && isAtLiveHead && currentSpeed + 0.05 > 1.01;
        const upBlocked = isAd || upLiveBlocked;
        stepUpBtn.classList.toggle("is-blocked", Boolean(upBlocked));
        stepUpBtn.title = isAd ? "Speed locked during ad" : upLiveBlocked ? "Live edge locked \u2014 rewind stream to speed up" : "Increase Channel Rule by 0.05\xD7";
        if (upBlocked) stepUpBtn.setAttribute("aria-disabled", "true");
        else stepUpBtn.removeAttribute("aria-disabled");
      }
    }
    async function assignSpeedFromPopup(newSpeed, presetId, sourceLabel) {
      if (isAd) {
        renderActiveSpeedUI();
        showPopupToast("Speed locked during ad", "warning");
        chrome.tabs.sendMessage(tab.id, { type: "CADENCE_ENFORCE_AD_LOCK_NOTICE" }).catch(() => {
        });
        return;
      }
      const clean = Math.round(Math.min(4, Math.max(0.25, Number(newSpeed) || 1)) * 100) / 100;
      if (isLive && isAtLiveHead && clean > 1.01) {
        currentSpeed = 1;
        sessionOverrideSpeed = null;
        renderActiveSpeedUI();
        showPopupToast("Live edge locked \u2014 rewind stream to speed up", "warning");
        chrome.tabs.sendMessage(tab.id, { type: "CADENCE_ENFORCE_LIVE_HEAD_LOCK" }).catch(() => {
        });
        chrome.runtime.sendMessage({
          type: "CADENCE_UPDATE_BADGE",
          tabId: tab.id,
          enabled: Boolean(settings.enabled && settings.perChannelSpeedEnabled),
          speed: 1
        }).catch(() => {
        });
        return;
      }
      try {
        const preCheck = await chrome.tabs.sendMessage(tab.id, { type: "CADENCE_GET_ACTIVE_CHANNEL" });
        if (preCheck && preCheck.isAd) {
          isAd = true;
          currentSpeed = 1;
          renderActiveSpeedUI();
          showPopupToast("Speed locked during ad", "warning");
          chrome.tabs.sendMessage(tab.id, { type: "CADENCE_ENFORCE_AD_LOCK_NOTICE" }).catch(() => {
          });
          return;
        }
      } catch (_) {
      }
      currentSpeed = clean;
      sessionOverrideSpeed = isLive && Math.abs(clean - 1) > 0.015 ? clean : null;
      if (isLive && clean < 0.99 && isDvrSupported) {
        isAtLiveHead = false;
      }
      const existingIdx = rules.findIndex(
        (r) => activeChannel.channelId && r.channelId && r.channelId === activeChannel.channelId || activeChannel.handle && normalizeText(r.handle) === normalizeText(activeChannel.handle) || normalizeText(r.channelName) === normalizeText(activeChannel.channelName)
      );
      const updatedRule = {
        id: existingIdx >= 0 ? rules[existingIdx].id : "rule-" + Date.now(),
        channelName: activeChannel.channelName,
        handle: activeChannel.handle || "@" + activeChannel.channelName.toLowerCase().replace(/\s+/g, ""),
        channelId: activeChannel.channelId || "",
        presetId: presetId || "custom",
        customSpeed: clean,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
      if (existingIdx >= 0) {
        rules[existingIdx] = updatedRule;
      } else {
        rules = [updatedRule, ...rules];
      }
      await chrome.storage.local.set({ rules });
      renderActiveSpeedUI();
      renderFooterMeta();
      showPopupToast(`Channel Rule saved: ${formatSpeed(clean)}\xD7 (${sourceLabel || "Custom"})`, "success");
      chrome.tabs.sendMessage(tab.id, {
        type: "CADENCE_SET_CHANNEL_SPEED",
        channel: activeChannel,
        speed: clean,
        presetId: presetId || "custom"
      }).catch(() => {
      });
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        args: [clean],
        func: (spd) => {
          const p = document.querySelector("ytd-watch-flexy #movie_player") || document.querySelector("#ytd-player #movie_player") || document.getElementById("movie_player");
          if (p && p.classList && (p.classList.contains("ad-showing") || p.classList.contains("ad-interrupting"))) {
            return;
          }
          const v = document.querySelector("ytd-watch-flexy video.html5-main-video") || document.querySelector("#movie_player video.html5-main-video") || document.querySelector("video.html5-main-video");
          if (v) v.playbackRate = spd;
          try {
            if (p && typeof p.setPlaybackRate === "function" && spd >= 0.25 && spd <= 2 && Math.abs(Math.round(spd * 20) - spd * 20) < 1e-3) {
              const avail = typeof p.getAvailablePlaybackRates === "function" ? p.getAvailablePlaybackRates() : null;
              if (!Array.isArray(avail) || avail.some((r) => Math.abs(Number(r) - spd) < 0.01)) {
                p.setPlaybackRate(spd);
              }
            }
          } catch (_) {
          }
        }
      }).catch(() => {
      });
      chrome.runtime.sendMessage({
        type: "CADENCE_UPDATE_BADGE",
        tabId: tab.id,
        enabled: true,
        speed: clean
      }).catch(() => {
      });
    }
    presetGridEl.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-preset-id");
        const pLabel = btn.getAttribute("data-preset-label") || pid;
        const spd = Number(btn.getAttribute("data-speed"));
        assignSpeedFromPopup(spd, pid, pLabel);
      });
    });
    stepDownBtn.addEventListener("click", () => {
      assignSpeedFromPopup(Math.max(0.25, currentSpeed - 0.05), "custom", "Fine Stepper");
    });
    stepUpBtn.addEventListener("click", () => {
      assignSpeedFromPopup(Math.min(4, currentSpeed + 0.05), "custom", "Fine Stepper");
    });
    renderActiveSpeedUI();
  })();
})();
