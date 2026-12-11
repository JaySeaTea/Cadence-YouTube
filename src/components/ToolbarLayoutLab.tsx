import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Eye,
  Layers,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import thumbMusic from '../assets/images/thumb_music_session_1792776982151.jpg';
import thumbEducational from '../assets/images/thumb_educational_science_1792776982678.jpg';
import thumbPodcast from '../assets/images/thumb_podcast_lecture_1792776984218.jpg';
import thumbSystems from '../assets/images/thumb_systems_lecture_1792776984438.jpg';
import thumbLiveOrbital from '../assets/images/thumb_live_orbital_telemetry_1793158997775.jpg';

type DesignThemeVersion = 'v180-compact' | 'v180-unified' | 'v173-baseline';
type DeckPreviewMode = 'stacked' | 'expanded' | 'collapsed';
type ScenarioMode = 'vod' | 'live-dvr' | 'live-head' | 'ad';
type ViewportMode = 'two-column' | 'half-split' | 'tight-split';
type BaselineSourceMode = 'rule' | 'default';
type StopPreviewState = 'playing' | 'manual-paused' | 'auto-stopped';

interface ToolbarLayoutLabProps {
  onBackToSimulator: () => void;
}

const BASELINE_SCREENSHOT_PATH =
  '/assets/aistudio/Screenshot_2026-10-30_5.20.05_PM_7e59b7f6.png';

const UP_NEXT_ITEMS = [
  {
    id: 'up-1',
    title: 'Can You Pass My Architecture Quiz? 10 Systems Questions',
    channel: 'Systems Craft',
    verified: true,
    meta: '12K views · Streamed 48 min ago',
    duration: '1:29:31',
    thumb: thumbSystems,
  },
  {
    id: 'up-2',
    title: 'Why Low-Thrust Ion Trajectories Spiral Instead of Hohmann Transfer',
    channel: 'Orbital Mechanics Lab',
    verified: true,
    meta: '8.9K views · 6h ago',
    duration: '44:38',
    thumb: thumbEducational,
  },
  {
    id: 'up-3',
    title: 'Mobile Hardware & ChromeOS Silicon in a Post-ARM World',
    channel: 'The Longform Archive',
    verified: false,
    meta: '4.5K views · 11h ago',
    duration: '29:07',
    thumb: thumbPodcast,
  },
  {
    id: 'up-4',
    title: 'Autumn Modular Tape Session — Ambient Hardware Synthesis',
    channel: 'Velvet Room Sessions',
    verified: false,
    meta: '4.1K views · 9h ago',
    duration: '1:17:33',
    thumb: thumbMusic,
  },
  {
    id: 'up-5',
    title: 'LIVE: Lunar Relay Insertion Burn & Deep-Space Telemetry',
    channel: 'Orbital Mechanics Lab',
    verified: true,
    meta: '18K watching · Live',
    duration: 'LIVE',
    thumb: thumbLiveOrbital,
  },
];

function formatSpeed(speed: number): string {
  return speed.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1');
}

function formatCompactSpeed(speed: number): string {
  const n = Math.round(speed * 100) / 100;
  return String(n);
}

function clampSpeed(speed: number): number {
  return Math.round(Math.min(4.0, Math.max(0.25, speed)) * 100) / 100;
}

function formatCompactDuration(rawSec: number): string {
  const safeSec = Math.max(0, Math.round(rawSec || 0));
  if (safeSec < 60) return `${safeSec}s`;
  const totalMins = Math.max(1, Math.round(safeSec / 60));
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function formatExactMinutesSeconds(rawSec: number): string {
  const safeSec = Math.max(0, Math.round(rawSec || 0));
  if (safeSec < 60) return `${safeSec}s`;
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return secs > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${mins}m`;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function buildDurationSizerText(text: string): string {
  if (!text) return '';
  return text
    .replace(/@\s*[\d.]+×$/, '@ 8.88×')
    .replace(/\b\d([sm])\b/g, '88$1')
    .replace(/\d/g, '8');
}

const CadenceEmblem: React.FC = () => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
    <rect
      x="0.75"
      y="0.75"
      width="18.5"
      height="18.5"
      rx="4.5"
      fill="#0F172A"
      stroke="rgba(255,255,255,0.22)"
      strokeWidth="1"
    />
    <path d="M7.1 4.1L14.3 8.2L7.1 12.3V4.1Z" fill="#EF4444" />
    <rect x="3.5" y="14.2" width="13" height="2.4" rx="1.2" fill="#F8FAFC" />
    <path d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z" fill="#DC2626" />
  </svg>
);

const ReplayArcIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3.2 5.2H6.6V1.8" />
    <path d="M3.5 5.2A5.3 5.3 0 1 1 2.8 9.2" />
  </svg>
);

const SkipArcIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.8 5.2H9.4V1.8" />
    <path d="M12.5 5.2A5.3 5.3 0 1 0 13.2 9.2" />
  </svg>
);

const StopSquareIcon: React.FC<{ className?: string }> = ({ className = 'w-[11px] h-[11px]' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.6" />
  </svg>
);

const PlayTriangleIcon: React.FC<{ className?: string }> = ({ className = 'w-[11px] h-[11px]' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <polygon points="4.2,3.1 12.6,8 4.2,12.9" />
  </svg>
);

export const ToolbarLayoutLab: React.FC<ToolbarLayoutLabProps> = ({
  onBackToSimulator,
}) => {
  const [designVersion, setDesignVersion] =
    useState<DesignThemeVersion>('v180-compact');
  const [deckMode, setDeckMode] = useState<DeckPreviewMode>('stacked');
  const [scenario, setScenario] = useState<ScenarioMode>('vod');
  const [viewportMode, setViewportMode] = useState<ViewportMode>('two-column');
  const [baselineSource, setBaselineSource] =
    useState<BaselineSourceMode>('rule');
  const [savedRuleSpeed, setSavedRuleSpeed] = useState<number>(1.5);
  const defaultGlobalSpeed = 1.25;

  const [stopPreviewState, setStopPreviewState] =
    useState<StopPreviewState>('playing');
  const [showGlobalSavedRow3, setShowGlobalSavedRow3] = useState<boolean>(true);
  const [showDomXray, setShowDomXray] = useState<boolean>(false);

  const baselineSpeed =
    baselineSource === 'rule' ? savedRuleSpeed : defaultGlobalSpeed;
  const totalDurationSec = 860; // 14:20 video
  const [currentSec, setCurrentSec] = useState<number>(185);
  const [dvrLagSec, setDvrLagSec] = useState<number>(1320); // 22m behind live
  const [dvrCatchupBankedSec] = useState<number>(85);
  const [speed, setSpeed] = useState<number>(1.5);
  const [hasSessionOverride, setHasSessionOverride] = useState<boolean>(false);
  const [barToast, setBarToast] = useState<string | null>(null);
  const [seekFeedback, setSeekFeedback] = useState<string | null>(null);
  const [videoImgError, setVideoImgError] = useState<boolean>(false);
  const [thumbErrors, setThumbErrors] = useState<Record<string, boolean>>({});
  const [measuredBarWidth, setMeasuredBarWidth] = useState<number>(760);
  const [measuredExpandedHeight, setMeasuredExpandedHeight] = useState<number>(95);
  const [measuredCollapsedHeight, setMeasuredCollapsedHeight] = useState<number>(31);
  const [collapseTagline, setCollapseTagline] = useState<boolean>(false);
  const [compactBarTier, setCompactBarTier] = useState<number>(0);

  const barContainerRef = useRef<HTMLDivElement | null>(null);
  const expandedDeckRef = useRef<HTMLDivElement | null>(null);
  const collapsedDeckRef = useRef<HTMLDivElement | null>(null);
  const row1ContainerRef = useRef<HTMLDivElement | null>(null);
  const row1LeftRef = useRef<HTMLDivElement | null>(null);
  const brandFullMeasureRef = useRef<HTMLSpanElement | null>(null);
  const compactRowRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const seekTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
    };
  }, []);

  const isV180 =
    designVersion === 'v180-compact' || designVersion === 'v180-unified';
  const isCompactHeight = designVersion === 'v180-compact';
  const isAd = scenario === 'ad';
  const isLiveHead = scenario === 'live-head';
  const isLiveDvr = scenario === 'live-dvr';
  const effectiveSpeed = isAd ? 1.0 : isLiveHead && speed > 1.01 ? 1.0 : speed;
  const isAutoStopped = !isAd && !isLiveHead && !isLiveDvr && stopPreviewState === 'auto-stopped';
  const isManualResume = !isAd && stopPreviewState === 'manual-paused';

  const recomputeLayouts = () => {
    const barEl = barContainerRef.current;
    if (barEl) {
      const w = Math.round(barEl.getBoundingClientRect().width);
      if (w > 0) {
        setMeasuredBarWidth((prev) => (prev === w ? prev : w));
      }
    }
    const expEl = expandedDeckRef.current;
    if (expEl) {
      const h = Math.round(expEl.getBoundingClientRect().height);
      if (h > 0) {
        setMeasuredExpandedHeight((prev) => (prev === h ? prev : h));
      }
    }
    const colEl = collapsedDeckRef.current;
    if (colEl) {
      const h = Math.round(colEl.getBoundingClientRect().height);
      if (h > 0) {
        setMeasuredCollapsedHeight((prev) => (prev === h ? prev : h));
      }
    }

    const row1El = row1ContainerRef.current;
    const leftEl = row1LeftRef.current;
    if (row1El && leftEl) {
      const availableWidth = row1El.clientWidth;
      if (availableWidth > 0) {
        const leftWidth = Math.ceil(leftEl.getBoundingClientRect().width);
        const fullBrandWidth = Math.ceil(
          brandFullMeasureRef.current?.getBoundingClientRect().width || 206
        );
        const shouldCollapse = leftWidth + fullBrandWidth + 46 > availableWidth;
        setCollapseTagline((prev) => (prev === shouldCollapse ? prev : shouldCollapse));
      }
    }

    const compactEl = compactRowRef.current;
    if (compactEl && compactEl.clientWidth > 0) {
      const cLeft = compactEl.querySelector<HTMLElement>('[data-compact-left]');
      const savedEl = compactEl.querySelector<HTMLElement>('[data-compact-saved]');
      const brandSepEl = compactEl.querySelector<HTMLElement>('[data-compact-brand-sep]');
      const brandTagEl = compactEl.querySelector<HTMLElement>('[data-compact-brand-tagline]');
      const brandNameEl = compactEl.querySelector<HTMLElement>('[data-compact-brand-name]');
      const stopLabelEl = compactEl.querySelector<HTMLElement>('[data-compact-stop-label]');
      const sourceFullEl = compactEl.querySelector<HTMLElement>('[data-compact-source-full]');
      const sourceShortEl = compactEl.querySelector<HTMLElement>('[data-compact-source-short]');
      const adNoteEl = compactEl.querySelector<HTMLElement>('[data-compact-ad-note]');

      const hasSaved = Boolean(savedEl);
      let chosenTier = 4;

      for (let tier = 0; tier <= 4; tier++) {
        if (tier === 1 && !hasSaved) continue;

        if (savedEl) savedEl.style.display = tier >= 1 ? 'none' : 'inline-flex';
        if (brandSepEl) brandSepEl.style.display = tier >= 2 ? 'none' : 'inline-block';
        if (brandTagEl) brandTagEl.style.display = tier >= 2 ? 'none' : 'inline';
        if (stopLabelEl) stopLabelEl.style.display = tier >= 3 ? 'none' : 'inline';
        if (sourceFullEl) sourceFullEl.style.display = tier >= 3 ? 'none' : 'inline';
        if (sourceShortEl) sourceShortEl.style.display = tier >= 3 ? 'inline' : 'none';
        if (brandNameEl) brandNameEl.style.display = tier >= 4 ? 'none' : 'inline';

        const leftClipped = Boolean(cLeft && cLeft.scrollWidth > cLeft.clientWidth + 1);
        const adClipped = Boolean(adNoteEl && adNoteEl.scrollWidth > adNoteEl.clientWidth + 1);
        if (!leftClipped && !adClipped && compactEl.scrollWidth <= compactEl.clientWidth + 1) {
          chosenTier = tier;
          break;
        }
      }

      if (savedEl) savedEl.style.display = '';
      if (brandSepEl) brandSepEl.style.display = '';
      if (brandTagEl) brandTagEl.style.display = '';
      if (stopLabelEl) stopLabelEl.style.display = '';
      if (sourceFullEl) sourceFullEl.style.display = '';
      if (sourceShortEl) sourceShortEl.style.display = '';
      if (brandNameEl) brandNameEl.style.display = '';

      setCompactBarTier((prev) => (prev === chosenTier ? prev : chosenTier));
    }
  };

  useLayoutEffect(() => {
    recomputeLayouts();
  });

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => recomputeLayouts());
    if (barContainerRef.current) ro.observe(barContainerRef.current);
    if (row1ContainerRef.current) ro.observe(row1ContainerRef.current);
    if (row1LeftRef.current) ro.observe(row1LeftRef.current);
    if (compactRowRef.current) ro.observe(compactRowRef.current);
    const cLeft = compactRowRef.current?.querySelector<HTMLElement>('[data-compact-left]');
    if (cLeft) ro.observe(cLeft);

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => recomputeLayouts()).catch(() => {});
    }

    return () => ro.disconnect();
  }, [viewportMode, deckMode, designVersion, scenario, baselineSource, hasSessionOverride, stopPreviewState]);

  const triggerAmberToast = (msg: string) => {
    setBarToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setBarToast(null);
    }, 2400);
  };

  const triggerSeekNotice = (msg: string) => {
    setSeekFeedback(msg);
    if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
    seekTimerRef.current = window.setTimeout(() => {
      setSeekFeedback(null);
    }, 1800);
  };

  const handleSelectScenario = (next: ScenarioMode) => {
    setScenario(next);
    setBarToast(null);
    setStopPreviewState('playing');
    if (next === 'live-dvr') {
      setSpeed(2.0);
      setHasSessionOverride(Math.abs(2.0 - baselineSpeed) >= 0.015);
      setDvrLagSec(1320);
    } else if (next === 'live-head') {
      setSpeed(1.0);
      setHasSessionOverride(false);
    } else if (next === 'vod') {
      setSpeed(baselineSpeed);
      setHasSessionOverride(false);
    }
  };

  const applyRuleStatePreset = (
    nextBaseline: BaselineSourceMode,
    withOverride: boolean
  ) => {
    if (isAd || isLiveHead) {
      setScenario('vod');
    }
    const targetBase =
      nextBaseline === 'rule' ? savedRuleSpeed : defaultGlobalSpeed;
    setBaselineSource(nextBaseline);
    if (withOverride) {
      const overrideVal = Math.abs(targetBase - 1.75) < 0.015 ? 2.0 : 1.75;
      setSpeed(overrideVal);
      setHasSessionOverride(true);
    } else {
      setSpeed(targetBase);
      setHasSessionOverride(false);
    }
  };

  const handleSpeedClick = (targetSpeed: number) => {
    const clean = clampSpeed(targetSpeed);
    if (isAd) {
      triggerAmberToast('Speed locked during ad');
      return;
    }
    if (isLiveHead && clean > 1.01) {
      triggerAmberToast('Unavailable while synced at live end — rewind stream to speed up');
      return;
    }
    setBarToast(null);
    if (Math.abs(clean - baselineSpeed) < 0.015) {
      setSpeed(baselineSpeed);
      setHasSessionOverride(false);
    } else {
      setSpeed(clean);
      setHasSessionOverride(true);
    }
  };

  const handleResetSpeed = () => {
    if (isAd) {
      triggerAmberToast('Speed locked during ad');
      return;
    }
    setBarToast(null);
    setSpeed(isLiveHead ? 1.0 : baselineSpeed);
    setHasSessionOverride(false);
    triggerSeekNotice(
      `Reset to ${baselineSource === 'rule' ? 'Channel Rule' : 'Default'} (${formatSpeed(
        baselineSpeed
      )}×)`
    );
  };

  const handleSaveOrUpdateChannelRule = () => {
    if (isAd) {
      triggerAmberToast('Speed locked during ad');
      return;
    }
    const nextRuleSpd = clampSpeed(effectiveSpeed);
    setSavedRuleSpeed(nextRuleSpd);
    setBaselineSource('rule');
    setSpeed(nextRuleSpd);
    setHasSessionOverride(false);
    triggerSeekNotice(`Saved Rule · ${formatSpeed(nextRuleSpd)}×`);
  };

  const handleClearChannelRule = () => {
    if (isAd) {
      triggerAmberToast('Speed locked during ad');
      return;
    }
    setBaselineSource('default');
    if (!isLiveHead) {
      setSpeed(defaultGlobalSpeed);
      setHasSessionOverride(false);
    }
    triggerSeekNotice(
      `Cleared Rule · Default (${formatSpeed(defaultGlobalSpeed)}×)`
    );
  };

  const handleSkipDelta = (deltaSec: number) => {
    if (isAd) {
      triggerAmberToast('Skip locked during ad');
      return;
    }
    const sign = deltaSec > 0 ? '+' : '−';
    const absLabel = `${Math.abs(deltaSec)}s`;

    if (isLiveHead) {
      if (deltaSec < 0) {
        setScenario('live-dvr');
        setDvrLagSec(Math.abs(deltaSec));
        triggerSeekNotice(`Rewound ${absLabel} into DVR`);
      } else {
        triggerAmberToast('Stream is currently at live end');
      }
      return;
    }

    if (isLiveDvr) {
      const nextLag = Math.max(0, dvrLagSec - deltaSec);
      if (nextLag <= 2) {
        setDvrLagSec(0);
        setScenario('live-head');
        setSpeed(1.0);
        setHasSessionOverride(false);
        triggerSeekNotice('Synced to Live · 1.0×');
      } else {
        setDvrLagSec(nextLag);
        triggerSeekNotice(
          `${sign}${absLabel} · −${formatCompactDuration(nextLag)} DVR`
        );
      }
      return;
    }

    const nextTime = Math.min(
      totalDurationSec,
      Math.max(0, currentSec + deltaSec)
    );
    setCurrentSec(nextTime);
    if (nextTime < totalDurationSec - 1 && stopPreviewState === 'auto-stopped') {
      setStopPreviewState('playing');
    }
    triggerSeekNotice(`${sign}${absLabel} → ${formatClock(nextTime)}`);
  };

  const handleJumpToLive = () => {
    setDvrLagSec(0);
    setScenario('live-head');
    setSpeed(1.0);
    setHasSessionOverride(false);
    triggerSeekNotice('Jumped to Live · 1.0×');
  };

  const handleStopButtonPress = () => {
    if (isAd) {
      triggerAmberToast('Stop locked during ad');
      return;
    }
    if (isAutoStopped) return;
    if (isManualResume) {
      setStopPreviewState('playing');
      triggerSeekNotice('Resumed playback (Manual Stop cleared)');
    } else {
      setStopPreviewState('manual-paused');
      triggerSeekNotice('Manual Stop commanded · Autoplay suppressed');
    }
  };

  const durationBadge = (() => {
    if (isAd) {
      return { mode: 'ad' as const, text: 'Controls paused until ad ends', title: 'Playback controls locked during ad', clickable: false };
    }
    if (isLiveHead) {
      return {
        mode: 'live-head' as const,
        text: 'Live',
        title: 'Live broadcast · Synced at live edge',
        clickable: false,
      };
    }
    if (isLiveDvr) {
      const lagTxt = formatCompactDuration(dvrLagSec);
      if (effectiveSpeed > 1.02) {
        const catchupSec = Math.max(
          1,
          Math.round(dvrLagSec / (effectiveSpeed - 1.0))
        );
        return {
          mode: 'live-catchup' as const,
          text: `−${lagTxt} · Live in ${formatCompactDuration(catchupSec)}`,
          title: `Catching up at ${formatSpeed(effectiveSpeed)}× · Click to jump to live edge`,
          clickable: true,
        };
      }
      return {
        mode: 'live-behind' as const,
        text: `${lagTxt} behind Live`,
        title: 'Behind live · Increase speed above 1× to catch up, or click to jump to live edge',
        clickable: true,
      };
    }
    const remSec = Math.max(
      0,
      Math.round((totalDurationSec - currentSec) / effectiveSpeed)
    );
    return {
      mode: 'vod' as const,
      text: `${formatCompactDuration(remSec)} left`,
      title: 'Real wall-clock time remaining at active playback speed',
      clickable: false,
    };
  })();

  const savedTimeModel = (() => {
    if (isAd || isLiveHead) return null;
    if (isLiveDvr) {
      return {
        text: `Saved ${formatCompactDuration(dvrCatchupBankedSec)} (DVR)`,
        tone: 'positive' as const,
        title: 'Time saved so far catching up during Live DVR playback on this stream',
      };
    }
    const deltaSec = Math.round(totalDurationSec - totalDurationSec / effectiveSpeed);
    if (Math.abs(deltaSec) < 3) {
      return {
        text: '0s saved',
        tone: 'neutral' as const,
        title: 'Increase playback speed to unlock Cadence time savings',
      };
    }
    if (deltaSec > 0) {
      return {
        text: `Saves ${formatExactMinutesSeconds(deltaSec)}`,
        tone: 'positive' as const,
        title: 'Total potential wall-clock time saved at active playback setting',
      };
    }
    return {
      text: `+${formatExactMinutesSeconds(Math.abs(deltaSec))}`,
      tone: 'slower' as const,
      title: `Adds ${formatExactMinutesSeconds(Math.abs(deltaSec))} at ${formatSpeed(effectiveSpeed)}×`,
    };
  })();

  // Semantic Source Color Tokens (Shared 1:1 between Expanded & Collapsed)
  const sourceSemantic = (() => {
    if (isAd) {
      return {
        full: 'Sponsored Ad',
        short: 'Ad',
        labelClass: isV180 ? 'text-amber-300/90' : 'text-slate-400',
        rateClass: 'text-[#fdba74]',
      };
    }
    if (isLiveHead || isLiveDvr) {
      return {
        full: 'Streaming',
        short: 'Live',
        labelClass: isV180
          ? hasSessionOverride
            ? 'text-amber-300/90'
            : 'text-slate-300'
          : 'text-slate-400',
        rateClass: hasSessionOverride ? 'text-[#fdba74]' : 'text-slate-100',
      };
    }
    if (hasSessionOverride) {
      return {
        full: 'Session Override',
        short: 'Session',
        labelClass: isV180 ? 'text-amber-300/90' : 'text-slate-400',
        rateClass: 'text-[#fdba74]',
      };
    }
    if (baselineSource === 'rule') {
      return {
        full: 'Channel Rule',
        short: 'Rule',
        labelClass: isV180 ? 'text-sky-300/95' : 'text-slate-400',
        rateClass: isV180 ? 'text-sky-300' : 'text-slate-100',
      };
    }
    return {
      full: 'Default',
      short: 'Default',
      labelClass: 'text-slate-400',
      rateClass: 'text-slate-100',
    };
  })();

  const renderToastOverlay = () => {
    if (!barToast) return null;
    return (
      <div
        role="status"
        aria-live="polite"
        className="absolute bottom-[calc(100%+7px)] left-1/2 -translate-x-1/2 z-40 pointer-events-none inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111827] border border-amber-500/50 text-[11.5px] font-medium text-amber-200 whitespace-nowrap tabular-nums shadow-lg"
      >
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>{barToast}</span>
      </div>
    );
  };

  // Shared Vertical Hairline Divider across Expanded & Collapsed
  const renderVerticalDivider = (heightClass = 'h-3.5') => (
    <span
      className={`w-px ${heightClass} ${
        isV180 ? 'bg-slate-700/90' : 'bg-white/12'
      } shrink-0`}
      aria-hidden="true"
    />
  );

  // Shared Telemetry Strip Content (Used verbatim by both Expanded Row 1 and Collapsed Left)
  const textScaleClass = isCompactHeight
    ? 'text-[11px]'
    : isV180
      ? 'text-[11.5px]'
      : 'text-[11px]';
  const controlHeightClass = isCompactHeight ? 'h-5' : 'h-6';

  const renderSourceAndRate = (isCompactAbbreviated: boolean) => (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums">
      <span
        className={`font-sans font-medium ${textScaleClass} ${sourceSemantic.labelClass}`}
      >
        <span data-compact-source-full className={isCompactAbbreviated ? 'hidden' : ''}>
          {sourceSemantic.full}
        </span>
        <span data-compact-source-short className={isCompactAbbreviated ? '' : 'hidden'}>
          {sourceSemantic.short}
        </span>
      </span>
      <span className="text-slate-600" aria-hidden="true">
        ·
      </span>
      <span
        className={`inline-grid items-center font-mono font-semibold ${textScaleClass}`}
      >
        <span
          aria-hidden="true"
          className="col-start-1 row-start-1 invisible pointer-events-none select-none"
        >
          8.88×
        </span>
        <strong className={`col-start-1 row-start-1 font-semibold ${sourceSemantic.rateClass}`}>
          {formatCompactSpeed(effectiveSpeed)}×
        </strong>
      </span>
    </span>
  );

  const renderDurationSlot = (isCompactAdRef = false) => {
    if (!durationBadge.text) return null;
    if (durationBadge.mode === 'ad') {
      return (
        <span
          data-compact-ad-note={isCompactAdRef ? true : undefined}
          className="font-mono text-[11px] font-medium text-amber-300/90 whitespace-nowrap truncate"
          title={durationBadge.title}
        >
          {durationBadge.text}
        </span>
      );
    }
    return (
      <button
        type="button"
        disabled={!durationBadge.clickable}
        onClick={() => {
          if (durationBadge.clickable) handleJumpToLive();
        }}
        title={durationBadge.title || undefined}
        className={`inline-flex items-center gap-1.5 rounded ${textScaleClass} font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors ${
          durationBadge.clickable
            ? isV180
              ? `${controlHeightClass} px-2 border border-slate-700 bg-[#070A12]/90 text-slate-200 hover:bg-slate-800 hover:border-sky-400/60 cursor-pointer`
              : 'px-1.5 py-0.5 border border-slate-400/35 text-slate-100 hover:bg-white/15 hover:border-red-500/70 cursor-pointer'
            : durationBadge.mode === 'live-head'
              ? 'text-slate-100 font-semibold cursor-default'
              : 'text-slate-400 cursor-default'
        }`}
      >
        {durationBadge.mode !== 'vod' && (
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              durationBadge.mode === 'live-head' ? 'bg-red-500' : 'bg-amber-400'
            }`}
          />
        )}
        <span className="inline-grid items-center text-left">
          <span
            aria-hidden="true"
            className="col-start-1 row-start-1 invisible pointer-events-none select-none"
          >
            {buildDurationSizerText(durationBadge.text)}
          </span>
          <span className="col-start-1 row-start-1">{durationBadge.text}</span>
        </span>
      </button>
    );
  };

  // Shared Saved Time Readout (Used identically in Row 3 and Collapsed Left)
  const renderInlineSavedReadout = () => {
    if (!savedTimeModel) return null;
    return (
      <span
        title={savedTimeModel.title}
        className={`font-mono tabular-nums whitespace-nowrap shrink-0 ${textScaleClass} ${
          savedTimeModel.tone === 'positive'
            ? 'text-emerald-400 font-semibold'
            : savedTimeModel.tone === 'neutral'
              ? 'text-slate-500'
              : 'text-slate-400'
        }`}
      >
        {savedTimeModel.text}
      </span>
    );
  };

  // Shared Stop/Play Action Chip (100% consistent across Expanded Row 2 and Collapsed)
  const renderManualStopButton = (compactLabelOnly: boolean, withCompactAttr: boolean) => (
    <button
      type="button"
      disabled={isAutoStopped}
      aria-disabled={isAd ? true : undefined}
      onClick={handleStopButtonPress}
      className={`inline-flex items-center justify-center rounded-md font-sans font-semibold whitespace-nowrap shrink-0 transition-colors ${
        isV180 ? `${controlHeightClass} ${textScaleClass}` : 'text-[11px]'
      } ${
        compactLabelOnly
          ? 'px-1.5 gap-0'
          : isCompactHeight
            ? 'px-2 gap-1'
            : isV180
              ? 'px-2.5 gap-1.5'
              : 'px-2 py-0.5 gap-1.5'
      } ${
        isV180
          ? isAd
            ? 'bg-slate-900/75 border border-slate-700/70 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10 cursor-pointer'
            : isAutoStopped
              ? 'bg-slate-900/60 border border-slate-800 text-slate-500 opacity-45 cursor-default'
              : isManualResume
                ? 'bg-emerald-500/10 border border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/20 cursor-pointer'
                : 'bg-slate-900/90 border border-slate-600/80 text-slate-100 hover:border-red-500/60 hover:bg-red-500/12 hover:text-white cursor-pointer'
          : isAd
            ? 'bg-white/[0.04] border border-white/12 text-slate-200 opacity-40 hover:opacity-70 hover:bg-amber-500/10 cursor-pointer'
            : isAutoStopped
              ? 'bg-white/[0.04] border border-white/10 text-slate-200 opacity-40 cursor-default'
              : 'bg-white/[0.04] border border-white/12 text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer'
      }`}
      title={
        isAd
          ? 'Stop locked during ad'
          : isAutoStopped
            ? 'Playback already stopped at video end (Autoplay prevented)'
            : isManualResume
              ? 'Resume playback (Cadence Manual Stop active)'
              : 'Stop playback now & suppress autoplay (Cadence Manual Stop)'
      }
      aria-label={isManualResume ? 'Resume Playback' : 'Manual Stop'}
    >
      {isManualResume ? (
        <PlayTriangleIcon className={`${isCompactHeight ? 'w-2.5 h-2.5' : 'w-[11px] h-[11px]'} shrink-0`} />
      ) : (
        <StopSquareIcon className={`${isCompactHeight ? 'w-2.5 h-2.5' : 'w-[11px] h-[11px]'} shrink-0`} />
      )}
      <span
        data-compact-stop-label={withCompactAttr ? true : undefined}
        className={compactLabelOnly ? 'hidden' : ''}
      >
        {isManualResume ? 'Play' : 'Stop'}
      </span>
    </button>
  );

  // Shared ±0.05 Steppers Capsule (Matches Expanded Row 3 and Collapsed Mode!)
  const renderFineStepperCapsule = () => {
    const blockedDown = isAd;
    const blockedUp = isAd || (isLiveHead && effectiveSpeed + 0.05 > 1.01);

    return (
      <div
        role="group"
        aria-label="Adjust speed by 0.05×"
        className={
          isV180
            ? `inline-flex items-center ${controlHeightClass} rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0`
            : 'inline-flex items-center rounded-md bg-white/[0.06] border border-white/15 overflow-hidden divide-x divide-white/12 shrink-0'
        }
      >
        <button
          type="button"
          onClick={() => handleSpeedClick(effectiveSpeed - 0.05)}
          title={
            blockedDown
              ? 'Speed locked during ad'
              : 'Decrease playback speed by 0.05× for this video session'
          }
          className={`h-full ${isCompactHeight ? 'px-1.5' : 'px-2'} font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            isV180 ? textScaleClass : 'py-0.5 text-[11px]'
          } ${
            blockedDown
              ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
              : 'text-slate-200 hover:bg-white/10 hover:text-white'
          }`}
        >
          −0.05
        </button>
        <button
          type="button"
          onClick={() => handleSpeedClick(effectiveSpeed + 0.05)}
          title={
            isAd
              ? 'Speed locked during ad'
              : blockedUp
                ? 'Unavailable while synced at live end — rewind stream to speed up'
                : 'Increase playback speed by 0.05× for this video session'
          }
          className={`h-full ${isCompactHeight ? 'px-1.5' : 'px-2'} font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            isV180 ? textScaleClass : 'py-0.5 text-[11px]'
          } ${
            blockedUp
              ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
              : 'text-slate-200 hover:bg-white/10 hover:text-white'
          }`}
        >
          +0.05
        </button>
      </div>
    );
  };

  // Shared Brand + Collapse/Expand Toggle (Matches Expanded Row 1 and Collapsed Right)
  const renderBrandWithChevron = (isCollapsedBar: boolean, compactTier = 0) => (
    <div className="inline-flex items-center gap-1.5 shrink-0 ml-auto">
      <button
        type="button"
        onClick={() => triggerSeekNotice('Opens Cadence Options & Channel Rules')}
        title="Cadence - YouTube at your speed (Click to open Options)"
        className={`inline-flex items-center gap-1.5 px-1.5 ${
          isCompactHeight ? 'py-0 h-5' : 'py-0.5'
        } rounded hover:bg-white/[0.06] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer group`}
      >
        <CadenceEmblem />
        <span
          data-compact-brand-name={isCollapsedBar ? true : undefined}
          className={`font-display font-bold tracking-[-0.015em] text-slate-50 group-hover:text-white ${textScaleClass} ${
            isCollapsedBar && compactTier >= 4 ? 'hidden' : ''
          }`}
        >
          Cadence
        </span>
        <span
          data-compact-brand-sep={isCollapsedBar ? true : undefined}
          aria-hidden="true"
          className={`inline-block w-[1.5px] h-3 rounded-full mx-0.5 bg-red-600 shrink-0 ${
            isCollapsedBar
              ? compactTier >= 2
                ? 'hidden'
                : ''
              : collapseTagline
                ? 'hidden'
                : ''
          }`}
        />
        <span
          data-compact-brand-tagline={isCollapsedBar ? true : undefined}
          className={`font-sans text-[10px] font-semibold tracking-[0.06em] italic text-slate-400 group-hover:text-slate-300 ${
            isCollapsedBar
              ? compactTier >= 2
                ? 'hidden'
                : ''
              : collapseTagline
                ? 'hidden'
                : ''
          }`}
        >
          YOUTUBE AT YOUR SPEED
        </span>
      </button>

      <button
        type="button"
        onClick={() =>
          setDeckMode((prev) =>
            prev === 'collapsed' ? 'expanded' : prev === 'expanded' ? 'collapsed' : 'expanded'
          )
        }
        className={`inline-flex items-center justify-center ${
          isCompactHeight ? 'w-5 h-5' : 'w-6 h-6'
        } rounded-md transition-colors shrink-0 cursor-pointer ${
          isV180
            ? 'border border-slate-700/85 bg-[#070A12]/90 text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-white'
            : 'border border-white/10 bg-white/[0.04] hover:bg-white/10 text-slate-300 hover:text-white'
        }`}
        title={isCollapsedBar ? 'Expand full Cadence toolbar' : 'Minimize Cadence toolbar'}
        aria-label={isCollapsedBar ? 'Expand Cadence toolbar' : 'Minimize Cadence toolbar'}
      >
        {isCollapsedBar ? (
          <ChevronDown className={`${isCompactHeight ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
        ) : (
          <ChevronUp className={`${isCompactHeight ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
        )}
      </button>
    </div>
  );

  // EXPANDED 3-ROW WATCH DECK
  const renderExpandedWatchDeck = (attachMeasureRefs: boolean) => {
    const presets = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
    const blockedBack = isAd;
    const blockedForward = isAd || isLiveHead;

    return (
      <div
        ref={(el) => {
          expandedDeckRef.current = el;
          if (attachMeasureRefs) barContainerRef.current = el;
        }}
        className={`relative overflow-hidden w-full rounded-xl ${
          isCompactHeight
            ? 'bg-[#0B0F19] border border-slate-700/90 px-3.5 pt-[7px] pb-[6px] shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
            : isV180
              ? 'bg-[#0B0F19] border border-slate-700/90 px-3.5 pt-2 pb-[7px] shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
              : 'bg-[#0B0F19] border border-slate-700/90 px-3.5 pb-2.5 pt-3'
        } text-xs text-slate-100`}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[2.5px] pointer-events-none"
          style={{
            background:
              'linear-gradient(270deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 32%, rgba(220, 38, 38, 0.14) 68%, rgba(220, 38, 38, 0) 100%)',
          }}
        />
        {renderToastOverlay()}

        {attachMeasureRefs && (
          <span
            ref={brandFullMeasureRef}
            aria-hidden="true"
            className="absolute left-0 top-0 invisible pointer-events-none select-none inline-flex items-center gap-1.5 text-[11.5px] whitespace-nowrap"
          >
            <CadenceEmblem />
            <span className="font-display font-bold tracking-[-0.015em]">Cadence</span>
            <span className="inline-block w-[1.5px] h-3 rounded-full mx-0.5 bg-red-600" />
            <span className="text-[10px] font-semibold tracking-[0.06em] italic">
              YOUTUBE AT YOUR SPEED
            </span>
          </span>
        )}

        {/* ROW 1: Source · Speed · Remaining | Brand + Collapse Toggle */}
        <div
          ref={attachMeasureRefs ? row1ContainerRef : undefined}
          className={`flex items-center justify-between gap-2 border-b ${
            isCompactHeight
              ? 'pb-[3px] border-slate-800/95'
              : isV180
                ? 'pb-1 border-slate-800/95'
                : 'pb-1.5 border-white/[0.06]'
          } whitespace-nowrap overflow-hidden`}
        >
          <div
            ref={attachMeasureRefs ? row1LeftRef : undefined}
            className="inline-flex items-center gap-2 min-w-0 shrink-0"
          >
            {renderSourceAndRate(false)}
            {durationBadge.text && (
              <>
                {renderVerticalDivider('h-3')}
                {renderDurationSlot(false)}
              </>
            )}
          </div>

          {renderBrandWithChevron(false, 0)}
        </div>

        {/* ROW 2: Presets Well (Left) | Seek Capsules + Stop (Right) */}
        <div
          className={`flex flex-nowrap items-center justify-between gap-2 ${
            isCompactHeight ? 'pt-[5px]' : isV180 ? 'pt-1.5' : 'pt-2'
          }`}
        >
          <div className="inline-flex items-center gap-1 shrink-0">
            {presets.map((spd) => {
              const active = !isAd && Math.abs(effectiveSpeed - spd) < 0.015;
              const blocked = isAd || (isLiveHead && spd > 1.01);
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => handleSpeedClick(spd)}
                  className={`${controlHeightClass} ${
                    isCompactHeight ? 'px-2' : 'px-2'
                  } rounded-md font-mono tabular-nums font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isV180 ? textScaleClass : 'text-xs'
                  } ${
                    active
                      ? isV180
                        ? 'border-[1.5px] border-rose-400/80 bg-slate-800/90 text-rose-100 hover:bg-slate-700/95 hover:border-rose-300 hover:text-white'
                        : 'bg-red-600 text-white'
                      : blocked
                        ? isV180
                          ? 'border border-slate-800/75 bg-slate-900/40 text-slate-500 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                          : 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                        : isV180
                          ? 'border border-slate-700/40 bg-slate-800/35 text-slate-400 hover:bg-slate-800/85 hover:border-slate-500/80 hover:text-white'
                          : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {formatSpeed(spd)}×
                </button>
              );
            })}
          </div>

          <div className="ml-auto inline-flex items-center gap-1.5 shrink-0">
            {/* Replay 60|30|10 Capsule */}
            <div
              className={`inline-flex items-center ${controlHeightClass} rounded-md overflow-hidden divide-x ${
                isV180
                  ? 'bg-[#070A12]/90 border border-slate-700/75 divide-slate-800'
                  : 'bg-white/[0.04] border border-white/10 divide-white/10'
              } ${blockedBack ? 'opacity-40' : ''}`}
            >
              <span
                aria-hidden="true"
                title="Replay seconds"
                className="px-1.5 h-full text-slate-400 inline-flex items-center justify-center select-none"
              >
                <ReplayArcIcon className="w-3 h-3" />
              </span>
              {[-60, -30, -10].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSkipDelta(sec)}
                  title={`Replay ${Math.abs(sec)} seconds`}
                  className={`h-full px-1.5 font-mono font-semibold tabular-nums text-slate-200 whitespace-nowrap cursor-pointer transition-colors ${
                    isV180 ? textScaleClass : 'text-[11px]'
                  } ${blockedBack ? '' : 'hover:bg-white/10 hover:text-white'}`}
                >
                  {Math.abs(sec)}
                </button>
              ))}
            </div>

            {/* Skip Ahead 10|30|60 Capsule */}
            <div
              className={`inline-flex items-center ${controlHeightClass} rounded-md overflow-hidden divide-x ${
                isV180
                  ? 'bg-[#070A12]/90 border border-slate-700/75 divide-slate-800'
                  : 'bg-white/[0.04] border border-white/10 divide-white/10'
              } ${blockedForward ? 'opacity-40' : ''}`}
            >
              {[10, 30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSkipDelta(sec)}
                  title={`Skip ahead ${sec} seconds`}
                  className={`h-full px-1.5 font-mono font-semibold tabular-nums text-slate-200 whitespace-nowrap cursor-pointer transition-colors ${
                    isV180 ? textScaleClass : 'text-[11px]'
                  } ${blockedForward ? '' : 'hover:bg-white/10 hover:text-white'}`}
                >
                  {sec}
                </button>
              ))}
              <span
                aria-hidden="true"
                title="Skip ahead seconds"
                className="px-1.5 h-full text-slate-400 inline-flex items-center justify-center select-none"
              >
                <SkipArcIcon className="w-3 h-3" />
              </span>
            </div>

            {isV180 && renderVerticalDivider('h-3.5')}
            {renderManualStopButton(false, false)}
          </div>
        </div>

        {/* ROW 3: Fine Steppers + Reset + Video Saved (Left) | Global Saved + Rule Slot (Right) */}
        <div
          className={`flex flex-nowrap items-center justify-between gap-2 border-t ${
            isCompactHeight
              ? 'pt-[5px] mt-[5px] border-slate-800/80'
              : isV180
                ? 'pt-1.5 mt-1.5 border-slate-800/80'
                : 'pt-2 mt-2 border-white/[0.05]'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 shrink-0">
            {renderFineStepperCapsule()}
            <button
              type="button"
              onClick={handleResetSpeed}
              disabled={!isAd && !hasSessionOverride}
              title={`Reset session override to ${
                baselineSource === 'rule' ? 'Channel Rule' : 'Default'
              } (${formatSpeed(baselineSpeed)}×)`}
              className={`${controlHeightClass} px-2 rounded-md border font-sans font-semibold whitespace-nowrap shrink-0 transition-colors ${
                isV180 ? textScaleClass : 'text-[11px]'
              } ${
                isAd
                  ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40 cursor-pointer'
                  : hasSessionOverride
                    ? isV180
                      ? 'border-amber-400/55 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20 cursor-pointer'
                      : 'border-red-500/60 text-slate-100 hover:bg-white/10 cursor-pointer'
                    : 'border-slate-800 text-slate-500 cursor-default opacity-55'
              }`}
            >
              Reset
            </button>

            {savedTimeModel && (
              <>
                {isV180 && renderVerticalDivider('h-3')}
                <span className={isV180 ? '' : 'pl-1'}>{renderInlineSavedReadout()}</span>
              </>
            )}
          </div>

          <div className="ml-auto inline-flex items-center gap-2 shrink-0">
            {showGlobalSavedRow3 && viewportMode !== 'tight-split' && (
              <>
                <span
                  className={`font-mono font-semibold tabular-nums text-emerald-400 whitespace-nowrap shrink-0 ${
                    isV180 ? textScaleClass : 'text-[11px]'
                  }`}
                  title="Daily time saved today"
                >
                  Saved 24m today
                </span>
                {renderVerticalDivider('h-3')}
              </>
            )}

            {/* Channel Rule Slot */}
            <div
              className={`inline-flex items-center gap-1.5 italic whitespace-nowrap shrink-0 ${
                isV180 ? textScaleClass : 'text-[11px]'
              }`}
            >
              {baselineSource === 'default' ? (
                <>
                  <span className="text-slate-400">No rule</span>
                  <button
                    type="button"
                    onClick={handleSaveOrUpdateChannelRule}
                    className={`${controlHeightClass} inline-flex items-center gap-1 px-2 rounded-md border italic font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isAd
                        ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40'
                        : isV180
                          ? 'border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20 hover:border-sky-300/60'
                          : 'border-white/12 bg-white/[0.04] text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Plus className="w-3 h-3 text-sky-400 not-italic shrink-0" />
                    <span>Save {formatCompactSpeed(effectiveSpeed)}× Rule</span>
                  </button>
                </>
              ) : hasSessionOverride && !isAd ? (
                <>
                  <span className="text-slate-400 tabular-nums">
                    Rule:{' '}
                    <strong
                      className={`font-mono not-italic font-semibold ${
                        isV180 ? 'text-sky-300' : 'text-slate-200'
                      }`}
                    >
                      {formatCompactSpeed(savedRuleSpeed)}×
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveOrUpdateChannelRule}
                    className={`${controlHeightClass} inline-flex items-center px-2 rounded-md border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 italic font-medium text-amber-200 transition-colors whitespace-nowrap cursor-pointer tabular-nums`}
                  >
                    Update → {formatCompactSpeed(effectiveSpeed)}×
                  </button>
                </>
              ) : (
                <>
                  <span className="text-slate-400 tabular-nums">
                    Rule:{' '}
                    <strong
                      className={`font-mono not-italic font-semibold ${
                        isV180 ? 'text-sky-300' : 'text-slate-200'
                      }`}
                    >
                      {formatCompactSpeed(savedRuleSpeed)}×
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearChannelRule}
                    className={`${controlHeightClass} inline-flex items-center gap-1 px-2 rounded-md border italic font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isAd
                        ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40'
                        : isV180
                          ? 'border-slate-700/85 bg-[#070A12]/80 text-slate-300 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-200'
                          : 'border-white/12 bg-white/[0.04] text-slate-300 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-200'
                    }`}
                  >
                    <span>Clear ×</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // COLLAPSED 1-ROW WATCH DECK (1:1 Shared Primitives with Expanded)
  const renderCollapsedWatchDeck = (attachMeasureRefs: boolean) => {
    const blockedBack = isAd;
    const blockedForward = isAd || isLiveHead;

    return (
      <div
        ref={(el) => {
          collapsedDeckRef.current = el;
          if (attachMeasureRefs) barContainerRef.current = el;
        }}
        className={`relative overflow-hidden w-full rounded-xl ${
          isCompactHeight
            ? 'bg-[#0B0F19] border border-slate-700/90 px-3 pt-[5px] pb-[4px] shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
            : isV180
              ? 'bg-[#0B0F19] border border-slate-700/90 px-3 pt-[5px] pb-1 shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
              : 'bg-[#0B0F19] border border-slate-700/90 px-3 py-1.5'
        } text-xs text-slate-100`}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[2.5px] pointer-events-none"
          style={{
            background:
              'linear-gradient(270deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 32%, rgba(220, 38, 38, 0.14) 68%, rgba(220, 38, 38, 0) 100%)',
          }}
        />
        {renderToastOverlay()}

        <div
          ref={compactRowRef}
          className={`relative flex flex-nowrap items-center justify-between gap-2 ${
            isCompactHeight ? 'min-h-5' : isV180 ? 'min-h-6' : 'min-h-[26px]'
          } overflow-hidden`}
        >
          {/* Left Telemetry Cluster */}
          <div data-compact-left className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            {renderSourceAndRate(compactBarTier >= 3)}

            {durationBadge.text && (
              <>
                {renderVerticalDivider('h-3')}
                {renderDurationSlot(true)}
              </>
            )}

            {savedTimeModel && (
              <span
                data-compact-saved
                className={
                  compactBarTier >= 1
                    ? 'hidden'
                    : 'inline-flex items-center gap-1.5 shrink-0'
                }
              >
                {renderVerticalDivider('h-3')}
                {renderInlineSavedReadout()}
              </span>
            )}
          </div>

          {/* Center-Right Control Cluster: [Speed Well] | [Seek Capsule] | [Stop] */}
          <div className="inline-flex items-center gap-1.5 shrink-0 ml-auto">
            {renderFineStepperCapsule()}

            {renderVerticalDivider('h-3.5')}

            <div
              role="group"
              aria-label="Replay or skip ahead 10 seconds"
              className={
                isV180
                  ? `inline-flex items-center ${controlHeightClass} rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0`
                  : 'inline-flex items-center rounded-md bg-slate-950/60 border border-white/12 overflow-hidden divide-x divide-white/12 shrink-0'
              }
            >
              <button
                type="button"
                onClick={() => handleSkipDelta(-10)}
                title={isAd ? 'Skip locked during ad' : 'Replay 10 seconds'}
                aria-label="Replay 10 seconds"
                className={`h-full inline-flex items-center gap-1 px-2 font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isV180 ? textScaleClass : 'py-0.5 text-[11px]'
                } ${
                  blockedBack
                    ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <ReplayArcIcon className="w-3 h-3 text-slate-400 shrink-0" />
                <span>10</span>
              </button>
              <button
                type="button"
                onClick={() => handleSkipDelta(10)}
                title={
                  isAd
                    ? 'Skip locked during ad'
                    : isLiveHead
                      ? 'Stream is currently at live end'
                      : 'Skip ahead 10 seconds'
                }
                aria-label="Skip ahead 10 seconds"
                className={`h-full inline-flex items-center gap-1 px-2 font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isV180 ? textScaleClass : 'py-0.5 text-[11px]'
                } ${
                  blockedForward
                    ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>10</span>
                <SkipArcIcon className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
            </div>

            {renderVerticalDivider('h-3.5')}

            {renderManualStopButton(compactBarTier >= 3, true)}
          </div>

          {/* Right Brand + Expand Chevron */}
          {renderBrandWithChevron(true, compactBarTier)}
        </div>
      </div>
    );
  };

  const isPresetNoRuleBase =
    !isAd && !isLiveHead && baselineSource === 'default' && !hasSessionOverride;
  const isPresetNoRuleOverride =
    !isAd && !isLiveHead && baselineSource === 'default' && hasSessionOverride;
  const isPresetRuleBase =
    !isAd && !isLiveHead && baselineSource === 'rule' && !hasSessionOverride;
  const isPresetRuleOverride =
    !isAd && !isLiveHead && baselineSource === 'rule' && hasSessionOverride;

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800/90">
        <div className="max-w-3xl">
          <div className="text-xs font-mono tabular-nums text-sky-400 mb-1.5">
            v1.8.0 Watch-Page Design System · Options-Matched Palette &amp; Expanded/Collapsed Parity
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 [text-wrap:balance]">
            v1.8.0 Unified Toolbar Layout Lab
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-400">
            Explore harmonized typography, shaded control capsules, vertical dividers, and
            calm Options-page semantic colors (<strong className="text-sky-300 font-semibold">Sky</strong>{' '}
            for saved <code className="font-mono text-xs text-sky-300">Channel Rule</code>,{' '}
            <strong className="text-amber-300 font-semibold">Amber</strong> for{' '}
            <code className="font-mono text-xs text-amber-300">Session Override</code>,{' '}
            <strong className="text-slate-200 font-semibold">White</strong> for{' '}
            <code className="font-mono text-xs text-slate-200">Default</code>, and{' '}
            <strong className="text-emerald-400 font-semibold">Emerald</strong> for time saved)
            locked 1:1 across Expanded and Collapsed states.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToSimulator}
          className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          ← Back to Full Simulator
        </button>
      </div>

      {/* Interactive Verification & Style Comparison Deck */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
        {/* Top Row: Visual Theme Comparison & Bar Mode */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center pb-4 border-b border-slate-800/80">
          <div className="xl:col-span-6 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-sky-400" />
              <span>Sizing &amp; Theme Comparison (Fits Above 103px CWS Fold)</span>
            </div>
            <div
              className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Design sizing and theme version"
            >
              <button
                type="button"
                onClick={() => setDesignVersion('v180-compact')}
                className={`px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  designVersion === 'v180-compact'
                    ? 'bg-red-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <div className="text-xs font-semibold leading-tight truncate">
                  Proposed Compact (~95px)
                </div>
                <div
                  className={`text-[10px] font-mono mt-0.5 truncate ${
                    designVersion === 'v180-compact' ? 'text-red-100' : 'text-slate-400'
                  }`}
                >
                  20px controls · Fits CWS fold
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDesignVersion('v180-unified')}
                className={`px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  designVersion === 'v180-unified'
                    ? 'bg-slate-700 text-white border border-slate-500/80'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <div className="text-xs font-semibold leading-tight truncate">
                  Current v1.8.0 (~113px)
                </div>
                <div className="text-[10px] font-mono mt-0.5 truncate text-slate-400">
                  24px controls · Spills ~10px
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDesignVersion('v173-baseline')}
                className={`px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  designVersion === 'v173-baseline'
                    ? 'bg-slate-700 text-white border border-slate-500/80'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <div className="text-xs font-semibold leading-tight truncate">
                  Prior Baseline
                </div>
                <div className="text-[10px] font-mono mt-0.5 truncate text-slate-400">
                  Old red chips · 24px rows
                </div>
              </button>
            </div>
          </div>

          <div className="xl:col-span-6 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Toolbar View (Expanded ↔ Collapsed Parity)</span>
            </div>
            <div
              className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Deck preview mode"
            >
              {(
                [
                  { id: 'stacked', label: 'Stacked Pair', sub: 'Both side-by-side' },
                  { id: 'expanded', label: 'Expanded Only', sub: '3-Row full deck' },
                  { id: 'collapsed', label: 'Collapsed Only', sub: '1-Row strip' },
                ] as const
              ).map((m) => {
                const active = deckMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDeckMode(m.id)}
                    className={`px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 border border-sky-400/55 text-sky-100'
                        : 'text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{m.label}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                      {m.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Middle Row: Scenario + Source Matrix */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
          <div className="xl:col-span-6 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">
              1. Playback Mode (VOD vs. Live DVR vs. Live Head vs. Ad)
            </div>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Playback scenario"
            >
              {(
                [
                  { id: 'vod', label: 'VOD Video', sub: 'Saves Xm Ys' },
                  { id: 'live-dvr', label: 'Live DVR (−22m)', sub: 'Saved X (DVR)' },
                  { id: 'live-head', label: 'Live Head', sub: 'Locked @ 1.0×' },
                  { id: 'ad', label: 'Sponsored Ad', sub: 'Controls locked' },
                ] as const
              ).map((sc) => {
                const active = scenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{sc.label}</div>
                    <div
                      className={`text-[10px] font-mono mt-0.5 leading-tight truncate ${
                        active ? 'text-red-100' : 'text-slate-400'
                      }`}
                    >
                      {sc.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-6 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">
              2. Semantic Source Color Comparison (Default vs. Channel Rule vs. Session)
            </div>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Channel rule and session override state presets"
            >
              <button
                type="button"
                onClick={() => applyRuleStatePreset('default', false)}
                className={`px-2 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  isPresetNoRuleBase
                    ? 'bg-slate-800 border border-slate-400/60 text-slate-100'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">
                  Default ({formatSpeed(defaultGlobalSpeed)}×)
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                  White baseline
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyRuleStatePreset('rule', false)}
                className={`px-2 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  isPresetRuleBase
                    ? 'bg-slate-800 border border-sky-400/60 text-sky-100'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight text-sky-300">
                  Channel Rule ({formatSpeed(savedRuleSpeed)}×)
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                  Sky blue accent
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyRuleStatePreset('default', true)}
                className={`px-2 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  isPresetNoRuleOverride
                    ? 'bg-slate-800 border border-amber-400/55 text-amber-100'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight text-amber-300">
                  No Rule + 1.75×
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                  Amber session
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyRuleStatePreset('rule', true)}
                className={`px-2 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  isPresetRuleOverride
                    ? 'bg-slate-800 border border-amber-400/55 text-amber-100'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight text-amber-300">
                  Rule + Override
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                  Sky Rule → Amber
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Toggles Row: Window Width + Stop State + Global Saved + X-Ray */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/90">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B0F19] border border-slate-800"
              role="group"
              aria-label="Simulated browser window width"
            >
              {(
                [
                  { id: 'two-column', label: 'Maximized / 2-Col (~760px)', icon: Columns2 },
                  { id: 'half-split', label: 'Snap Half-Width (~584px)', icon: Maximize2 },
                  { id: 'tight-split', label: 'Tight Split (~504px)', icon: Minimize2 },
                ] as const
              ).map((vw) => {
                const Icon = vw.icon;
                const active = viewportMode === vw.id;
                return (
                  <button
                    key={vw.id}
                    type="button"
                    onClick={() => setViewportMode(vw.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-800 text-white border border-slate-600'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{vw.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B0F19] border border-slate-800"
              role="group"
              aria-label="Stop button preview state"
            >
              {(
                [
                  { id: 'playing', label: 'Stop Ready' },
                  { id: 'manual-paused', label: 'Play (Manual)' },
                  { id: 'auto-stopped', label: 'End (Disabled)' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStopPreviewState(st.id)}
                  className={`px-2 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    stopPreviewState === st.id
                      ? 'bg-slate-800 text-white border border-slate-600'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowGlobalSavedRow3((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showGlobalSavedRow3
                  ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-300'
                  : 'bg-[#0B0F19] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Daily Saved: {showGlobalSavedRow3 ? 'Shown' : 'Hidden'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDomXray((x) => !x)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showDomXray
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                  : 'bg-[#0B0F19] border-slate-800 text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-sky-400" />
              <span>DOM X-Ray</span>
            </button>
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-400 flex items-center gap-3">
            <span>
              Bar: <strong className="text-slate-200">{measuredBarWidth}px</strong>
            </span>
            <span>
              Exp:{' '}
              <strong
                className={
                  measuredExpandedHeight <= 103 ? 'text-emerald-400' : 'text-amber-300'
                }
              >
                {measuredExpandedHeight}px
              </strong>
              <span className="text-slate-500">
                {' '}
                ({measuredExpandedHeight <= 103
                  ? `+${103 - measuredExpandedHeight}px inside 103px fold`
                  : `${measuredExpandedHeight - 103}px past 103px fold`})
              </span>
            </span>
            <span>
              Col: <strong className="text-sky-300">{measuredCollapsedHeight}px</strong> · Tier{' '}
              <strong className="text-sky-300">{compactBarTier}</strong>/4
            </span>
          </div>
        </div>
      </div>

      {/* Simulated Dark-Mode YouTube Watch Page (#0f0f0f) */}
      <div className="rounded-xl border border-slate-800 bg-[#0f0f0f] text-[#f1f1f1] overflow-hidden shadow-2xl">
        {/* Simulated YouTube Masthead */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-[#0f0f0f] border-b border-white/10 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 font-display font-bold text-sm tracking-tight text-white">
              <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-[#ff0033] text-white">
                <Play className="w-2.5 h-2.5 fill-current" />
              </span>
              <span>Premium</span>
            </div>
            <span className="hidden sm:inline font-mono text-[11px] text-neutral-400">
              youtube.com/watch?v=chrome_unboxed_01
            </span>
          </div>

          <div className="hidden md:flex items-center w-72 px-3.5 py-1.5 rounded-full bg-[#121212] border border-white/15 text-neutral-400 text-xs">
            Search
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-400">
            <span>
              {viewportMode === 'two-column'
                ? `2-Column · Bar ${measuredBarWidth}px`
                : viewportMode === 'half-split'
                  ? `Half-Width Split · Bar ${measuredBarWidth}px`
                  : `Tight Split · Bar ${measuredBarWidth}px`}
            </span>
          </div>
        </div>

        {/* #columns Container */}
        <div
          className={`p-4 sm:p-6 transition-all ${
            viewportMode === 'half-split'
              ? 'max-w-[632px] mx-auto border-x border-dashed border-white/10'
              : viewportMode === 'tight-split'
                ? 'max-w-[552px] mx-auto border-x border-dashed border-amber-400/25'
                : ''
          }`}
        >
          <div
            className={`relative grid grid-cols-1 ${
              viewportMode === 'two-column' ? 'lg:grid-cols-12 gap-6' : 'gap-6'
            } items-start`}
          >
            {/* LEFT COLUMN: #primary */}
            <div
              className={`${
                viewportMode === 'two-column' ? 'lg:col-span-8' : ''
              } min-w-0 ${
                showDomXray
                  ? 'outline-1 outline-dashed outline-sky-500/60 p-2 rounded-xl relative'
                  : ''
              }`}
            >
              {showDomXray && (
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono text-sky-300">
                  <span>#primary (main video + metadata column)</span>
                  <span>bar width: {measuredBarWidth}px</span>
                </div>
              )}

              {/* #player / #movie_player */}
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black select-none">
                {!videoImgError ? (
                  <img
                    src={BASELINE_SCREENSHOT_PATH}
                    alt="YouTube video frame from uploaded Chrome Unboxed watch page"
                    referrerPolicy="no-referrer"
                    onError={() => setVideoImgError(true)}
                    className="absolute -left-[0.6%] -top-[9.6%] w-[143.3%] h-[146.4%] max-w-none object-cover pointer-events-none"
                  />
                ) : (
                  <img
                    src={thumbPodcast}
                    alt="Fallback studio frame"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent px-3.5 pb-2.5 pt-8">
                  <progress
                    max={100}
                    value={
                      isAd
                        ? 38
                        : isLiveHead
                          ? 100
                          : isLiveDvr
                            ? 76
                            : Math.min(100, Math.round((currentSec / totalDurationSec) * 100))
                    }
                    className={`block h-1 w-full overflow-hidden rounded-full appearance-none bg-white/25 mb-2 [&::-webkit-progress-bar]:bg-white/25 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-value]:rounded-full ${
                      isAd
                        ? '[&::-webkit-progress-value]:bg-amber-400 [&::-moz-progress-bar]:bg-amber-400'
                        : '[&::-webkit-progress-value]:bg-[#ff0033] [&::-moz-progress-bar]:bg-[#ff0033]'
                    }`}
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/90">
                    <div className="flex items-center gap-2.5">
                      <span>▶</span>
                      {isAd ? (
                        <span className="text-amber-300 font-sans font-semibold">
                          Sponsored · 0:12 · Speed locked at 1.0×
                        </span>
                      ) : isLiveHead ? (
                        <span className="inline-flex items-center gap-1.5 font-sans font-semibold">
                          <span className="w-2 h-2 rounded-full bg-red-500" />
                          LIVE
                        </span>
                      ) : isLiveDvr ? (
                        <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-neutral-300">
                          <span className="w-2 h-2 rounded-full bg-neutral-400" />
                          LIVE · −{formatCompactDuration(dvrLagSec)}
                        </span>
                      ) : (
                        <span>
                          {formatClock(currentSec)} / {formatClock(totalDurationSec)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {seekFeedback && (
                        <span className="px-2 py-0.5 rounded bg-black/80 border border-white/20 text-white">
                          {seekFeedback}
                        </span>
                      )}
                      <span>{formatSpeed(effectiveSpeed)}×</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ytd-watch-metadata -> #above-the-fold */}
              <div
                className={`mt-3 ${
                  showDomXray
                    ? 'outline-1 outline-dashed outline-emerald-500/60 p-2.5 rounded-xl bg-emerald-950/10'
                    : ''
                }`}
              >
                {showDomXray && (
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-emerald-300">
                    <span>ytd-watch-metadata &gt; #above-the-fold</span>
                    <span>
                      {isV180 ? 'v1.8.0 Unified Obsidian Deck' : 'v1.7.3 Baseline Deck'}
                    </span>
                  </div>
                )}

                {/* Toolbar(s) Mounted Above #title */}
                <div className="mb-3 space-y-2.5">
                  {deckMode === 'stacked' ? (
                    <>
                      <div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                          <span>
                            EXPANDED STATE (3-ROW FULL DECK · {measuredExpandedHeight}px{' '}
                            {measuredExpandedHeight <= 103
                              ? `· Fits 103px CWS fold with ${103 - measuredExpandedHeight}px clearance`
                              : `· Spills ${measuredExpandedHeight - 103}px past 103px fold`}
                            )
                          </span>
                          <span>
                            {isCompactHeight
                              ? 'v1.8.0 Proposed Compact (20px controls)'
                              : isV180
                                ? 'v1.8.0 Current (24px controls)'
                                : 'Prior Baseline'}
                          </span>
                        </div>
                        {renderExpandedWatchDeck(true)}
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                          <span>COLLAPSED STATE (1-ROW STATUS STRIP · {measuredCollapsedHeight}px)</span>
                          <span>Identical {isCompactHeight ? '20px' : '24px'} control heights &amp; {isCompactHeight ? '11px' : '11.5px'} typography</span>
                        </div>
                        {renderCollapsedWatchDeck(false)}
                      </div>
                    </>
                  ) : deckMode === 'expanded' ? (
                    renderExpandedWatchDeck(true)
                  ) : (
                    renderCollapsedWatchDeck(true)
                  )}
                </div>

                {/* #title */}
                <div
                  className={`${
                    showDomXray
                      ? 'outline-1 outline-dashed outline-purple-400/55 px-2 py-1 rounded-md mb-2'
                      : ''
                  }`}
                >
                  {showDomXray && (
                    <div className="text-[10px] font-mono text-purple-300 mb-0.5">#title</div>
                  )}
                  <h2 className="text-[18px] sm:text-[20px] font-bold leading-snug text-[#f1f1f1] font-sans">
                    Googlebook: My Brutally Honest Thoughts After 1 Month
                  </h2>
                </div>

                {/* #top-row: #owner (left) + #actions (right) */}
                <div
                  className={`mt-2.5 flex items-center justify-between gap-3 flex-wrap ${
                    showDomXray
                      ? 'outline-1 outline-dashed outline-amber-400/60 p-2 rounded-lg bg-amber-950/10'
                      : ''
                  }`}
                >
                  {showDomXray && (
                    <div className="w-full text-[10px] font-mono text-amber-300 mb-1">
                      #top-row (untouched by Cadence)
                    </div>
                  )}

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 via-red-500 to-amber-400 p-0.5 shrink-0">
                      <div className="w-full h-full rounded-full bg-[#181818] flex items-center justify-center text-xs font-bold text-white">
                        CU
                      </div>
                    </div>

                    <div className="min-w-0 mr-1">
                      <div className="flex items-center gap-1 text-[15px] font-semibold text-[#f1f1f1] whitespace-nowrap">
                        <span>Chrome Unboxed</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      </div>
                      <div className="text-xs text-[#aaaaaa] whitespace-nowrap">
                        275K subscribers
                      </div>
                    </div>

                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#f1f1f1] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bell className="w-4 h-4" />
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center rounded-full bg-white/10 overflow-hidden">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 pl-3.5 pr-3 py-2 text-xs font-semibold text-[#f1f1f1] hover:bg-white/15 cursor-pointer tabular-nums"
                      >
                        <ThumbsUp className="w-4 h-4" />
                        <span>217</span>
                      </button>
                      <span className="w-px h-4 bg-white/20" />
                      <button
                        type="button"
                        aria-label="Dislike"
                        className="pl-3 pr-3.5 py-2 text-[#f1f1f1] hover:bg-white/15 cursor-pointer"
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      aria-label="Share"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#f1f1f1] cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 scale-x-[-1]" />
                    </button>

                    <button
                      type="button"
                      aria-label="Ask"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#f1f1f1] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Save"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#f1f1f1] cursor-pointer"
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="More actions"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#f1f1f1] cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* #bottom-row: Description Box */}
                <div className="mt-3 p-3 rounded-xl bg-white/[0.08] text-xs leading-relaxed text-[#f1f1f1]">
                  <div className="font-semibold text-[#f1f1f1] tabular-nums">
                    2.1K views &nbsp;1h ago &nbsp;<span className="text-[#aaaaaa]">5 products</span>
                  </div>
                  <p className="mt-1 text-[#e5e5e5] line-clamp-2">
                    Join Chrome Unboxed Plus for access to our private Discord, an ad-free website
                    experience, AMAs, exclusive giveaways, and more! Start your 7-day trial:{' '}
                    <span className="text-[#3ea6ff]">https://chromeunboxed.com/join/</span>
                  </p>
                  <span className="inline-block mt-1 font-semibold text-white">...more</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: #secondary (Up Next Sidebar) */}
            {viewportMode === 'two-column' && (
              <aside className="lg:col-span-4 relative z-20 bg-[#0f0f0f] space-y-3">
                <div className="flex items-center gap-2 overflow-hidden">
                  {['All', 'Learning', 'Related', 'For you', 'Recently uploaded'].map(
                    (chip, i) => (
                      <span
                        key={chip}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                          i === 0
                            ? 'bg-[#f1f1f1] text-[#0f0f0f] font-semibold'
                            : 'bg-white/10 text-[#f1f1f1]'
                        }`}
                      >
                        {chip}
                      </span>
                    )
                  )}
                </div>

                <div className="space-y-2.5">
                  {UP_NEXT_ITEMS.map((item) => (
                    <div key={item.id} className="flex gap-2.5 items-start">
                      <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-neutral-900 shrink-0">
                        {!thumbErrors[item.id] ? (
                          <img
                            src={item.thumb}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setThumbErrors((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-neutral-500">
                            <Play className="w-5 h-5" />
                          </div>
                        )}
                        <span
                          className={`absolute bottom-1 right-1 px-1 py-0.5 rounded text-[10px] font-mono tabular-nums text-white ${
                            item.duration === 'LIVE' ? 'bg-red-600 font-semibold' : 'bg-black/85'
                          }`}
                        >
                          {item.duration}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-[#f1f1f1] line-clamp-2 leading-snug">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#aaaaaa] truncate">{item.channel}</div>
                        <div className="text-[11px] text-[#aaaaaa] truncate tabular-nums">
                          {item.meta}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            )}
          </div>
        </div>
      </div>

      {/* v1.8.0 Design Recommendations Breakdown (Synced to Options Page Vibe) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-800/90 bg-[#111827] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100">
              1. Semantic Colors (Options Palette)
            </h3>
            <span className="text-xs font-mono text-sky-400">Calm Contrast</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Borrows directly from Cadence Options panels without neon clutter:
          </p>
          <div className="space-y-1.5 pt-1 text-xs font-mono tabular-nums">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-slate-400" /> Default
              </span>
              <span className="text-slate-100">1.25× (White)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-400" /> Channel Rule
              </span>
              <span className="text-sky-300">1.5× (Sky Blue)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Session Override
              </span>
              <span className="text-amber-300">1.75× (Amber)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Time Saved
              </span>
              <span className="text-emerald-400">Saves / DVR</span>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-800/90 bg-[#111827] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100">
              2. Shaded Capsules &amp; Dividers
            </h3>
            <span className="text-xs font-mono text-amber-400">24px Height Lock</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Balances quick-select speed keys against unified recessed action capsules across
            Expanded and Collapsed bars:
          </p>
          <ul className="space-y-1.5 pt-1 text-xs text-slate-300">
            <li>
              <strong className="text-slate-100">Quick-Select Speeds:</strong>{' '}
              Quiet <code className="font-mono text-slate-300">slate-800/35</code> keys brighten on hover;
              active speed matches Watch Later (<code className="font-mono text-rose-300">rose-400/80</code> rim).
            </li>
            <li>
              <strong className="text-slate-100">Steppers &amp; Seek:</strong>{' '}
              <code className="font-mono text-slate-300">bg-[#070A12]/90</code> recessed obsidian for{' '}
              <code className="font-mono">±0.05</code>, <code className="font-mono">↺ 10 | 10 ↻</code>, and{' '}
              <code className="font-mono">60/30/10</code>.
            </li>
            <li>
              <strong className="text-slate-100">Stop Chip:</strong>{' '}
              <code className="font-mono text-rose-300">slate-900</code> with subtle red hover tint.
            </li>
          </ul>
        </div>

        <div className="p-5 rounded-xl border border-slate-800/90 bg-[#111827] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100">
              3. Unified Typography Scale
            </h3>
            <span className="text-xs font-mono text-emerald-400">1:1 Parity</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Eliminates the slight <code className="font-mono">11px</code> vs{' '}
            <code className="font-mono">12px</code> drift when collapsing the bar:
          </p>
          <ul className="space-y-1.5 pt-1 text-xs text-slate-300">
            <li>
              <strong className="font-display text-slate-100">Plus Jakarta Sans:</strong> Brand
              wordmark (<code className="font-mono">11.5px</code> bold).
            </li>
            <li>
              <strong className="text-slate-100">Public Sans:</strong> Source labels,{' '}
              <code className="font-mono">Reset</code>, <code className="font-mono">Stop</code>,
              and italic Rule slot (<code className="font-mono">11.5px</code>).
            </li>
            <li>
              <strong className="font-mono text-slate-100">JetBrains Mono:</strong> Rates,
              timers, <code className="font-mono">±0.05</code>, <code className="font-mono">±10s</code>{' '}
              and Saved durations (<code className="font-mono">11.5px</code> tabular-nums).
            </li>
          </ul>
        </div>
      </div>

      {/* Reference Drawer: Uploaded Issue #18 Captures */}
      <details className="bg-[#111827] border border-slate-800/90 rounded-xl group">
        <summary className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs font-semibold text-slate-300 cursor-pointer select-none">
          <span className="inline-flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-400" />
            View Historical Issue #18 Reference Screen Grabs (Why Above-#title Deck Was Adopted)
          </span>
          <span className="text-slate-500 group-open:rotate-180 transition-transform">▾</span>
        </summary>
        <div className="px-5 pb-5 pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              label: 'Screen Grab Alpha — 2-Column Overflow Behind #secondary',
              src: '/assets/aistudio/Screen_Grab_Alpha_939c194f.png',
            },
            {
              label: 'Screen Grab Bravo — Chat Closed Overflow Behind #secondary',
              src: '/assets/aistudio/Screen_Grab_Bravo_a3ca3e38.png',
            },
            {
              label: 'Screen Grab Charlie — Half-Width Wrapping & Truncated Owner',
              src: '/assets/aistudio/Screen_Grab_Charlie_f035fdd0.png',
            },
            {
              label: 'Clean YouTube Watch Page Baseline (Toolbar Off)',
              src: BASELINE_SCREENSHOT_PATH,
            },
          ].map((shot) => (
            <figure
              key={shot.src}
              className="rounded-lg border border-slate-800 bg-[#0B0F19] overflow-hidden"
            >
              <img
                src={shot.src}
                alt={shot.label}
                referrerPolicy="no-referrer"
                className="w-full h-auto block"
              />
              <figcaption className="px-3 py-2 text-xs text-slate-400 border-t border-slate-800">
                {shot.label}
              </figcaption>
            </figure>
          ))}
        </div>
      </details>
    </div>
  );
};
