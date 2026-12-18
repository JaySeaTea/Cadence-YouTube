import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  FastForward,
  Home,
  Lock,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CategoryPreset,
  CategoryPresetId,
  ChannelRule,
  ExtensionEventLog,
  ExtensionSettings,
  PlaylistContextMode,
  SavedTimeByDay,
  SimulatedVideo,
} from '../types/extension';
import {
  EXTENSION_VERSION,
  findReleaseNote,
  getLatestNotifiableRelease,
  resolveRuleSpeed,
  SIMULATED_VIDEOS,
} from '../data/initialData';
import { getTodaySavedSec } from '../utils/savedTimeAnalytics';

interface SimulatorWorkspaceProps {
  settings: ExtensionSettings;
  presets: CategoryPreset[];
  rules: ChannelRule[];
  logs: ExtensionEventLog[];
  totalTimeSavedSec?: number;
  savedTimeByDay?: SavedTimeByDay;
  pendingUpdateNotice?: string | null;
  onDismissUpdateNotice?: (sourceLabel?: string) => void;
  onSimulateUpdateNotice?: () => void;
  onAddTimeSaved?: (delta: number) => void;
  onUpdateSettings: (patch: Partial<ExtensionSettings>) => void;
  onSaveChannelRule: (
    video: Pick<SimulatedVideo, 'channelName' | 'handle' | 'channelId'>,
    speed: number,
    presetId: CategoryPresetId,
    sourceLabel: string
  ) => void;
  onClearChannelRule: (ruleId: string, channelName: string) => void;
  onAddLog: (action: string, detail: string) => void;
  onNavigateToRules: () => void;
  onNavigateToSavedAnalytics?: () => void;
  onOpenReleaseNotes?: () => void;
  onNavigateToLayoutLab?: () => void;
}

const CadenceEmblem: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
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

const ReplayArcIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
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

const SkipArcIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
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

const WatchLaterRemoveBookmarkIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinejoin="miter"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 3.5H15V16.75L10 13.4L5 16.75V3.5Z" />
    <path d="M7.5 8.25H12.5" strokeLinecap="round" />
  </svg>
);

const StopSquareIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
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

const PlayTriangleIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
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

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatSpeed(speed: number): string {
  return speed.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1');
}

function formatCompactSpeed(speed: number): string {
  const n = Math.round(speed * 100) / 100;
  return String(n);
}

function buildDurationSizerText(text: string): string {
  if (!text) return '';
  return text
    .replace(/@\s*[\d.]+×$/, '@ 8.88×')
    .replace(/\b\d([sm])\b/g, '88$1')
    .replace(/\d/g, '8');
}

function clampSpeed(speed: number): number {
  return Math.round(Math.min(4.0, Math.max(0.25, speed)) * 100) / 100;
}

function formatCompactDuration(rawSec: number): string {
  const safeSec = Math.max(0, Math.round(rawSec || 0));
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

function formatRemainingReadout(rawRemainingSec: number, speed: number): string {
  if (!Number.isFinite(rawRemainingSec) || rawRemainingSec < 0) return '';
  const safeRate = Math.max(0.25, speed || 1.0);
  const totalSec = Math.max(0, Math.round(rawRemainingSec / safeRate));
  return `${formatCompactDuration(totalSec)} left`;
}

function computeRawSavedTimeTotal(
  rawDurationSec: number,
  remainingSec: number,
  bankedSavedSec: number,
  speed: number
): number {
  const safeRate = Math.max(0.25, speed || 1.0);
  const remainingProjectedFloat =
    safeRate > 1.005 ? (remainingSec * (safeRate - 1.0)) / safeRate : 0;
  return Math.max(0, bankedSavedSec) + remainingProjectedFloat;
}

function formatTimeSavedDetail(
  rawDurationSec: number,
  speed: number,
  stabilizedTotalSec: number
): { text: string; tone: 'positive' | 'neutral' | 'slower'; title?: string } {
  const safeRate = Math.max(0.25, speed || 1.0);
  if (safeRate < 0.99) {
    const diffSec = Math.round(rawDurationSec / safeRate - rawDurationSec);
    return {
      text: `+${formatCompactDuration(diffSec)}`,
      tone: 'slower',
      title: `Adds ${formatCompactDuration(diffSec)} to total duration at ${formatSpeed(safeRate)}×`,
    };
  }
  const totalSaved = Math.max(0, Math.round(stabilizedTotalSec));
  if (totalSaved < 3) {
    return {
      text: '0s saved',
      tone: 'neutral',
      title: 'Increase speed above 1.0× to save time',
    };
  }
  return {
    text: `Saves ${formatCompactDuration(totalSaved)}`,
    tone: 'positive',
    title: 'Estimated wall-clock time saved on this video',
  };
}

function formatSteppedLiveDvrSaved(rawSec: number): string {
  const safeSec = Math.max(0, Number(rawSec) || 0);
  if (safeSec < 3) {
    return '';
  }
  if (safeSec < 5) {
    return '3s';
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

function formatLiveDvrSavedDetail(
  dvrEnabled: boolean,
  bankedSec: number
): { text: string; tone: 'positive' | 'neutral' | 'slower'; title: string } | null {
  if (!dvrEnabled) return null;
  const durLabel = formatSteppedLiveDvrSaved(bankedSec);
  if (!durLabel) return null;
  return {
    text: `Saved ${durLabel} (DVR)`,
    tone: 'positive',
    title: 'Time saved catching up in Live DVR',
  };
}

export const SimulatorWorkspace: React.FC<SimulatorWorkspaceProps> = ({
  settings,
  presets,
  rules,
  logs,
  totalTimeSavedSec,
  savedTimeByDay,
  pendingUpdateNotice,
  onDismissUpdateNotice,
  onSimulateUpdateNotice,
  onAddTimeSaved,
  onUpdateSettings,
  onSaveChannelRule,
  onClearChannelRule,
  onAddLog,
  onNavigateToRules,
  onNavigateToSavedAnalytics,
  onOpenReleaseNotes,
  onNavigateToLayoutLab,
}) => {
  const latestNotifiableRelease = getLatestNotifiableRelease();
  const activeUpdateNote = pendingUpdateNotice
    ? findReleaseNote(pendingUpdateNotice)
    : undefined;
  const [playlistMode, setPlaylistMode] = useState<PlaylistContextMode>('watch_later');
  const [currentVideoIndex, setCurrentVideoIndex] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(1440);
  const [liveEdgeTime, setLiveEdgeTime] = useState<number>(3600);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.5);
  const [sessionOverrideSpeed, setSessionOverrideSpeed] = useState<number | null>(null);
  const [bankedSavedSec, setBankedSavedSec] = useState<number>(0);
  const bankedSavedSecRef = useRef<number>(0);
  const unflushedSavedDeltaRef = useRef<number>(0);
  const [stoppedByCadence, setStoppedByCadence] = useState<boolean>(false);
  const [stoppedBannerReason, setStoppedBannerReason] = useState<'auto' | 'manual' | 'endcards'>('auto');
  const [simulatedEndCardsVisible, setSimulatedEndCardsVisible] = useState<boolean>(false);
  const [earlyEndCardsDismissed, setEarlyEndCardsDismissed] = useState<boolean>(false);
  const [compactStopBtn, setCompactStopBtn] = useState<boolean>(false);
  const [autoAdvancingCountdown, setAutoAdvancingCountdown] = useState<boolean>(false);
  const [playerToast, setPlayerToast] = useState<string | null>(null);
  const [playerToastWarning, setPlayerToastWarning] = useState<boolean>(false);
  const [barToast, setBarToast] = useState<string | null>(null);
  const [barToastReason, setBarToastReason] = useState<'live' | 'ad' | null>(null);
  const [popupToast, setPopupToast] = useState<{
    message: string;
    tone: 'success' | 'warning';
  } | null>(null);
  const [adRemainingSec, setAdRemainingSec] = useState<number>(0);
  const [showNativeGearMenu, setShowNativeGearMenu] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(true);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [collapseTagline, setCollapseTagline] = useState<boolean>(false);
  const [hideRow3GlobalSaved, setHideRow3GlobalSaved] = useState<boolean>(false);
  const [unconvertedShortsActive, setUnconvertedShortsActive] = useState<boolean>(false);
  const [liveDvrEnabled, setLiveDvrEnabled] = useState<boolean>(true);
  const [nonDvrRuleClamped, setNonDvrRuleClamped] = useState<boolean>(false);
  const [liveStreamEndedAsVod, setLiveStreamEndedAsVod] = useState<boolean>(false);
  const [finishedLiveDurationSec, setFinishedLiveDurationSec] = useState<number>(3600);
  const [watchLaterRemoved, setWatchLaterRemoved] = useState<boolean>(false);
  const [stoppedBannerTier, setStoppedBannerTier] = useState<number>(0);
  const [compactBarTier, setCompactBarTier] = useState<number>(0);
  const [playerWidthMode, setPlayerWidthMode] = useState<'split' | 'theater'>('split');
  const [isShortsOriginVideo, setIsShortsOriginVideo] = useState<boolean>(false);
  const [manualTheaterOverrideVideoId, setManualTheaterOverrideVideoId] = useState<string | null>(
    null
  );
  const [displayedBannerReason, setDisplayedBannerReason] = useState<'auto' | 'manual' | 'endcards'>(
    'auto'
  );
  const [bannerCopyFadeOut, setBannerCopyFadeOut] = useState<boolean>(false);
  const bannerCopyFadeTokenRef = useRef<number>(0);
  const bannerCopyFadeTimerRef = useRef<number | null>(null);

  const currentTimeRef = useRef<number>(1440);
  const liveEdgeRef = useRef<number>(3600);
  const adRemainingRef = useRef<number>(0);
  const savedStabilityRef = useRef<{
    videoId: string;
    rate: number;
    durationSec: number;
    lastVideoSec: number | null;
    lastWallMs: number;
    lastDisplayedSec: number | null;
  }>({
    videoId: '',
    rate: 0,
    durationSec: 0,
    lastVideoSec: null,
    lastWallMs: 0,
    lastDisplayedSec: null,
  });
  const [stabilizedVodSavedSec, setStabilizedVodSavedSec] = useState<number>(0);
  const wasBehindLiveRef = useRef<boolean>(false);
  const liveDvrEnabledRef = useRef<boolean>(true);
  const nonDvrRuleClampedRef = useRef<boolean>(false);
  const sessionOverrideRef = useRef<number | null>(null);
  const baselineSpeedRef = useRef<number>(1.0);
  const toastTimerRef = useRef<number | null>(null);
  const barToastTimerRef = useRef<number | null>(null);
  const popupToastTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextPulseTimeRef = useRef<number>(0);
  const row1Ref = useRef<HTMLDivElement | null>(null);
  const row1LeftRef = useRef<HTMLDivElement | null>(null);
  const brandFullSizerRef = useRef<HTMLSpanElement | null>(null);
  const row2Ref = useRef<HTMLDivElement | null>(null);
  const row2ButtonsRef = useRef<HTMLDivElement | null>(null);
  const row2SeekGroupRef = useRef<HTMLDivElement | null>(null);
  const stopLabelSizerRef = useRef<HTMLSpanElement | null>(null);
  const row3Ref = useRef<HTMLDivElement | null>(null);
  const row3LeftRef = useRef<HTMLDivElement | null>(null);
  const row3RuleRef = useRef<HTMLDivElement | null>(null);
  const row3GlobalSavedSizerRef = useRef<HTMLSpanElement | null>(null);
  const compactRowRef = useRef<HTMLDivElement | null>(null);
  const stoppedBannerRef = useRef<HTMLDivElement | null>(null);

  const watchBarCollapsed = Boolean(settings.watchBarCollapsed);

  const syncTime = (val: number) => {
    currentTimeRef.current = val;
    setCurrentTime(val);
  };

  const syncLiveEdge = (val: number) => {
    liveEdgeRef.current = val;
    setLiveEdgeTime(val);
  };

  const syncAdRemaining = (val: number) => {
    adRemainingRef.current = val;
    setAdRemainingSec(val);
  };

  const isHomeBrowseMode = playlistMode === 'youtube_home';
  const currentVideo = SIMULATED_VIDEOS[currentVideoIndex];
  const isLiveStream = Boolean(currentVideo.isLiveStream) && !liveStreamEndedAsVod;
  const activeDurationSec =
    currentVideo.isLiveStream && liveStreamEndedAsVod
      ? finishedLiveDurationSec
      : currentVideo.durationSec;
  const isAdPlaying = !isHomeBrowseMode && adRemainingSec > 0;
  const shortsConvertEnabled = settings.enabled && settings.convertShortsToWatch !== false;
  const isVerticalViewportStage =
    !isHomeBrowseMode &&
    (isShortsOriginVideo || Boolean(currentVideo.isVerticalShort)) &&
    !isAdPlaying;

  const matchedRule = rules.find(
    (r) =>
      (r.channelId && r.channelId === currentVideo.channelId) ||
      r.handle.toLowerCase() === currentVideo.handle.toLowerCase() ||
      r.channelName.toLowerCase() === currentVideo.channelName.toLowerCase()
  );

  const baselineSpeed =
    settings.enabled && settings.perChannelSpeedEnabled
      ? resolveRuleSpeed(matchedRule, presets, settings.defaultSpeed)
      : 1.0;
  const activeBaselineSpeed = isLiveStream ? 1.0 : baselineSpeed;

  sessionOverrideRef.current = sessionOverrideSpeed;
  baselineSpeedRef.current = activeBaselineSpeed;
  liveDvrEnabledRef.current = liveDvrEnabled;
  nonDvrRuleClampedRef.current = nonDvrRuleClamped;

  const clearBarToast = () => {
    if (barToastTimerRef.current) {
      window.clearTimeout(barToastTimerRef.current);
      barToastTimerRef.current = null;
    }
    setBarToast(null);
    setBarToastReason(null);
  };

  const triggerBarToast = (message: string, reason: 'live' | 'ad' = 'live') => {
    if (!settings.enabled || !settings.showInPageControlBar) return;
    setBarToast(message);
    setBarToastReason(reason);
    if (barToastTimerRef.current) window.clearTimeout(barToastTimerRef.current);
    barToastTimerRef.current = window.setTimeout(() => {
      setBarToast(null);
      setBarToastReason(null);
    }, 2400);
  };

  const triggerToast = (message: string, forceShow = false, isWarning = false) => {
    if (!settings.enabled) return;
    if (!forceShow && !settings.showSpeedToast) return;
    setPlayerToast(message);
    setPlayerToastWarning(isWarning);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setPlayerToast(null);
      setPlayerToastWarning(false);
    }, 2400);
  };

  const triggerPopupToast = (
    message: string,
    tone: 'success' | 'warning' = 'warning'
  ) => {
    setPopupToast({ message, tone });
    if (popupToastTimerRef.current) window.clearTimeout(popupToastTimerRef.current);
    popupToastTimerRef.current = window.setTimeout(() => {
      setPopupToast(null);
    }, 2800);
  };

  useEffect(() => {
    if (unconvertedShortsActive && shortsConvertEnabled) {
      setUnconvertedShortsActive(false);
      setIsShortsOriginVideo(true);
      triggerToast(`Converted /shorts/${currentVideo.id} → /watch player`, true);
      onAddLog(
        'Auto-converted /shorts/ route to standard Watch player',
        `Redirected /shorts/${currentVideo.id} → /watch?v=${currentVideo.id} via history-safe location.replace`
      );
    }
  }, [unconvertedShortsActive, shortsConvertEnabled, currentVideo.id]);

  useEffect(() => {
    setManualTheaterOverrideVideoId(null);
  }, [settings.defaultTheaterMode]);

  useEffect(() => {
    if (isHomeBrowseMode || !settings.enabled || unconvertedShortsActive) return;
    const theaterMode = settings.defaultTheaterMode || 'off';
    if (theaterMode === 'off') return;
    if (manualTheaterOverrideVideoId === currentVideo.id) return;

    let desiredMode: 'split' | 'theater' | null = null;
    if (theaterMode === 'always') {
      desiredMode = 'theater';
    } else if (theaterMode === 'shorts') {
      if (isShortsOriginVideo || currentVideo.isVerticalShort) {
        desiredMode = 'theater';
      } else if (!isAdPlaying) {
        desiredMode = 'split';
      }
    }

    if (desiredMode && playerWidthMode !== desiredMode) {
      setPlayerWidthMode(desiredMode);
    }
  }, [
    isHomeBrowseMode,
    settings.enabled,
    settings.defaultTheaterMode,
    currentVideo.id,
    currentVideo.isVerticalShort,
    isShortsOriginVideo,
    isAdPlaying,
    unconvertedShortsActive,
    manualTheaterOverrideVideoId,
    playerWidthMode,
  ]);

  useEffect(() => {
    if (isHomeBrowseMode) {
      setPlaybackSpeed(settings.defaultSpeed || 1.0);
      return;
    }
    if (!settings.enabled) {
      setPlaybackSpeed(1.0);
      return;
    }
    if (sessionOverrideSpeed !== null) {
      if (Math.abs(sessionOverrideSpeed - activeBaselineSpeed) < 0.015) {
        setSessionOverrideSpeed(null);
        setPlaybackSpeed(activeBaselineSpeed);
        return;
      }
      setPlaybackSpeed(sessionOverrideSpeed);
      return;
    }
    if (isLiveStream) {
      setPlaybackSpeed(1.0);
      return;
    }
    if (!settings.perChannelSpeedEnabled) {
      setPlaybackSpeed(1.0);
      return;
    }
    const target = resolveRuleSpeed(matchedRule, presets, settings.defaultSpeed);
    setPlaybackSpeed(target);
  }, [
    isHomeBrowseMode,
    currentVideo.id,
    isLiveStream,
    sessionOverrideSpeed,
    activeBaselineSpeed,
    settings.enabled,
    settings.perChannelSpeedEnabled,
    settings.defaultSpeed,
    matchedRule,
    presets,
  ]);

  const cancelBannerCopyFade = (nextReason?: 'auto' | 'manual' | 'endcards') => {
    bannerCopyFadeTokenRef.current += 1;
    if (bannerCopyFadeTimerRef.current !== null) {
      window.clearTimeout(bannerCopyFadeTimerRef.current);
      bannerCopyFadeTimerRef.current = null;
    }
    setBannerCopyFadeOut(false);
    if (nextReason) {
      setDisplayedBannerReason(nextReason);
    }
  };

  useEffect(() => {
    return () => {
      bannerCopyFadeTokenRef.current += 1;
      if (bannerCopyFadeTimerRef.current !== null) {
        window.clearTimeout(bannerCopyFadeTimerRef.current);
        bannerCopyFadeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!stoppedByCadence) {
      cancelBannerCopyFade(stoppedBannerReason);
      return;
    }
    if (displayedBannerReason === stoppedBannerReason) {
      return;
    }
    if (displayedBannerReason === 'endcards' && stoppedBannerReason === 'auto') {
      const token = ++bannerCopyFadeTokenRef.current;
      if (bannerCopyFadeTimerRef.current !== null) {
        window.clearTimeout(bannerCopyFadeTimerRef.current);
      }
      setBannerCopyFadeOut(true);
      bannerCopyFadeTimerRef.current = window.setTimeout(() => {
        if (bannerCopyFadeTokenRef.current !== token) return;
        setDisplayedBannerReason('auto');
        setBannerCopyFadeOut(false);
        bannerCopyFadeTimerRef.current = null;
      }, 150);
      return () => {
        if (bannerCopyFadeTokenRef.current === token && bannerCopyFadeTimerRef.current !== null) {
          window.clearTimeout(bannerCopyFadeTimerRef.current);
          bannerCopyFadeTimerRef.current = null;
        }
      };
    }
    cancelBannerCopyFade(stoppedBannerReason);
  }, [stoppedByCadence, stoppedBannerReason, displayedBannerReason]);

  const handleEnterYouTubeHome = () => {
    cancelBannerCopyFade('auto');
    setPlaylistMode('youtube_home');
    setUnconvertedShortsActive(false);
    setIsPlaying(false);
    syncAdRemaining(0);
    setSessionOverrideSpeed(null);
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setSimulatedEndCardsVisible(false);
    setEarlyEndCardsDismissed(false);
    setAutoAdvancingCountdown(false);
    setShowNativeGearMenu(false);
    setPlayerToast(null);
    setPlayerToastWarning(false);
    clearBarToast();
    setPopupToast(null);
    wasBehindLiveRef.current = false;
    const defaultSpd = settings.defaultSpeed || 1.0;
    setPlaybackSpeed(defaultSpd);
    onAddLog(
      'Returned to YouTube Home',
      `Cleared toolbar badge and reset player speed to ${formatSpeed(defaultSpd)}×`
    );
  };

  const selectVideo = (
    index: number,
    manualSource = true,
    overrideMode?: Exclude<PlaylistContextMode, 'youtube_home'>,
    startBehindSec = 0,
    keepShortsUnconverted = false,
    dvrEnabledOverride?: boolean,
    shortsOrigin = false
  ) => {
    const nextVid = SIMULATED_VIDEOS[index];
    const wasHome = playlistMode === 'youtube_home';
    if (overrideMode) {
      setPlaylistMode(overrideMode);
    } else if (wasHome) {
      setPlaylistMode('standalone');
    }

    const nextDvrEnabled =
      typeof dvrEnabledOverride === 'boolean' ? dvrEnabledOverride : liveDvrEnabled;
    if (typeof dvrEnabledOverride === 'boolean') {
      setLiveDvrEnabled(dvrEnabledOverride);
      liveDvrEnabledRef.current = dvrEnabledOverride;
    }
    setNonDvrRuleClamped(false);
    nonDvrRuleClampedRef.current = false;
    setLiveStreamEndedAsVod(false);
    setFinishedLiveDurationSec(nextVid.initialLiveEdgeSec || 3600);

    if (unflushedSavedDeltaRef.current >= 0.5) {
      const toFlush = Math.round(unflushedSavedDeltaRef.current);
      if (toFlush >= 1) onAddTimeSaved?.(toFlush);
      unflushedSavedDeltaRef.current = 0;
    }
    bankedSavedSecRef.current = 0;
    setBankedSavedSec(0);

    setUnconvertedShortsActive(keepShortsUnconverted);
    setIsShortsOriginVideo(Boolean(shortsOrigin || nextVid.isVerticalShort));
    setManualTheaterOverrideVideoId(null);
    setWatchLaterRemoved(false);
    setCurrentVideoIndex(index);
    syncAdRemaining(0);
    setSessionOverrideSpeed(null);
    clearBarToast();
    setPopupToast(null);
    if (nextVid.isLiveStream) {
      const startEdge = nextVid.initialLiveEdgeSec || 3600;
      const safeBehind = nextDvrEnabled ? Math.max(0, startBehindSec) : 0;
      syncLiveEdge(startEdge);
      syncTime(Math.max(0, startEdge - safeBehind));
      wasBehindLiveRef.current = nextDvrEnabled && safeBehind >= 3;
    } else {
      wasBehindLiveRef.current = false;
      syncTime(0);
    }
    cancelBannerCopyFade('auto');
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setSimulatedEndCardsVisible(false);
    setEarlyEndCardsDismissed(false);
    setAutoAdvancingCountdown(false);
    setShowNativeGearMenu(false);
    setIsPlaying(true);

    const rule = rules.find(
      (r) =>
        (r.channelId && r.channelId === nextVid.channelId) ||
        r.handle.toLowerCase() === nextVid.handle.toLowerCase() ||
        r.channelName.toLowerCase() === nextVid.channelName.toLowerCase()
    );

    if (settings.enabled && settings.perChannelSpeedEnabled) {
      const resolved = resolveRuleSpeed(rule, presets, settings.defaultSpeed);
      if (nextVid.isLiveStream) {
        setPlaybackSpeed(1.0);
        if (Math.abs(resolved - 1.0) > 0.015) {
          triggerToast(`1.0× · Live (Rule ${formatSpeed(resolved)}× for VOD)`);
          onAddLog(
            `Locked live stream at 1.0× (${formatSpeed(resolved)}× rule preserved for VODs)`,
            `${nextVid.channelName} (${nextVid.handle}) · Active live streams stay 1.0× until manually accelerated`
          );
        } else {
          triggerToast('1.0× · Live');
          onAddLog(
            'Locked live stream at 1.0×',
            `${nextVid.channelName} (${nextVid.handle}) · Live broadcast`
          );
        }
      } else {
        setPlaybackSpeed(resolved);
        const presetObj =
          rule && rule.presetId !== 'custom'
            ? presets.find((p) => p.id === rule.presetId)
            : undefined;
        const descriptor = presetObj
          ? presetObj.label
          : rule
            ? 'Saved Channel Rule'
            : 'Default Speed';
        triggerToast(`${formatSpeed(resolved)}× · ${descriptor}`);
        onAddLog(
          `Locked ${formatSpeed(resolved)}× on loadstart (0ms)`,
          `${nextVid.channelName} (${nextVid.handle}) · ${descriptor}`
        );
      }
    } else if (manualSource) {
      setPlaybackSpeed(1.0);
    }
  };

  const playSubtleCadenceTick = (speed: number) => {
    if (audioMuted || isHomeBrowseMode) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new window.AudioContext();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const now = ctx.currentTime;
      const interval = Math.max(0.18, 0.55 / speed);
      if (now - nextPulseTimeRef.current >= interval) {
        nextPulseTimeRef.current = now;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const baseFreq =
          currentVideo.suggestedCategory === 'music'
            ? 330
            : currentVideo.suggestedCategory === 'educational'
              ? 440
              : 260;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
      }
    } catch {
      // Ignore Web Audio blocks if not yet interacted
    }
  };

  const finishSimulatedAd = (skippedManually = false) => {
    syncAdRemaining(0);
    if (barToastReason === 'ad') {
      clearBarToast();
    }
    setPopupToast(null);
    const activeSession = sessionOverrideRef.current;
    const restoredTarget =
      activeSession !== null ? activeSession : baselineSpeedRef.current;
    const liveBehindNow =
      isLiveStream &&
      (wasBehindLiveRef.current || liveEdgeRef.current - currentTimeRef.current >= 3);
    const effectivePostAd =
      isLiveStream && !liveBehindNow && restoredTarget > 1.01 ? 1.0 : restoredTarget;

    if (settings.enabled) {
      if (activeSession !== null) {
        triggerToast(`Restored Session ${formatSpeed(effectivePostAd)}×`);
        onAddLog(
          `${skippedManually ? 'Skipped ad' : 'Mid-roll ad finished'} — restored Session ${formatSpeed(effectivePostAd)}×`,
          `Preserved session speed override across ad break on "${currentVideo.title}"`
        );
      } else if (settings.perChannelSpeedEnabled && Math.abs(effectivePostAd - 1.0) > 0.015) {
        triggerToast(`${formatSpeed(effectivePostAd)}× · ${matchedRule ? 'Channel Rule' : 'Default'}`);
        onAddLog(
          `${skippedManually ? 'Skipped ad' : 'Ad finished'} — restored ${formatSpeed(effectivePostAd)}×`,
          `Re-applied ${matchedRule ? 'saved channel rule' : 'default speed'} for ${currentVideo.channelName}`
        );
      } else {
        onAddLog(
          skippedManually ? 'Skipped simulated ad' : 'Simulated ad finished',
          `Resumed "${currentVideo.title}" at ${formatSpeed(effectivePostAd)}×`
        );
      }
    }
  };

  const handleStartSimulatedAd = () => {
    if (isHomeBrowseMode) return;
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setAutoAdvancingCountdown(false);
    setShowNativeGearMenu(false);
    if (barToastReason === 'live') {
      clearBarToast();
    }
    syncAdRemaining(5);
    setIsPlaying(true);
    const preservedNote =
      sessionOverrideSpeed !== null
        ? `Session override (${formatSpeed(sessionOverrideSpeed)}×) preserved for post-ad restore`
        : matchedRule
          ? `Channel rule (${formatSpeed(baselineSpeed)}×) held until ad finishes`
          : 'Ad playing at 1.0×';
    onAddLog('Mid-roll ad started (1.0× speed lock)', preservedNote);
  };

  useEffect(() => {
    if (isHomeBrowseMode) return;
    if (!isPlaying && !isLiveStream && adRemainingRef.current <= 0) return;

    const tickMs = 100;
    const interval = window.setInterval(() => {
      if (isLiveStream) {
        const nextEdge = liveEdgeRef.current + tickMs / 1000;
        syncLiveEdge(nextEdge);
      }

      if (adRemainingRef.current > 0) {
        if (isLiveStream && liveEdgeRef.current - currentTimeRef.current >= 3) {
          wasBehindLiveRef.current = true;
        }
        if (isPlaying) {
          playSubtleCadenceTick(1.0);
          const nextAd = Math.max(0, adRemainingRef.current - tickMs / 1000);
          if (nextAd <= 0.02) {
            finishSimulatedAd(false);
          } else {
            syncAdRemaining(nextAd);
          }
        }
        return;
      }

      if (isLiveStream) {
        const nextEdge = liveEdgeRef.current;
        const dvrOn = liveDvrEnabledRef.current;
        const lagBefore = Math.max(0, nextEdge - currentTimeRef.current);

        if (!dvrOn) {
          wasBehindLiveRef.current = false;
          if (isPlaying) {
            const clampedSubOne =
              nonDvrRuleClampedRef.current &&
              sessionOverrideRef.current === null &&
              playbackSpeed < 0.99;
            const effectiveLiveRate =
              playbackSpeed > 1.01 || clampedSubOne ? 1.0 : playbackSpeed;
            playSubtleCadenceTick(effectiveLiveRate);
            const candidateTime =
              currentTimeRef.current + (tickMs / 1000) * effectiveLiveRate;
            // Simulate non-DVR MSE buffer limit (~2.0s drift = ~8s wall time at 0.75×) forcing catch-up
            if (effectiveLiveRate < 0.99 && nextEdge - candidateTime >= 2.0) {
              syncTime(nextEdge);
              setNonDvrRuleClamped(true);
              nonDvrRuleClampedRef.current = true;
              setSessionOverrideSpeed(null);
              sessionOverrideRef.current = null;
              setPlaybackSpeed(
                baselineSpeedRef.current < 0.99 ? 1.0 : baselineSpeedRef.current
              );
              triggerToast('Caught up to Live · 1.0×', true, false);
              onAddLog(
                'Live stream forced catch-up — reset speed to 1.0×',
                `Non-DVR MSE buffer exhausted at ${formatSpeed(effectiveLiveRate)}× on "${currentVideo.title}" — cleared constant warning and synced to 1.0×`
              );
            } else if (candidateTime >= nextEdge - 0.05) {
              syncTime(nextEdge);
            } else {
              syncTime(candidateTime);
            }
          }
          return;
        }

        if (!wasBehindLiveRef.current && lagBefore >= 3) {
          wasBehindLiveRef.current = true;
        }

        if (isPlaying) {
          const currentlyAtHead = !wasBehindLiveRef.current && lagBefore <= 1.5;
          const effectiveLiveRate =
            currentlyAtHead && playbackSpeed > 1.01 ? 1.0 : playbackSpeed;
          playSubtleCadenceTick(effectiveLiveRate);

          const dtWall = tickMs / 1000;
          const rawAdvance = dtWall * effectiveLiveRate;
          if (!currentlyAtHead && effectiveLiveRate > 1.005) {
            const dtVideo = Math.min(Math.max(0, nextEdge - currentTimeRef.current), rawAdvance);
            const cappedDtVideo = Math.min(dtVideo, dtWall * effectiveLiveRate);
            const delta = (cappedDtVideo * (effectiveLiveRate - 1.0)) / effectiveLiveRate;
            if (delta > 0) {
              bankedSavedSecRef.current += delta;
              setBankedSavedSec(bankedSavedSecRef.current);
              unflushedSavedDeltaRef.current += delta;
              if (unflushedSavedDeltaRef.current >= 1.0) {
                const toFlush = Math.floor(unflushedSavedDeltaRef.current);
                onAddTimeSaved?.(toFlush);
                unflushedSavedDeltaRef.current -= toFlush;
              }
            }
          }

          const candidateTime = currentTimeRef.current + rawAdvance;
          if (candidateTime >= nextEdge - 0.15) {
            const wasCatchingUp = wasBehindLiveRef.current;
            wasBehindLiveRef.current = false;
            syncTime(nextEdge);
            if (unflushedSavedDeltaRef.current >= 0.5) {
              const toFlush = Math.round(unflushedSavedDeltaRef.current);
              if (toFlush >= 1) {
                onAddTimeSaved?.(toFlush);
                unflushedSavedDeltaRef.current = 0;
              }
            }
            if (wasCatchingUp) {
              const activeSession = sessionOverrideRef.current;
              const hadFastRate =
                playbackSpeed > 1.01 || (activeSession !== null && activeSession > 1.01);
              if (activeSession !== null && activeSession > 1.01) {
                setSessionOverrideSpeed(null);
                setPlaybackSpeed(baselineSpeedRef.current);
              }
              if (hadFastRate) {
                triggerToast('Caught up to Live · 1.0×');
              }
              onAddLog(
                'Caught up to Live — synced native LIVE badge (1.0×)',
                `Re-activated red LIVE badge and clamped playback to 1.0× on "${currentVideo.title}"`
              );
            }
          } else {
            syncTime(candidateTime);
          }
        }
        return;
      }

      playSubtleCadenceTick(playbackSpeed);

      if (playbackSpeed > 1.005) {
        const dtWall = tickMs / 1000;
        const dtVideo = Math.min(
          Math.max(0, activeDurationSec - currentTimeRef.current),
          dtWall * playbackSpeed
        );
        const cappedDtVideo = Math.min(dtVideo, dtWall * playbackSpeed);
        const delta = (cappedDtVideo * (playbackSpeed - 1.0)) / playbackSpeed;
        if (delta > 0) {
          bankedSavedSecRef.current += delta;
          setBankedSavedSec(bankedSavedSecRef.current);
          unflushedSavedDeltaRef.current += delta;
          if (unflushedSavedDeltaRef.current >= 1.0) {
            const toFlush = Math.floor(unflushedSavedDeltaRef.current);
            onAddTimeSaved?.(toFlush);
            unflushedSavedDeltaRef.current -= toFlush;
          }
        }
      }

      const nextTime = currentTimeRef.current + (tickMs / 1000) * playbackSpeed;
      if (nextTime >= activeDurationSec) {
        syncTime(activeDurationSec);
        setIsPlaying(false);

        if (unflushedSavedDeltaRef.current >= 0.5) {
          const toFlush = Math.round(unflushedSavedDeltaRef.current);
          if (toFlush >= 1) {
            onAddTimeSaved?.(toFlush);
            unflushedSavedDeltaRef.current = 0;
          }
        }

        if (settings.enabled && settings.stopAfterVideoEnds) {
          setStoppedBannerReason('auto');
          setStoppedByCadence(true);
          const contextLabel =
            playlistMode === 'watch_later'
              ? 'Watch Later playlist'
              : playlistMode === 'creator_playlist'
                ? 'Saved creator playlist'
                : 'Up Next autoplay';
          onAddLog(
            'Stopped playback at video end',
            `Blocked ${contextLabel} from advancing after "${currentVideo.title}"`
          );
        } else {
          setStoppedByCadence(false);
          setStoppedBannerReason('auto');
          setAutoAdvancingCountdown(true);
        }
      } else {
        syncTime(nextTime);
      }
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [
    isPlaying,
    isHomeBrowseMode,
    isLiveStream,
    adRemainingSec > 0,
    playbackSpeed,
    activeDurationSec,
    currentVideo.title,
    currentVideo.channelName,
    matchedRule,
    settings.enabled,
    settings.perChannelSpeedEnabled,
    settings.stopAfterVideoEnds,
    playlistMode,
    audioMuted,
    barToastReason,
  ]);

  useEffect(() => {
    if (!autoAdvancingCountdown || isHomeBrowseMode) return;
    const timer = window.setTimeout(() => {
      const nextIdx = (currentVideoIndex + 1) % SIMULATED_VIDEOS.length;
      onAddLog(
        'YouTube auto-advanced video',
        `Stop After Video Ends is currently off — advanced to "${SIMULATED_VIDEOS[nextIdx].title}"`
      );
      selectVideo(nextIdx, false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [autoAdvancingCountdown, currentVideoIndex, isHomeBrowseMode]);

  const rawDvrLagSec = isLiveStream ? Math.max(0, liveEdgeTime - currentTime) : 0;
  if (isLiveStream && liveDvrEnabled) {
    if (!wasBehindLiveRef.current && rawDvrLagSec >= 3) {
      wasBehindLiveRef.current = true;
    } else if (wasBehindLiveRef.current && rawDvrLagSec <= 1) {
      wasBehindLiveRef.current = false;
    }
  } else {
    wasBehindLiveRef.current = false;
  }

  const dvrLagSec = isLiveStream && liveDvrEnabled ? Math.max(0, Math.round(rawDvrLagSec)) : 0;
  const isAtLiveHead =
    isLiveStream && (!liveDvrEnabled || (!wasBehindLiveRef.current && dvrLagSec < 3));
  const isLiveHeadClamped =
    !isAdPlaying && settings.enabled && isLiveStream && isAtLiveHead && playbackSpeed > 1.01;
  const isNonDvrSubOneClamped =
    !isAdPlaying &&
    settings.enabled &&
    isLiveStream &&
    !liveDvrEnabled &&
    nonDvrRuleClamped &&
    sessionOverrideSpeed === null &&
    playbackSpeed < 0.99;
  const effectiveSpeed = isAdPlaying
    ? 1.0
    : isLiveStream && isAtLiveHead && playbackSpeed > 1.01
      ? 1.0
      : isNonDvrSubOneClamped
        ? 1.0
        : playbackSpeed;

  useEffect(() => {
    if (barToastReason === 'live' && (!isLiveStream || (!isAtLiveHead && liveDvrEnabled))) {
      clearBarToast();
    }
    if (barToastReason === 'ad' && !isAdPlaying) {
      clearBarToast();
    }
  }, [isLiveStream, isAtLiveHead, liveDvrEnabled, isAdPlaying, barToastReason]);

  const handleSessionBarSpeedChange = (newSpeed: number) => {
    const clean = clampSpeed(newSpeed);

    if (isAdPlaying) {
      triggerBarToast('Speed locked during ad', 'ad');
      triggerToast('Speed locked during ad', true, true);
      onAddLog(
        'Blocked speed change during ad',
        `Held 1.0× during ad break (attempted ${formatSpeed(clean)}×)${
          sessionOverrideSpeed !== null
            ? ` · Session ${formatSpeed(sessionOverrideSpeed)}× preserved`
            : ''
        }`
      );
      return;
    }

    if (isLiveStream && isAtLiveHead) {
      if (clean > 1.01) {
        if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
          setSessionOverrideSpeed(null);
          setPlaybackSpeed(baselineSpeed);
        }
        triggerBarToast('Stream is currently at live end', 'live');
        triggerToast('Stream is currently at live end', true, true);
        onAddLog(
          'Blocked speed increase at live end',
          `Held 1.0× on "${currentVideo.title}" — surfaced toolbar & player live-end notice`
        );
        return;
      }
      clearBarToast();
      setNonDvrRuleClamped(false);
      nonDvrRuleClampedRef.current = false;
      if (Math.abs(clean - 1.0) < 0.015) {
        if (!liveDvrEnabled) {
          setNonDvrRuleClamped(true);
          nonDvrRuleClampedRef.current = true;
          syncTime(liveEdgeRef.current);
        }
        setSessionOverrideSpeed(null);
        setPlaybackSpeed(baselineSpeed);
        triggerToast('1.0× · Live');
        return;
      }
    } else {
      clearBarToast();
      setNonDvrRuleClamped(false);
      nonDvrRuleClampedRef.current = false;
    }

    const matchesBaseline = Math.abs(clean - activeBaselineSpeed) < 0.015;

    if (matchesBaseline) {
      const wasOverridden = sessionOverrideSpeed !== null;
      setSessionOverrideSpeed(null);
      setPlaybackSpeed(activeBaselineSpeed);
      const baselineLabel = isLiveStream ? 'Live' : matchedRule ? 'Channel Rule' : 'Default';
      triggerToast(
        wasOverridden
          ? `Restored ${formatSpeed(activeBaselineSpeed)}× (${baselineLabel})`
          : `${formatSpeed(activeBaselineSpeed)}× · ${baselineLabel}`
      );
      if (wasOverridden) {
        onAddLog(
          `Cleared session override at ${formatSpeed(activeBaselineSpeed)}×`,
          isLiveStream
            ? `Returned ${currentVideo.channelName} live stream to 1.0×`
            : `Returned to ${matchedRule ? 'saved channel rule' : 'default speed'} for ${currentVideo.channelName}`
        );
      }
      return;
    }

    setSessionOverrideSpeed(clean);
    setPlaybackSpeed(clean);
    const suffix = isLiveStream
      ? matchedRule
        ? `Live DVR · Rule ${formatSpeed(baselineSpeed)}× unchanged`
        : 'Live DVR'
      : matchedRule
        ? `Rule ${formatSpeed(baselineSpeed)}× unchanged`
        : 'This video only';
    triggerToast(`Session ${formatSpeed(clean)}× · ${suffix}`);
    onAddLog(
      `Session speed ${formatSpeed(clean)}× (${isLiveStream ? 'live DVR catch-up' : 'this video only'})`,
      `${currentVideo.channelName} · ${
        matchedRule
          ? `Channel rule (${formatSpeed(baselineSpeed)}×) preserved`
          : 'Unlisted channel default preserved'
      }`
    );
  };

  const handleResetSessionBarSpeed = () => {
    if (isAdPlaying) {
      triggerBarToast('Speed locked during ad', 'ad');
      triggerToast('Speed locked during ad', true, true);
      onAddLog(
        'Blocked speed reset during ad',
        'Held 1.0× during ad break — surfaced toolbar & player ad-lock notice'
      );
      return;
    }
    clearBarToast();
    setSessionOverrideSpeed(null);
    setPlaybackSpeed(activeBaselineSpeed);
    const displayRate =
      isLiveStream && isAtLiveHead && activeBaselineSpeed > 1.01 ? 1.0 : activeBaselineSpeed;
    triggerToast(
      `Reset to ${formatSpeed(displayRate)}× (${
        isLiveStream ? 'Live' : matchedRule ? 'Channel Rule' : 'Default'
      })`
    );
    onAddLog(
      `Reset session override to ${formatSpeed(displayRate)}×`,
      isLiveStream
        ? `Restored 1.0× live default for ${currentVideo.channelName}`
        : `Restored ${matchedRule ? 'saved channel rule' : 'default speed'} for ${currentVideo.channelName}`
    );
  };

  const handleManualPlayerSpeedChange = (newSpeed: number) => {
    const clean = clampSpeed(newSpeed);
    setShowNativeGearMenu(false);

    if (isAdPlaying) {
      triggerBarToast('Speed locked during ad', 'ad');
      triggerToast('Speed locked during ad', true, true);
      onAddLog(
        'Blocked player speed change during ad',
        `Held 1.0× during ad break (attempted ${formatSpeed(clean)}×)`
      );
      return;
    }

    if (isLiveStream && isAtLiveHead) {
      if (clean > 1.01) {
        if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
          setSessionOverrideSpeed(null);
          setPlaybackSpeed(baselineSpeed);
        }
        triggerBarToast('Stream is currently at live end', 'live');
        triggerToast('Stream is currently at live end', true, true);
        onAddLog(
          'Blocked player speed > 1.0× at live end',
          `Reset to 1.0× on "${currentVideo.title}" — stream is currently at live end`
        );
        return;
      }
      clearBarToast();
      setNonDvrRuleClamped(false);
      nonDvrRuleClampedRef.current = false;
      if (Math.abs(clean - 1.0) < 0.015) {
        if (!liveDvrEnabled) {
          setNonDvrRuleClamped(true);
          nonDvrRuleClampedRef.current = true;
          syncTime(liveEdgeRef.current);
        }
        setSessionOverrideSpeed(null);
        setPlaybackSpeed(baselineSpeed);
        triggerToast('1.0× · Live');
        return;
      }
    } else {
      clearBarToast();
      setNonDvrRuleClamped(false);
      nonDvrRuleClampedRef.current = false;
    }

    const matchesBaseline = Math.abs(clean - activeBaselineSpeed) < 0.015;
    if (matchesBaseline) {
      const wasOverridden = sessionOverrideSpeed !== null;
      setSessionOverrideSpeed(null);
      setPlaybackSpeed(activeBaselineSpeed);
      const baselineLabel = isLiveStream ? 'Live' : matchedRule ? 'Channel Rule' : 'Default';
      triggerToast(
        wasOverridden
          ? `Restored ${formatSpeed(activeBaselineSpeed)}× (${baselineLabel})`
          : `${formatSpeed(activeBaselineSpeed)}× · ${baselineLabel}`
      );
      if (wasOverridden) {
        onAddLog(
          `Player menu restored ${formatSpeed(activeBaselineSpeed)}×`,
          isLiveStream
            ? `Cleared live session override for ${currentVideo.channelName}`
            : `Cleared session override — matches ${matchedRule ? 'saved channel rule' : 'default speed'} for ${currentVideo.channelName}`
        );
      }
      return;
    }

    setSessionOverrideSpeed(clean);
    setPlaybackSpeed(clean);
    const suffix = isLiveStream
      ? matchedRule
        ? `Live DVR · Rule ${formatSpeed(baselineSpeed)}× unchanged`
        : 'Live DVR'
      : matchedRule
        ? `Rule ${formatSpeed(baselineSpeed)}× unchanged`
        : 'This video only';
    triggerToast(`Session ${formatSpeed(clean)}× · ${suffix}`);
    onAddLog(
      `Player menu ${formatSpeed(clean)}× (session-only)`,
      `${currentVideo.channelName} · Channel rule unchanged`
    );
  };

  const handleAssignChannelSpeed = (speed: number, presetId: CategoryPresetId, origin: string) => {
    const clean = clampSpeed(speed);
    if (isAdPlaying) {
      triggerPopupToast('Speed locked during ad', 'warning');
      triggerBarToast('Speed locked during ad', 'ad');
      triggerToast('Speed locked during ad', true, true);
      onAddLog(
        'Blocked popup speed change during ad',
        `Kept 1.0× via ${origin} — speed locked during ad`
      );
      return;
    }
    if (isLiveStream && isAtLiveHead && clean > 1.01) {
      if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
        setSessionOverrideSpeed(null);
        setPlaybackSpeed(1.0);
      }
      triggerPopupToast('Stream is currently at live end', 'warning');
      triggerBarToast('Stream is currently at live end', 'live');
      triggerToast('Stream is currently at live end', true, true);
      onAddLog(
        'Blocked popup speed > 1.0× at live end',
        `Kept 1.0× via ${origin} — stream is currently at live end`
      );
      return;
    }
    clearBarToast();
    setNonDvrRuleClamped(false);
    nonDvrRuleClampedRef.current = false;
    setSessionOverrideSpeed(isLiveStream && Math.abs(clean - 1.0) > 0.015 ? clean : null);
    setPlaybackSpeed(clean);
    onSaveChannelRule(currentVideo, clean, presetId, origin);
    triggerPopupToast(
      `Saved ${formatSpeed(clean)}× rule for ${currentVideo.channelName}`,
      'success'
    );
    triggerToast(`Saved ${formatSpeed(clean)}× for ${currentVideo.channelName}`);
  };

  const handleSkipNearEnd = () => {
    if (isHomeBrowseMode || isAdPlaying) return;
    if (isLiveStream) {
      clearBarToast();
      if (unflushedSavedDeltaRef.current >= 0.5) {
        const toFlush = Math.round(unflushedSavedDeltaRef.current);
        if (toFlush >= 1) {
          onAddTimeSaved?.(toFlush);
          unflushedSavedDeltaRef.current = 0;
        }
      }
      const endSec = Math.max(10, Math.round(liveEdgeRef.current));
      setFinishedLiveDurationSec(endSec);
      setLiveStreamEndedAsVod(true);
      wasBehindLiveRef.current = false;
      syncTime(endSec);
      setIsPlaying(false);
      if (settings.enabled && settings.stopAfterVideoEnds) {
        cancelBannerCopyFade('auto');
        setAutoAdvancingCountdown(false);
        setStoppedBannerReason('auto');
        setStoppedByCadence(true);
        triggerToast('Stream ended · Autoplay blocked');
        onAddLog(
          'Live stream / Premiere ended — blocked autonav',
          `Held "${currentVideo.title}" at end (${formatTime(endSec)}) and showed End-of-Video popup`
        );
      } else {
        cancelBannerCopyFade('auto');
        setStoppedByCadence(false);
        setAutoAdvancingCountdown(true);
        onAddLog(
          'Live stream / Premiere ended — auto-advance active',
          `Finished "${currentVideo.title}" with Stop After Video Ends disabled`
        );
      }
      return;
    }
    cancelBannerCopyFade('auto');
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setAutoAdvancingCountdown(false);
    const targetTime = Math.max(0, activeDurationSec - 3);
    syncTime(targetTime);
    setIsPlaying(true);
  };

  const handleRewindDvr = (secondsBehind: number) => {
    if (!isLiveStream) return;
    if (!liveDvrEnabled) {
      triggerBarToast('Rewind unavailable on this live stream', 'live');
      triggerToast('Rewind unavailable on this live stream', true, true);
      onAddLog(
        'Blocked rewind on non-DVR live stream',
        `DVR is disabled on "${currentVideo.title}" — surfaced rewind-unavailable warning`
      );
      return;
    }
    clearBarToast();
    const target = Math.max(0, liveEdgeRef.current - secondsBehind);
    wasBehindLiveRef.current = secondsBehind >= 3;
    syncTime(target);
    setStoppedByCadence(false);
    const offsetLabel = formatCompactDuration(secondsBehind);
    triggerToast(
      playbackSpeed > 1.02
        ? `Rewound ${offsetLabel} · Catching up at ${formatSpeed(playbackSpeed)}×`
        : `Rewound ${offsetLabel} into DVR buffer`
    );
    onAddLog(
      `DVR rewound ${offsetLabel} behind live`,
      `Playback at ${formatSpeed(playbackSpeed)}× ${
        playbackSpeed > 1.02 && isPlaying
          ? `catches up in ${formatCompactDuration(secondsBehind / (playbackSpeed - 1.0))}`
          : 'holding buffer offset'
      }`
    );
  };

  const handleJumpToLive = () => {
    if (!isLiveStream) return;
    clearBarToast();
    if (unflushedSavedDeltaRef.current >= 0.5) {
      const toFlush = Math.round(unflushedSavedDeltaRef.current);
      if (toFlush >= 1) {
        onAddTimeSaved?.(toFlush);
        unflushedSavedDeltaRef.current = 0;
      }
    }
    wasBehindLiveRef.current = false;
    syncTime(liveEdgeRef.current);
    setIsPlaying(true);
    if (!liveDvrEnabled) {
      setNonDvrRuleClamped(true);
      nonDvrRuleClampedRef.current = true;
    }
    if (
      sessionOverrideSpeed !== null &&
      (sessionOverrideSpeed > 1.01 || (!liveDvrEnabled && sessionOverrideSpeed < 0.99))
    ) {
      setSessionOverrideSpeed(null);
      setPlaybackSpeed(baselineSpeed < 0.99 && !liveDvrEnabled ? 1.0 : baselineSpeed);
    }
    setPopupToast(null);
    triggerToast('Jumped to Live · 1.0×');
    onAddLog(
      'Jumped to Live broadcast head (1.0×)',
      `Resynced ${currentVideo.channelName} live stream and reset active speed to 1.0×${
        baselineSpeed > 1.01 ? ` (${formatSpeed(baselineSpeed)}× rule preserved for DVR)` : ''
      }`
    );
  };

  const handleQuickTestLiveDvr = () => {
    const liveIdx = SIMULATED_VIDEOS.findIndex((v) => v.isLiveStream);
    if (liveIdx < 0) return;
    setLiveDvrEnabled(true);
    liveDvrEnabledRef.current = true;
    if (currentVideoIndex !== liveIdx || isHomeBrowseMode) {
      selectVideo(liveIdx, true, 'standalone', 600, false, true);
      onAddLog(
        'Opened Live DVR scenario (10m behind)',
        `Testing real-time Back-to-Live catch-up math on "${SIMULATED_VIDEOS[liveIdx].title}"`
      );
    } else {
      clearBarToast();
      const target = Math.max(0, liveEdgeRef.current - 600);
      wasBehindLiveRef.current = true;
      syncTime(target);
      setStoppedByCadence(false);
      triggerToast('Rewound 10m into DVR buffer');
      onAddLog('DVR rewound 10m behind live', 'Switched live stream to DVR Enabled mode');
    }
  };

  const handleQuickTestLiveNoDvr = () => {
    const liveIdx = SIMULATED_VIDEOS.findIndex((v) => v.isLiveStream);
    if (liveIdx < 0) return;
    selectVideo(liveIdx, true, 'standalone', 0, false, false);
    onAddLog(
      'Opened Live (Rewind Disabled) scenario',
      'Try clicking 0.75× or −0.05 to see the constant Row 1 warning until the stream catches up and resets to 1.0×'
    );
  };

  const handleToggleLiveDvrMode = () => {
    if (!isLiveStream) return;
    const nextDvr = !liveDvrEnabled;
    setLiveDvrEnabled(nextDvr);
    liveDvrEnabledRef.current = nextDvr;
    setNonDvrRuleClamped(false);
    nonDvrRuleClampedRef.current = false;
    clearBarToast();
    if (!nextDvr) {
      if (unflushedSavedDeltaRef.current >= 0.5) {
        const toFlush = Math.round(unflushedSavedDeltaRef.current);
        if (toFlush >= 1) {
          onAddTimeSaved?.(toFlush);
          unflushedSavedDeltaRef.current = 0;
        }
      }
      wasBehindLiveRef.current = false;
      syncTime(liveEdgeRef.current);
      if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
        setSessionOverrideSpeed(null);
        setPlaybackSpeed(baselineSpeed);
      }
      triggerToast('DVR Disabled · Rewind unavailable on this live stream', true, true);
      onAddLog(
        'Switched Live Stream to Rewind Disabled (enableDvr: false)',
        'Slowed playback (< 1.0×) shows a constant warning until MSE buffer catch-up resets to 1.0×'
      );
    } else {
      triggerToast('DVR Enabled · Rewind & catch-up active', true, false);
      onAddLog(
        'Switched Live Stream to DVR Enabled (enableDvr: true)',
        'Full DVR rewind and > 1.0× catch-up unlocked'
      );
    }
  };

  const handleReplay = () => {
    cancelBannerCopyFade('auto');
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setSimulatedEndCardsVisible(false);
    setEarlyEndCardsDismissed(false);
    setAutoAdvancingCountdown(false);
    bankedSavedSecRef.current = 0;
    setBankedSavedSec(0);
    unflushedSavedDeltaRef.current = 0;
    syncTime(0);
    setIsPlaying(true);
    if (currentVideo.isLiveStream && liveStreamEndedAsVod) {
      onAddLog(
        'Replaying ended stream as VOD',
        `Treating "${currentVideo.title}" as normal VOD (${formatSpeed(effectiveSpeed)}×)`
      );
    }
  };

  const handleManualAutoStop = () => {
    if (isHomeBrowseMode) return;
    if (isAdPlaying) {
      triggerBarToast('Stop locked during ad', 'ad');
      triggerToast('Stop locked during ad', true, true);
      onAddLog(
        'Blocked Manual Auto-Stop during ad',
        'Held ad playback — manual stop unlocks once the sponsored ad ends'
      );
      return;
    }
    if (isAutoStopDisabled) return;
    cancelBannerCopyFade('manual');
    clearBarToast();
    setAutoAdvancingCountdown(false);
    setShowNativeGearMenu(false);
    setIsPlaying(false);
    if (unflushedSavedDeltaRef.current >= 0.5) {
      const toFlush = Math.round(unflushedSavedDeltaRef.current);
      if (toFlush >= 1) {
        onAddTimeSaved?.(toFlush);
        unflushedSavedDeltaRef.current = 0;
      }
    }
    setStoppedBannerReason('manual');
    setStoppedByCadence(true);
    const contextLabel =
      playlistMode === 'watch_later'
        ? 'Watch Later playlist'
        : playlistMode === 'creator_playlist'
          ? 'Saved creator playlist'
          : isLiveStream
            ? 'Live broadcast'
            : 'Up Next autoplay';
    onAddLog(
      'Manual Auto-Stop commanded',
      `Paused "${currentVideo.title}" in place and suppressed ${contextLabel} auto-advance`
    );
  };

  const handleResumeFromManualStop = () => {
    if (isHomeBrowseMode) return;
    if (isAdPlaying) {
      triggerBarToast('Resume locked during ad', 'ad');
      triggerToast('Resume locked during ad', true, true);
      return;
    }
    clearBarToast();
    setShowNativeGearMenu(false);
    if (!isLiveStream && activeDurationSec - currentTime <= 1.0) {
      handleReplay();
      onAddLog(
        'Restarted video from Manual Stop',
        `Restarted "${currentVideo.title}" from 0:00 because playback was at video end`
      );
      return;
    }
    cancelBannerCopyFade('auto');
    setStoppedByCadence(false);
    setStoppedBannerReason('auto');
    setAutoAdvancingCountdown(false);
    setIsPlaying(true);
    onAddLog(
      'Resumed playback from Manual Stop',
      `Resumed "${currentVideo.title}" and re-armed Row 2 Stop control`
    );
  };

  const handleToggleSimulatedEndCards = () => {
    if (isHomeBrowseMode || isAdPlaying || isLiveStream) return;
    const nextVisible = !simulatedEndCardsVisible;
    setSimulatedEndCardsVisible(nextVisible);
    if (nextVisible) {
      setEarlyEndCardsDismissed(false);
      if (settings.enabled && settings.showEndBannerOnEndCards) {
        if (!stoppedByCadence) {
          cancelBannerCopyFade('endcards');
          setStoppedBannerReason('endcards');
          setStoppedByCadence(true);
        }
        onAddLog(
          'YouTube end cards detected (early banner)',
          `Opened End-of-Video banner while "${currentVideo.title}" keeps playing`
        );
      } else {
        triggerToast('End cards visible · Enable Early End-Card Banner in Settings to preview pop-up');
        onAddLog(
          'Simulated YouTube end cards shown',
          'Opt-in "Show End-of-Video Banner Early on End Cards" is currently off in Options Panel 01'
        );
      }
    } else if (stoppedByCadence && stoppedBannerReason === 'endcards') {
      cancelBannerCopyFade('auto');
      setStoppedByCadence(false);
      setStoppedBannerReason('auto');
      onAddLog('End cards hidden', 'Collapsed early End-of-Video banner');
    }
  };

  const handlePlayNextManual = () => {
    cancelBannerCopyFade('auto');
    const nextIdx = (currentVideoIndex + 1) % SIMULATED_VIDEOS.length;
    onAddLog(
      'Manual next video selected',
      `User chose to advance to "${SIMULATED_VIDEOS[nextIdx].title}"`
    );
    selectVideo(nextIdx, true);
  };

  const handleSeekBySeconds = (deltaSec: number) => {
    if (isAdPlaying) {
      triggerBarToast('Skip locked during ad', 'ad');
      triggerToast('Skip locked during ad', true, true);
      onAddLog(
        'Blocked seek during ad',
        `Held ad playback (attempted ${deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`}) — surfaced ad-lock notice`
      );
      return;
    }

    if (isLiveStream) {
      if (isAtLiveHead && deltaSec > 0) {
        triggerBarToast('Stream is currently at live end', 'live');
        triggerToast('Stream is currently at live end', true, true);
        onAddLog(
          'Blocked skip ahead at live end',
          `Held live edge on "${currentVideo.title}" — stream is currently at live end`
        );
        return;
      }
      if (!liveDvrEnabled) {
        triggerBarToast('Rewind unavailable on this live stream', 'live');
        triggerToast('Rewind unavailable on this live stream', true, true);
        onAddLog(
          'Blocked seek on non-DVR live stream',
          `Rewind is disabled on "${currentVideo.title}"`
        );
        return;
      }

      clearBarToast();
      const target = Math.min(
        liveEdgeRef.current,
        Math.max(0, currentTimeRef.current + deltaSec)
      );
      if (deltaSec > 0 && liveEdgeRef.current - target <= 2) {
        if (unflushedSavedDeltaRef.current >= 0.5) {
          const toFlush = Math.round(unflushedSavedDeltaRef.current);
          if (toFlush >= 1) {
            onAddTimeSaved?.(toFlush);
            unflushedSavedDeltaRef.current = 0;
          }
        }
        wasBehindLiveRef.current = false;
        syncTime(liveEdgeRef.current);
        if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
          setSessionOverrideSpeed(null);
          setPlaybackSpeed(baselineSpeed);
        }
        triggerToast('Synced to Live · 1.0×');
        onAddLog(
          'Skipped ahead to Live broadcast head (1.0×)',
          `Reached live edge via +${deltaSec}s skip on "${currentVideo.title}"`
        );
        return;
      }

      const nextLag = Math.max(0, Math.round(liveEdgeRef.current - target));
      wasBehindLiveRef.current = nextLag >= 3;
      syncTime(target);
      setStoppedByCadence(false);
      const label = deltaSec < 0 ? `Replay ${Math.abs(deltaSec)}s` : `Skip +${deltaSec}s`;
      triggerToast(`${label} · −${formatCompactDuration(Math.max(1, nextLag))} DVR`);
      onAddLog(
        `${label} in Live DVR`,
        `Now ${formatCompactDuration(Math.max(1, nextLag))} behind live broadcast head`
      );
      return;
    }

    clearBarToast();
    const target = Math.min(
      activeDurationSec,
      Math.max(0, currentTimeRef.current + deltaSec)
    );
    const label = deltaSec < 0 ? `Replay ${Math.abs(deltaSec)}s` : `Skip +${deltaSec}s`;

    if (deltaSec > 0 && target >= activeDurationSec - 0.65) {
      syncTime(activeDurationSec);
      setIsPlaying(false);
      triggerToast(`${label} · ${formatTime(activeDurationSec)}`);
      if (settings.enabled && settings.stopAfterVideoEnds) {
        setAutoAdvancingCountdown(false);
        setStoppedBannerReason('auto');
        setStoppedByCadence(true);
        const contextLabel =
          playlistMode === 'watch_later'
            ? 'Watch Later playlist'
            : playlistMode === 'creator_playlist'
              ? 'Saved creator playlist'
              : 'Up Next autoplay';
        onAddLog(
          `${label} stopped at video end`,
          `Blocked ${contextLabel} from advancing after "${currentVideo.title}"`
        );
      } else {
        setStoppedByCadence(false);
        setAutoAdvancingCountdown(true);
        onAddLog(label, `Reached end of "${currentVideo.title}" — auto-advance active`);
      }
      return;
    }

    syncTime(target);
    if (target < activeDurationSec - 1.0) {
      if (stoppedBannerReason !== 'endcards') {
        cancelBannerCopyFade('auto');
        setStoppedBannerReason('auto');
        setStoppedByCadence(false);
      }
      setAutoAdvancingCountdown(false);
    }
    triggerToast(`${label} · ${formatTime(target)}`);
    onAddLog(label, `Seeked "${currentVideo.title}" to ${formatTime(target)}`);
  };

  const handleOpenSimulatedShort = (index: number) => {
    const targetVid = SIMULATED_VIDEOS[index];
    if (shortsConvertEnabled) {
      selectVideo(index, true, 'standalone', 0, false, undefined, true);
      triggerToast(`Converted /shorts/ → /watch (${currentVideo ? formatSpeed(resolveRuleSpeed(
        rules.find(
          (r) =>
            (r.channelId && r.channelId === targetVid.channelId) ||
            r.handle.toLowerCase() === targetVid.handle.toLowerCase()
        ),
        presets,
        settings.defaultSpeed
      )) : '1.0'}×)`, true);
      onAddLog(
        `Auto-converted Shorts card (/shorts/${targetVid.id} → /watch)`,
        `Opened "${targetVid.title}" in standard Watch player with full speed & skip deck`
      );
    } else {
      selectVideo(index, true, 'standalone', 0, true, undefined, true);
      onAddLog(
        `Opened native /shorts/${targetVid.id} (Shorts conversion off)`,
        'Enable "Convert Shorts to Standard Player" in Popup to auto-redirect /shorts/ URLs'
      );
    }
  };

  const handleClearBarChannelRule = () => {
    if (isAdPlaying) {
      triggerBarToast('Speed locked during ad', 'ad');
      triggerToast('Speed locked during ad', true, true);
      onAddLog(
        'Blocked rule clear during ad',
        'Held 1.0× during ad break — speed locked during ad'
      );
      return;
    }
    if (!matchedRule) return;
    clearBarToast();
    setSessionOverrideSpeed(null);
    const fallbackSpd = settings.defaultSpeed || 1.0;
    const nextTarget = isLiveStream ? 1.0 : fallbackSpd;
    setPlaybackSpeed(nextTarget);
    onClearChannelRule(matchedRule.id, currentVideo.channelName);
    const displayFallback = isLiveStream ? 1.0 : fallbackSpd;
    triggerToast(
      `Cleared rule for ${currentVideo.channelName} · ${formatSpeed(displayFallback)}× ${
        isLiveStream ? 'Live' : 'Default'
      }`
    );
  };

  const timelineHorizon = isLiveStream ? Math.max(1, liveEdgeTime) : activeDurationSec;
  const progressPercent = isAdPlaying
    ? Math.min(100, Math.max(0, ((5 - adRemainingSec) / 5) * 100))
    : Math.min(100, (currentTime / timelineHorizon) * 100);
  const actualPlayerRate = effectiveSpeed;

  const rawRemainingSec = isLiveStream ? 0 : Math.max(0, activeDurationSec - currentTime);
  const durationSlotModel = (() => {
    if (isAdPlaying) {
      return {
        mode: 'ad' as const,
        text: 'Controls paused until ad ends',
        title: 'Controls locked during ad',
        clickable: false,
      };
    }
    if (isLiveStream) {
      if (!liveDvrEnabled && effectiveSpeed < 0.99) {
        return {
          mode: 'live-nodvr-slow' as const,
          text: 'Rewind unavailable on this live stream',
          title:
            'Rewind disabled by stream — slowed playback resets to 1.0× on catch-up (click to sync now)',
          clickable: true,
        };
      }
      if (isAtLiveHead) {
        return {
          mode: 'live-head' as const,
          text: 'Live',
          title: liveDvrEnabled
            ? 'Live stream — synced at live edge'
            : 'Live stream — rewind disabled by creator',
          clickable: false,
        };
      }
      const lagLabel = formatCompactDuration(Math.max(1, dvrLagSec));
      if (isPlaying && playbackSpeed > 1.02) {
        const catchUpSec = Math.max(1, Math.round(dvrLagSec / (playbackSpeed - 1.0)));
        const catchUpLabel = formatCompactDuration(catchUpSec);
        return {
          mode: 'live-catchup' as const,
          text: `−${lagLabel} · Live in ${catchUpLabel}`,
          title: `Catching up at ${formatSpeed(playbackSpeed)}× — Click to jump to live edge`,
          clickable: true,
        };
      }
      return {
        mode: 'live-behind' as const,
        text: `${lagLabel} behind Live`,
        title: 'Behind live — speed up (> 1.0×) to catch up, or click to jump to live edge',
        clickable: true,
      };
    }

    const vodText = formatRemainingReadout(rawRemainingSec, playbackSpeed);
    return {
      mode: 'vod' as const,
      text: vodText,
      title: 'Estimated time remaining at active speed',
      clickable: false,
    };
  })();

  const isSessionActive =
    sessionOverrideSpeed !== null && Math.abs(sessionOverrideSpeed - baselineSpeed) >= 0.015;
  const ruleActionSpeed = clampSpeed(
    sessionOverrideSpeed !== null ? sessionOverrideSpeed : effectiveSpeed
  );
  const rawVodSavedTotal = computeRawSavedTimeTotal(
    activeDurationSec,
    rawRemainingSec,
    bankedSavedSec,
    effectiveSpeed
  );

  useLayoutEffect(() => {
    if (isAdPlaying || isLiveStream || effectiveSpeed < 0.99) {
      savedStabilityRef.current = {
        videoId: '',
        rate: 0,
        durationSec: 0,
        lastVideoSec: null,
        lastWallMs: 0,
        lastDisplayedSec: null,
      };
      setStabilizedVodSavedSec(0);
      return;
    }

    const roundedRaw = Math.round(rawVodSavedTotal);
    const prev = savedStabilityRef.current;
    const nowMs = Date.now();
    const sameVideo = prev.videoId === currentVideo.id;
    const sameRate = Math.abs(effectiveSpeed - prev.rate) <= 0.01;
    const sameDuration = Math.abs(activeDurationSec - prev.durationSec) <= 1.5;

    let seeked = false;
    if (prev.lastVideoSec !== null) {
      const elapsedWall =
        prev.lastWallMs > 0 ? Math.max(0, (nowMs - prev.lastWallMs) / 1000) : 0;
      const maxForward = Math.max(2.0, elapsedWall * effectiveSpeed + 2.0);
      if (
        currentTime < prev.lastVideoSec - 0.5 ||
        currentTime - prev.lastVideoSec > maxForward
      ) {
        seeked = true;
      }
    }

    let nextTotal = roundedRaw;
    if (
      effectiveSpeed > 1.005 &&
      sameVideo &&
      sameRate &&
      sameDuration &&
      !seeked &&
      prev.lastDisplayedSec !== null &&
      nextTotal < prev.lastDisplayedSec
    ) {
      const dropFromDisplayed = prev.lastDisplayedSec - rawVodSavedTotal;
      if (dropFromDisplayed < 1.5) {
        nextTotal = prev.lastDisplayedSec;
      }
    }

    savedStabilityRef.current = {
      videoId: currentVideo.id,
      rate: effectiveSpeed,
      durationSec: activeDurationSec,
      lastVideoSec: currentTime,
      lastWallMs: nowMs,
      lastDisplayedSec: nextTotal,
    };
    setStabilizedVodSavedSec(nextTotal);
  }, [
    isAdPlaying,
    isLiveStream,
    currentVideo.id,
    activeDurationSec,
    currentTime,
    effectiveSpeed,
    rawVodSavedTotal,
  ]);

  const vodSavedTimeModel = !isAdPlaying
    ? isLiveStream
      ? formatLiveDvrSavedDetail(liveDvrEnabled, bankedSavedSec)
      : formatTimeSavedDetail(activeDurationSec, effectiveSpeed, stabilizedVodSavedSec)
    : null;

  useEffect(() => {
    if (watchBarCollapsed) return;
    const rowEl = row1Ref.current;
    const leftEl = row1LeftRef.current;
    const sizerEl = brandFullSizerRef.current;
    if (!rowEl || !leftEl || !sizerEl) return;

    const measure = () => {
      const available = rowEl.clientWidth;
      const leftW = leftEl.getBoundingClientRect().width;
      const fullBrandW = sizerEl.getBoundingClientRect().width;
      if (available > 0 && fullBrandW > 0) {
        setCollapseTagline(leftW + fullBrandW + 46 > available);
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rowEl);
    observer.observe(leftEl);
    return () => observer.disconnect();
  }, [
    watchBarCollapsed,
    isHomeBrowseMode,
    unconvertedShortsActive,
    settings.enabled,
    settings.showInPageControlBar,
    isAdPlaying,
    isLiveStream,
    liveDvrEnabled,
    isAtLiveHead,
    isSessionActive,
    Boolean(matchedRule),
    effectiveSpeed,
    durationSlotModel.text,
  ]);

  const rawVodRemaining = isLiveStream ? 9999 : Math.max(0, activeDurationSec - currentTime);
  const naturalEndCardsActive =
    !isHomeBrowseMode &&
    !isAdPlaying &&
    !isLiveStream &&
    activeDurationSec > 25 &&
    rawVodRemaining <= 20 &&
    rawVodRemaining > 0.65;
  const endCardsPresentNow =
    !isHomeBrowseMode &&
    !isAdPlaying &&
    !isLiveStream &&
    (simulatedEndCardsVisible || naturalEndCardsActive);

  const isAutoStopDisabled =
    !isAdPlaying &&
    stoppedBannerReason !== 'manual' &&
    ((stoppedByCadence && stoppedBannerReason === 'auto') ||
      (settings.enabled &&
        settings.stopAfterVideoEnds &&
        !isLiveStream &&
        !isPlaying &&
        activeDurationSec > 1.5 &&
        activeDurationSec - currentTime <= 1.0));

  const isManualResumeMode =
    !isAdPlaying && !isAutoStopDisabled && stoppedByCadence && stoppedBannerReason === 'manual' && !isPlaying;

  useEffect(() => {
    if (
      settings.enabled &&
      settings.showEndBannerOnEndCards &&
      endCardsPresentNow &&
      !earlyEndCardsDismissed &&
      !stoppedByCadence
    ) {
      setStoppedBannerReason('endcards');
      setStoppedByCadence(true);
    } else if (
      stoppedByCadence &&
      stoppedBannerReason === 'endcards' &&
      (!endCardsPresentNow || !settings.enabled || !settings.showEndBannerOnEndCards)
    ) {
      if (rawVodRemaining > 0.65) {
        setStoppedByCadence(false);
        setStoppedBannerReason('auto');
      }
    }
  }, [
    settings.enabled,
    settings.showEndBannerOnEndCards,
    endCardsPresentNow,
    earlyEndCardsDismissed,
    stoppedByCadence,
    stoppedBannerReason,
    rawVodRemaining,
  ]);

  useEffect(() => {
    if (watchBarCollapsed) return;
    const row2El = row2Ref.current;
    const btnsEl = row2ButtonsRef.current;
    const seekGroupEl = row2SeekGroupRef.current;
    const sizerEl = stopLabelSizerRef.current;
    if (!row2El || !btnsEl || !seekGroupEl) return;

    const measureRow2 = () => {
      const available = row2El.clientWidth;
      if (available <= 0) return;
      const btnsW = Math.ceil(btnsEl.getBoundingClientRect().width);
      const curSeekW = Math.ceil(seekGroupEl.getBoundingClientRect().width);
      const labelW = Math.ceil((sizerEl && sizerEl.getBoundingClientRect().width) || 30);
      const fullSeekW = compactStopBtn ? curSeekW + labelW : curSeekW;
      setCompactStopBtn(btnsW + fullSeekW + 10 > available);
    };

    measureRow2();
    const observer = new ResizeObserver(measureRow2);
    observer.observe(row2El);
    observer.observe(btnsEl);
    observer.observe(seekGroupEl);
    return () => observer.disconnect();
  }, [
    watchBarCollapsed,
    compactStopBtn,
    isHomeBrowseMode,
    unconvertedShortsActive,
    settings.enabled,
    settings.showInPageControlBar,
  ]);

  const barSavedMode = settings.barTimeSavedDisplay || 'daily';
  const barDailySavedSec = savedTimeByDay ? getTodaySavedSec(savedTimeByDay) : 0;
  const barGlobalSavedLabel =
    barSavedMode === 'off'
      ? ''
      : barSavedMode === 'daily'
        ? `Saved ${formatCompactDuration(barDailySavedSec)} today`
        : `Saved ${formatCompactDuration(totalTimeSavedSec || 0)}`;

  useEffect(() => {
    if (watchBarCollapsed) return;
    const row3El = row3Ref.current;
    const left3El = row3LeftRef.current;
    const rule3El = row3RuleRef.current;
    const sizer3El = row3GlobalSavedSizerRef.current;
    if (!row3El || !left3El || !rule3El) {
      setHideRow3GlobalSaved(false);
      return;
    }

    const measureRow3 = () => {
      if (barSavedMode === 'off') {
        setHideRow3GlobalSaved(false);
        return;
      }
      const available = row3El.clientWidth;
      const leftW = left3El.getBoundingClientRect().width;
      const ruleW = rule3El.getBoundingClientRect().width;
      const savedW = sizer3El ? sizer3El.getBoundingClientRect().width : 0;
      if (available > 0 && savedW > 0) {
        setHideRow3GlobalSaved(leftW + ruleW + savedW + 24 > available);
      }
    };

    measureRow3();
    const observer = new ResizeObserver(measureRow3);
    observer.observe(row3El);
    observer.observe(left3El);
    observer.observe(rule3El);
    return () => observer.disconnect();
  }, [
    watchBarCollapsed,
    barSavedMode,
    barGlobalSavedLabel,
    isHomeBrowseMode,
    unconvertedShortsActive,
    settings.enabled,
    settings.showInPageControlBar,
    isAdPlaying,
    isLiveStream,
    liveDvrEnabled,
    isSessionActive,
    Boolean(matchedRule),
    effectiveSpeed,
    vodSavedTimeModel?.text,
  ]);

  useLayoutEffect(() => {
    const compactEl = compactRowRef.current;
    if (!watchBarCollapsed || !compactEl) {
      setCompactBarTier(0);
      return;
    }

    const measureCompactTier = () => {
      if (!compactEl || compactEl.clientWidth <= 0) return;

      const leftEl = compactEl.querySelector<HTMLElement>('[data-compact-left]');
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
        if (sourceFullEl) sourceFullEl.style.display = tier >= 2 ? 'none' : 'inline';
        if (sourceShortEl) sourceShortEl.style.display = tier >= 2 ? 'inline' : 'none';
        if (brandSepEl) brandSepEl.style.display = tier >= 3 ? 'none' : 'inline-block';
        if (brandTagEl) brandTagEl.style.display = tier >= 3 ? 'none' : 'inline';
        if (stopLabelEl) stopLabelEl.style.display = tier >= 4 ? 'none' : 'inline';
        if (brandNameEl) brandNameEl.style.display = tier >= 4 ? 'none' : 'inline';

        const leftClipped = Boolean(leftEl && leftEl.scrollWidth > leftEl.clientWidth + 1);
        const adClipped = Boolean(adNoteEl && adNoteEl.scrollWidth > adNoteEl.clientWidth + 1);
        if (!leftClipped && !adClipped && compactEl.scrollWidth <= compactEl.clientWidth + 1) {
          chosenTier = tier;
          break;
        }
      }

      if (brandSepEl) brandSepEl.style.display = '';
      if (brandTagEl) brandTagEl.style.display = '';
      if (savedEl) savedEl.style.display = '';
      if (stopLabelEl) stopLabelEl.style.display = '';
      if (sourceFullEl) sourceFullEl.style.display = '';
      if (sourceShortEl) sourceShortEl.style.display = '';
      if (brandNameEl) brandNameEl.style.display = '';

      setCompactBarTier((prev) => (prev === chosenTier ? prev : chosenTier));
    };

    measureCompactTier();
    const observer = new ResizeObserver(measureCompactTier);
    observer.observe(compactEl);
    const leftObsEl = compactEl.querySelector<HTMLElement>('[data-compact-left]');
    if (leftObsEl) observer.observe(leftObsEl);
    if (compactEl.parentElement) {
      observer.observe(compactEl.parentElement);
    }
    return () => observer.disconnect();
  }, [
    watchBarCollapsed,
    isHomeBrowseMode,
    unconvertedShortsActive,
    settings.enabled,
    settings.showInPageControlBar,
    isAdPlaying,
    isLiveStream,
    liveDvrEnabled,
    isAtLiveHead,
    isSessionActive,
    Boolean(matchedRule),
    effectiveSpeed,
    durationSlotModel.text,
    vodSavedTimeModel?.text,
    playerWidthMode,
  ]);

  useLayoutEffect(() => {
    const bannerEl = stoppedBannerRef.current;
    if (!stoppedByCadence || !bannerEl) {
      setStoppedBannerTier(0);
      return;
    }

    const measureBannerTier = () => {
      if (!bannerEl || bannerEl.clientWidth <= 0) return;

      const textEl = bannerEl.querySelector<HTMLElement>('[data-stopped-text]');
      const copyEl = bannerEl.querySelector<HTMLElement>('[data-stopped-copy]');
      const savedEl = bannerEl.querySelector<HTMLElement>('[data-stopped-saved]');
      const actionsEl = bannerEl.querySelector<HTMLElement>('[data-stopped-actions]');
      const navLabels = Array.from(bannerEl.querySelectorAll<HTMLElement>('[data-nav-label]'));
      const wlFullEl = bannerEl.querySelector<HTMLElement>('[data-wl-full]');
      const wlShortEl = bannerEl.querySelector<HTMLElement>('[data-wl-short]');

      const hasWlBtn = Boolean(wlFullEl || wlShortEl);
      const hasSavedText = Boolean(savedEl);
      let chosenTier = hasWlBtn ? 5 : 4;

      for (let tier = 0; tier <= 5; tier++) {
        if (tier === 1 && !hasSavedText) continue;
        if ((tier === 3 || tier === 5) && !hasWlBtn) continue;

        if (textEl) textEl.style.display = tier >= 4 ? 'none' : 'inline-flex';
        if (savedEl) savedEl.style.display = tier >= 1 ? 'none' : 'inline';
        navLabels.forEach((el) => {
          el.style.display = tier >= 2 ? 'none' : 'inline';
        });
        if (wlFullEl) wlFullEl.style.display = tier >= 3 ? 'none' : 'inline';
        if (wlShortEl) {
          wlShortEl.style.display = tier === 3 || tier === 4 ? 'inline' : 'none';
        }
        if (actionsEl) {
          actionsEl.style.marginLeft = tier >= 4 ? '0px' : 'auto';
          actionsEl.style.gap = tier === 0 ? '10px' : '6px';
        }
        bannerEl.style.gap = tier === 0 ? '16px' : '10px';
        bannerEl.style.justifyContent = tier >= 4 ? 'center' : 'space-between';

        const textClipped =
          Boolean(textEl) &&
          tier < 4 &&
          ((copyEl ? copyEl.scrollWidth > copyEl.clientWidth + 1 : false) ||
            textEl!.scrollWidth > textEl!.clientWidth + 1);
        const actionsOverflow =
          bannerEl.scrollWidth > bannerEl.clientWidth + 1 ||
          Boolean(actionsEl && actionsEl.scrollWidth > actionsEl.clientWidth + 1);

        if (!textClipped && !actionsOverflow) {
          chosenTier = tier;
          break;
        }
      }

      if (textEl) textEl.style.display = '';
      if (savedEl) savedEl.style.display = '';
      navLabels.forEach((el) => {
        el.style.display = '';
      });
      if (wlFullEl) wlFullEl.style.display = '';
      if (wlShortEl) wlShortEl.style.display = '';
      if (actionsEl) {
        actionsEl.style.marginLeft = '';
        actionsEl.style.gap = '';
      }
      bannerEl.style.gap = '';
      bannerEl.style.justifyContent = '';

      setStoppedBannerTier((prev) => (prev === chosenTier ? prev : chosenTier));
    };

    measureBannerTier();
    const observer = new ResizeObserver(measureBannerTier);
    observer.observe(bannerEl);
    if (bannerEl.parentElement) {
      observer.observe(bannerEl.parentElement);
    }
    return () => observer.disconnect();
  }, [
    stoppedByCadence,
    stoppedBannerReason,
    displayedBannerReason,
    playerWidthMode,
    playlistMode,
    bankedSavedSec,
    settings.showWatchLaterRemoveAction,
    watchLaterRemoved,
  ]);

  const playlistLabel =
    playlistMode === 'youtube_home'
      ? 'YouTube Home · Browse Feed'
      : unconvertedShortsActive
        ? 'YouTube Shorts · Vertical Feed'
        : playlistMode === 'watch_later'
          ? `Watch Later · ${SIMULATED_VIDEOS.length} videos`
          : playlistMode === 'creator_playlist'
            ? `Creator Series Playlist · ${SIMULATED_VIDEOS.length} videos`
            : isLiveStream
              ? liveDvrEnabled
                ? 'Live Broadcast · DVR Enabled'
                : 'Live Broadcast · Rewind Disabled'
              : 'Standalone Watch Page';

  const badgeText =
    !isHomeBrowseMode &&
    settings.enabled &&
    (settings.perChannelSpeedEnabled || sessionOverrideSpeed !== null)
      ? `${formatSpeed(effectiveSpeed)}x`
      : '';

  return (
    <div className="space-y-8">
      {/* Intro & Simulation Context Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between pb-6 border-b border-slate-800/90">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 [text-wrap:balance]">
            Interactive YouTube &amp; Extension Workbench
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-400">
            Test the collapsible v1.8.0 watch deck above the video title, 10s/30s/60s replay
            &amp; skip capsules, 1-click channel rules, automatic Shorts-to-Watch conversion,
            Default Theater Mode, and playlist end-of-video stopping.
          </p>
        </div>

        {/* Playlist & Browse Context Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center p-1 bg-[#111827] border border-slate-800 rounded-lg overflow-x-auto max-w-full"
            role="group"
            aria-label="Simulated YouTube playback context"
          >
            {(
              [
                { id: 'youtube_home', label: 'YouTube Home' },
                { id: 'watch_later', label: 'Watch Later' },
                { id: 'creator_playlist', label: 'Creator Playlist' },
                { id: 'standalone', label: 'Single Video' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  if (mode.id === 'youtube_home') {
                    handleEnterYouTubeHome();
                  } else {
                    const leavingHome = playlistMode === 'youtube_home';
                    setUnconvertedShortsActive(false);
                    setPlaylistMode(mode.id);
                    setStoppedByCadence(false);
                    if (leavingHome) {
                      selectVideo(currentVideoIndex, true, mode.id);
                    }
                  }
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  playlistMode === mode.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleStartSimulatedAd}
            disabled={isHomeBrowseMode || isAdPlaying}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 disabled:opacity-45 disabled:cursor-default transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            title="Simulate a 5-second YouTube mid-roll ad to test Speed & Skip lock during ads"
          >
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            {isAdPlaying ? `Ad Playing (${Math.ceil(adRemainingSec)}s)` : 'Simulate Ad (5s)'}
          </button>

          <button
            type="button"
            onClick={handleQuickTestLiveDvr}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Switch to Live DVR broadcast 10 minutes behind live edge to test Back-to-Live catch-up math"
          >
            <Radio className="w-3.5 h-3.5 text-red-500" />
            Test Live DVR (−10m)
          </button>

          <button
            type="button"
            onClick={handleQuickTestLiveNoDvr}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-200 bg-[#111827] border border-amber-500/40 rounded-lg hover:bg-amber-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Switch to a Rewind-Disabled Live Stream (enableDvr: false) — click 0.75× or −0.05 to test the v1.5.1 constant warning and automatic catch-up reset to 1.0×"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            Test Live (No Rewind)
          </button>

          <button
            type="button"
            onClick={handleSkipNearEnd}
            disabled={isHomeBrowseMode || isAdPlaying}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 disabled:opacity-45 disabled:cursor-default transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={
              isLiveStream
                ? 'Simulate the Live stream / Premiere ending to test End-of-Video popup & Replay-as-VOD'
                : 'Jump to 3 seconds before the video ends to test playlist hard-stop'
            }
          >
            <FastForward className="w-3.5 h-3.5 text-red-500" />
            {isLiveStream ? 'End Live / Premiere' : 'Test Last 3 Seconds'}
          </button>

          {!isLiveStream && (
            <button
              type="button"
              onClick={handleToggleSimulatedEndCards}
              disabled={isHomeBrowseMode || isAdPlaying}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-lg disabled:opacity-45 disabled:cursor-default transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                simulatedEndCardsVisible
                  ? 'bg-red-600/20 border-red-500/50 text-red-200 hover:bg-red-600/30'
                  : 'text-slate-200 bg-[#111827] border-slate-700/90 hover:bg-slate-800'
              }`}
              title="Toggle simulated YouTube end-screen cards to test the opt-in Early End-Card Banner"
            >
              {simulatedEndCardsVisible ? 'Hide End Cards' : 'Simulate End Cards'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (pendingUpdateNotice) {
                onDismissUpdateNotice?.('Workbench toolbar');
              } else {
                onSimulateUpdateNotice?.();
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pendingUpdateNotice
                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/25'
                : 'text-slate-200 bg-[#111827] border-slate-700/90 hover:bg-slate-800'
            }`}
            title={`Preview the one-time v${latestNotifiableRelease.version} update banner (Watch Bar) and What's New card (Toolbar Popup)`}
          >
            {pendingUpdateNotice
              ? `Hide v${pendingUpdateNotice} Update Notice`
              : `Simulate v${latestNotifiableRelease.version} Update`}
          </button>

          {onNavigateToLayoutLab && (
            <button
              type="button"
              onClick={onNavigateToLayoutLab}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-200 bg-red-600/15 border border-red-500/40 rounded-lg hover:bg-red-600/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Open responsive v1.8.0 Toolbar Layout Lab"
            >
              v1.8.0 Layout Lab →
            </button>
          )}
        </div>
      </div>

      {/* Main 12-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Columns: Simulated YouTube Environment */}
        <div
          className={`${
            playerWidthMode === 'theater' ? 'lg:col-span-12' : 'lg:col-span-8'
          } bg-[#111827] border border-slate-800/90 rounded-xl overflow-hidden`}
        >
          {/* Simulated Browser URL Bar */}
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0D1320] border-b border-slate-800 text-xs text-slate-400">
            <div className="flex items-center gap-3 min-w-0">
              {!isHomeBrowseMode && (
                <button
                  type="button"
                  onClick={handleEnterYouTubeHome}
                  className="text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Simulate clicking the YouTube Home logo"
                >
                  ← Home
                </button>
              )}
              <div className="flex items-center gap-1.5 min-w-0 font-mono truncate">
                <span className="text-slate-500 select-none">https://</span>
                <span className="text-slate-200 truncate">
                  {isHomeBrowseMode
                    ? 'youtube.com/'
                    : unconvertedShortsActive
                      ? `youtube.com/shorts/${currentVideo.id}`
                      : `youtube.com/watch?v=${currentVideo.id}${
                          playlistMode === 'watch_later'
                            ? '&list=WL'
                            : playlistMode === 'creator_playlist'
                              ? '&list=PL_CREATOR_SERIES'
                              : ''
                        }`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
              <span className="text-xs text-slate-400 tabular-nums">{playlistLabel}</span>
              {!isHomeBrowseMode && (
                <button
                  type="button"
                  onClick={() => {
                    setManualTheaterOverrideVideoId(currentVideo.id);
                    setPlayerWidthMode((prev) => (prev === 'theater' ? 'split' : 'theater'));
                  }}
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                    playerWidthMode === 'theater'
                      ? 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-transparent border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                  title="Toggle simulated player width between Standard (8-col) and Theater (12-col)"
                >
                  {playerWidthMode === 'theater' ? 'Standard View' : 'Theater View'}
                </button>
              )}
            </div>
          </div>

          {isHomeBrowseMode ? (
            /* Simulated YouTube Home Feed View */
            <div className="p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-800">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-100">
                    YouTube Home Feed
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Toolbar badge is cleared and player speed is reset to{' '}
                    <span className="font-mono tabular-nums text-slate-200">
                      {formatSpeed(settings.defaultSpeed || 1.0)}×
                    </span>
                    . Click any video or Shorts shelf item below to test 0ms speed locks and{' '}
                    <span className="font-mono text-slate-200">/shorts/ → /watch</span> conversion.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                  Idle rate · {formatSpeed(playbackSpeed)}×
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SIMULATED_VIDEOS.map((vid, idx) => {
                  const rule = rules.find(
                    (r) =>
                      (r.channelId && r.channelId === vid.channelId) ||
                      r.handle.toLowerCase() === vid.handle.toLowerCase() ||
                      r.channelName.toLowerCase() === vid.channelName.toLowerCase()
                  );
                  const expectedSpeed =
                    settings.enabled && settings.perChannelSpeedEnabled
                      ? resolveRuleSpeed(rule, presets, settings.defaultSpeed)
                      : 1.0;

                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => selectVideo(idx, true, 'standalone')}
                      className="group text-left rounded-lg bg-[#0B0F19] border border-slate-800/90 hover:border-slate-700 overflow-hidden transition-colors cursor-pointer"
                    >
                      <div className="relative aspect-video bg-slate-950 overflow-hidden">
                        {!imgErrors[vid.id] ? (
                          <img
                            src={vid.thumbnailUrl}
                            alt={vid.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setImgErrors((prev) => ({ ...prev, [vid.id]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-400">
                            <Play className="w-7 h-7 text-red-500" />
                          </div>
                        )}
                        <span
                          className={`absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums text-white ${
                            vid.isLiveStream ? 'bg-red-600 font-semibold' : 'bg-black/85'
                          }`}
                        >
                          {vid.isLiveStream ? 'LIVE' : formatTime(vid.durationSec)}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1.5">
                        <div className="text-sm font-semibold text-slate-100 line-clamp-1">
                          {vid.title}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="truncate">
                            {vid.channelName} · {vid.handle}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-slate-200 shrink-0">
                            {formatSpeed(expectedSpeed)}× {rule ? 'rule' : 'default'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Simulated YouTube Shorts Shelf */}
              <div className="pt-4 border-t border-slate-800/90 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      YouTube Shorts Shelf
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {shortsConvertEnabled
                        ? 'Links rewritten in-place to /watch?v=… so clicking opens the standard Watch player.'
                        : 'Shorts conversion is paused — links remain /shorts/… until re-enabled in Popup.'}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {shortsConvertEnabled ? 'href → /watch?v=…' : 'href → /shorts/…'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SIMULATED_VIDEOS.filter((v) => !v.isLiveStream)
                    .slice(0, 3)
                    .map((vid) => {
                      const originalIndex = SIMULATED_VIDEOS.findIndex((item) => item.id === vid.id);
                      return (
                        <button
                          key={`short-${vid.id}`}
                          type="button"
                          onClick={() => handleOpenSimulatedShort(originalIndex)}
                          className="group text-left p-3 rounded-lg bg-[#0B0F19] border border-slate-800/90 hover:border-slate-700 transition-colors cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                            <span className="truncate">
                              {shortsConvertEnabled ? `/watch?v=${vid.id}` : `/shorts/${vid.id}`}
                            </span>
                            <span className="text-slate-500 shrink-0">0:58</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-100 line-clamp-1 group-hover:text-white">
                            {vid.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {vid.channelName} ·{' '}
                            <span
                              className={
                                shortsConvertEnabled ? 'text-emerald-400' : 'text-amber-300'
                              }
                            >
                              {shortsConvertEnabled ? 'Auto-converts to Watch' : 'Stays on /shorts/'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            <>
              {unconvertedShortsActive && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200">
                  <span>
                    Viewing un-redirected <code className="font-mono">/shorts/{currentVideo.id}</code>{' '}
                    route (Shorts conversion is turned off in Popup).
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ convertShortsToWatch: true })}
                    className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 font-semibold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Enable Shorts → Watch Conversion
                  </button>
                </div>
              )}
              {/* Video Player Viewport */}
              <div
                className={`relative select-none overflow-hidden border-b border-slate-800/80 bg-slate-950 ${
                  isVerticalViewportStage && playerWidthMode === 'split'
                    ? 'aspect-[9/11] max-h-[520px] w-full'
                    : 'aspect-video w-full'
                }`}
              >
                <div
                  className={`h-full mx-auto relative overflow-hidden ${
                    isVerticalViewportStage && playerWidthMode === 'theater'
                      ? 'aspect-[9/16] bg-black'
                      : 'w-full'
                  }`}
                >
                  {!imgErrors[currentVideo.id] ? (
                    <img
                      src={currentVideo.thumbnailUrl}
                      alt={`${currentVideo.title} by ${currentVideo.channelName}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgErrors((prev) => ({ ...prev, [currentVideo.id]: true }))
                      }
                      className={`w-full h-full object-cover transition-transform duration-300 ${
                        isPlaying ? 'scale-[1.015]' : 'scale-100 opacity-90'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-300 px-6 text-center">
                      <Play className="w-10 h-10 text-red-500 mb-3" />
                      <p className="text-sm font-medium">{currentVideo.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{currentVideo.channelName}</p>
                    </div>
                  )}
                </div>

                {/* Measured Contrast Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35 pointer-events-none" />

                {/* Top-Left Context Indicator */}
                <div className="absolute top-4 left-4 right-4 flex items-start justify-between gap-4 pointer-events-none">
                  <div className="text-xs font-medium text-white/90 drop-shadow-xs">
                    {isAdPlaying ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-semibold tabular-nums">
                        Sponsored · Ad · 0:0{Math.max(1, Math.ceil(adRemainingSec))}
                      </span>
                    ) : (
                      <>
                        <span>{currentVideo.channelName}</span>
                        <span className="mx-1.5 opacity-60">·</span>
                        <span className="font-mono tabular-nums">
                          {formatSpeed(effectiveSpeed)}×{' '}
                          {isLiveHeadClamped
                            ? `live end (${formatSpeed(baselineSpeed)}× rule)`
                            : sessionOverrideSpeed !== null
                              ? 'session override'
                              : 'active'}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Cadence Auto-Speed Player Toast */}
                  {playerToast && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap tabular-nums shadow-sm ${
                        playerToastWarning
                          ? 'bg-[#111827]/95 border-amber-500/50 text-amber-200'
                          : 'bg-slate-950/90 border-white/15 text-white'
                      }`}
                    >
                      {playerToastWarning && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{playerToast}</span>
                    </div>
                  )}
                </div>

                {/* Simulated Mid-Roll Ad Overlay & Skip Ad Control */}
                {isAdPlaying && (
                  <div className="absolute right-4 bottom-16 z-20 flex items-center gap-2.5">
                    {sessionOverrideSpeed !== null && (
                      <span className="hidden sm:inline-block px-2.5 py-1.5 rounded-md bg-slate-950/90 border border-slate-700/90 text-[11px] font-mono tabular-nums text-slate-300">
                        Session {formatSpeed(sessionOverrideSpeed)}× queued after ad
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => finishSimulatedAd(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-950/95 hover:bg-slate-900 border border-white/25 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
                    >
                      Skip Ad
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Simulated YouTube End-Screen Cards Overlay */}
                {endCardsPresentNow && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-11 right-4 z-10 grid grid-cols-2 gap-2 opacity-90"
                  >
                    <div className="w-28 aspect-video rounded border border-white/25 bg-slate-900/90 p-1.5 flex flex-col justify-end shadow-lg">
                      <span className="text-[9px] font-semibold text-white/90 line-clamp-1">
                        Suggested Next Video
                      </span>
                    </div>
                    <div className="w-28 aspect-video rounded border border-white/25 bg-slate-900/90 p-1.5 flex flex-col justify-end shadow-lg">
                      <span className="text-[9px] font-semibold text-white/90 line-clamp-1">
                        Watch Playlist
                      </span>
                    </div>
                  </div>
                )}

                {/* Cadence End-of-Video Hard-Stop Overlay */}
                {stoppedByCadence && (
                  <div
                    ref={stoppedBannerRef}
                    onClick={(e) => {
                      const btn = (e.target as HTMLElement)?.closest('button');
                      if (btn && e.detail > 0) btn.blur();
                    }}
                    style={{
                      left: 'clamp(20px, 4.5%, 56px)',
                      right: 'clamp(20px, 4.5%, 56px)',
                      paddingInline: 'clamp(12px, 2.2%, 24px)',
                      gap: stoppedBannerTier === 0 ? '16px' : '10px',
                    }}
                    className={`absolute bottom-16 z-20 overflow-hidden flex flex-nowrap items-center pb-2.5 pt-3 rounded-lg bg-slate-950/95 border border-white/15 text-white [&_button]:focus:outline-none [&_button]:focus-visible:ring-2 [&_button]:focus-visible:ring-red-400/85 ${
                      stoppedBannerTier >= 4 ? 'justify-center' : 'justify-between'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute top-0 left-0 right-0 h-[2.5px] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 45%, rgba(220, 38, 38, 0.16) 80%, rgba(220, 38, 38, 0) 100%)',
                      }}
                    />
                    <span
                      data-stopped-text
                      className={`flex-1 min-w-0 items-center gap-[7px] text-[13px] leading-[1.35] ${
                        stoppedBannerTier >= 4 ? 'hidden' : 'inline-flex'
                      }`}
                    >
                      <CadenceEmblem className="w-[15px] h-[15px] block shrink-0" />
                      <span
                        data-stopped-copy
                        className={`flex-1 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis transition-opacity ${
                          bannerCopyFadeOut ? 'duration-150 opacity-0' : 'duration-200 opacity-100'
                        }`}
                      >
                        <span data-stopped-primary>
                          {displayedBannerReason === 'manual'
                            ? 'Manual stop commanded'
                            : displayedBannerReason === 'endcards'
                              ? 'End cards detected'
                              : playlistMode === 'watch_later' || playlistMode === 'creator_playlist'
                                ? 'Playlist advance prevented'
                                : 'Autoplay prevented'}
                        </span>
                        {displayedBannerReason !== 'endcards' && bankedSavedSec >= 1 && (
                          <span
                            data-stopped-saved
                            className={stoppedBannerTier >= 1 ? 'hidden' : ''}
                          >
                            <span aria-hidden="true"> · </span>
                            <strong className="text-emerald-400 font-bold text-[13.5px] tabular-nums">
                              You saved {formatCompactDuration(bankedSavedSec)} with Cadence!
                            </strong>
                          </span>
                        )}
                      </span>
                    </span>
                    <div
                      data-stopped-actions
                      style={{
                        gap: stoppedBannerTier === 0 ? '10px' : '6px',
                      }}
                      className={`inline-flex items-center flex-nowrap shrink-0 ${
                        stoppedBannerTier >= 4 ? 'ml-0' : 'ml-auto'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={handleReplay}
                        title="Replay video"
                        aria-label="Replay video"
                        className={`inline-flex items-center justify-center ${
                          stoppedBannerTier >= 2 ? 'px-2 gap-0' : 'px-2.5 gap-1.5'
                        } py-1.5 rounded-md border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span
                          data-nav-label
                          className={stoppedBannerTier >= 2 ? 'hidden' : ''}
                        >
                          Replay
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePlayNextManual}
                        title="Play next video"
                        aria-label="Play next video"
                        className={`inline-flex items-center justify-center ${
                          stoppedBannerTier >= 2 ? 'px-2 gap-0' : 'px-2.5 gap-1.5'
                        } py-1.5 rounded-md border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
                      >
                        <SkipForward className="w-3.5 h-3.5 shrink-0" />
                        <span
                          data-nav-label
                          className={stoppedBannerTier >= 2 ? 'hidden' : ''}
                        >
                          Play Next
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleEnterYouTubeHome}
                        title="Go to YouTube Home"
                        aria-label="Go to YouTube Home"
                        className={`inline-flex items-center justify-center ${
                          stoppedBannerTier >= 2 ? 'px-2 gap-0' : 'px-2.5 gap-1.5'
                        } py-1.5 rounded-md border border-red-600 bg-red-600 hover:bg-red-700 hover:border-red-700 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
                      >
                        <Home className="w-3.5 h-3.5 shrink-0" />
                        <span
                          data-nav-label
                          className={stoppedBannerTier >= 2 ? 'hidden' : ''}
                        >
                          YouTube Home
                        </span>
                      </button>
                      {playlistMode === 'watch_later' && settings.showWatchLaterRemoveAction && (
                        <button
                          type="button"
                          disabled={watchLaterRemoved}
                          title={
                            watchLaterRemoved
                              ? 'Removed from Watch Later'
                              : 'Remove video from Watch Later'
                          }
                          aria-label={
                            watchLaterRemoved
                              ? 'Removed from Watch Later'
                              : 'Remove video from Watch Later'
                          }
                          onClick={() => {
                            setWatchLaterRemoved(true);
                            onAddLog(
                              'Removed video from Watch Later',
                              `Removed "${currentVideo.title}" directly from the end-of-video overlay`
                            );
                          }}
                          className={`inline-flex items-center justify-center ${
                            stoppedBannerTier >= 5 ? 'px-2 gap-0' : 'px-2.5 gap-1.5'
                          } py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            watchLaterRemoved
                              ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 cursor-default'
                              : 'border-[1.5px] border-rose-400/80 bg-slate-800/90 hover:bg-slate-700/95 hover:border-rose-300 text-rose-100 hover:text-white cursor-pointer'
                          }`}
                        >
                          {watchLaterRemoved ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span
                                data-wl-full
                                className={stoppedBannerTier >= 3 ? 'hidden' : ''}
                              >
                                Removed from Watch Later
                              </span>
                              <span
                                data-wl-short
                                className={
                                  stoppedBannerTier === 3 || stoppedBannerTier === 4
                                    ? ''
                                    : 'hidden'
                                }
                              >
                                Removed
                              </span>
                            </>
                          ) : (
                            <>
                              <WatchLaterRemoveBookmarkIcon className="w-3.5 h-3.5 shrink-0" />
                              <span
                                data-wl-full
                                className={stoppedBannerTier >= 3 ? 'hidden' : ''}
                              >
                                Remove from Watch Later
                              </span>
                              <span
                                data-wl-short
                                className={
                                  stoppedBannerTier === 3 || stoppedBannerTier === 4
                                    ? ''
                                    : 'hidden'
                                }
                              >
                                Remove Watch Later
                              </span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (stoppedBannerReason === 'endcards') {
                            setEarlyEndCardsDismissed(true);
                          }
                          cancelBannerCopyFade('auto');
                          setStoppedBannerReason('auto');
                          setStoppedByCadence(false);
                        }}
                        aria-label="Dismiss banner"
                        title="Dismiss banner"
                        className="inline-flex items-center justify-center px-1.5 py-1.5 rounded-md border border-white/15 bg-transparent hover:bg-white/15 text-slate-200 hover:text-white transition-colors shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Native YouTube Auto-Advance Simulation Notice */}
                {autoAdvancingCountdown && (
                  <div className="absolute inset-x-5 bottom-16 z-20 flex items-center justify-between gap-3 p-4 rounded-lg bg-slate-950/95 border border-amber-500/40 text-white">
                    <div className="text-xs">
                      <p className="font-semibold text-amber-300">
                        Stop After Video Ends is turned off
                      </p>
                      <p className="text-slate-300 mt-0.5">
                        Simulating native YouTube auto-advancing to the next video...
                      </p>
                    </div>
                  </div>
                )}

                {/* Native YouTube Gear Speed Menu Popup */}
                {showNativeGearMenu && (
                  <div className="absolute right-4 bottom-14 z-30 w-52 p-2 rounded-lg bg-slate-950/95 border border-slate-700 text-white shadow-lg">
                    <div className="px-2.5 py-1.5 text-[11px] text-slate-400 border-b border-slate-800">
                      YouTube Gear Menu (Session-Only)
                    </div>
                    <div className="grid grid-cols-2 gap-1 pt-1.5">
                      {[0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => handleManualPlayerSpeedChange(spd)}
                          className={`px-2.5 py-1.5 rounded text-xs font-mono tabular-nums text-left transition-colors cursor-pointer ${
                            Math.abs(effectiveSpeed - spd) < 0.02
                              ? 'bg-red-600 text-white font-semibold'
                              : 'text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {formatSpeed(spd)}×
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bottom Player Scrub Bar & Controls */}
                <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-3 pt-6">
                  <div
                    className={`group relative h-1.5 bg-white/25 rounded-full mb-3 touch-none ${
                      isAdPlaying || (isLiveStream && !liveDvrEnabled)
                        ? 'cursor-default'
                        : 'cursor-pointer'
                    }`}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || isAdPlaying) return;
                      if (isLiveStream && !liveDvrEnabled) {
                        triggerBarToast('Rewind unavailable on this live stream', 'live');
                        triggerToast('Rewind unavailable on this live stream', true, true);
                        return;
                      }
                      const barEl = e.currentTarget;
                      try {
                        barEl.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore pointer capture errors on synthetic events
                      }
                      const applyScrubAtClientX = (clientX: number, isRelease: boolean) => {
                        const rect = barEl.getBoundingClientRect();
                        if (rect.width <= 0) return;
                        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
                        const targetTime = ratio * timelineHorizon;
                        if (isLiveStream) {
                          if (timelineHorizon - targetTime <= 2) {
                            wasBehindLiveRef.current = false;
                            syncTime(liveEdgeRef.current);
                            if (sessionOverrideSpeed !== null && sessionOverrideSpeed > 1.01) {
                              setSessionOverrideSpeed(null);
                              setPlaybackSpeed(baselineSpeed);
                            }
                            if (isRelease) {
                              onAddLog(
                                'Scrubbed to Live broadcast head (1.0×)',
                                `Reset active speed to 1.0× on "${currentVideo.title}"`
                              );
                            }
                          } else {
                            wasBehindLiveRef.current = true;
                            syncTime(targetTime);
                          }
                          setStoppedByCadence(false);
                          setAutoAdvancingCountdown(false);
                          return;
                        }

                        if (targetTime >= activeDurationSec - 0.85) {
                          syncTime(activeDurationSec);
                          setIsPlaying(false);
                          if (settings.enabled && settings.stopAfterVideoEnds) {
                            setAutoAdvancingCountdown(false);
                            setStoppedBannerReason('auto');
                            setStoppedByCadence(true);
                            if (isRelease) {
                              const contextLabel =
                                playlistMode === 'watch_later'
                                  ? 'Watch Later playlist'
                                  : playlistMode === 'creator_playlist'
                                    ? 'Saved creator playlist'
                                    : 'Up Next autoplay';
                              onAddLog(
                                'Timeline scrub stopped at video end',
                                `Blocked ${contextLabel} from advancing after "${currentVideo.title}"`
                              );
                            }
                          } else if (isRelease) {
                            setStoppedByCadence(false);
                            setAutoAdvancingCountdown(true);
                          }
                          return;
                        }

                        syncTime(targetTime);
                        if (targetTime < activeDurationSec - 1.0 && stoppedBannerReason !== 'endcards') {
                          cancelBannerCopyFade('auto');
                          setStoppedBannerReason('auto');
                          setStoppedByCadence(false);
                        }
                        setAutoAdvancingCountdown(false);
                      };

                      applyScrubAtClientX(e.clientX, false);

                      const onMove = (moveEvt: PointerEvent) => {
                        applyScrubAtClientX(moveEvt.clientX, false);
                      };
                      const onUp = (upEvt: PointerEvent) => {
                        applyScrubAtClientX(upEvt.clientX, true);
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                        window.removeEventListener('pointercancel', onCancel);
                      };
                      const onCancel = () => {
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                        window.removeEventListener('pointercancel', onCancel);
                      };

                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                      window.addEventListener('pointercancel', onCancel);
                    }}
                  >
                    <svg
                      viewBox="0 0 100 6"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="w-full h-full block rounded-full overflow-hidden"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={progressPercent}
                        height="6"
                        fill={isAdPlaying ? '#fbbf24' : '#dc2626'}
                      />
                    </svg>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-white flex-wrap">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLiveStream && currentTime >= activeDurationSec) {
                            handleReplay();
                          } else {
                            setIsPlaying((p) => {
                              const nextPlaying = !p;
                              if (nextPlaying && stoppedByCadence && stoppedBannerReason === 'manual') {
                                cancelBannerCopyFade('auto');
                                setStoppedBannerReason('auto');
                                setStoppedByCadence(false);
                              }
                              return nextPlaying;
                            });
                          }
                        }}
                        className="p-1.5 rounded-md hover:bg-white/15 transition-colors cursor-pointer"
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={handlePlayNextManual}
                        className="p-1.5 rounded-md hover:bg-white/15 transition-colors cursor-pointer"
                        title="Manual Next Video (Allowed even when auto-play is blocked)"
                        aria-label="Next video"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setAudioMuted((m) => !m)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/15 text-xs text-white/90 transition-colors cursor-pointer"
                        title="Toggle subtle cadence pulse audio"
                      >
                        {audioMuted ? (
                          <VolumeX className="w-4 h-4 text-slate-300" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-white" />
                        )}
                        <span className="hidden sm:inline text-[11px]">
                          {audioMuted ? 'Sound off' : 'Tempo pulse on'}
                        </span>
                      </button>

                      {isLiveStream ? (
                        <div className="inline-flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            disabled={isAtLiveHead && (liveDvrEnabled || effectiveSpeed >= 0.99)}
                            onClick={handleJumpToLive}
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              isAtLiveHead && (liveDvrEnabled || effectiveSpeed >= 0.99)
                                ? 'text-white cursor-default'
                                : 'bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer'
                            }`}
                            title={
                              isAtLiveHead && (liveDvrEnabled || effectiveSpeed >= 0.99)
                                ? 'Synced at live broadcast head'
                                : 'Native YouTube LIVE button — click to jump to live head'
                            }
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isAtLiveHead && (liveDvrEnabled || effectiveSpeed >= 0.99)
                                  ? 'bg-red-500'
                                  : 'bg-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            LIVE
                          </button>
                          <button
                            type="button"
                            onClick={handleToggleLiveDvrMode}
                            disabled={isAdPlaying}
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              liveDvrEnabled
                                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-emerald-300'
                                : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/50 text-amber-200'
                            }`}
                            title="Toggle YouTube stream creator DVR setting (enableDvr: true vs false)"
                          >
                            {liveDvrEnabled ? 'DVR: On' : 'DVR: Off (No Rewind)'}
                          </button>
                          {liveDvrEnabled && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRewindDvr(600)}
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-mono tabular-nums text-white/90 whitespace-nowrap shrink-0 cursor-pointer"
                                title="Simulate rewinding 10 minutes into the live DVR buffer"
                              >
                                −10m DVR
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRewindDvr(120)}
                                disabled={isAdPlaying}
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-45 text-[11px] font-mono tabular-nums text-white/90 whitespace-nowrap shrink-0 cursor-pointer"
                                title="Simulate rewinding 2 minutes into the live DVR buffer"
                              >
                                −2m DVR
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRewindDvr(15)}
                                disabled={isAdPlaying}
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-45 text-[11px] font-mono tabular-nums text-white/90 whitespace-nowrap shrink-0 cursor-pointer"
                                title="Simulate rewinding 15 seconds behind live to watch accelerated playback catch up and re-activate the red LIVE badge"
                              >
                                −15s DVR
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-white/90">
                          {formatTime(currentTime)} / {formatTime(activeDurationSec)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNativeGearMenu((s) => !s)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-mono tabular-nums text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title={
                          isLiveStream && isAtLiveHead && playbackSpeed > 1.0
                            ? `YouTube clamps live-edge playback to 1.0× while Cadence preserves ${formatSpeed(playbackSpeed)}× rule`
                            : 'Change speed via YouTube player gear menu'
                        }
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Player: {formatSpeed(actualPlayerRate)}×
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Simulated YouTube Dark Watch Metadata (#above-the-fold) */}
              <div className="p-5 sm:p-6 space-y-4">
                {/* Hybrid Option 2: One-Time Dismissible v1.8.0 Update Notice above Watch Bar */}
                {pendingUpdateNotice && settings.enabled && !unconvertedShortsActive && (
                  <div
                    role="status"
                    aria-label={`Cadence updated to v${pendingUpdateNotice}`}
                    className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#0B0F19] border border-slate-700/90 shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute top-0 left-0 right-0 h-[2px] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.7) 42%, rgba(220, 38, 38, 0.14) 78%, rgba(220, 38, 38, 0) 100%)',
                      }}
                    />
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CadenceEmblem className="w-4 h-4 shrink-0" />
                      <p className="text-xs text-slate-300 truncate">
                        <span className="font-semibold text-slate-100">
                          Cadence updated to v{pendingUpdateNotice}
                        </span>
                        <span className="text-slate-500 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-400">
                          {activeUpdateNote?.bannerSummary ||
                            'New features and improvements are ready in Cadence Options.'}
                        </span>
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDismissUpdateNotice?.('Watch Bar update notice');
                          onNavigateToRules();
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-rose-400/75 bg-slate-800/90 hover:bg-slate-700 text-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        See Options
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissUpdateNotice?.('Watch Bar update notice')}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-700 bg-[#111827] hover:bg-slate-800 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Got it
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissUpdateNotice?.('Watch Bar update notice')}
                        aria-label="Dismiss update notice"
                        title="Dismiss"
                        className="p-1 text-slate-400 hover:text-slate-100 rounded transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* v1.4.0 / v1.8.0 Collapsible Watch Control Deck Mounted Above #title */}
                {settings.enabled && settings.showInPageControlBar && !unconvertedShortsActive && (
                  <div
                    id="cadence-watch-bar"
                    onClick={(e) => {
                      const btn = (e.target as HTMLElement)?.closest('button');
                      if (btn && e.detail > 0) btn.blur();
                    }}
                    className={`relative w-full rounded-xl bg-[#0B0F19] border border-slate-700/90 [&_button]:focus:outline-none [&_button]:focus-visible:ring-2 [&_button]:focus-visible:ring-red-400/85 ${
                      watchBarCollapsed
                        ? 'px-3 pt-[5px] pb-[4px] shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
                        : 'px-3.5 pt-[7px] pb-[6px] shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
                    }`}
                  >
                    {/* Fading Cadence-Red Top Edge Accent Line */}
                    <div
                      aria-hidden="true"
                      className="absolute top-0 left-0 right-0 h-[2.5px] rounded-t-xl pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(270deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 32%, rgba(220, 38, 38, 0.14) 68%, rgba(220, 38, 38, 0) 100%)',
                      }}
                    />

                    {/* Floating Amber Toolbar Toast */}
                    {barToast && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute bottom-[calc(100%+7px)] left-1/2 -translate-x-1/2 z-30 pointer-events-none inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111827] border border-amber-500/50 text-[11.5px] font-medium text-amber-200 whitespace-nowrap tabular-nums shadow-lg"
                      >
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{barToast}</span>
                      </div>
                    )}

                    {watchBarCollapsed ? (
                      <div
                        ref={compactRowRef}
                        className="relative flex flex-nowrap items-center justify-between gap-2 min-h-5 overflow-hidden"
                      >
                        <div
                          data-compact-left
                          className="flex items-center gap-1.5 min-w-0 overflow-hidden"
                        >
                          <span
                            className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap shrink-0 tabular-nums"
                            title={
                              isAdPlaying
                                ? 'Speed locked during ad'
                                : isLiveStream
                                  ? isAtLiveHead
                                    ? 'Live stream — 1.0× at live edge'
                                    : isSessionActive
                                      ? 'Live DVR catch-up active'
                                      : 'Live DVR — 1.0× until accelerated'
                                  : isSessionActive
                                    ? `Session Override — Baseline ${formatSpeed(baselineSpeed)}×`
                                    : 'Active playback speed source'
                            }
                          >
                            <span
                              className={`font-sans font-medium ${
                                isAdPlaying || isSessionActive
                                  ? 'text-amber-300/90'
                                  : isLiveStream
                                    ? 'text-slate-300'
                                    : matchedRule
                                      ? 'text-sky-300/95'
                                      : 'text-slate-400'
                              }`}
                            >
                              <span
                                data-compact-source-full
                                className={compactBarTier >= 2 ? 'hidden' : ''}
                              >
                                {isAdPlaying
                                  ? 'Sponsored Ad'
                                  : isLiveStream
                                    ? 'Streaming'
                                    : isSessionActive
                                      ? 'Session Override'
                                      : matchedRule
                                        ? 'Channel Rule'
                                        : 'Default'}
                              </span>
                              <span
                                data-compact-source-short
                                className={compactBarTier >= 2 ? '' : 'hidden'}
                              >
                                {isAdPlaying
                                  ? 'Ad'
                                  : isLiveStream
                                    ? 'Live'
                                    : isSessionActive
                                      ? 'Session'
                                      : matchedRule
                                        ? 'Rule'
                                        : 'Default'}
                              </span>
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="inline-grid items-center font-mono font-semibold">
                              <span
                                aria-hidden="true"
                                className="col-start-1 row-start-1 invisible pointer-events-none select-none"
                              >
                                8.88×
                              </span>
                              <span
                                className={`col-start-1 row-start-1 ${
                                  isAdPlaying || isSessionActive
                                    ? 'text-[#fdba74]'
                                    : isLiveStream
                                      ? 'text-slate-100'
                                      : matchedRule
                                        ? 'text-sky-300'
                                        : 'text-slate-100'
                                }`}
                              >
                                {formatCompactSpeed(effectiveSpeed)}×
                              </span>
                            </span>
                          </span>

                          {durationSlotModel.text && (
                            <>
                              <span className="w-px h-3 bg-slate-700/90 shrink-0" aria-hidden="true" />
                              {durationSlotModel.mode === 'ad' ? (
                                <span
                                  data-compact-ad-note
                                  className="font-mono text-[11px] font-medium text-amber-300/90 whitespace-nowrap truncate"
                                  title={durationSlotModel.title}
                                >
                                  {durationSlotModel.text}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!durationSlotModel.clickable}
                                  onClick={() => {
                                    if (durationSlotModel.clickable) {
                                      handleJumpToLive();
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1.5 rounded text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                                    durationSlotModel.mode === 'live-nodvr-slow'
                                      ? 'h-5 px-2 border border-amber-500/45 bg-amber-500/15 text-amber-200 font-medium hover:bg-amber-500/25 hover:border-amber-400/70 cursor-pointer'
                                      : durationSlotModel.clickable
                                        ? 'h-5 px-2 border border-slate-700 bg-[#070A12]/90 text-slate-200 font-mono tabular-nums hover:bg-slate-800 hover:border-sky-400/60 cursor-pointer'
                                        : durationSlotModel.mode === 'live-head'
                                          ? 'text-slate-100 font-mono tabular-nums font-semibold cursor-default'
                                          : 'text-slate-400 font-mono tabular-nums cursor-default'
                                  }`}
                                  title={durationSlotModel.title}
                                >
                                  {durationSlotModel.mode === 'live-nodvr-slow' ? (
                                    <AlertTriangle
                                      className="w-3 h-3 text-amber-400 shrink-0"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    durationSlotModel.mode !== 'vod' && (
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                          durationSlotModel.mode === 'live-head'
                                            ? 'bg-red-500'
                                            : 'bg-amber-400'
                                        }`}
                                        aria-hidden="true"
                                      />
                                    )
                                  )}
                                  <span className="inline-grid items-center text-left">
                                    <span
                                      aria-hidden="true"
                                      className="col-start-1 row-start-1 invisible pointer-events-none select-none"
                                    >
                                      {durationSlotModel.mode === 'live-nodvr-slow'
                                        ? durationSlotModel.text
                                        : buildDurationSizerText(durationSlotModel.text)}
                                    </span>
                                    <span className="col-start-1 row-start-1">
                                      {durationSlotModel.text}
                                    </span>
                                  </span>
                                </button>
                              )}
                            </>
                          )}

                          {vodSavedTimeModel && vodSavedTimeModel.text && (
                            <span
                              data-compact-saved
                              className={compactBarTier >= 1 ? 'hidden' : 'inline-flex items-center gap-1.5 shrink-0'}
                            >
                              <span className="w-px h-3 bg-slate-700/90 shrink-0" aria-hidden="true" />
                              <span
                                className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                                  vodSavedTimeModel.tone === 'positive'
                                    ? 'text-emerald-400 font-semibold'
                                    : vodSavedTimeModel.tone === 'neutral'
                                      ? 'text-slate-500'
                                      : 'text-slate-400'
                                }`}
                                title={
                                  vodSavedTimeModel.title ||
                                  'Estimated wall-clock time saved on this video'
                                }
                              >
                                {vodSavedTimeModel.text}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="inline-flex items-center gap-1.5 shrink-0 ml-auto">
                          <div
                            role="group"
                            aria-label="Adjust speed by 0.05×"
                            className="inline-flex items-center h-5 rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0"
                          >
                            <button
                              type="button"
                              aria-disabled={isAdPlaying ? true : undefined}
                              onClick={() => handleSessionBarSpeedChange(effectiveSpeed - 0.05)}
                              className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdPlaying
                                  ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
                              }`}
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : 'Decrease speed by 0.05× (this video)'
                              }
                            >
                              −0.05
                            </button>
                            {(() => {
                              const isStepUpLiveBlocked =
                                !isAdPlaying &&
                                isLiveStream &&
                                isAtLiveHead &&
                                effectiveSpeed + 0.05 > 1.01;
                              const isStepUpBlocked = isAdPlaying || isStepUpLiveBlocked;
                              return (
                                <button
                                  type="button"
                                  aria-disabled={isStepUpBlocked ? true : undefined}
                                  onClick={() => handleSessionBarSpeedChange(effectiveSpeed + 0.05)}
                                  className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    isStepUpBlocked
                                      ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                  }`}
                                  title={
                                    isAdPlaying
                                      ? 'Speed locked during ad'
                                      : isStepUpLiveBlocked
                                        ? 'Live edge locked — rewind stream to speed up'
                                        : 'Increase speed by 0.05× (this video)'
                                  }
                                >
                                  +0.05
                                </button>
                              );
                            })()}
                          </div>

                          <span className="w-px h-3.5 bg-slate-700/90 shrink-0" aria-hidden="true" />

                          <div
                            role="group"
                            aria-label="Replay or skip ahead 10 seconds"
                            className="inline-flex items-center h-5 rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0"
                          >
                            {(() => {
                              const replayNoDvrBlocked =
                                !isAdPlaying && isLiveStream && !liveDvrEnabled;
                              const replayBlocked = isAdPlaying || replayNoDvrBlocked;
                              return (
                                <button
                                  type="button"
                                  aria-disabled={replayBlocked ? true : undefined}
                                  onClick={() => handleSeekBySeconds(-10)}
                                  className={`h-full inline-flex items-center gap-1 px-2 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    replayBlocked
                                      ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                  }`}
                                  title={
                                    isAdPlaying
                                      ? 'Skip locked during ad'
                                      : replayNoDvrBlocked
                                        ? 'Rewind disabled on this live stream'
                                        : 'Replay 10s'
                                  }
                                  aria-label="Replay 10 seconds"
                                >
                                  <ReplayArcIcon className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>10</span>
                                </button>
                              );
                            })()}
                            {(() => {
                              const skipNoDvrBlocked =
                                !isAdPlaying && isLiveStream && !liveDvrEnabled;
                              const skipLiveBlocked =
                                !isAdPlaying && isLiveStream && isAtLiveHead;
                              const skipBlocked =
                                isAdPlaying || skipNoDvrBlocked || skipLiveBlocked;
                              return (
                                <button
                                  type="button"
                                  aria-disabled={skipBlocked ? true : undefined}
                                  onClick={() => handleSeekBySeconds(10)}
                                  className={`h-full inline-flex items-center gap-1 px-2 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    skipBlocked
                                      ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                  }`}
                                  title={
                                    isAdPlaying
                                      ? 'Skip locked during ad'
                                      : skipNoDvrBlocked
                                        ? 'Rewind disabled on this live stream'
                                        : skipLiveBlocked
                                          ? 'Stream is at live edge'
                                          : 'Skip ahead 10s'
                                  }
                                  aria-label="Skip ahead 10 seconds"
                                >
                                  <span>10</span>
                                  <SkipArcIcon className="w-3 h-3 text-slate-400 shrink-0" />
                                </button>
                              );
                            })()}
                          </div>

                          <span className="w-px h-3.5 bg-slate-700/90 shrink-0" aria-hidden="true" />

                          <button
                            type="button"
                            disabled={isAutoStopDisabled}
                            aria-disabled={isAdPlaying ? true : undefined}
                            onClick={
                              isManualResumeMode
                                ? handleResumeFromManualStop
                                : handleManualAutoStop
                            }
                            className={`inline-flex items-center justify-center h-5 rounded-md font-sans text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              compactBarTier >= 4 ? 'px-1.5 gap-0' : 'min-w-[54px] px-2 gap-1'
                            } ${
                              isAdPlaying
                                ? 'bg-slate-900/75 border border-slate-700/70 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10 cursor-pointer'
                                : isAutoStopDisabled
                                  ? 'bg-slate-900/60 border border-slate-800 text-slate-500 opacity-45 cursor-default'
                                  : isManualResumeMode
                                    ? 'bg-emerald-500/10 border border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/20 cursor-pointer'
                                    : 'bg-slate-900/90 border border-slate-600/80 text-slate-100 hover:border-red-500/60 hover:bg-red-500/12 hover:text-white cursor-pointer'
                            }`}
                            title={
                              isAdPlaying
                                ? 'Stop locked during ad'
                                : isAutoStopDisabled
                                  ? 'Playback already stopped at video end'
                                  : isManualResumeMode
                                    ? 'Resume playback'
                                    : 'Stop playback now and block autoplay'
                            }
                            aria-label={isManualResumeMode ? 'Resume Playback' : 'Manual Stop'}
                          >
                            {isManualResumeMode ? (
                              <PlayTriangleIcon className="w-2.5 h-2.5 shrink-0" />
                            ) : (
                              <StopSquareIcon className="w-2.5 h-2.5 shrink-0" />
                            )}
                            <span
                              data-compact-stop-label
                              className={compactBarTier >= 4 ? 'hidden' : ''}
                            >
                              {isManualResumeMode ? 'Play' : 'Stop'}
                            </span>
                          </button>
                          <span className="w-px h-3.5 bg-slate-700/90 shrink-0" aria-hidden="true" />
                        </div>

                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (e.detail > 0) e.currentTarget.blur();
                              onNavigateToRules();
                            }}
                            className="inline-flex items-center gap-1.5 px-1.5 py-0 h-5 rounded hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer group"
                            title="Open Cadence Options"
                          >
                            <CadenceEmblem className="w-4 h-4 shrink-0" />
                            <span
                              data-compact-brand-name
                              className={
                                compactBarTier >= 4
                                  ? 'hidden'
                                  : 'text-[11px] font-bold tracking-[-0.015em] text-slate-50 group-hover:text-white font-display'
                              }
                            >
                              Cadence
                            </span>
                            <span
                              data-compact-brand-sep
                              aria-hidden="true"
                              className={
                                compactBarTier >= 3
                                  ? 'hidden'
                                  : 'inline-block w-[1.5px] h-3 rounded-full mx-0.5 bg-red-600 shrink-0'
                              }
                            />
                            <span
                              data-compact-brand-tagline
                              className={
                                compactBarTier >= 3
                                  ? 'hidden'
                                  : 'font-sans text-[10px] font-semibold tracking-[0.06em] italic text-slate-400 group-hover:text-slate-300'
                              }
                            >
                              YOUTUBE AT YOUR SPEED
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              if (e.detail > 0) e.currentTarget.blur();
                              onUpdateSettings({ watchBarCollapsed: false });
                            }}
                            className="inline-flex items-center justify-center w-5 h-5 rounded-md border border-slate-700/85 bg-[#070A12]/90 text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-white transition-colors shrink-0 cursor-pointer"
                            title="Expand Watch Bar"
                            aria-label="Expand Watch Bar"
                            aria-expanded={false}
                          >
                            <ChevronDown className="w-3 h-3 shrink-0" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                    {/* Row 1: Speed Source + Telemetry (Left) & Collision-Aware Brand Signature (Right) */}
                    <div
                      ref={row1Ref}
                      className="relative flex items-center justify-between gap-2 pb-[3px] border-b border-slate-800/95"
                    >
                      <span
                        ref={brandFullSizerRef}
                        aria-hidden="true"
                        className="absolute -top-[9999px] left-0 invisible pointer-events-none select-none inline-flex items-center gap-1.5 px-1.5 py-0 whitespace-nowrap"
                      >
                        <CadenceEmblem className="w-4 h-4 shrink-0" />
                        <span className="text-[11px] font-bold tracking-[-0.015em] font-display">
                          Cadence
                        </span>
                        <span className="inline-block w-[1.5px] h-3 rounded-full mx-0.5 bg-red-600" />
                        <span className="text-[10px] font-semibold tracking-[0.06em] italic">
                          YOUTUBE AT YOUR SPEED
                        </span>
                      </span>

                      <div ref={row1LeftRef} className="flex items-center gap-2 min-w-0">
                        <span
                          className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap shrink-0 tabular-nums"
                          title={
                            isAdPlaying
                              ? 'Speed locked during ad'
                              : isLiveStream
                                ? isAtLiveHead
                                  ? 'Live stream — 1.0× at live edge'
                                  : isSessionActive
                                    ? 'Live DVR catch-up active'
                                    : 'Live DVR — 1.0× until accelerated'
                                : isSessionActive
                                  ? `Session Override — Baseline ${formatSpeed(baselineSpeed)}×`
                                  : 'Active playback speed source'
                          }
                        >
                          <span
                            className={`font-sans font-medium ${
                              isAdPlaying || isSessionActive
                                ? 'text-amber-300/90'
                                : isLiveStream
                                  ? 'text-slate-300'
                                  : matchedRule
                                    ? 'text-sky-300/95'
                                    : 'text-slate-400'
                            }`}
                          >
                            {isAdPlaying
                              ? 'Sponsored Ad'
                              : isLiveStream
                                ? 'Streaming'
                                : isSessionActive
                                  ? 'Session Override'
                                  : matchedRule
                                    ? 'Channel Rule'
                                    : 'Default'}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-grid items-center font-mono font-semibold">
                            <span
                              aria-hidden="true"
                              className="col-start-1 row-start-1 invisible pointer-events-none select-none"
                            >
                              8.88×
                            </span>
                            <span
                              className={`col-start-1 row-start-1 ${
                                isAdPlaying || isSessionActive
                                  ? 'text-[#fdba74]'
                                  : isLiveStream
                                    ? 'text-slate-100'
                                    : matchedRule
                                      ? 'text-sky-300'
                                      : 'text-slate-100'
                              }`}
                            >
                              {formatCompactSpeed(effectiveSpeed)}×
                            </span>
                          </span>
                        </span>

                        {durationSlotModel.text && (
                          <>
                            <span
                              className="w-px h-3 bg-slate-700/90 shrink-0"
                              aria-hidden="true"
                            />
                            {durationSlotModel.mode === 'ad' ? (
                              <span
                                className="font-mono text-[11px] font-medium text-amber-300/90 whitespace-nowrap truncate"
                                title={durationSlotModel.title}
                              >
                                {durationSlotModel.text}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!durationSlotModel.clickable}
                                onClick={() => {
                                  if (durationSlotModel.clickable) {
                                    handleJumpToLive();
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 rounded text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                                  durationSlotModel.mode === 'live-nodvr-slow'
                                    ? 'h-5 px-2 border border-amber-500/45 bg-amber-500/15 text-amber-200 font-medium hover:bg-amber-500/25 hover:border-amber-400/70 cursor-pointer'
                                    : durationSlotModel.clickable
                                      ? 'h-5 px-2 border border-slate-700 bg-[#070A12]/90 text-slate-200 font-mono tabular-nums hover:bg-slate-800 hover:border-sky-400/60 cursor-pointer'
                                      : durationSlotModel.mode === 'live-head'
                                        ? 'text-slate-100 font-mono tabular-nums font-semibold cursor-default'
                                        : 'text-slate-400 font-mono tabular-nums cursor-default'
                                }`}
                                title={durationSlotModel.title}
                              >
                                {durationSlotModel.mode === 'live-nodvr-slow' ? (
                                  <AlertTriangle
                                    className="w-3 h-3 text-amber-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  durationSlotModel.mode !== 'vod' && (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        durationSlotModel.mode === 'live-head'
                                          ? 'bg-red-500'
                                          : 'bg-amber-400'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  )
                                )}
                                <span className="inline-grid items-center text-left">
                                  <span
                                    aria-hidden="true"
                                    className="col-start-1 row-start-1 invisible pointer-events-none select-none"
                                  >
                                    {durationSlotModel.mode === 'live-nodvr-slow'
                                      ? durationSlotModel.text
                                      : buildDurationSizerText(durationSlotModel.text)}
                                  </span>
                                  <span className="col-start-1 row-start-1">
                                    {durationSlotModel.text}
                                  </span>
                                </span>
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1.5 shrink-0 ml-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            if (e.detail > 0) e.currentTarget.blur();
                            onNavigateToRules();
                          }}
                          className="inline-flex items-center gap-1.5 px-1.5 py-0 h-5 rounded hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer group"
                          title="Open Cadence Options"
                        >
                          <CadenceEmblem className="w-4 h-4 shrink-0" />
                          <span className="text-[11px] font-bold tracking-[-0.015em] text-slate-50 group-hover:text-white font-display">
                            Cadence
                          </span>
                          {!collapseTagline && (
                            <>
                              <span
                                aria-hidden="true"
                                className="inline-block w-[1.5px] h-3 rounded-full mx-0.5 bg-red-600 shrink-0"
                              />
                              <span className="font-sans text-[10px] font-semibold tracking-[0.06em] italic text-slate-400 group-hover:text-slate-300">
                                YOUTUBE AT YOUR SPEED
                              </span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            if (e.detail > 0) e.currentTarget.blur();
                            onUpdateSettings({ watchBarCollapsed: true });
                          }}
                          className="inline-flex items-center justify-center w-5 h-5 rounded-md border border-slate-700/85 bg-[#070A12]/90 text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-white transition-colors shrink-0 cursor-pointer"
                          title="Collapse Watch Bar"
                          aria-label="Collapse Watch Bar"
                          aria-expanded={true}
                        >
                          <ChevronUp className="w-3 h-3 shrink-0" />
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Quick Speed Presets (Left) & Recessed Seek Capsules + Manual Stop (Right) */}
                    <div
                      ref={row2Ref}
                      className="relative flex flex-nowrap items-center justify-between gap-2 pt-[5px]"
                    >
                      <span
                        ref={stopLabelSizerRef}
                        aria-hidden="true"
                        className="absolute left-0 top-0 invisible pointer-events-none select-none text-[11px] font-semibold whitespace-nowrap pl-1.5"
                      >
                        Stop
                      </span>
                      <div ref={row2ButtonsRef} className="flex items-center gap-1 flex-nowrap shrink-0">
                        {[0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((spd) => {
                          const active = !isAdPlaying && Math.abs(effectiveSpeed - spd) < 0.015;
                          const isLiveBlocked =
                            !isAdPlaying && isLiveStream && isAtLiveHead && spd > 1.01;
                          const isBlocked = isAdPlaying || isLiveBlocked;
                          return (
                            <button
                              key={spd}
                              type="button"
                              aria-disabled={isBlocked ? true : undefined}
                              onClick={() => handleSessionBarSpeedChange(spd)}
                              className={`h-5 px-2 rounded-md text-[11px] font-mono tabular-nums font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'border-[1.5px] border-rose-400/80 bg-slate-800/90 text-rose-100 hover:bg-slate-700/95 hover:border-rose-300 hover:text-white'
                                  : isBlocked
                                    ? 'border border-slate-800/75 bg-slate-900/40 text-slate-500 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                    : 'border border-slate-700/40 bg-slate-800/35 text-slate-400 hover:bg-slate-800/85 hover:border-slate-500/80 hover:text-white'
                              }`}
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : isLiveBlocked
                                    ? 'Live edge locked — rewind stream to speed up'
                                    : `Set ${formatSpeed(spd)}× for this video session`
                              }
                            >
                              {formatSpeed(spd)}×
                            </button>
                          );
                        })}
                      </div>

                      {/* Recessed Replay & Skip Ahead Capsules + Vertical Divider + Manual Auto-Stop */}
                      <div
                        ref={row2SeekGroupRef}
                        className="inline-flex items-center gap-1.5 shrink-0 ml-auto"
                      >
                        <div
                          className={`inline-flex items-center h-5 rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0 ${
                            isAdPlaying || (!isAdPlaying && isLiveStream && !liveDvrEnabled)
                              ? 'opacity-40'
                              : ''
                          }`}
                          role="group"
                          aria-label="Replay 60, 30, or 10 seconds"
                        >
                          <span
                            aria-hidden="true"
                            className="px-1.5 h-full text-slate-400 inline-flex items-center justify-center select-none"
                          >
                            <ReplayArcIcon className="w-3 h-3" />
                          </span>
                          {([60, 30, 10] as const).map((sec) => {
                            const replayNoDvrBlocked =
                              !isAdPlaying && isLiveStream && !liveDvrEnabled;
                            const replayBlocked = isAdPlaying || replayNoDvrBlocked;
                            return (
                              <button
                                key={`back-${sec}`}
                                type="button"
                                aria-disabled={replayBlocked ? true : undefined}
                                onClick={() => handleSeekBySeconds(-sec)}
                                className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  replayBlocked ? '' : 'hover:bg-white/10 hover:text-white'
                                }`}
                                title={
                                  isAdPlaying
                                    ? 'Skip locked during ad'
                                    : replayNoDvrBlocked
                                      ? 'Rewind disabled on this live stream'
                                      : `Replay ${sec}s`
                                }
                              >
                                {sec}
                              </button>
                            );
                          })}
                        </div>

                        <div
                          className={`inline-flex items-center h-5 rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0 ${
                            isAdPlaying || (!isAdPlaying && isLiveStream && (!liveDvrEnabled || isAtLiveHead))
                              ? 'opacity-40'
                              : ''
                          }`}
                          role="group"
                          aria-label="Skip ahead 10, 30, or 60 seconds"
                        >
                          {([10, 30, 60] as const).map((sec) => {
                            const skipNoDvrBlocked =
                              !isAdPlaying && isLiveStream && !liveDvrEnabled;
                            const skipLiveBlocked =
                              !isAdPlaying && isLiveStream && isAtLiveHead;
                            const skipBlocked =
                              isAdPlaying || skipNoDvrBlocked || skipLiveBlocked;
                            return (
                              <button
                                key={`fwd-${sec}`}
                                type="button"
                                aria-disabled={skipBlocked ? true : undefined}
                                onClick={() => handleSeekBySeconds(sec)}
                                className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  skipBlocked ? '' : 'hover:bg-white/10 hover:text-white'
                                }`}
                                title={
                                  isAdPlaying
                                    ? 'Skip locked during ad'
                                    : skipNoDvrBlocked
                                      ? 'Rewind disabled on this live stream'
                                      : skipLiveBlocked
                                        ? 'Stream is at live edge'
                                        : `Skip ahead ${sec}s`
                                }
                              >
                                {sec}
                              </button>
                            );
                          })}
                          <span
                            aria-hidden="true"
                            className="px-1.5 h-full text-slate-400 inline-flex items-center justify-center select-none"
                          >
                            <SkipArcIcon className="w-3 h-3" />
                          </span>
                        </div>

                        <span className="w-px h-3.5 bg-slate-700/90 shrink-0" aria-hidden="true" />

                        <button
                          type="button"
                          disabled={isAutoStopDisabled}
                          aria-disabled={isAdPlaying ? true : undefined}
                          onClick={
                            isManualResumeMode ? handleResumeFromManualStop : handleManualAutoStop
                          }
                          className={`inline-flex items-center justify-center h-5 rounded-md font-sans text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            compactStopBtn ? 'px-1.5 gap-0' : 'px-2 gap-1'
                          } ${
                            isAdPlaying
                              ? 'bg-slate-900/75 border border-slate-700/70 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10 cursor-pointer'
                              : isAutoStopDisabled
                                ? 'bg-slate-900/60 border border-slate-800 text-slate-500 opacity-45 cursor-default'
                                : isManualResumeMode
                                  ? 'bg-emerald-500/10 border border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/20 cursor-pointer'
                                  : 'bg-slate-900/90 border border-slate-600/80 text-slate-100 hover:border-red-500/60 hover:bg-red-500/12 hover:text-white cursor-pointer'
                          }`}
                          title={
                            isAdPlaying
                              ? 'Stop locked during ad'
                              : isAutoStopDisabled
                                ? 'Playback already stopped at video end'
                                : isManualResumeMode
                                  ? 'Resume playback'
                                  : 'Stop playback now and block autoplay'
                          }
                          aria-label={isManualResumeMode ? 'Resume Playback' : 'Manual Stop'}
                        >
                          {isManualResumeMode ? (
                            <PlayTriangleIcon className="w-2.5 h-2.5 shrink-0" />
                          ) : (
                            <StopSquareIcon className="w-2.5 h-2.5 shrink-0" />
                          )}
                          {!compactStopBtn && <span>{isManualResumeMode ? 'Play' : 'Stop'}</span>}
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Fine ±0.05 Capsule + Reset + VOD Saved Time (Left) & Global Readout + Sky-Accented Rule Slot (Right) */}
                    <div
                      ref={row3Ref}
                      className="relative flex flex-nowrap items-center justify-between gap-2 pt-[5px] mt-[5px] border-t border-slate-800/80"
                    >
                      {barSavedMode !== 'off' && (
                        <span
                          ref={row3GlobalSavedSizerRef}
                          aria-hidden="true"
                          className="absolute left-0 top-0 invisible pointer-events-none select-none font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap pr-2"
                        >
                          {barGlobalSavedLabel} ·
                        </span>
                      )}

                      <div ref={row3LeftRef} className="flex items-center gap-1.5 min-w-0 shrink-0">
                        <div
                          role="group"
                          aria-label="Adjust speed by 0.05×"
                          className="inline-flex items-center h-5 rounded-md bg-[#070A12]/90 border border-slate-700/75 overflow-hidden divide-x divide-slate-800 shrink-0"
                        >
                          <button
                            type="button"
                            aria-disabled={isAdPlaying ? true : undefined}
                            onClick={() => handleSessionBarSpeedChange(effectiveSpeed - 0.05)}
                            className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isAdPlaying
                                ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            }`}
                            title={
                              isAdPlaying
                                ? 'Speed locked during ad'
                                : 'Decrease speed by 0.05× (this video)'
                            }
                          >
                            −0.05
                          </button>
                          {(() => {
                            const isStepUpLiveBlocked =
                              !isAdPlaying &&
                              isLiveStream &&
                              isAtLiveHead &&
                              effectiveSpeed + 0.05 > 1.01;
                            const isStepUpBlocked = isAdPlaying || isStepUpLiveBlocked;
                            return (
                              <button
                                type="button"
                                aria-disabled={isStepUpBlocked ? true : undefined}
                                onClick={() => handleSessionBarSpeedChange(effectiveSpeed + 0.05)}
                                className={`h-full px-1.5 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isStepUpBlocked
                                    ? 'text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                }`}
                                title={
                                  isAdPlaying
                                    ? 'Speed locked during ad'
                                    : isStepUpLiveBlocked
                                      ? 'Live edge locked — rewind stream to speed up'
                                      : 'Increase speed by 0.05× (this video)'
                                }
                              >
                                +0.05
                              </button>
                            );
                          })()}
                        </div>

                        <button
                          type="button"
                          onClick={handleResetSessionBarSpeed}
                          disabled={!isAdPlaying && !isSessionActive}
                          aria-disabled={isAdPlaying ? true : undefined}
                          className={`h-5 px-2 rounded-md border font-sans text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isAdPlaying
                              ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10 cursor-pointer'
                              : isSessionActive
                                ? 'border-amber-400/55 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20 cursor-pointer'
                                : 'border-slate-800 text-slate-500 cursor-default opacity-55'
                          }`}
                          title={
                            isAdPlaying
                              ? 'Speed locked during ad'
                              : isLiveStream
                                ? 'Reset to Live (1.0×)'
                                : `Reset to ${matchedRule ? 'Channel Rule' : 'Default'} (${formatSpeed(
                                    baselineSpeed
                                  )}×)`
                          }
                        >
                          Reset
                        </button>

                        {vodSavedTimeModel && (
                          <>
                            <span className="w-px h-3 bg-slate-700/90 shrink-0" aria-hidden="true" />
                            <span
                              className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                                vodSavedTimeModel.tone === 'positive'
                                  ? 'text-emerald-400 font-semibold'
                                  : vodSavedTimeModel.tone === 'neutral'
                                    ? 'text-slate-500'
                                    : 'text-slate-400'
                              }`}
                              title={
                                vodSavedTimeModel.title ||
                                'Estimated wall-clock time saved on this video'
                              }
                            >
                              {vodSavedTimeModel.text}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Right Group: Optional Global Saved Time Readout (dropped on narrow width) + Channel Rule Slot */}
                      <div className="inline-flex items-center gap-2 shrink-0 ml-auto">
                        {barSavedMode !== 'off' && !hideRow3GlobalSaved && (
                          <span className="inline-flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={onNavigateToSavedAnalytics || onNavigateToRules}
                              title={
                                barSavedMode === 'daily'
                                  ? 'Daily time saved today — Click to open analytics'
                                  : 'Lifetime time saved — Click to open analytics'
                              }
                              className="text-[11px] font-mono font-semibold tabular-nums text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {barGlobalSavedLabel}
                            </button>
                            <span className="h-3 w-px bg-slate-700/90" aria-hidden="true" />
                          </span>
                        )}

                        {/* Style A Full-Italic 1-Click Channel Rule Slot */}
                        <div ref={row3RuleRef} className="inline-flex items-center gap-1.5 italic text-[11px] shrink-0">
                        {!matchedRule ? (
                          <>
                            <span className="text-slate-400 whitespace-nowrap">No rule</span>
                            <button
                              type="button"
                              aria-disabled={isAdPlaying ? true : undefined}
                              onClick={() => {
                                const matchingPreset = presets.find(
                                  (p) => Math.abs(p.speed - ruleActionSpeed) < 0.01
                                );
                                handleAssignChannelSpeed(
                                  ruleActionSpeed,
                                  matchingPreset ? matchingPreset.id : 'custom',
                                  'Watch toolbar (+ Save Rule)'
                                );
                              }}
                              className={`h-5 inline-flex items-center gap-1 italic px-2 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdPlaying
                                  ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                  : 'border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20 hover:border-sky-300/60'
                              }`}
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : `Save ${formatSpeed(ruleActionSpeed)}× Rule for ${currentVideo.channelName}`
                              }
                            >
                              <span className="text-sky-400 not-italic font-bold leading-none" aria-hidden="true">+</span>
                              <span>Save {formatCompactSpeed(ruleActionSpeed)}× Rule</span>
                            </button>
                          </>
                        ) : isSessionActive && !isAdPlaying ? (
                          <>
                            <span className="text-slate-400 whitespace-nowrap tabular-nums">
                              Rule:{' '}
                              <strong className="font-mono not-italic font-semibold text-sky-300">
                                {formatCompactSpeed(baselineSpeed)}×
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const matchingPreset = presets.find(
                                  (p) => Math.abs(p.speed - ruleActionSpeed) < 0.01
                                );
                                handleAssignChannelSpeed(
                                  ruleActionSpeed,
                                  matchingPreset ? matchingPreset.id : 'custom',
                                  'Watch toolbar (Update Rule)'
                                );
                              }}
                              className="h-5 inline-flex items-center italic px-2 rounded-md border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-medium text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                              title={`Update ${currentVideo.channelName} Rule (${formatSpeed(baselineSpeed)}× → ${formatSpeed(ruleActionSpeed)}×)`}
                            >
                              Update → {formatCompactSpeed(ruleActionSpeed)}×
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-400 whitespace-nowrap tabular-nums">
                              Rule:{' '}
                              <strong className="font-mono not-italic font-semibold text-sky-300">
                                {formatCompactSpeed(baselineSpeed)}×
                              </strong>
                            </span>
                            <button
                              type="button"
                              aria-disabled={isAdPlaying ? true : undefined}
                              onClick={handleClearBarChannelRule}
                              className={`h-5 inline-flex items-center gap-1 italic px-2 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdPlaying
                                  ? 'border-slate-700/70 bg-slate-900/75 text-slate-300 opacity-40 hover:opacity-70 hover:bg-amber-500/10'
                                  : 'border-slate-700/85 bg-[#070A12]/80 text-slate-300 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-200'
                              }`}
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : `Remove ${currentVideo.channelName} Channel Rule`
                              }
                            >
                              Clear ×
                            </button>
                          </>
                        )}
                        </div>
                      </div>
                    </div>
                      </>
                    )}
                  </div>
                )}

                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-100">
                    {currentVideo.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    <span>{currentVideo.viewsLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentVideo.publishedLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentVideo.handle}</span>
                  </div>
                </div>

                {/* Native YouTube Channel Owner & Actions Row (100% Untouched by Cadence in v1.4.0) */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 border-y border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 text-slate-100 font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {currentVideo.channelName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-100 truncate">
                        {currentVideo.channelName}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {currentVideo.subscribers}
                      </div>
                    </div>
                    <span className="ml-2 px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 select-none">
                      Subscribe
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-300 select-none">
                    <span className="px-3 py-1.5 rounded-full bg-slate-800/90 border border-slate-700/80 font-medium whitespace-nowrap">
                      Like · Share
                    </span>
                    <span className="px-3 py-1.5 rounded-full bg-slate-800/90 border border-slate-700/80 font-medium whitespace-nowrap">
                      Save
                    </span>
                  </div>
                </div>

                {/* Channel / Playlist Switcher Queue */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-100">
                      Switch Video to Test Session Reset &amp; Zero-Lag Rule Lock
                    </h3>
                    <span className="text-xs text-slate-400">
                      Session overrides reset automatically on baseline match or next video
                    </span>
                  </div>

                  <div className="divide-y divide-slate-800/80 border-t border-slate-800">
                    {SIMULATED_VIDEOS.map((vid, idx) => {
                      const isCurrent = idx === currentVideoIndex;
                      const rule = rules.find(
                        (r) =>
                          (r.channelId && r.channelId === vid.channelId) ||
                          r.handle.toLowerCase() === vid.handle.toLowerCase()
                      );
                      const expectedSpeed =
                        settings.enabled && settings.perChannelSpeedEnabled
                          ? resolveRuleSpeed(rule, presets, settings.defaultSpeed)
                          : 1.0;

                      return (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => selectVideo(idx, true)}
                          className={`w-full flex items-center justify-between gap-4 py-3 px-2.5 text-left transition-colors cursor-pointer ${
                            isCurrent ? 'bg-slate-800/65' : 'hover:bg-slate-800/35'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="w-5 text-xs font-mono tabular-nums text-slate-400 shrink-0">
                              {isCurrent ? '▶' : String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="w-24 aspect-video rounded bg-slate-950 border border-slate-800 overflow-hidden shrink-0">
                              {!imgErrors[vid.id] ? (
                                <img
                                  src={vid.thumbnailUrl}
                                  alt={vid.title}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setImgErrors((prev) => ({ ...prev, [vid.id]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-900" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-100 truncate">
                                {vid.title}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5 truncate">
                                <span>{vid.channelName}</span>
                                <span className="mx-1.5" aria-hidden="true">
                                  ·
                                </span>
                                <span>{vid.handle}</span>
                                <span className="mx-1.5" aria-hidden="true">
                                  ·
                                </span>
                                <span className="tabular-nums">
                                  {vid.isLiveStream ? 'Streaming live' : formatTime(vid.durationSec)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-sm font-mono font-semibold tabular-nums text-slate-100">
                              {formatSpeed(expectedSpeed)}×
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {rule ? rule.presetId : 'default'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right 4 Columns: Live Chrome Extension Popup Preview + Event Log */}
        <div
          className={
            playerWidthMode === 'theater'
              ? 'lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start'
              : 'lg:col-span-4 space-y-6'
          }
        >
          {/* Compact Simulator-only Master Toggle & Quick Engine Strip */}
          <div
            className={`${
              playerWidthMode === 'theater' ? 'lg:col-span-2 ' : ''
            }flex items-center justify-between gap-2.5 flex-wrap px-4 py-2.5 bg-[#111827] border border-slate-800/90 rounded-xl text-xs`}
          >
            <div className="text-slate-400 tabular-nums">
              Toolbar Badge:{' '}
              <span className="font-mono font-semibold text-slate-200">
                {badgeText || 'cleared'}
              </span>
            </div>
            <div className="flex items-center gap-3.5 flex-wrap">
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.perChannelSpeedEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ perChannelSpeedEnabled: e.target.checked })
                  }
                  className="w-3.5 h-3.5 accent-red-600 rounded cursor-pointer"
                />
                <span>Channel Rules</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showInPageControlBar}
                  onChange={(e) =>
                    onUpdateSettings({ showInPageControlBar: e.target.checked })
                  }
                  className="w-3.5 h-3.5 accent-red-600 rounded cursor-pointer"
                />
                <span>Watch Bar</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => onUpdateSettings({ enabled: e.target.checked })}
                  className="w-3.5 h-3.5 accent-red-600 rounded cursor-pointer"
                />
                <span>Active</span>
              </label>
            </div>
          </div>

          <div className="relative overflow-hidden bg-[#0B0F19] border border-slate-800/90 rounded-xl">
            {/* Fading Cadence-Red Top Accent Line (v1.7.0) */}
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[2.5px] z-10"
              style={{
                background:
                  'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 45%, rgba(220, 38, 38, 0.16) 80%, rgba(220, 38, 38, 0) 100%)',
              }}
            />

            {/* Extension Popup Top Header: Brand Left + Translucent Buy Me a Coffee & Version Top Right */}
            <div className="flex items-center justify-between gap-3 bg-[#111827] px-4 pt-3.5 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <CadenceEmblem className="w-8 h-8 shrink-0" />
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="text-[15px] font-bold tracking-[-0.015em] text-slate-50 font-display truncate">
                    Cadence
                  </span>
                  <span className="text-[9.5px] font-semibold tracking-[0.09em] italic text-slate-400 mt-0.5 truncate">
                    YOUTUBE AT YOUR SPEED
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 shrink-0">
                <a
                  href="https://buymeacoffee.com/jayseatea"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Support Cadence on Buy Me a Coffee"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-500/10 border border-amber-500/30 hover:border-amber-400/50 hover:bg-amber-500/20 text-xs transition-colors"
                >
                  <span aria-hidden="true">☕</span>
                  <span className="sr-only">Buy Me a Coffee</span>
                </a>
                {pendingUpdateNotice && (
                  <>
                    <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-rose-400">
                      NEW
                    </span>
                    <span className="text-slate-600 text-[11px]" aria-hidden="true">
                      ·
                    </span>
                  </>
                )}
                {onOpenReleaseNotes ? (
                  <button
                    type="button"
                    onClick={onOpenReleaseNotes}
                    title="Open version history & release notes in Options"
                    className="text-[11px] font-mono font-semibold tabular-nums text-slate-400 hover:text-slate-100 hover:underline underline-offset-4 px-1 -mx-1 py-0.5 rounded transition-colors cursor-pointer"
                  >
                    v{EXTENSION_VERSION}
                  </button>
                ) : (
                  <span className="text-[11px] font-mono font-semibold tabular-nums text-slate-400">
                    v{EXTENSION_VERSION}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 space-y-3">
              {/* Hybrid Option 1: Dismissible "What's New" Update Card in Toolbar Popup */}
              {pendingUpdateNotice && (
                <div className="relative overflow-hidden rounded-lg border border-slate-700/90 bg-[#111827] px-3 py-2.5 space-y-2">
                  <div
                    aria-hidden="true"
                    className="absolute top-0 left-0 right-0 h-[2px] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 50%, rgba(220, 38, 38, 0) 100%)',
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 tabular-nums">
                      What&apos;s New in v{pendingUpdateNotice}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismissUpdateNotice?.('Toolbar Popup')}
                      aria-label={`Dismiss What's New in v${pendingUpdateNotice}`}
                      title="Dismiss"
                      className="p-0.5 text-slate-400 hover:text-slate-100 rounded transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed list-disc pl-4 marker:text-slate-500">
                    {(activeUpdateNote?.highlights && activeUpdateNote.highlights.length > 0
                      ? activeUpdateNote.highlights
                      : [
                          {
                            title: 'Feature Update',
                            detail:
                              'Open Cadence Options to inspect new controls and version release notes.',
                          },
                        ]
                    ).map((item) => (
                      <li key={item.title}>
                        <strong className="font-semibold text-slate-100">{item.title}:</strong>{' '}
                        {item.detail}
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onDismissUpdateNotice?.('Toolbar Popup')}
                      className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-700 bg-[#0B0F19] hover:bg-slate-800 text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDismissUpdateNotice?.('Toolbar Popup');
                        onNavigateToRules();
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded border border-rose-400/75 bg-slate-800/90 hover:bg-slate-700 text-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Explore in Options
                    </button>
                  </div>
                </div>
              )}

              {/* Now Playing Bordered Box with Semantic Speed Colors */}
              {(() => {
                const isOverrideState = !isAdPlaying && sessionOverrideSpeed !== null;
                const isRuleState =
                  !isAdPlaying &&
                  !isOverrideState &&
                  Boolean(matchedRule) &&
                  (!isLiveStream || !isAtLiveHead);
                const statusToneClass = isAdPlaying
                  ? 'text-rose-300 font-medium'
                  : isOverrideState
                    ? 'text-amber-300 font-semibold'
                    : isRuleState
                      ? 'text-sky-300 font-semibold'
                      : isLiveStream && isAtLiveHead
                        ? 'text-slate-300'
                        : 'text-slate-400';
                const speedToneClass = isAdPlaying
                  ? 'text-rose-200'
                  : isOverrideState
                    ? 'text-amber-300'
                    : isRuleState
                      ? 'text-sky-300'
                      : 'text-slate-100';

                return (
                  <div
                    className={`relative mt-1 px-3 pt-4 pb-3 rounded-lg border-[1.5px] transition-colors ${
                      isHomeBrowseMode
                        ? 'border-slate-700 bg-[#111827]/55'
                        : 'border-rose-500/55 bg-rose-950/10'
                    }`}
                  >
                    <span className="absolute -top-2 left-2.5 inline-flex items-center gap-1.5 px-1.5 bg-[#0B0F19] text-[10px] font-bold tracking-[0.06em] uppercase leading-tight">
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full ${
                          isHomeBrowseMode ? 'bg-slate-600' : 'bg-red-500'
                        }`}
                      />
                      <span className={isHomeBrowseMode ? 'text-slate-500' : 'text-rose-300'}>
                        Now Playing
                      </span>
                    </span>

                    {isHomeBrowseMode ? (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-slate-400">Active YouTube Tab</div>
                        <div className="text-sm font-semibold text-slate-100">
                          Open a YouTube video
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          While browsing YouTube Home, Cadence clears the toolbar icon badge and
                          keeps playback idle at{' '}
                          <span className="font-mono tabular-nums text-slate-300">
                            {formatSpeed(settings.defaultSpeed || 1.0)}×
                          </span>{' '}
                          until a video opens.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`text-[11px] truncate ${statusToneClass}`}>
                            {isAdPlaying
                              ? sessionOverrideSpeed !== null
                                ? `Ad Playing (1.0×) · Session ${formatSpeed(sessionOverrideSpeed)}× queued`
                                : 'Ad Playing · Speed Locked (1.0×)'
                              : isLiveStream && isAtLiveHead
                                ? sessionOverrideSpeed !== null && sessionOverrideSpeed < 0.99
                                  ? `Live Stream · Session (${formatSpeed(sessionOverrideSpeed)}×)`
                                  : matchedRule && Math.abs(baselineSpeed - 1.0) > 0.015
                                    ? `Live End (1.0×) · Rule ${formatSpeed(baselineSpeed)}× for VOD`
                                    : 'Live Broadcast · At Live End'
                                : isLiveStream
                                  ? sessionOverrideSpeed !== null
                                    ? matchedRule
                                      ? `Live DVR Catch-Up · Rule ${formatSpeed(baselineSpeed)}× for VOD`
                                      : 'Live DVR Catch-Up · This Stream Only'
                                    : matchedRule && Math.abs(baselineSpeed - 1.0) > 0.015
                                      ? `Live DVR (1.0×) · Rule ${formatSpeed(baselineSpeed)}× for VOD`
                                      : 'Live Broadcast · DVR Mode (1.0×)'
                                  : sessionOverrideSpeed !== null
                                    ? `Session Override · ${
                                        matchedRule
                                          ? `Rule ${formatSpeed(baselineSpeed)}×`
                                          : `Default ${formatSpeed(baselineSpeed)}×`
                                      }`
                                    : matchedRule
                                      ? 'Saved Channel Rule'
                                      : 'Detected Channel · Default'}
                          </span>
                          <span
                            className={`text-xs font-mono tabular-nums font-bold shrink-0 ${speedToneClass}`}
                          >
                            {formatSpeed(effectiveSpeed)}×
                          </span>
                        </div>

                        <div>
                          <div className="text-sm font-semibold text-slate-100">
                            {currentVideo.channelName}
                          </div>
                          <div className="text-[11px] text-slate-400">{currentVideo.handle}</div>
                        </div>

                        {/* Preset Profile Buttons (Subtle Active Rose Rim Inside Now Playing) */}
                        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                          {presets.map((preset) => {
                            const isSelected =
                              !isAdPlaying &&
                              (isLiveStream
                                ? Math.abs(effectiveSpeed - preset.speed) < 0.02
                                : sessionOverrideSpeed === null &&
                                  matchedRule?.presetId === preset.id &&
                                  Math.abs(effectiveSpeed - preset.speed) < 0.02);
                            const isBlocked =
                              isAdPlaying || (isLiveStream && isAtLiveHead && preset.speed > 1.01);
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                aria-disabled={isBlocked ? true : undefined}
                                title={
                                  isAdPlaying
                                    ? 'Speed locked during ad'
                                    : isBlocked
                                      ? 'Live edge locked — rewind stream to speed up'
                                      : `Assign ${preset.label} (${formatSpeed(preset.speed)}×) to ${currentVideo.channelName}`
                                }
                                onClick={() =>
                                  handleAssignChannelSpeed(
                                    preset.speed,
                                    preset.id,
                                    `Popup (${preset.label})`
                                  )
                                }
                                className={`px-2 py-2 rounded-md text-left transition-all duration-150 cursor-pointer ${
                                  isSelected
                                    ? 'bg-slate-800/90 border-[1.5px] border-rose-400/80 text-rose-100'
                                    : isBlocked
                                      ? 'bg-[#111827] border border-slate-700/90 text-slate-300 opacity-45 hover:opacity-75 hover:border-amber-500/40'
                                      : 'bg-[#111827] border border-slate-700/90 text-slate-200 hover:bg-slate-800 hover:border-slate-500'
                                }`}
                              >
                                <div className="text-[11px] font-medium truncate">
                                  {preset.id === 'music'
                                    ? 'Music'
                                    : preset.id === 'educational'
                                      ? 'Educational'
                                      : 'Podcast'}
                                </div>
                                <div
                                  className={`text-xs font-mono font-bold tabular-nums mt-0.5 ${
                                    isSelected ? 'text-rose-100' : 'text-sky-300'
                                  }`}
                                >
                                  {formatSpeed(preset.speed)}×
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Fine-Grained ±0.05x Custom Channel Rule Stepper */}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-slate-400">
                            Channel Rule Fine Stepper
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-disabled={isAdPlaying ? true : undefined}
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : 'Decrease Channel Rule by 0.05×'
                              }
                              onClick={() =>
                                handleAssignChannelSpeed(
                                  Math.max(0.25, effectiveSpeed - 0.05),
                                  'custom',
                                  'Popup fine stepper'
                                )
                              }
                              className={`px-2 py-1 rounded border border-slate-700 bg-[#111827] text-slate-200 text-[11px] font-mono font-semibold tabular-nums transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdPlaying
                                  ? 'opacity-45 hover:opacity-75 hover:border-amber-500/40'
                                  : 'hover:bg-slate-800'
                              }`}
                            >
                              −0.05×
                            </button>
                            <span
                              className={`w-13 text-center text-xs font-mono font-bold tabular-nums ${speedToneClass}`}
                            >
                              {formatSpeed(effectiveSpeed)}×
                            </span>
                            <button
                              type="button"
                              aria-disabled={
                                isAdPlaying ||
                                (isLiveStream && isAtLiveHead && effectiveSpeed + 0.05 > 1.01)
                                  ? true
                                  : undefined
                              }
                              title={
                                isAdPlaying
                                  ? 'Speed locked during ad'
                                  : isLiveStream && isAtLiveHead && effectiveSpeed + 0.05 > 1.01
                                    ? 'Live edge locked — rewind stream to speed up'
                                    : 'Increase Channel Rule by 0.05×'
                              }
                              onClick={() =>
                                handleAssignChannelSpeed(
                                  Math.min(4.0, effectiveSpeed + 0.05),
                                  'custom',
                                  'Popup fine stepper'
                                )
                              }
                              className={`px-2 py-1 rounded border border-slate-700 bg-[#111827] text-slate-200 text-[11px] font-mono font-semibold tabular-nums transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdPlaying ||
                                (isLiveStream && isAtLiveHead && effectiveSpeed + 0.05 > 1.01)
                                  ? 'opacity-45 hover:opacity-75 hover:border-amber-500/40'
                                  : 'hover:bg-slate-800'
                              }`}
                            >
                              +0.05×
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Focused Popup Controls: Stop -> Disable Previews -> Convert Shorts -> Theater Mode */}
              <div className="pt-1 divide-y divide-slate-800/80">
                <div className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-slate-100">
                      Stop Playback After Video Ends
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Blocks Up Next, Watch Later &amp; Playlists
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.stopAfterVideoEnds}
                    aria-label="Stop Playback After Video Ends"
                    onClick={() => {
                      const next = !settings.stopAfterVideoEnds;
                      onUpdateSettings({ stopAfterVideoEnds: next });
                      triggerPopupToast(
                        `Stop Playback After Video Ends: ${next ? 'Enabled' : 'Disabled'}`,
                        'success'
                      );
                    }}
                    className={`relative inline-flex h-6 w-10.5 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                      settings.stopAfterVideoEnds
                        ? 'bg-red-600 border-red-500/80'
                        : 'bg-slate-700/90 border-slate-600/80'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-150 ${
                        settings.stopAfterVideoEnds ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-slate-100">
                      Disable Video Previews
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Blocks hover previews on Home, Search &amp; Feeds
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.disableVideoPreviews !== false}
                    aria-label="Disable Video Previews"
                    onClick={() => {
                      const next = settings.disableVideoPreviews === false;
                      onUpdateSettings({ disableVideoPreviews: next });
                      triggerPopupToast(
                        `Disable Video Previews: ${next ? 'Enabled' : 'Disabled'}`,
                        'success'
                      );
                    }}
                    className={`relative inline-flex h-6 w-10.5 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                      settings.disableVideoPreviews !== false
                        ? 'bg-red-600 border-red-500/80'
                        : 'bg-slate-700/90 border-slate-600/80'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-150 ${
                        settings.disableVideoPreviews !== false
                          ? 'translate-x-5'
                          : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-slate-100">
                      Convert Shorts to Standard Player
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Auto-redirect /shorts/ &amp; rewrite feed links
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.convertShortsToWatch !== false}
                    aria-label="Convert Shorts to Standard Player"
                    onClick={() => {
                      const next = settings.convertShortsToWatch === false;
                      onUpdateSettings({ convertShortsToWatch: next });
                      triggerPopupToast(
                        `Convert Shorts to Standard Player: ${next ? 'Enabled' : 'Disabled'}`,
                        'success'
                      );
                    }}
                    className={`relative inline-flex h-6 w-10.5 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                      settings.convertShortsToWatch !== false
                        ? 'bg-red-600 border-red-500/80'
                        : 'bg-slate-700/90 border-slate-600/80'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-150 ${
                        settings.convertShortsToWatch !== false
                          ? 'translate-x-5'
                          : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* 4th Always-Displayed Option: Default Theater Mode */}
                <div className="pt-2.5 pb-1 space-y-1.5">
                  <div>
                    <div className="text-[13px] font-medium text-slate-100">
                      Default Theater Mode
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Auto-Theater for converted Shorts or all watch videos
                    </div>
                  </div>
                  <div
                    role="group"
                    aria-label="Default Theater Mode"
                    className="grid grid-cols-3 gap-0.5 p-1 bg-[#111827] border border-slate-800 rounded-lg"
                  >
                    {(
                      [
                        { id: 'off', label: 'Off' },
                        { id: 'shorts', label: 'Shorts Only' },
                        { id: 'always', label: 'Always' },
                      ] as const
                    ).map((opt) => {
                      const active = (settings.defaultTheaterMode || 'off') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onUpdateSettings({ defaultTheaterMode: opt.id });
                            triggerPopupToast(
                              `Default Theater Mode: ${opt.label}`,
                              'success'
                            );
                          }}
                          className={`py-1 px-2 text-[11px] rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? opt.id === 'off'
                                ? 'bg-slate-800 border border-slate-500/80 text-slate-100 font-semibold'
                                : 'bg-slate-800/90 border-[1.5px] border-rose-400/80 text-rose-100 font-semibold'
                              : 'border border-transparent text-slate-400 hover:text-slate-200 font-medium'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Popup Non-Shifting Floating Confirmation Toast */}
            {popupToast && (
              <div
                role="status"
                aria-live="polite"
                className={`absolute top-12 left-3 right-3 z-30 pointer-events-none flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#111827]/95 text-[11px] font-medium shadow-2xl shadow-black/70 backdrop-blur-sm ${
                  popupToast.tone === 'warning'
                    ? 'border border-amber-500/50 text-amber-200'
                    : 'border border-emerald-500/45 text-slate-100'
                }`}
              >
                {popupToast.tone === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate">{popupToast.message}</span>
              </div>
            )}

            {/* Popup Footer */}
            <div className="flex items-center justify-between gap-3 bg-[#111827] px-4 py-3 border-t border-slate-800 text-xs">
              <div className="inline-flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={onNavigateToRules}
                  title="Open Cadence Options"
                  className="font-semibold text-slate-200 hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  All Cadence Options
                </button>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                  {rules.length} {rules.length === 1 ? 'rule' : 'rules'}
                </span>
              </div>

              {(() => {
                const mode = settings.popupTimeSavedDisplay || 'daily';
                if (mode === 'off') return null;
                const dailySec = savedTimeByDay ? getTodaySavedSec(savedTimeByDay) : 0;
                const label =
                  mode === 'daily'
                    ? `Saved ${formatCompactDuration(dailySec)} today`
                    : `Saved ${formatCompactDuration(totalTimeSavedSec || 0)}`;
                const title =
                  mode === 'daily'
                    ? 'Daily time saved today — Click to open analytics'
                    : 'Lifetime time saved — Click to open analytics';
                return (
                  <button
                    type="button"
                    onClick={onNavigateToSavedAnalytics || onNavigateToRules}
                    title={title}
                    className="font-mono font-semibold tabular-nums text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {label}
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Background Engine Action Log */}
          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-xs font-semibold text-slate-100">
                Recent Extension Actions
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {logs.length} events
              </span>
            </div>

            {logs.length === 0 ? (
              <p className="py-6 text-xs text-slate-400 text-center">
                Switch channels or jump to the end of a video to see background events.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80 max-h-56 overflow-y-auto">
                {logs.slice(0, 8).map((entry) => (
                  <div key={entry.id} className="py-2.5 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-200">{entry.action}</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-0.5 leading-snug">{entry.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
