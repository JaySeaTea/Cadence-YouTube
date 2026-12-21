# Changelog

All notable changes to **Cadence — YouTube Speed Controller & Autoplay Stop** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.8.2] - 2026-12-20

### Fixed
- **Live DVR Catch-Up Completion (#53)**: Gated behind-live exit with `evaluateLiveBehindExit()` (`src/extension/shared/liveDvr.ts`) so catch-up no longer stops slightly behind live when YouTube still reports `psIsAtHead: false` and `badgeAtHead: false`. Stays `ps.seekableEnd`-free with immediate buffer-ceiling pin release and a 15-second near-head safety timeout past `2.5s` estimated lag.

### Changed
- **Adaptive Heartbeat & Route-Gated Shorts Observer (`page-bridge.js`)**: Implemented route-gated ticking with 6 adaptive cadence tiers (`250 ms` active, `600 ms` paused/ad, `1000 ms` hidden playing, `1500 ms` browse, `2000 ms` hidden browse/paused), event-driven wake-ups, and `resolveShortsSyncPolicy()` — disconnecting `shortsLinkObserver` and skipping fallback sweeps on `/watch` pages (VOD, Live, Premiere) while keeping observation active on browse pages (Home, Subscriptions, Playlists, Search) with a throttled `10s` safety fallback (`1.5s` only if detached).
- **Incremental Watch Bar & Batched `rAF` Reflows (`content.js`)**: Switched `#cadence-watch-bar` and `#cadence-stopped-banner` to persistent skeletons with `data-bar-patch-sig` skip gating, coalesced `ResizeObserver` callbacks via `requestAnimationFrame`, removed the duplicate `syncRow3SavedReadoutCollapse()` call, and batched expanded row 1–3 layout reads into a single `rAF` read-then-write pass (`~44%` faster update clicks, `~42%` less Scripting, `~36–38%` less Painting/System).
- **Build-Time Modularization, Tests & Versioned Release ZIPs**: Extracted shared TypeScript modules (`src/extension/shared/`), bundled readable unminified MV3 IIFEs via `esbuild` at build time (`scripts/build-extension.ts`) with `vm.Script`, CSP, token, cross-world, and manifest audits, added automated Node unit tests (`npm test`), and switched release archives to versioned names (`CWS - v1.8.2.zip` and `Firefox - v1.8.2.zip`).

## [1.8.1] - 2026-12-17

### Fixed
- **Disable Video Previews Blocking Thumbnail Clicks (#50) & Global Coverage**: Hid and disabled pointer events on YouTube's newer floating preview loader container (`.ytdVideoPreviewLoaderVideoPreviewContainer` / `ytd-video-preview-loader`), added `elementsFromPoint` non-button thumbnail click rescue so clicking thumbnails always navigates reliably when YouTube's global Video Previews setting is enabled, and removed the channel trailer exemption so **Disable Video Previews** applies globally across all `youtube.com` pages (including creator Videos tabs and channel homepages) while leaving Watch Later / Add to Queue hover buttons intact.
- **Recycled Shorts-to-Watch Card Mismatch**: Stored `data-cadence-watch-href` alongside `data-cadence-orig-shorts-href` and validated anchor `href` values both during `syncShortsLinksInDom()` sweeps and immediately at click time so YouTube/Polymer card recycling never opens an old cached Short instead of the displayed video.

### Security & Hygiene
- **HTML Attribute Escaping (`content.js`)**: Centralized an `escapeHtml()` helper in the Watch Bar renderer and escaped dynamic channel names and status tooltips inside `title="..."` attributes in `renderInPageBar()` as well as `renderUpdateNoticeBanner()`.
- **Privacy Policy Clarification (`PRIVACY.md`)**: Clarified that Cadence makes zero third-party or off-YouTube network requests, documenting both same-origin YouTube API calls (`*.youtube.com`) when **Show "Remove from Watch Later" on Video End** is enabled—the automatic video-end membership check (`get_add_to_playlist`, skipped when disabled or already on `list=WL`) and the click-triggered removal (`browse/edit_playlist`)—along with the temporary in-memory session header used solely for those requests.
- **Workbench Hygiene**: Removed the unused `@google/genai` dependency from `package.json` and defaulted the local dev workbench (`server.ts`) to `127.0.0.1` outside cloud preview environments (`CADENCE_HOST` override supported).

## [1.8.0] - 2026-12-13

### Added
- **Collapsible Watch Bar with Compact `~95px` Expanded Mode**: Added a collapse/expand toggle chevron directly in Row 1 of the below-video Watch Bar (`watchBarCollapsed`, synced across tabs via `chrome.storage.local`) and tightened vertical spacing (`~95px` expanded height) so both collapsed and expanded states stay cleanly above the fold on standard desktop viewports.
- **Default Theater Mode Options in Extension Toolbar Popup**: Promoted **Default Theater Mode** (`Off` / `Shorts Only` / `Always`) into the Extension Toolbar Popup right below the reordered quick toggles (**Stop Playback After Video Ends**, **Disable Video Previews**, **Convert Shorts to Standard Player**), accompanied by non-shifting floating confirmation toasts along the top header seam of the Popup and at the bottom-right of the Options page.
- **Watch Bar Saved-Time Analytics Deep-Link**: Unified the below-video Watch Bar's global saved-time readout (`Saved Xm today` / `Saved Xh Ym`) as a clickable link matching the Toolbar Popup footer—opening the Cadence Options page directly with **Panel `02` (`Lifetime Time Saved`)** expanded.
- **Hybrid One-Time Update Notification (`background.js` + Watch Bar + Toolbar Popup)**: Detects Chrome/Firefox background extension updates (`chrome.runtime.onInstalled` with `reason === "update"`), surfacing a sleek dismissible **`Cadence updated to v1.8.0`** banner directly above `#cadence-watch-bar` alongside a **`NEW ·`** header indicator and **`What's New in v1.8.0`** card in the Toolbar Popup—with instant synchronized dismissal across all open tabs and zero added manifest permissions.
- **Updated Chrome Web Store Promotional Assets**: Refreshed the CWS Screenshot Studio (`01`–`05`) and Marquee Promo Tile (`1400×560`) using updated `v1.8.0` extension captures showcasing collapsible Watch Bar layouts, Live DVR catch-up, Watch Later End-of-Video removal, Default Theater Mode options, and Panel `02` Time Saved charts.

### Changed
- **Unified Visual Hierarchy, Active Borders & Tabular Typography**:
  - Replaced bright saturated red active borders with subtle rose rims (`rgba(251, 113, 133, 0.8)` over obsidian `#1e293b`), applied consistent semantic accent colors (`#7dd3fc` sky for Channel Rules, `#fcd34d` amber for Session Overrides, `#fda4af` rose for Ad Locks), standardized numeric elements with `tabular-nums`, and translucentized the **Buy Me a Coffee** button across Popup and Options.
- **Simplified Options Page & Panel Reorganization**:
  - Streamlined the top Options header to feature a prominent **`Expand All Settings Panels`** button and translucent **Buy Me a Coffee** link, moving **Import JSON**, **Backup JSON**, and **`Reset to Default Settings`** (which preserves Saved Channel Rules and Lifetime Saved Count) to a clean footer bar below Panel `04`.
  - Updated **Panel `01`** wording (*"Enable the interactive, collapsible Cadence speed and skip toolbar above the video title."*), reordered **Panel `02`** to anchor **Lifetime Time Saved** + **Reset Counter** at the top with historical charts in the middle and compact **Toolbar Popup Readout** / **Below-Video Bar Readout** cards below, unified **Panel `03`** as a clean 4-row numeric input card (`Music & Performance`, `Educational & Explainer`, `Podcast & Lecture`, and `Unlisted Channel Default` in `0.05×` steps), and updated **Panel `04`** to remove redundant version text from the header and show **`Recently added:`** channel rules in uniform muted gray when collapsed.
- **Unified Tooltips Across All Surfaces**: Standardized action-oriented hover tooltips across the Watch Bar, Stopped Banner, Live DVR controls, Toolbar Popup, and Options page (`Lifetime time saved — Click to open analytics`, `Daily time saved today — Click to open analytics`, `Erase Global Lifetime Saved Count and daily history`, `Previous 4 weeks` / `Next 4 weeks`, and rule deletion confirmations), while removing decorative `title` text from non-interactive icons.

### Fixed
- **Watch Later Membership Check on Manual Stop (#48)**: Fixed `checkWatchLaterMembershipOnEnd` silently dropping `WATCH_LATER_STATUS` responses on Standard Watch videos (`/watch?v=...`) when Manual Stop was triggered before the final 2.5 seconds (`heldAtEndVideoId` not yet set); Manual Stop and early End Cards now track active banner ownership identically to end-of-video stops so **Remove from Watch Later** renders reliably.
- **Stationary Playback Controls in Collapsed Watch Bar (#49)**: Right-anchored the collapsed Watch Bar playback controls cluster (`−0.05` / `+0.05`, `Replay 10` / `Skip 10`, and `Stop`) directly alongside the brand signature and prioritized left-side source abbreviation before brand collapse, preventing live DVR transitions (`Live` → `10s behind Live`) or telemetry updates from shifting action buttons under the cursor on repeated clicks.

## [1.7.3] - 2026-12-05

### Added
- **Live DVR Playback Saved Time Tracking (#42)**: Permitted saved-time accumulation during active Live DVR catch-up (`> 1.005×`), displayed a compact **`Saved <duration> (DVR)`** indicator on Row 3 Left of the below-video bar (revealing at `3s`, stepping in `5s` increments until `1m`, and persisting through live catch-up until leaving the stream), and added immediate session tail flushes.
- **Incognito Stats for Nerds Diagnostic HUD (#32)**: `Shift + Click` on the Cadence logo in the below-video control bar opens a live telemetry overlay (`mode`, `videoId`, rates, DVR lag, saved-time accumulator, and tick diagnostics) with a 1-click **Copy Snapshot** button for bug reports.

### Changed
- **Locked Active Live & Live DVR Streams to `1.0×` Default (#45)**: Active live broadcasts (both at the Live Edge and in Live DVR rewind) now open and lock cleanly at `1.0×` by default until explicitly accelerated by the user via the below-video bar, popup, player gear menu, or keyboard shortcuts. Saved **Channel Rules** and **Global Default Speed** apply strictly to VODs and finished Replay-as-VOD streams.
- **Updated CWS Slide 05 Promotional Graphic**: Refreshed Slide 05 (`05-cadence-options-dashboard-1280x800.png`) in Promo Studio with the Panel `02` expanded saved-time history screenshot and emerald highlight treatment.

### Fixed
- **Premiere & Live Stream Ending + Replay-as-VOD (#39)**: Pre-suppressed native Up Next autoplay and playlist auto-advance on live streams and Premieres when End-of-Video Stop is enabled, handled `ended` safely even before `video.duration` settles to a finite number, displayed the End-of-Video overlay on stream completion, and automatically transitioned finished streams to standard VOD behavior on Replay or backward scrub.
- **Live Catch-Up Edge Transition & Saved-Time Hysteresis (#35, #32)**: Removed premature edge jumps on natural DVR catch-up, tightened live-edge clamping (`<= 2.0s` / MSE buffer ceiling) cleanly to `1.0×` in place, and added a `1.5s` downward hysteresis deadband with dual-bounded `dtVideo` calculation to keep per-video `Saves` readouts jitter-free.

## [1.7.2] - 2026-11-21

### Fixed
- **Firefox Manifest Name Length Limit (#41)**: Shortened the extension display name in `Firefox.zip` only to **`Cadence — YouTube Speed & Autoplay Control`** (42 characters, within Mozilla Add-ons' 45-character `/name` limit), while keeping Chrome's existing full listing name intact.
- **Stabilized Per-Video `Saves` Readout (#32)**: Eliminated the 1-second ping-pong flicker (`7m 34s ↔ 7m 33s`) by combining unfloored banked savings and exact projected remaining savings prior to rounding, paired with a scoped monotonic guard that absorbs minor wall-clock vs. media-playhead phase jitter during steady playback while immediately unlocking and recalculating downward or upward whenever the user changes speed, seeks, or switches videos.

### Changed
- **Popup Time Saved Analytics Deep-Link (#40)**: Clicking the emerald Time Saved readout in the Extension Popup footer (and matching Workbench Simulator Popup footer) now opens the Cadence Options page with **Panel `02` (`Time Saved Readouts & Analytics`)** automatically expanded and smoothly scrolled into view, while keeping below-video toolbar clicks focused strictly on playback/rules (only the brand emblem button opens Options).

## [1.7.1] - 2026-11-19

### Added
- **Option A Historical Saved-Time Analytics (`savedTimeByDay`)**:
  - Records accelerated playback savings into compact local calendar-day buckets (`YYYY-MM-DD -> seconds`, ~2–3 KB/year) across both Chrome MV3 and Firefox MV3 extensions as well as the interactive Workbench.
  - **Collapsible 4-Panel Options Page (`01`–`04`)**: All panels open compactly collapsed with distinct header icons (`01` sliders, `02` clock, `03` gauge, `04` channel rules), **Expand All / Collapse All**, hidden collapsed summaries when expanded, green-formatted saved-time summaries in Panel `02`, and a merged Lifetime Total + 4-column neutral KPI band (`Today`, `This Week`, `This Month`, `Streak`).
  - **Unified Interactive Chart Stage**: Single-column selector switching between **Weekly Breakdown (`Mon–Sun`)**, **4-Week Breakdown (`Mon–Sun` Calendar Weeks)**, **Long-Term Monthly Trend (`6M` / `12M`)**, and **12-Week Consistency & Weekday Pace**, complete with click drill-down (`Monthly Trend → 4-Week → Weekly`), breadcrumbs, neutral dropdown focus outline, and clean hover reset on mouse leave.
- **Dual Saved-Time Readout Controls (`Total Time Saved` / `Daily Time Saved` / `Off`, defaulting to `Daily Time Saved`)**:
  - **Toolbar Popup**: Moves `☕` Buy Me a Coffee and `v1.7.1` to the top-right header, while rendering the configurable `Saved Xm today` / `Saved Xh Ym` readout in the bottom-right footer.
  - **Below-Video Watch Bar**: Keeps per-video `Saves Xm Ys` next to `Reset` on bottom-left and places the configurable global saved-time readout on bottom-right in front of the Channel Rule controls, automatically hiding it cleanly on narrow viewports via `ResizeObserver` so controls never wrap or collide.
- **Safe Legacy Upgrade & Backup Compatibility**:
  - Upgrading installs keep pre-existing `totalTimeSavedSec` and original `timeSavedSince` dates intact without dumping legacy hours into Today or fabricating past bars, clearly annotating prior totals via `"Includes X recorded prior to daily tracking."` while JSON export/import supports both daily-bucketed and older backups.

## [1.7.0] - 2026-11-18

### Changed
- **Visual Re-Brand Across Extension Surfaces, Icons & Workbench**:
  - Replaced the play/pause mark with the new **45%-progress Cadence emblem** (centered red play triangle above a horizontal white/red progress track) across all generated PNG/SVG extension icons (`16px`–`1024px`), inline below-video toolbar, Toolbar Popup (`32px`), Options Page (`44px`), 4K promo graphics, and workbench top bar.
  - Updated brand lockups on the Options Page, Toolbar Popup, and Below-Video Control Bar to use the muted slate **`YOUTUBE AT YOUR SPEED`** tagline in `ALL CAPS` Italic (paired with the Cadence-red vertical divider in the below-video bar).
  - Added a `2.5px` fading Cadence-red gradient accent line across the Options header (bottom edge), Toolbar Popup header (top edge), Below-Video Control Bar (top edge), and End-of-Video overlay banner (top edge).
- **End-of-Video Overlay Action Hierarchy**:
  - Unified **Replay** and **Play Next** to neutral glass button styling.
  - Promoted **YouTube Home** to the primary Cadence-red (`#DC2626`) highlight.
  - Styled **Remove from Watch Later** in muted slate with a crisp coral outline (`#FB7185`) so it stands apart from both neutral actions and the red YouTube Home button while preserving emerald removal confirmation and amber error states.

## [1.6.0 - 1.6.2] - 2026-11-17

### Added
- **`timeSavedSince` Tracking & Reset**: Recorded install and reset timestamps in `chrome.storage.local` so the Options page displays exact *Time Saved since `<date>`* attribution and resets cleanly alongside lifetime saved seconds.
- **YouTube Home & Watch Later Removal Actions in End-of-Video Overlay**: Added one-click **YouTube Home** navigation and logged-in **Remove from Watch Later** cleanup directly inside the end-of-video pause banner (gated behind a `showWatchLaterRemoveAction` setting in Options).
- **Toolbar Popup & Options Page Design Polish (#36, #37)**:
  - Added shaded header/footer bands in the Toolbar Popup, an active/idle outline & dot indicator on the **Now Playing** panel, and streamlined active controls to **Category Presets + Fine Stepper (±0.05×)**.
  - Standardized Options Page switch toggles, unified Panel 01 card layout without redundant sync badges, updated the Options header with the Cadence emblem and tagline, and synchronized tab/tooltip titles across Popup, Options, and manifest.
- **Firefox Manifest V3 Bundle & Disable Video Previews**: Added `extension-firefox` / `Firefox.zip` packaging alongside the **Disable Video Previews** feed toggle and Buy Me a Coffee support links.

## [1.5.1] - 2026-11-01

### Changed
- **Slowed Playback (`< 1.0×`) on Rewind-Disabled Live Streams with Constant Warning & Automatic Catch-Up Reset**: On YouTube live streams where the creator disabled DVR rewind (`isLiveDvrEnabled: false` / `allowSeeking: false`), Cadence now allows slowed playback (`0.75×`, `−0.05`, etc.) across the watch toolbar, player gear menu, and keyboard shortcuts while displaying a **constant inline warning** (`⚠ Rewind unavailable on this live stream`) in Row 1 of the watch deck. As soon as YouTube's live latency controller or the browser's MSE `SourceBuffer` forces a live catch-up, Cadence automatically clamps playback speed back to `1.0×`, clears any `< 1.0×` session override and badge readout, dismisses the constant warning back to `● Live`, and confirms `"Caught up to Live · 1.0×"`. Clicking the inline Row 1 warning also lets you sync back to `1.0×` immediately at any time.

### Fixed
- **Non-DVR Live `HTMLMediaElement.playbackRate` Enforcement**: Prevented `#movie_player.getAvailablePlaybackRates()` (which often reports `[1]` on non-DVR live streams) from overwriting `< 1.0×` `video.playbackRate` adjustments, and kept `isAtLiveHead` locked on non-DVR streams so `> 1.0×` catch-up presets never falsely unlock while drifting inside the browser's short MSE buffer.

### Added
- **Interactive `Test Live (No Rewind)` Simulation in Web Workbench**: Added a 1-click **`Test Live (No Rewind)`** scenario and in-player **`DVR: On / Off`** toggle in the Web Workbench to preview the constant Row 1 warning and MSE buffer catch-up reset end-to-end.

## [1.5.0] - 2026-10-31

### Changed
- **Chrome Web Store Least-Privilege Permissions (`manifest.json`)**: Dropped `"tabs"` and `"activeTab"` from `permissions`, keeping only `["storage", "scripting"]` plus `host_permissions: ["*://*.youtube.com/*"]` and declaring `"minimum_chrome_version": "111"` (for declarative `MAIN`-world content scripts). Eliminates Chrome's *"Read your browsing history"* install warning while preserving zero-refresh attachment on YouTube tabs.
- **Clean Zero-Rule Production Install (`/extension` & `CWS.zip`)**: Standalone `/extension` and `CWS.zip` builds now initialize with `0` pre-seeded channel rules instead of fictional demo channels, replace `Reset Samples` on the Options page with `Reset Presets` (`1.0× / 1.5× / 2.0×`), and automatically strip legacy demo channel IDs during the `settingsSchemaVersion: 4` upgrade while preserving all user-saved YouTube channels.

### Removed
- **Retired `"Remember Manual Changes"` Toggle (`autoRememberManualSpeed`)**: Removed the legacy gear-menu auto-save toggle from the Extension Popup and runtime engine now that the below-video 3-row watch deck features a dedicated 1-click **Rule** slot (`+ Save X× Rule` / `Update → X×`). All manual player and toolbar speed adjustments consistently act as temporary single-video Session Overrides until explicitly saved.

### Added
- **Privacy Policy (`PRIVACY.md`) & Root-Level Store Archive (`CWS.zip`)**: Added a Chrome Web Store-compliant Privacy Policy documenting local-only `chrome.storage.local` persistence and permission justifications, alongside deterministic `CWS.zip` packaging (`npm run package:cws`).

## [1.4.1] - 2026-10-31

### Fixed
- **Live Stream & Live DVR Seek Coordinate Space — Eliminated Stream Restarts on Replay/Skip Ahead (#19)**: Fixed `SEEK_BY_SECONDS` and `JUMP_TO_LIVE` in `page-bridge.js` mixing `HTMLMediaElement.currentTime` (MSE session buffer offset, which starts near `0` on tab load or resets across out-of-buffer DASH seeks) with `#movie_player.getProgressState().seekableStart` and `#movie_player.seekTo()` (which operate in YouTube's broadcast uptime timeline). Live seeks and wall-clock DVR anchors now track `#movie_player.getCurrentTime()` / `getProgressState().current` in a single consistent coordinate space, and non-DVR broadcasts (`isLiveDvrEnabled: false` / `allowSeeking: false`) now surface `"Rewind unavailable on this live stream"` without reloading the stream.
- **Toolbar Live-Head vs. Live-DVR Desync & False `"Stream is currently at live end"` Warnings (#19)**:
  - Removed premature `remainingState.isAtLiveHead = false` optimistic mutation inside `applySeekFromBar` in `content.js` that prevented `TIME_REMAINING_UPDATE` from detecting `Live → Live DVR` transitions and left Row 2 / Row 3 advancing speeds and skip capsules greyed out (`.is-live-blocked`) even while Row 1 displayed `"3m behind Live"`.
  - Stamped `data-bar-ui-mode` on `#cadence-watch-bar` and enforced automatic full re-render fallback in `updateRemainingReadoutInPlace()` whenever live/ad/DVR/speed state diverges from rendered DOM attributes.
  - Prevented stale `.ytp-live-badge` DOM attributes (left unrefreshed by YouTube while `#movie_player` has `.ytp-autohide` and the cursor is on the below-video Cadence toolbar) from overriding `getProgressState().isAtLiveHead === false` or measured DVR lag, and gated the `8.5s` catch-up handoff strictly behind active `> 1.0×` catch-up so `−10s` replays at `1.0×` enter and remain cleanly in Live DVR mode.

## [1.4.0] - 2026-10-31

### Added
- **Full-Width 3-Row Watch-Page Transport Deck Above `#title` (#18)**: Redesigned and relocated the watch-page control bar (`#cadence-watch-bar`) out of YouTube's `#owner` row and mounted it full-width at the top of `ytd-watch-metadata #above-the-fold` directly above `#title`. Leaves YouTube's Channel Owner, Subscribe, Like, Dislike, Share, and Save buttons 100% untouched across standard 2-column, Theater, half-width split-screen, and tight ~504px viewports.
  - **Row 1 (Telemetry & Collision-Aware Brand Signature)**: Pairs fixed-width active speed source (`Default`, `Channel Rule`, `Session Override`, or `Sponsored Ad`) and wall-clock VOD remaining / clickable Live DVR catch-up / Ad-lock notice on the left with a clickable `Cadence - YouTube at your speed` emblem button on the right (opening Channel Rules / Options). Uses live `ResizeObserver` intrinsic collision measurement so `- YouTube at your speed` dynamically collapses whenever Row 1 space gets tight (including Sponsored Ads and Live DVR in narrow windows).
  - **Row 2 (Quick Speeds & Always-Shown 10s/30s/60s Replay & Skip Capsules)**: Pairs `0.75×`–`2.0×` session speed presets on the left with compact grouped Replay (`[↺ 60 | 30 | 10]`) and Skip Ahead (`[10 | 30 | 60 ↻]`) transport capsules justified right, complete with Ad-lock (`"Skip locked during ad"`), Live-head forward-skip protection (`"Stream is currently at live end"`), and automatic Live-edge resync when skipping forward to the live horizon.
  - **Row 3 (`±0.05` Steppers, VOD-Only Saved Time & 1-Click Italic Channel Rule Slot)**: Pairs capsule-styled `−0.05` / `+0.05` fine steppers and `Reset` with a VOD-only wall-clock saved-time readout (`Saves 6m 09s` in emerald above `1.0×`, `0s saved` at `1.0×`, `+4m 47s` below `1.0×`, and strictly omitted on all Live Head, Live DVR, and Ad states) on the left, and an italic 1-click `Rule` management slot (`No rule` + `+ Save X× Rule`, `Rule: X×` + `Update → Y×`, or `Rule: X×` + `Clear ×`) on the right.
- **Automatic YouTube Shorts-to-Watch Conversion (`/shorts/<id>` → `/watch?v=<id>`)**: Enabled by default (`convertShortsToWatch: true`, `settingsSchemaVersion: 3`) with a dedicated **Convert Shorts to Standard Player** toggle in the Extension Toolbar Popup. Rewrites `<a href*="/shorts/">` links across YouTube Home, Subscriptions, Search, and Channel shelves in-place (preserving original hrefs in `data-cadence-orig-shorts-href` so toggling off restores `/shorts/` links immediately without reload) and redirects direct or SPA `/shorts/<id>` navigations via history-safe `location.replace` so the browser Back button never loops.

### Fixed
- **Eliminated `#owner` / `#actions` Button Overflow & Clipping on Narrow Watch Viewports (#18)**: Removed legacy `#cadence-owner-bar` injection beside Subscribe so YouTube's native watch action pills never wrap or clip at any window width.

## [1.3.5] - 2026-10-29

### Added
- **Ad Speed Lock (`"Speed locked during ad"`) & Automatic Post-Ad Session Override Restoration (#15)**: Locked playback speed changes in both directions (faster and slower) whenever a pre-roll or mid-roll ad (`ad-showing` / `ad-interrupting`) is playing across the below-video speed bar, Extension Toolbar Popup, YouTube player gear menu, and `Shift + >` / `Shift + <` keyboard shortcuts. Subtly dims toolbar controls during ads while keeping them clickable to surface `"Speed locked during ad"` in the floating amber toolbar toast and upper-right player warning toast, preserves any active single-video Session speed override untouched during the ad break, and automatically restores that Session override (or saved Channel Rule) the instant the ad finishes.
- **Interactive Ad Simulation & `−15s DVR` Catch-Up Test Controls in Workbench (#15, #14, #17)**: Added a one-click **`Simulate Ad (5s)`** control (with an in-player **`Skip Ad`** button) and a **`−15s DVR`** live rewind button in the Web Workbench to test ad speed locking, post-ad session override restoration, and passive live catch-up handoff end-to-end.

### Fixed
- **Zero-Shift Fixed-Width Below-Video Toolbar Speed Readout (#16)**: Kept compact speed formatting (`1.8×`, `1×`, `1.75×`) inside CSS `inline-grid` intrinsic sizer containers (`tabular-nums`) for both the toolbar status label and remaining duration readout so stepping `+0.05` / `−0.05` (`1.75×` → `1.8×` → `1.85×`) never shifts button positions or alters the below-video toolbar width.
- **Monotonic Live DVR Catch-Up Countdown & Native Red `LIVE` Badge Sync (#14, #17)**: Interpolated stepped `getProgressState().seekableEnd` DASH segment updates using wall-clock elapsed time and enforced a monotonic catch-up ceiling while playing unpaused above `1.0×` so behind-live and real-time catch-up counters never jump upward mid-catchup. When accelerated playback reaches YouTube's live buffer horizon, Cadence now automatically triggers YouTube's native `.ytp-live-badge` resync, re-activating YouTube's red `LIVE` badge alongside Cadence's `● Live` pill and clamping active speed cleanly to `1.0×`.

## [1.3.4] - 2026-10-28

### Added
- **Floating Amber Live-End Toast on Below-Video Toolbar**: Clicking any speed above `1.0×` (`1.25×`–`2.0×` or `+0.05` at `1.0×`) on the below-video speed bar while synced at the live broadcast head (`● Live`) now displays a floating amber warning toast (`"Stream is currently at live end"`) anchored directly above the toolbar alongside the upper-right video player warning toast, matching the toolbar popup's amber notice without shifting page layout.
- **Subtle Live-End Dimming for `> 1.0×` Toolbar Controls**: Subtly dimmed speed chips above `1.0×` (`1.25×`, `1.5×`, `1.75×`, `2.0×`) and `+0.05` (when at `1.0×`) on the below-video toolbar while synced at `● Live` (`aria-disabled="true"` with explanatory tooltip), keeping them clickable to surface the live-end notice while restoring full contrast immediately when behind live.

### Fixed
- **Watch-Page `#movie_player` Toast Targeting & Bridge Fallback**: Scoped `#movie_player` lookups to `ytd-watch-flexy #movie_player` across `content.js`, `page-bridge.js`, and `popup.js` so hidden `ytd-video-preview` hover players never intercept upper-right player corner toasts, and added a direct live-badge fallback plus MAIN-world `SET_SPEED` live-head block event so live-end feedback never misses on newly opened streams.

## [1.3.3] - 2026-10-28

### Added
- **Live-End `1.0×` Speed Lock & Toast Notification (#13)**: Blocked speed increases above `1.0×` whenever a live broadcast is synced at the live head (`● Live`) across the below-video speed bar, Extension Toolbar Popup, YouTube player gear menu / `Shift+>` shortcuts, and Web Workbench—displaying `"Stream is currently at live end"` while keeping playback, bar chips, and toolbar badge at `1.0×`. Speeds below `1.0×` remain available to drift into DVR, and saved Channel Rules above `1.0×` clamp non-destructively at the live head and restore automatically when behind live.

### Fixed
- **Reset Active Speed & Badge to `1.0×` After Jump to Live (#11)**: Cleared `> 1.0×` session speed overrides and resynced the below-video speed bar, popup readout, and Chrome toolbar badge back to `1.0×` whenever returning to the live head via Cadence's catch-up pill, YouTube's native `.ytp-live-badge` (`LIVE` button), scrubbing the timeline slider to the live edge, or catching up organically at elevated speed.
- **Accurate Behind-Live DVR Lag Across Pause, Resume & System Sleep (#12)**: Replaced stale post-pause `.ytp-live-badge` / `getProgressState().seekableEnd` reads with a monotonic `Date.now()` wall-clock live-head anchor (`liveAnchorVideoSec + elapsedSec`) gated by advancing `seekableEnd` ticks so pausing at `Live` and resuming minutes later immediately reflects true lag and pressing Play while behind live never dips to a stale buffered horizon (`3m → 38s → 3m`). Added hidden-tab timer gating, display-bucket message deduplication, and `visibilitychange` / OS sleep-wake DVR window cap reconciliation.

## [1.3.2] - 2026-10-27

### Fixed
- **Eliminated `1h behind Live` MSE Duration Artifact on Live Stream Refresh (#10)**: Stopped reading `HTMLMediaElement.seekable.end()` on finite-duration MSE live streams (where Chromium reports `mediaSource.duration = liveEdge + 3600s`), honored `.ytp-live-badge` / `getProgressState().isAtLiveHead` unconditionally when synced at the broadcast head, calibrated a wall-clock live-head anchor cross-checked against `getProgressState().seekableEnd - current`, `video.buffered`, and `.ytp-time-current` negative DVR offsets, and guarded `JUMP_TO_LIVE` fallback seeks from MSE forward duration ceilings.
- **Speed-Adjusted Live DVR Catch-Up Readout & Rate Persistence (#10)**: Updated `#movie_player.setPlaybackRate()` ordering so YouTube's internal SABR/MSE live controller engages fast catch-up rates without snapping fine `0.05×` steps or resetting configured DVR speeds via internal `1.0×` `ratechange` events; enabled immediate catch-up calculation while paused or playing using Cadence's effective speed; and displayed explicit lag alongside catch-up time (`−10m · Live in 20m @ 1.5×`, `−10m · Live in 10m @ 2×`) so buffer offset and speed-adjusted catch-up duration are both clear at every playback rate.

## [1.3.1] - 2026-10-27

### Added
- **Live Broadcast Indicator & Real-Time `"Back to Live"` Catch-Up Countdown (#10)**: Added active live broadcast telemetry to the below-video speed bar: shows **`● Live`** when synced at the broadcast head, a real-time wall-clock catch-up countdown (**`Live in 20m @ 1.5×`**, accounting for the moving live edge via `lagSec / (rate - 1.0)`) when catching up above `1.0×`, and **`10m behind Live`** (with live pause drift) when paused or playing at `≤ 1.0×`.
- **Clickable `"Jump to Live"` Resync (#10)**: Whenever behind the live edge on a DVR broadcast, clicking the Cadence duration readout jumps back to the live broadcast head via YouTube's native live badge / `seekable` horizon and resumes playback.
- **Interactive Live DVR Test Scenario in Workbench (#10)**: Added a live DVR broadcast scenario (`Test Live DVR (−10m)`) with live-head `1.0×` clamping, pause drift, `−10m` / `−2m` DVR rewind controls, and one-click Jump to Live resync.

### Fixed
- **False 1-Hour Resetting Countdown on Live Streams (#10)**: Replaced single-class `.ytp-live` / `Infinity` checks with multi-tier live detection (`.ytp-time-display.ytp-live`, visible `.ytp-live-badge`, `videoId`-verified `videoDetails.isLive`, and `HTMLMediaElement.seekable` ranges) so YouTube's finite 3600-second MSE rolling horizon never triggers a false 60-minute countdown while archived past-stream VODs continue showing normal remaining duration.
- **Live Stream Safeguards (`Stop at End` & Live-Head `1.0×` Clamp) (#10)**: Bypassed `Stop After Video Ends` on active live broadcasts and ignored YouTube's automatic `1.0×` rate clamp at the live head so saved channel rules and session overrides are never falsely tripped.

## [1.3.0] - 2026-10-27

### Added
- **Real-Time Remaining Duration (`@ Speed`) (#3)**: Added a subtle, speed-adjusted wall-clock remaining duration readout (e.g., `24m left @ 1.5×`, `1h 12m left @ 1.5×`, or `42s left @ 1.5×` in the final minute) inside the below-video speed bar on YouTube watch pages and in the Web Simulator. Updates `.cadence-remaining-time` text in-place (throttled to 1s during playback, instant on speed changes and seeks) without rebuilding button DOM, and hides automatically during ads or unbounded broadcasts.
- **Version Readout Across Toolbar Popup, Options Page & Workbench (#9)**: Displays the active extension version (`v1.3.0`) dynamically via `chrome.runtime.getManifest().version` in both the Extension Toolbar Popup (`popup.html`) and Extension Options page (`options.html`), synced via a canonical `EXTENSION_VERSION` constant across the Web Workbench.

### Changed
- **Unified `/watch` Route Scope (#8)**: Removed deprecated `/live/...` URL formatting, filtering, and simulator `"Live Stream"` context tabs across `background.js`, `page-bridge.js`, `content.js`, `popup.html` / `popup.js`, the Web Simulator, and GitHub issue templates so Cadence focuses cleanly on `/watch` Channel Rules and Playlists.

### Fixed
- **Automatic `"Session Override"` Reset on Baseline Match (#7)**: Fixed stale `"Session"` / `"Session Override"` indicators when playback speed was adjusted away from baseline and later returned to match the active Channel Rule (or `1.0×` Default) via either YouTube's built-in gear menu or the below-video speed bar. Returning to baseline speed by any control surface now automatically clears `sessionOverride`, dims the `Reset` button, and restores normal `Rule` or `Default` indicators in both the watch bar and Toolbar Popup.

## [1.2.0] - 2026-10-24

### Added
- **Session-Only Below-Video Speed Bar**: Upgraded the watch-page speed bar (`#cadence-owner-bar`) next to YouTube's Subscribe button with `0.75×`–`2.0×` quick chips, fine `−0.05×` / `+0.05×` steppers (`0.25×`–`4.0×`), and a one-click **Reset** button. Adjustments made on the below-video bar apply strictly to the current video session (`videoId`) and never overwrite saved Channel Rules.
- **YouTube Home Mode in Web Simulator**: Added a **YouTube Home** browse context and upgraded session-only below-video controls in the web workbench to mirror Chrome behavior end-to-end.

### Changed
- **Session-Only Default for Player Gear Menu**: Changed `autoRememberManualSpeed` to `false` by default (with automatic `settingsSchemaVersion: 2` migration) so speed changes in YouTube's built-in player menu stay temporary for the current video unless **Remember Manual Changes** is explicitly enabled. Permanent Channel Rules are managed exclusively in the Cadence Toolbar Popup or Options page.

### Fixed
- **Zero-Lag Speed Lock & Badge Reset on YouTube Home**: Eliminated the 2–3 second playback speed carryover when returning to YouTube Home and clicking into a new video. Cadence now clears the toolbar icon badge and resets YouTube's persistent `<video>` rate to `1.0×` immediately on non-watch routes, captures destination channel hints on video card click (`NAVIGATION_PREVIEW`), verifies `videoId` parity against `ytd-watch-flexy` to reject stale DOM nodes, and enforces target speeds synchronously on `loadstart` / `loadeddata` / `canplay` / `playing`.

## [1.1.1] - 2026-10-23

### Fixed
- **Orphaned Content Script Lifecycle on Reload / Folder Swap**: Fixed `Uncaught (in promise) Error: Extension context invalidated.` on `chrome://extensions` when reloading, disabling, or replacing the unpacked extension while YouTube watch tabs are open. Added synchronous `chrome.runtime.id` context validation around all `chrome.runtime` and `chrome.storage` calls, automatic `AbortController` listener self-teardown for retired script instances, and clean DOM/MAIN-world handover for `#cadence-owner-bar` and `page-bridge.js`.

## [1.1.0] - 2026-10-23

### Added
- **Standalone `/extension` Unpacked Directory**: Added a complete, git-tracked Manifest V3 Chrome extension directory (`/extension`) with prebuilt `16×16`, `32×32`, `48×48`, and `128×128` PNG icons (`npm run build:extension`) so Chrome's **Load unpacked** can point directly at the repository folder.
- **Zero-Refresh Tab Attachment & Live Probing**: Added `scripting` and `activeTab` permissions with automatic attachment in `background.js` and an on-demand `chrome.scripting.executeScript` fallback in `popup.js` so already-open YouTube tabs are detected immediately without refreshing.
- **YouTube Live Stream & Playlist Detection**: Expanded URL and DOM channel extraction across `/watch`, `/watch?v=...&list=...`, and `/live/...` routes.
- **Full Toolbar Popup Speed Controls**: Upgraded `popup.html` and `popup.js` with 1-click Category Presets (`Music 1.0×`, `Educational 1.5×`, `Podcast 2.0×`), Quick Speeds (`1.0×`–`2.0×`), and a Fine Speed Stepper (`±0.05×` up to `4.0×`).
- **Chrome Options Page JSON Import & Backup**: Added **Import JSON**, **Backup JSON**, and **Reset Samples** actions to `options.html` / `options.js`, fully compatible with the web workbench's `cadence-channel-rules.json` format.
- **Privacy-Clean Base Defaults**: Scoped repository defaults in both `/extension` and the web workbench to 4 starter sample rules while gitignoring runtime `data/` files so personal YouTube subscriptions are never committed to Git.

### Fixed
- **Cross-World Event Serialization**: Replaced `CustomEvent.detail` cross-world messaging (which Chrome nullifies across `MAIN` and `ISOLATED` worlds) with structured `window.postMessage` envelopes plus a direct DOM channel reader fallback in `content.js`.

## [1.0.0] - 2026-10-23

### Added
- **Per-Channel Playback Speed Engine**: Automatically detects the active YouTube channel (`channelId`, `@handle`, or channel name) and applies its saved category profile or custom playback rate (`0.25×`–`4.0×`), while skipping ads (`ad-showing`).
- **Automatic Manual Speed Memory**: Listens for intentional user speed changes inside YouTube's player and remembers that playback speed for future videos from the same channel.
- **Strict End-of-Video & Playlist Stop**: Suppresses YouTube Up Next autoplay, `yt-playlist-manager` auto-advance inside **Watch Later (`list=WL`)** and saved creator playlists, and pauses playback cleanly at the end of every video with an on-player **Replay / Play Next / Dismiss** banner.
- **Below-Video Speed Control Bar**: Injects a compact speed selector beside the Subscribe button on YouTube watch pages.
- **Interactive Dark-Mode Web Workbench**: Built a React + Express simulation studio, channel rules manager, source inspector, and `.zip` packager styled in native dark slate (`#0B0F19`).
