# Privacy Policy — Cadence

**Extension Name:** Cadence — YouTube Speed Controller & Autoplay Stop  
**Effective Date:** October 31, 2026  
**Last Updated:** December 18, 2026  

---

## 1. Summary

**Cadence collects, transmits, sells, or shares zero personal or browsing data.**  
Every setting, category speed profile, and YouTube channel speed rule you configure stays 100% locally on your own computer inside your browser's local extension storage (`chrome.storage.local`). Cadence makes **zero third-party or off-YouTube network requests**, embeds no analytics or telemetry SDKs, and executes no remotely hosted code. When the **Show "Remove from Watch Later" on Video End** feature is enabled (on by default; toggleable in Options Panel `01`), Cadence makes direct same-origin requests solely to YouTube (`*.youtube.com`) using your active YouTube session to check whether the finished video is on your Watch Later list and, if you click **Remove from Watch Later**, to remove it.

---

## 2. Information Stored Locally on Your Device

To perform its single purpose—controlling YouTube playback speeds per channel, providing a below-video control bar, converting YouTube Shorts URLs to the standard watch player, and stopping automatic playlist progression at the end of videos—Cadence stores only the following configuration data in **`chrome.storage.local`** on your device:

- **Extension Preferences (`settings`)**: Boolean toggles, display modes, and numeric defaults you choose in the extension popup or options page (such as per-channel speed activation, end-of-video stop behavior, collapsible watch toolbar state, Shorts-to-Watch conversion, Default Theater Mode options, saved-time readout modes, and Unlisted Channel Default speed).
- **Category Speed Profiles (`presets`)**: Numeric speed multipliers for reusable categories (e.g., *Music & Performance `1.0×`*, *Educational & Explainer `1.5×`*, *Podcast & Lecture `2.0×`*).
- **Saved Channel Speed Rules (`rules`)**: YouTube channel names, `@handles`, channel IDs, and playback speed preferences for channels where you explicitly click **Save Rule** in the Watch Bar, Popup, or Options page.
- **Local Saved-Time Analytics (`totalTimeSavedSec`, `savedTimeByDay`, `timeSavedSince`)**: Aggregate seconds saved and local calendar-day totals (`YYYY-MM-DD`) computed strictly on-device from accelerated playback, resettable at any time via **Reset Counter** in Options Panel `02`.
- **Update Notice State (`pendingUpdateNoticeVersion`, `dismissedUpdateNoticeVersion`)**: Tracks whether the one-time local "What's New" release banner for the installed version has been dismissed so it does not reappear across tabs.

### User-Initiated Local Backups & Reset
The Options page footer includes **Import JSON**, **Backup JSON**, and **Reset to Default Settings** buttons. Exporting creates a `.json` file directly in your local Downloads folder; importing reads a `.json` file you explicitly select from your computer. **Reset to Default Settings** restores default preferences and category profiles while preserving your Saved Channel Rules and Global Lifetime Saved Count. No data is ever uploaded to any server.

---

## 3. Data We Do Not Collect

Cadence **never** collects, logs, transmits, or accesses:
- Personally identifiable information (names, email addresses, account credentials, or IP addresses)
- Web browsing history outside active YouTube pages, or historical logs of videos watched
- Authentication cookies, session tokens, payment details, or private communications *(note: solely to authorize YouTube's own same-origin Watch Later requests inside your active tab, Cadence computes a temporary authorization header in memory from your YouTube session—it is never stored, logged, or sent outside `*.youtube.com`)*
- Analytics, crash telemetry, keystroke logs, or behavioral tracking metrics

---

## 4. Chrome Permissions & Host Access Justification

Cadence follows Chrome’s **Principle of Least Privilege** and requests only the minimum Manifest V3 permissions required to function on YouTube:

| Permission | Scope | Why It Is Required |
| :--- | :--- | :--- |
| **`storage`** | Local browser storage | Saves your per-channel playback speeds, category presets, and feature toggles locally in `chrome.storage.local` across browser restarts. |
| **`scripting`** | `*://*.youtube.com/*` only | Attaches Cadence’s speed controller and watch-page toolbar to already-open YouTube tabs immediately upon install, update, or popup interaction without forcing a manual page reload. |
| **Host Permission (`*://*.youtube.com/*`)** | YouTube pages only | Reads the active YouTube video’s channel metadata (`channelId`, `@handle`, channel title) and playback state on YouTube pages to apply your configured playback speed, mount the below-video control bar, convert `/shorts/` links to `/watch`, and pause playlist auto-advance when a video ends. |

Cadence does **not** request the `"tabs"` browsing-history permission, `<all_urls>`, cookies, webRequest, or identity permissions.

---

## 5. Third-Party Sharing, Same-Origin Requests & Remote Code

- **Zero Third-Party Transfers or Off-YouTube Requests**: Because no user data ever leaves your browser to any external server, no data is sold, rented, or transferred to third parties, advertisers, data brokers, or analytics providers. Cadence never contacts any domain outside `*://*.youtube.com/*`. The only network requests Cadence initiates are same-origin YouTube API calls when **Show "Remove from Watch Later" on Video End** is enabled (on by default and toggleable in Options Panel `01`):
  1. **Video-end membership check** (`/youtubei/v1/playlist/get_add_to_playlist`): Sent automatically when the End-of-Video banner opens (via natural video end, clicking **Stop**, or early End Cards when enabled) to check whether that video is saved to your Watch Later list. Skipped if the toggle is off, if you are already inside a Watch Later playlist or panel (`list=WL`), or if the status is already cached in memory for that tab session.
  2. **Click-triggered removal** (`/youtubei/v1/browse/edit_playlist`): Sent only when you explicitly click **Remove from Watch Later** to remove that video from your Watch Later list.
- **Zero Remote Code**: All JavaScript, HTML, CSS, and icon assets are packaged statically inside the extension archive in strict compliance with Manifest V3 policies.

---

## 6. Chrome Web Store User Data Policy Compliance

Cadence’s handling of browser APIs complies strictly with the [Chrome Web Store Developer Program Policies](https://developer.chrome.com/docs/webstore/program-policies/), including the **User Data Privacy** and **Limited Use** requirements. Any page state read from `*://*.youtube.com/*` is processed ephemerally in memory inside your browser tab solely to deliver user-facing playback controls and is never transmitted off your device.

---

## 7. Deleting Your Data

You retain complete control over all local extension data at any time:
1. Remove individual channel rules via **Clear ×** in the Watch Bar or **Remove** on Cadence’s **Options** page, or erase saved-time history via **Reset Counter** in Options Panel `02`.
2. Uninstalling Cadence from your browser’s extensions page automatically and permanently deletes all data stored in `chrome.storage.local`.

---

## 8. Changes to This Policy & Contact

If Cadence ever introduces optional features that affect local storage or browser permissions, this Privacy Policy and the extension’s versioned changelog will be updated prior to release.

For questions, bug reports, or privacy inquiries, please open an issue in the project’s public GitHub repository.
