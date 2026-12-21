import {
  CategoryPreset,
  ChannelRule,
  ExtensionSettings,
  ReleaseNoteEntry,
} from '../types/extension';

export const EXTENSION_VERSION = '1.8.2';
export const DEFAULT_TOTAL_TIME_SAVED_SEC = 52340; // 14h 32m 20s

export const RELEASE_NOTES: ReleaseNoteEntry[] = [
  {
    version: '1.8.2',
    date: 'Dec 20, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Live DVR catch-up fix, faster Watch Bar patching, smarter Shorts sync & modularized builds.',
    highlights: [
      {
        title: 'Live DVR Catch-Up Completion (#53)',
        detail:
          'Kept catch-up active until YouTube confirms live head (with buffer-pin and 15s safety guards) instead of stopping slightly behind live.',
      },
      {
        title: 'Smoother Watch Bar & Adaptive Scheduling',
        detail:
          'Switched to incremental DOM patching, batched rAF layout reads, adaptive heartbeat tiers, and disconnected the Shorts observer on /watch pages.',
      },
      {
        title: 'Modular Build Pipeline & Unit Tests',
        detail:
          'Bundled readable MV3 extension scripts via esbuild at build time with automated unit tests and versioned release ZIP archives.',
      },
    ],
  },
  {
    version: '1.8.1',
    date: 'Dec 17, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Thumbnail click rescue, global video preview blocking & recycled Shorts card link fix.',
    highlights: [
      {
        title: 'Disable Video Previews Fixes',
        detail:
          'Fixed blocked thumbnail clicks when YouTube video previews are active and applied blocking across creator feeds.',
      },
      {
        title: 'Recycled Shorts Link Protection',
        detail:
          'Validated converted Shorts hrefs during sweeps and clicks so recycled YouTube cards always open the clicked video.',
      },
      {
        title: 'Security & Privacy Hardening',
        detail:
          'Escaped Watch Bar HTML attribute tooltips and clarified same-origin Watch Later requests in PRIVACY.md.',
      },
    ],
  },
  {
    version: '1.8.0',
    date: 'Dec 13, 2026',
    tier: 'feature',
    notify: true,
    bannerSummary:
      'Collapsible Watch Bar, Theater Mode Options, 1-Click Watch Later Removal & Time Saved Charts.',
    highlights: [
      {
        title: 'Collapsible Watch Bar',
        detail:
          'Shrink to a sleek single-row bar with speed, ±10s skip, and stop controls still anchored.',
      },
      {
        title: 'Theater Mode Options',
        detail:
          'Automatically open videos in Theater Mode (Off · Shorts Only · Always).',
      },
      {
        title: '1-Click Watch Later Removal',
        detail:
          'Remove watched videos right from the End-of-Video bar when detected in Watch Later.',
      },
      {
        title: 'Time Saved Charts & Polish',
        detail:
          'Added Watch Bar analytics deep-links, manual-stop Watch Later fixes, and unified typography.',
      },
    ],
  },
  {
    version: '1.7.3',
    date: 'Dec 5, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Live DVR saved-time tracking, 1.0× default live lock & Premiere Replay-as-VOD fixes.',
    highlights: [
      {
        title: 'Live DVR Saved-Time Tracking',
        detail:
          'Accumulates time saved during active Live DVR catch-up with reliable session tail flushes.',
      },
      {
        title: 'Live Streams Default to 1.0×',
        detail:
          'Active live streams and Live DVR rewinds open cleanly at 1.0× while VODs use Channel Rules and defaults.',
      },
      {
        title: 'Diagnostic HUD & Premiere Fixes',
        detail:
          'Shift+Click the Watch Bar logo for live telemetry and seamless Premiere to Replay VOD handoff.',
      },
    ],
  },
  {
    version: '1.7.2',
    date: 'Nov 21, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Stabilized per-video savings readout, Popup analytics link & Firefox manifest update.',
    highlights: [
      {
        title: 'Stabilized Saves Readout',
        detail:
          'Eliminated 1-second ping-pong flicker on per-video saved-time counters during steady playback.',
      },
      {
        title: 'Popup Analytics Deep-Link',
        detail:
          'Click the emerald Saved readout in the Toolbar Popup footer to jump straight to Panel 02 charts.',
      },
      {
        title: 'Firefox Manifest Compliance',
        detail:
          'Shortened the Firefox display name to satisfy Mozilla Add-ons listing length requirements.',
      },
    ],
  },
  {
    version: '1.7.1',
    date: 'Nov 19, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Daily & monthly Time Saved charts, collapsible Options panels & dual readout settings.',
    highlights: [
      {
        title: 'Historical Time Saved Analytics',
        detail:
          'Added local daily tracking powering Weekly, 4-Week, Monthly Trend, and 12-Week Consistency views.',
      },
      {
        title: '4-Panel Collapsible Options',
        detail:
          'Streamlined Options into compact collapsible panels with live summaries and Expand All.',
      },
      {
        title: 'Configurable Saved-Time Readouts',
        detail:
          'Set Daily, Total, or Off saved-time display independently for the Toolbar Popup and Watch Bar.',
      },
    ],
  },
  {
    version: '1.7.0',
    date: 'Nov 18, 2026',
    tier: 'feature',
    notify: true,
    bannerSummary:
      'Cadence visual re-brand, 45%-progress emblem & refined End-of-Video action hierarchy.',
    highlights: [
      {
        title: '45%-Progress Cadence Emblem',
        detail:
          'Updated extension icons, Popup, Options, and Watch Bar with the signature red play and progress emblem.',
      },
      {
        title: 'Crimson Accent Rules & Lockups',
        detail:
          'Added 2.5px gradient accent rules and muted YOUTUBE AT YOUR SPEED brand lockups across surfaces.',
      },
      {
        title: 'End-of-Video Action Hierarchy',
        detail:
          'Promoted YouTube Home alongside neutral Replay/Play Next and coral-outlined Watch Later removal.',
      },
    ],
  },
  {
    version: '1.6.0 - 1.6.2',
    date: 'Nov 17, 2026',
    tier: 'feature',
    notify: true,
    bannerSummary:
      'Watch Later cleanup, Disable Video Previews, tracking start dates & Firefox MV3 build.',
    highlights: [
      {
        title: 'End-of-Video Watch Later Cleanup',
        detail:
          'Added 1-click YouTube Home navigation and Watch Later removal inside the stopped-playback overlay.',
      },
      {
        title: 'Disable Video Previews Toggle',
        detail:
          'Added a feed control in Popup and Options to silence distracting hover previews across YouTube.',
      },
      {
        title: 'Firefox MV3 & Tracking Dates',
        detail:
          'Introduced Firefox Manifest V3 packaging alongside Time Saved since timestamp tracking.',
      },
    ],
  },
  {
    version: '1.5.1',
    date: 'Nov 1, 2026',
    tier: 'patch',
    notify: false,
    bannerSummary:
      'Slowed playback support on non-DVR live streams with automatic catch-up reset.',
    highlights: [
      {
        title: 'Non-DVR Live Slowdown Support',
        detail:
          'Allowed <1.0× playback speeds on rewind-disabled live streams with an inline Row 1 warning.',
      },
      {
        title: 'Automatic Live Catch-Up Reset',
        detail:
          'Resets cleanly back to 1.0× when playback reaches the live edge or when clicking the Row 1 notice.',
      },
    ],
  },
  {
    version: '1.5.0',
    date: 'Oct 31, 2026',
    tier: 'feature',
    notify: true,
    bannerSummary:
      'Minimal permissions, clean zero-rule fresh installs & 1-click Watch Bar rules.',
    highlights: [
      {
        title: 'Least-Privilege Permissions',
        detail:
          'Dropped tabs and activeTab permissions to remove browsing-history warnings on install.',
      },
      {
        title: 'Clean Zero-Rule Fresh Installs',
        detail:
          'New installs start with zero pre-seeded channel rules while upgrading existing user rules safely.',
      },
      {
        title: 'Explicit 1-Click Watch Bar Rules',
        detail:
          'Replaced background auto-remember mode with the explicit Watch Bar Rule slot so manual changes stay scoped.',
      },
    ],
  },
];

export type SemverTuple = [number, number, number];

export function parseSemverTuple(version: string | undefined | null): SemverTuple | null {
  const match = String(version || '').match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemverTuples(a: SemverTuple, b: SemverTuple): number {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

export function findReleaseNote(
  version: string | undefined | null,
  notes: ReleaseNoteEntry[] = RELEASE_NOTES
): ReleaseNoteEntry | undefined {
  const clean = String(version || '').trim();
  if (!clean) return undefined;
  const exact = notes.find((n) => n.version === clean);
  if (exact) return exact;
  const targetTuple = parseSemverTuple(clean);
  if (!targetTuple) return undefined;
  return notes.find((n) => {
    const t = parseSemverTuple(n.version);
    return t !== null && compareSemverTuples(t, targetTuple) === 0;
  });
}

export function getLatestNotifiableRelease(
  notes: ReleaseNoteEntry[] = RELEASE_NOTES
): ReleaseNoteEntry {
  return notes.find((n) => n.notify) || notes[0];
}

export function resolveCrossingNotifiableVersion(
  previousVersion: string | undefined | null,
  currentVersion: string | undefined | null,
  dismissedVersion: string | undefined | null,
  notes: ReleaseNoteEntry[] = RELEASE_NOTES
): string {
  const curr = String(currentVersion || '').trim();
  const currTuple = parseSemverTuple(curr);
  if (!currTuple) return '';

  const prevTuple = parseSemverTuple(previousVersion);
  const dismissedStr = String(dismissedVersion || '').trim();
  const dismissedTuple = parseSemverTuple(dismissedStr);

  for (const entry of notes) {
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

  // Fallback for future major/minor version bumps (e.g. 1.9.0) before RELEASE_NOTES is updated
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

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  perChannelSpeedEnabled: true,
  defaultSpeed: 1.0,
  stopAfterVideoEnds: true,
  showInPageControlBar: true,
  showSpeedToast: true,
  convertShortsToWatch: true,
  disableVideoPreviews: true,
  showWatchLaterRemoveAction: true,
  showEndBannerOnEndCards: false,
  defaultTheaterMode: 'off',
  watchBarCollapsed: false,
  popupTimeSavedDisplay: 'daily',
  barTimeSavedDisplay: 'daily',
  settingsSchemaVersion: 10,
};

export const DEFAULT_PRESETS: CategoryPreset[] = [
  {
    id: 'music',
    label: 'Music & Performance',
    description: 'Preserves natural pitch, rhythm, and studio mix timing.',
    speed: 1.0,
  },
  {
    id: 'educational',
    label: 'Educational & Explainer',
    description: 'Brisk comprehension pace for tutorials, science, and essays.',
    speed: 1.5,
  },
  {
    id: 'podcast',
    label: 'Podcast & Lecture',
    description: 'High-efficiency cadence for long-form conversations and seminars.',
    speed: 2.0,
  },
];

export const INITIAL_CHANNEL_RULES: ChannelRule[] = [
  {
    id: 'rule-velvet-room',
    channelName: 'Velvet Room Sessions',
    handle: '@velvetroomsessions',
    channelId: 'UC8velvetRoomMusic01',
    presetId: 'music',
    customSpeed: 1.0,
    updatedAt: '2026-10-23',
  },
  {
    id: 'rule-orbital-lab',
    channelName: 'Orbital Mechanics Lab',
    handle: '@orbitalmechanics',
    channelId: 'UC4orbitalLabEdu02',
    presetId: 'educational',
    customSpeed: 1.5,
    updatedAt: '2026-10-23',
  },
  {
    id: 'rule-longform-archive',
    channelName: 'The Longform Archive',
    handle: '@longformarchive',
    channelId: 'UC9longformPod03',
    presetId: 'podcast',
    customSpeed: 2.0,
    updatedAt: '2026-10-23',
  },
  {
    id: 'rule-systems-craft',
    channelName: 'Systems Craft',
    handle: '@systemscraft',
    channelId: 'UC2systemsCraft04',
    presetId: 'educational',
    customSpeed: 1.5,
    updatedAt: '2026-10-23',
  },
];
