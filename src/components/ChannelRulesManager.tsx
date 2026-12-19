import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Download,
  Gauge,
  ListVideo,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CategoryPreset,
  CategoryPresetId,
  ChannelRule,
  ExtensionSettings,
  SavedTimeByDay,
  SavedTimeDisplayMode,
} from '../types/extension';
import {
  EXTENSION_VERSION,
  normalizeHandle,
  RELEASE_NOTES,
  resolveRuleSpeed,
} from '../data/initialData';
import {
  formatSavedDurationCompact,
  formatSavedDurationFull,
  getMonthWeeklySeries,
  getTodaySavedSec,
  getWeekDailySeries,
  sumSavedTimeMap,
} from '../utils/savedTimeAnalytics';
import { SavedTimeAnalytics } from './SavedTimeAnalytics';

interface ChannelRulesManagerProps {
  settings: ExtensionSettings;
  presets: CategoryPreset[];
  rules: ChannelRule[];
  totalTimeSavedSec: number;
  savedTimeByDay: SavedTimeByDay;
  timeSavedSince?: number;
  onResetTimeSaved: () => void;
  onRestoreSavedTimeData?: (nextByDay: SavedTimeByDay, nextTotalSec: number, nextSince?: number) => void;
  onUpdatePresetSpeed: (id: Exclude<CategoryPresetId, 'custom'>, speed: number) => void;
  onUpdateSettings: (patch: Partial<ExtensionSettings>) => void;
  onAddRule: (rule: Omit<ChannelRule, 'id' | 'updatedAt'>) => void;
  onImportRules: (importedRules: ChannelRule[]) => void;
  onResetDefaultSettings: () => void;
  onUpdateRule: (id: string, patch: Partial<ChannelRule>) => void;
  onDeleteRule: (id: string) => void;
  focusRequest?: { panel?: PanelId; modal?: 'release-notes'; nonce: number } | null;
  onConsumeFocusRequest?: () => void;
}

type PanelId = '01' | '02' | '03' | '04';
type SortOption = 'recent' | 'name' | 'speed';
type PageSizeOption = 10 | 25 | 50 | 'all';

function formatSpeed(speed: number): string {
  return speed.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1');
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-10.5 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
      checked
        ? 'bg-red-600 border-red-500/80'
        : 'bg-slate-700/90 border-slate-600/80'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-150 ${
        checked ? 'translate-x-5' : 'translate-x-0.5'
      }`}
    />
  </button>
);

const SpeedNumberInput: React.FC<{
  id: string;
  value: number;
  ariaLabel: string;
  onCommit: (nextSpeed: number) => void;
}> = ({ id, value, ariaLabel, onCommit }) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => formatSpeed(value));
  const toastDebounceRef = useRef<number | null>(null);
  const lastCommittedRef = useRef<number>(value);

  useEffect(() => {
    lastCommittedRef.current = value;
    if (!focused) {
      setDraft(formatSpeed(value));
    }
  }, [value, focused]);

  useEffect(() => {
    return () => {
      if (toastDebounceRef.current !== null) {
        window.clearTimeout(toastDebounceRef.current);
      }
    };
  }, []);

  const commitClamped = (rawText: string) => {
    if (toastDebounceRef.current !== null) {
      window.clearTimeout(toastDebounceRef.current);
      toastDebounceRef.current = null;
    }
    const parsed = Number(rawText);
    const clean =
      Math.round(
        Math.min(4.0, Math.max(0.25, Number.isFinite(parsed) && rawText.trim() !== '' ? parsed : 1.0)) *
          100
      ) / 100;
    setDraft(formatSpeed(clean));
    if (Math.abs(clean - lastCommittedRef.current) > 0.001) {
      lastCommittedRef.current = clean;
      onCommit(clean);
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <input
        id={id}
        type="number"
        min={0.25}
        max={4.0}
        step={0.05}
        aria-label={ariaLabel}
        value={focused ? draft : formatSpeed(value)}
        onFocus={() => {
          setFocused(true);
          setDraft(formatSpeed(value));
        }}
        onChange={(e) => {
          const nextText = e.target.value;
          setDraft(nextText);
          const trimmed = nextText.trim();
          const parsed = Number(trimmed);
          if (
            trimmed !== '' &&
            !trimmed.endsWith('.') &&
            Number.isFinite(parsed) &&
            parsed >= 0.25 &&
            parsed <= 4.0
          ) {
            const clean = Math.round(parsed * 100) / 100;
            if (Math.abs(clean - lastCommittedRef.current) > 0.001) {
              if (toastDebounceRef.current !== null) {
                window.clearTimeout(toastDebounceRef.current);
              }
              toastDebounceRef.current = window.setTimeout(() => {
                lastCommittedRef.current = clean;
                onCommit(clean);
                toastDebounceRef.current = null;
              }, 350);
            }
          }
        }}
        onBlur={(e) => {
          setFocused(false);
          commitClamped(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitClamped(e.currentTarget.value);
            e.currentTarget.blur();
          }
        }}
        className="w-20.5 px-2.5 py-1.5 bg-[#0B0F19] border border-slate-700 rounded-md font-mono text-[13px] font-semibold tabular-nums text-right text-slate-100 focus:outline-none focus:border-rose-400/80"
      />
      <span className="text-xs font-mono font-semibold text-slate-400" aria-hidden="true">
        ×
      </span>
    </div>
  );
};

export const ChannelRulesManager: React.FC<ChannelRulesManagerProps> = ({
  settings,
  presets,
  rules,
  totalTimeSavedSec,
  savedTimeByDay,
  timeSavedSince,
  onResetTimeSaved,
  onRestoreSavedTimeData,
  onUpdatePresetSpeed,
  onUpdateSettings,
  onAddRule,
  onImportRules,
  onResetDefaultSettings,
  onUpdateRule,
  onDeleteRule,
  focusRequest,
  onConsumeFocusRequest,
}) => {
  // All four panels start collapsed on Page Open so every section + summary fits in one view
  const [expandedPanels, setExpandedPanels] = useState<Record<PanelId, boolean>>({
    '01': false,
    '02': false,
    '03': false,
    '04': false,
  });

  // Non-shifting floating confirmation toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Add Rule form state
  const [channelName, setChannelName] = useState('');
  const [handleInput, setHandleInput] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<CategoryPresetId>('educational');
  const [customSpeed, setCustomSpeed] = useState<number>(1.5);

  // Search & Filter state (Issue #26)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | CategoryPresetId>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panelRefs = useRef<Record<PanelId, HTMLElement | null>>({
    '01': null,
    '02': null,
    '03': null,
    '04': null,
  });

  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false);

  useEffect(() => {
    if (!focusRequest) return;
    const pid = focusRequest.panel;
    if (pid) {
      setExpandedPanels((prev) => (prev[pid] ? prev : { ...prev, [pid]: true }));
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          panelRefs.current[pid]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }
    if (focusRequest.modal === 'release-notes') {
      setReleaseNotesOpen(true);
    }
    onConsumeFocusRequest?.();
  }, [focusRequest, onConsumeFocusRequest]);

  useEffect(() => {
    if (!releaseNotesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReleaseNotesOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [releaseNotesOpen]);

  const togglePanel = (id: PanelId) => {
    setExpandedPanels((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded =
    expandedPanels['01'] &&
    expandedPanels['02'] &&
    expandedPanels['03'] &&
    expandedPanels['04'];

  const handleToggleExpandAll = () => {
    const nextVal = !allExpanded;
    setExpandedPanels({
      '01': nextVal,
      '02': nextVal,
      '03': nextVal,
      '04': nextVal,
    });
  };

  const popupDisplayMode: SavedTimeDisplayMode =
    settings.popupTimeSavedDisplay || 'daily';
  const barDisplayMode: SavedTimeDisplayMode =
    settings.barTimeSavedDisplay || 'daily';

  const todaySec = useMemo(() => getTodaySavedSec(savedTimeByDay), [savedTimeByDay]);
  const thisWeekSummary = useMemo(
    () => getWeekDailySeries(savedTimeByDay, 0),
    [savedTimeByDay]
  );
  const thisMonthSummary = useMemo(
    () => getMonthWeeklySeries(savedTimeByDay, 0),
    [savedTimeByDay]
  );

  // Summaries for collapsed panels
  const activeControlLabels = useMemo(() => {
    const active: string[] = [];
    if (settings.perChannelSpeedEnabled) active.push('Per-Channel Speed');
    if (settings.stopAfterVideoEnds) active.push('Autoplay Stop');
    if (settings.showInPageControlBar) active.push('Speed Bar');
    if (settings.convertShortsToWatch !== false) active.push('Shorts Redirect');
    if (settings.disableVideoPreviews !== false) active.push('Previews Blocked');
    if (settings.showWatchLaterRemoveAction !== false) active.push('Watch Later Remove');
    if (settings.showEndBannerOnEndCards) active.push('Early End Cards');
    return active;
  }, [settings]);

  const theaterModeSummaryLabel =
    settings.defaultTheaterMode === 'always'
      ? 'Theater: Always'
      : settings.defaultTheaterMode === 'shorts'
        ? 'Theater: Shorts Only'
        : null;

  const recentlyAddedRules = useMemo(() => {
    const withIndex = rules.map((r, index) => ({
      rule: r,
      index,
      ts: r.updatedAt ? new Date(r.updatedAt).getTime() : 0,
    }));
    withIndex.sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      return a.index - b.index;
    });
    return withIndex.map((item) => item.rule);
  }, [rules]);

  const handlePresetSelectionInForm = (presetId: CategoryPresetId) => {
    setSelectedPreset(presetId);
    if (presetId !== 'custom') {
      const found = presets.find((p) => p.id === presetId);
      if (found) setCustomSpeed(found.speed);
    }
  };

  const handleSettingUpdateWithToast = (
    patch: Partial<ExtensionSettings>,
    label: string
  ) => {
    onUpdateSettings(patch);
    showToast(`Updated ${label}`);
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = channelName.trim();
    if (!trimmedName) return;

    const normalizedHandle = handleInput.trim()
      ? normalizeHandle(handleInput)
      : normalizeHandle(trimmedName);
    const cleanSpeed = Math.min(4.0, Math.max(0.25, Number(customSpeed) || 1.0));

    onAddRule({
      channelName: trimmedName,
      handle: normalizedHandle,
      channelId: '',
      presetId: selectedPreset,
      customSpeed: cleanSpeed,
    });

    setChannelName('');
    setHandleInput('');
    setCurrentPage(1);
    showToast(`Saved ${trimmedName} (${formatSpeed(cleanSpeed)}×)`);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        version: EXTENSION_VERSION,
        exportedAt: new Date().toISOString(),
        settings,
        presets,
        rules,
        totalTimeSavedSec,
        timeSavedSince,
        savedTimeByDay,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-backup-v${EXTENSION_VERSION}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(`Exported ${rules.length} ${rules.length === 1 ? 'rule' : 'rules'} to JSON backup`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.rules)
          ? parsed.rules
          : [];
      const sanitized: ChannelRule[] = list
        .filter((item: unknown) => typeof item === 'object' && item !== null)
        .map((item: Record<string, unknown>, i: number) => ({
          id: typeof item.id === 'string' ? item.id : `imported-${Date.now()}-${i}`,
          channelName: String(item.channelName || 'Unnamed Channel'),
          handle: normalizeHandle(String(item.handle || item.channelName || '')),
          channelId: typeof item.channelId === 'string' ? item.channelId : '',
          presetId:
            item.presetId === 'music' ||
            item.presetId === 'educational' ||
            item.presetId === 'podcast' ||
            item.presetId === 'custom'
              ? item.presetId
              : 'custom',
          customSpeed: Math.min(4.0, Math.max(0.25, Number(item.customSpeed) || 1.0)),
          updatedAt: new Date().toISOString().slice(0, 10),
        }));
      if (sanitized.length > 0) {
        onImportRules(sanitized);
      }

      if (
        onRestoreSavedTimeData &&
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed)
      ) {
        const nextByDay: SavedTimeByDay = {};
        if (parsed.savedTimeByDay && typeof parsed.savedTimeByDay === 'object') {
          for (const [k, v] of Object.entries(parsed.savedTimeByDay)) {
            const num = Math.max(0, Math.floor(Number(v) || 0));
            if (/^\d{4}-\d{2}-\d{2}$/.test(k) && num > 0) {
              nextByDay[k] = num;
            }
          }
        }
        const incomingTotal =
          typeof parsed.totalTimeSavedSec === 'number' && parsed.totalTimeSavedSec >= 0
            ? Math.floor(parsed.totalTimeSavedSec)
            : sumSavedTimeMap(nextByDay);
        const incomingSince =
          typeof parsed.timeSavedSince === 'number' &&
          Number.isFinite(parsed.timeSavedSince) &&
          parsed.timeSavedSince > 0
            ? Math.floor(parsed.timeSavedSince)
            : undefined;
        if (incomingTotal > 0 || Object.keys(nextByDay).length > 0 || incomingSince !== undefined) {
          onRestoreSavedTimeData(
            nextByDay,
            Math.max(incomingTotal, sumSavedTimeMap(nextByDay)),
            incomingSince
          );
        }
      }
      showToast(`Imported backup (${sanitized.length} ${sanitized.length === 1 ? 'rule' : 'rules'})`);
    } catch {
      showToast('Could not parse JSON backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Filtered and Sorted Rules
  const filteredAndSortedRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = rules.filter((r) => {
      const matchesCategory = filterCategory === 'all' || r.presetId === filterCategory;
      const matchesSearch =
        !q ||
        r.channelName.toLowerCase().includes(q) ||
        r.handle.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });

    result.sort((a, b) => {
      if (sortBy === 'name') {
        return a.channelName.localeCompare(b.channelName, undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'speed') {
        const speedA = resolveRuleSpeed(a, presets, settings.defaultSpeed);
        const speedB = resolveRuleSpeed(b, presets, settings.defaultSpeed);
        return speedB - speedA;
      }
      const dateA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const dateB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return dateB - dateA;
    });

    return result;
  }, [rules, searchQuery, filterCategory, sortBy, presets, settings.defaultSpeed]);

  const totalFilteredCount = filteredAndSortedRules.length;
  const numericPageSize = pageSize === 'all' ? totalFilteredCount || 1 : pageSize;
  const totalPages =
    pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalFilteredCount / numericPageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = pageSize === 'all' ? 0 : (safeCurrentPage - 1) * numericPageSize;
  const endIndex =
    pageSize === 'all'
      ? totalFilteredCount
      : Math.min(totalFilteredCount, startIndex + numericPageSize);
  const paginatedRules = useMemo(() => {
    return filteredAndSortedRules.slice(startIndex, endIndex);
  }, [filteredAndSortedRules, startIndex, endIndex]);

  const formatReadoutModeLabel = (mode: SavedTimeDisplayMode) =>
    mode === 'total' ? 'Total' : mode === 'daily' ? 'Daily' : 'Off';

  const popupReadoutLabel = formatReadoutModeLabel(popupDisplayMode);
  const barReadoutLabel = formatReadoutModeLabel(barDisplayMode);

  return (
    <div className="space-y-4">
      {/* Simplified Header: Emblem + Brand Left | Prominent Expand All + Translucent Buy Me a Coffee Right */}
      <div className="relative pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-xl">
          <div className="flex items-center gap-3.5 mb-2.5">
            <svg
              className="w-10 h-10 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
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
            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-slate-50 font-display leading-none">
                  Cadence
                </h1>
                <button
                  type="button"
                  onClick={() => setReleaseNotesOpen(true)}
                  title="View release notes & version history"
                  aria-haspopup="dialog"
                  className="text-xs font-mono font-medium tabular-nums text-slate-400 hover:text-slate-100 hover:underline underline-offset-4 px-1.5 -mx-1.5 py-0.5 rounded transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  · v{EXTENSION_VERSION}
                </button>
              </div>
              <div className="text-[11px] font-semibold tracking-[0.11em] italic text-slate-400 mt-1.5">
                YOUTUBE AT YOUR SPEED
              </div>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-slate-400">
            Configure category speed profiles, inspect your daily and monthly time saved analytics,
            manage per-channel rules, or back up your setup as JSON.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleToggleExpandAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 bg-slate-800/90 border border-slate-600/90 rounded-lg hover:bg-slate-700/85 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            {allExpanded ? (
              <>
                <ChevronsDownUp className="w-4 h-4 text-slate-300" />
                Collapse All Settings Panels
              </>
            ) : (
              <>
                <ChevronsUpDown className="w-4 h-4 text-slate-300" />
                Expand All Settings Panels
              </>
            )}
          </button>

          <a
            href="https://buymeacoffee.com/jayseatea"
            target="_blank"
            rel="noopener noreferrer"
            title="Support Cadence on Buy Me a Coffee"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg hover:bg-amber-500/20 hover:border-amber-400/50 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">☕</span>
            <span>Buy Me a Coffee</span>
          </a>
        </div>

        {/* Fading Cadence-Red Accent Divider */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full"
          style={{
            background:
              'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 45%, rgba(220, 38, 38, 0.16) 80%, rgba(220, 38, 38, 0) 100%)',
          }}
        />
      </div>

      {/* Panel 01: Playback & Feed Controls */}
      <section className="bg-[#111827] border border-slate-800/90 rounded-xl px-5 py-4 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={expandedPanels['01']}
            onClick={() => togglePanel('01')}
            className="flex-1 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 cursor-pointer group"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 inline-flex items-center justify-center shrink-0">
                  <Sliders className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-base font-bold text-slate-100 group-hover:text-white transition-colors">
                  01. Playback &amp; Feed Controls
                </h2>
                <span className="text-xs text-slate-500 hidden sm:inline">
                  Global player defaults
                </span>
              </div>
              {!expandedPanels['01'] && (
                <p className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums truncate">
                  <span className="text-slate-200 font-semibold">
                    {activeControlLabels.length}/7
                  </span>{' '}
                  active
                  {activeControlLabels.length > 0 && (
                    <>
                      {' · '}
                      {activeControlLabels.slice(0, 4).join(' · ')}
                      {activeControlLabels.length > 4
                        ? ` · +${activeControlLabels.length - 4} more`
                        : ''}
                    </>
                  )}
                  {theaterModeSummaryLabel ? ` · ${theaterModeSummaryLabel}` : ''}
                </p>
              )}
            </div>
          </button>

          <button
            type="button"
            aria-expanded={expandedPanels['01']}
            onClick={() => togglePanel('01')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#0B0F19] border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{expandedPanels['01'] ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                expandedPanels['01'] ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {expandedPanels['01'] && (
          <div className="pt-4 mt-4 border-t border-slate-800 space-y-3.5">
            {/* Group 1: Quick Playback & Feed Toggles (Mirrors Extension Popup Order) */}
            <div className="bg-[#0B0F19] border border-slate-800 rounded-lg px-4 divide-y divide-slate-800/90">
              <div className="py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-400">
                  Quick Playback &amp; Feed Toggles
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Stop Playback After Video Ends
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Pause when current video completes and prevent autoplay queues, Watch Later, or playlist leaps.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.stopAfterVideoEnds}
                  ariaLabel="Stop Playback After Video Ends"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { stopAfterVideoEnds: checked },
                      `Stop Playback After Video Ends: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Disable Video Previews
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Blocks autoplay video previews across YouTube — including Home, Search, subscriptions, and channel pages.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.disableVideoPreviews !== false}
                  ariaLabel="Disable Video Previews"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { disableVideoPreviews: checked },
                      `Disable Video Previews: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Convert Shorts to Standard Player
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Automatically redirect vertical Shorts into YouTube&apos;s full-featured desktop player and rewrite feed links.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.convertShortsToWatch !== false}
                  ariaLabel="Convert Shorts to Standard Player"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { convertShortsToWatch: checked },
                      `Convert Shorts to Standard Player: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Default Theater Mode
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Automatically switch to Theater view on converted Shorts &amp; vertical 9:16 videos (restoring standard view on 16:9 videos), or enable Always Theater.
                  </div>
                </div>
                <div
                  role="group"
                  aria-label="Default Theater Mode"
                  className="inline-flex items-center p-1 bg-[#111827] border border-slate-800 rounded-lg shrink-0 self-start sm:self-center gap-0.5"
                >
                  {(
                    [
                      { id: 'off', label: 'Off' },
                      { id: 'shorts', label: 'Converted Shorts Only' },
                      { id: 'always', label: 'Always' },
                    ] as const
                  ).map((opt) => {
                    const active = (settings.defaultTheaterMode || 'off') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          handleSettingUpdateWithToast(
                            { defaultTheaterMode: opt.id },
                            `Default Theater Mode: ${opt.label}`
                          )
                        }
                        className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? opt.id === 'off'
                              ? 'bg-slate-800 border border-slate-500/80 text-slate-100 font-semibold'
                              : 'bg-slate-800/90 border-[1.5px] border-rose-400/80 text-rose-100 font-semibold'
                            : 'text-slate-400 hover:text-slate-200 border border-transparent font-medium'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Group 2: Core Cadence & End-of-Video Controls */}
            <div className="bg-[#0B0F19] border border-slate-800 rounded-lg px-4 divide-y divide-slate-800/90">
              <div className="py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-400">
                  Core Cadence &amp; End-of-Video Controls
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Per-Channel Playback Speed
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Remember and restore custom playback speeds automatically for individual creators.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.perChannelSpeedEnabled}
                  ariaLabel="Per-Channel Playback Speed"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { perChannelSpeedEnabled: checked },
                      `Per-Channel Playback Speed: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Show Speed Bar Below Video
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Enable the interactive, collapsible Cadence speed and skip toolbar above the video title.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.showInPageControlBar}
                  ariaLabel="Show Speed Bar Below Video"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { showInPageControlBar: checked },
                      `Show Speed Bar Below Video: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Show &ldquo;Remove from Watch Later&rdquo; on Video End
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Checks your signed-in YouTube Watch Later list when a video ends so you can remove it from the player pop-up. Turn off to stop these checks.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.showWatchLaterRemoveAction !== false}
                  ariaLabel="Show Remove from Watch Later on Video End"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { showWatchLaterRemoveAction: checked },
                      `Watch Later End Action: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13px] font-semibold text-slate-100">
                    Show End-of-Video Banner Early on End Cards
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Pop up the End-of-Video action bar as soon as YouTube displays end-screen cards while the video finishes playing.
                  </div>
                </div>
                <ToggleSwitch
                  checked={Boolean(settings.showEndBannerOnEndCards)}
                  ariaLabel="Show End-of-Video Banner Early on End Cards"
                  onChange={(checked) =>
                    handleSettingUpdateWithToast(
                      { showEndBannerOnEndCards: checked },
                      `Early End Cards Banner: ${checked ? 'Enabled' : 'Disabled'}`
                    )
                  }
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Panel 02: Lifetime Time Saved & Analytics */}
      <section
        ref={(el) => {
          panelRefs.current['02'] = el;
        }}
        className="bg-[#111827] border border-slate-800/90 rounded-xl px-5 py-4 transition-colors hover:border-slate-700/80 scroll-mt-5"
      >
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={expandedPanels['02']}
            onClick={() => togglePanel('02')}
            className="flex-1 text-left min-w-0 cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 inline-flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-base font-bold text-slate-100 group-hover:text-white transition-colors">
                02. Lifetime Time Saved
              </h2>
              <span className="text-xs text-slate-500 hidden sm:inline">
                Accelerated playback analytics &amp; readout
              </span>
            </div>
            {!expandedPanels['02'] && (
              <p className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums truncate">
                <span className="text-emerald-400 font-semibold">
                  {formatSavedDurationFull(totalTimeSavedSec)}
                </span>{' '}
                lifetime ·{' '}
                <span className="text-emerald-400 font-semibold">
                  {formatSavedDurationCompact(todaySec)}
                </span>{' '}
                today ·{' '}
                <span className="text-emerald-400 font-semibold">
                  {formatSavedDurationCompact(thisWeekSummary.totalSec)}
                </span>{' '}
                this week ·{' '}
                <span className="text-emerald-400 font-semibold">
                  {formatSavedDurationCompact(thisMonthSummary.totalSec)}
                </span>{' '}
                this month · Popup: <span className="text-slate-200">{popupReadoutLabel}</span> · Bar:{' '}
                <span className="text-slate-200">{barReadoutLabel}</span>
              </p>
            )}
          </button>

          <button
            type="button"
            aria-expanded={expandedPanels['02']}
            onClick={() => togglePanel('02')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#0B0F19] border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{expandedPanels['02'] ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                expandedPanels['02'] ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {expandedPanels['02'] && (
          <div className="mt-4 border-t border-slate-800">
            <SavedTimeAnalytics
              totalTimeSavedSec={totalTimeSavedSec}
              savedTimeByDay={savedTimeByDay}
              timeSavedSince={timeSavedSince}
              popupDisplayMode={popupDisplayMode}
              barDisplayMode={barDisplayMode}
              onChangePopupDisplayMode={(mode) =>
                handleSettingUpdateWithToast(
                  { popupTimeSavedDisplay: mode },
                  `Toolbar Popup Readout: ${formatReadoutModeLabel(mode)}`
                )
              }
              onChangeBarDisplayMode={(mode) =>
                handleSettingUpdateWithToast(
                  { barTimeSavedDisplay: mode },
                  `Below-Video Bar Readout: ${formatReadoutModeLabel(mode)}`
                )
              }
              onResetTimeSaved={onResetTimeSaved}
              onRestoreSampleHistory={onRestoreSavedTimeData}
              onNotify={showToast}
            />
          </div>
        )}
      </section>

      {/* Panel 03: Category Speed Profiles */}
      <section className="bg-[#111827] border border-slate-800/90 rounded-xl px-5 py-4 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={expandedPanels['03']}
            onClick={() => togglePanel('03')}
            className="flex-1 text-left min-w-0 cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 inline-flex items-center justify-center shrink-0">
                <Gauge className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-base font-bold text-slate-100 group-hover:text-white transition-colors">
                03. Category Speed Profiles
              </h2>
              <span className="text-xs text-slate-500 hidden sm:inline">
                Applies to linked channels
              </span>
            </div>
            {!expandedPanels['03'] && (
              <p className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums truncate">
                {presets
                  .map((p) => {
                    const short =
                      p.id === 'music'
                        ? 'Music'
                        : p.id === 'educational'
                          ? 'Educational'
                          : 'Podcast';
                    return `${short} ${formatSpeed(p.speed)}×`;
                  })
                  .join(' · ')}{' '}
                · Unlisted Default {formatSpeed(settings.defaultSpeed)}×
              </p>
            )}
          </button>

          <button
            type="button"
            aria-expanded={expandedPanels['03']}
            onClick={() => togglePanel('03')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#0B0F19] border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{expandedPanels['03'] ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                expandedPanels['03'] ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {expandedPanels['03'] && (
          <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
            <p className="text-xs text-slate-400">
              Updating a category speed automatically updates every channel assigned to that profile.
            </p>

            <div className="bg-[#0B0F19] border border-slate-800 rounded-lg px-4 divide-y divide-slate-800">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-400">
                  Category &amp; Fallback Speeds
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  0.25× – 4.0× in 0.05× steps
                </span>
              </div>

              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-100">
                      {preset.label}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {preset.description}
                    </p>
                  </div>

                  <SpeedNumberInput
                    id={`preset-speed-${preset.id}`}
                    value={preset.speed}
                    ariaLabel={`${preset.label} speed`}
                    onCommit={(clean) => {
                      onUpdatePresetSpeed(preset.id, clean);
                      showToast(`Updated ${preset.label} speed to ${formatSpeed(clean)}×`);
                    }}
                  />
                </div>
              ))}

              <div className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold text-slate-100">
                    Unlisted Channel Default
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Fallback playback speed applied to any channel without a saved rule.
                  </p>
                </div>

                <SpeedNumberInput
                  id="default-fallback-speed"
                  value={settings.defaultSpeed}
                  ariaLabel="Unlisted Channel Default speed"
                  onCommit={(clean) =>
                    handleSettingUpdateWithToast(
                      { defaultSpeed: clean },
                      `Updated Unlisted Channel Default: ${formatSpeed(clean)}×`
                    )
                  }
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Panel 04: Saved Channel Speed Rules */}
      <section className="bg-[#111827] border border-slate-800/90 rounded-xl px-5 py-4 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={expandedPanels['04']}
            onClick={() => togglePanel('04')}
            className="flex-1 text-left min-w-0 cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 inline-flex items-center justify-center shrink-0">
                <ListVideo className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-base font-bold text-slate-100 group-hover:text-white transition-colors">
                04. Saved Channel Speed Rules
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {rules.length} {rules.length === 1 ? 'rule' : 'rules'}
              </span>
            </div>
            {!expandedPanels['04'] && (
              <p className="text-xs text-slate-400 mt-1.5 truncate">
                <span className="font-medium">Recently added:</span>{' '}
                {recentlyAddedRules.length === 0 ? (
                  'No rules saved yet — add a channel or import JSON'
                ) : (
                  <>
                    {recentlyAddedRules.slice(0, 3).map((r, i) => {
                      const spd = resolveRuleSpeed(r, presets, settings.defaultSpeed);
                      return (
                        <React.Fragment key={r.id}>
                          {i > 0 ? ', ' : ''}
                          <span>{r.channelName}</span>{' '}
                          <span className="font-mono tabular-nums">
                            ({formatSpeed(spd)}×)
                          </span>
                        </React.Fragment>
                      );
                    })}
                    {recentlyAddedRules.length > 3 && (
                      <span className="font-mono tabular-nums">
                        {' '}
                        +{recentlyAddedRules.length - 3} more
                      </span>
                    )}
                  </>
                )}
              </p>
            )}
          </button>

          <button
            type="button"
            aria-expanded={expandedPanels['04']}
            onClick={() => togglePanel('04')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#0B0F19] border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{expandedPanels['04'] ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                expandedPanels['04'] ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {expandedPanels['04'] && (
          <div className="mt-4 pt-5 border-t border-slate-800 space-y-6">
            {/* Add New Channel Form */}
            <form
              onSubmit={handleCreateRule}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-6 border-b border-slate-800"
            >
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Channel Name
                </label>
                <input
                  type="text"
                  required
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                  placeholder="e.g. Veritasium, 3Blue1Brown, Lex Fridman"
                  className="w-full px-3 py-2 text-sm bg-[#0B0F19] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-400/70"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  @Handle or Channel URL
                </label>
                <input
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="e.g. @veritasium"
                  className="w-full px-3 py-2 text-sm bg-[#0B0F19] border border-slate-700/90 rounded-lg font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-400/70"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1">Profile</label>
                <select
                  value={selectedPreset}
                  onChange={(e) =>
                    handlePresetSelectionInForm(e.target.value as CategoryPresetId)
                  }
                  className="w-full px-3 py-2 text-sm bg-[#0B0F19] border border-slate-700/90 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-400/70 font-mono tabular-nums"
                >
                  <option value="music">
                    Music ({formatSpeed(presets.find((p) => p.id === 'music')?.speed ?? 1.0)}×)
                  </option>
                  <option value="educational">
                    Educational (
                    {formatSpeed(presets.find((p) => p.id === 'educational')?.speed ?? 1.5)}×)
                  </option>
                  <option value="podcast">
                    Podcast &amp; Lecture (
                    {formatSpeed(presets.find((p) => p.id === 'podcast')?.speed ?? 2.0)}×)
                  </option>
                  <option value="custom">Custom Speed</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex items-end gap-2">
                {selectedPreset === 'custom' && (
                  <div className="w-20 shrink-0">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Speed
                    </label>
                    <input
                      type="number"
                      min={0.25}
                      max={4.0}
                      step={0.05}
                      value={customSpeed}
                      onChange={(e) => setCustomSpeed(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-[#0B0F19] border border-slate-700/90 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Rule
                </button>
              </div>
            </form>

            {/* Controls Bar: Search, Category Pills, Sort, and Page Size */}
            <div className="space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search channel name or handle..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-[#0B0F19] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sort:</span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="px-2 py-1 bg-[#0B0F19] border border-slate-700 rounded-md text-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="recent">Recently updated</option>
                      <option value="name">Channel Name A to Z</option>
                      <option value="speed">Speed highest to lowest</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Per Page:</span>
                    <select
                      value={String(pageSize)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageSize(val === 'all' ? 'all' : (Number(val) as PageSizeOption));
                        setCurrentPage(1);
                      }}
                      className="px-2 py-1 bg-[#0B0F19] border border-slate-700 rounded-md text-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="10">10 rules</option>
                      <option value="25">25 rules</option>
                      <option value="50">50 rules</option>
                      <option value="all">All</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex items-center p-1 bg-[#0B0F19] border border-slate-800 rounded-lg overflow-x-auto gap-0.5">
                  {(
                    [
                      { id: 'all', label: 'All Channels' },
                      { id: 'music', label: 'Music' },
                      { id: 'educational', label: 'Educational' },
                      { id: 'podcast', label: 'Podcast' },
                      { id: 'custom', label: 'Custom' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setFilterCategory(tab.id);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filterCategory === tab.id
                          ? 'bg-sky-500/15 border border-sky-400/60 text-sky-200 font-semibold'
                          : 'border border-transparent text-slate-400 hover:text-slate-200 font-medium'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  {totalFilteredCount === 0 ? (
                    '0 rules found'
                  ) : (
                    <>
                      Showing{' '}
                      <span className="font-semibold text-slate-200">
                        {startIndex + 1}–{endIndex}
                      </span>{' '}
                      of{' '}
                      <span className="font-semibold text-slate-200">
                        {totalFilteredCount}
                      </span>{' '}
                      {totalFilteredCount === 1 ? 'rule' : 'rules'}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Rules Table */}
            {totalFilteredCount === 0 ? (
              <div className="py-12 text-center border-t border-slate-800">
                <p className="text-sm font-medium text-slate-200">
                  No matching channel rules found
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Add a YouTube channel above or reset your active filters.
                </p>
                {(searchQuery || filterCategory !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterCategory('all');
                      setCurrentPage(1);
                    }}
                    className="mt-4 px-3.5 py-1.5 text-xs font-semibold text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="border-t border-slate-800 pt-2 space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400">
                        <th className="py-3 pr-4">Channel</th>
                        <th className="py-3 px-4">Handle</th>
                        <th className="py-3 px-4">Category Profile</th>
                        <th className="py-3 px-4 text-right">Target Speed</th>
                        <th className="py-3 pl-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-sm">
                      {paginatedRules.map((rule) => {
                        const effectiveSpeed = resolveRuleSpeed(
                          rule,
                          presets,
                          settings.defaultSpeed
                        );
                        return (
                          <tr
                            key={rule.id}
                            className="hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2.5 pr-4 font-semibold text-slate-100 whitespace-nowrap">
                              {rule.channelName}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                              {rule.handle}
                            </td>
                            <td className="py-2.5 px-4">
                              <select
                                aria-label={`Profile for ${rule.channelName}`}
                                value={rule.presetId}
                                onChange={(e) => {
                                  const nextPreset = e.target.value as CategoryPresetId;
                                  const found = presets.find((p) => p.id === nextPreset);
                                  onUpdateRule(rule.id, {
                                    presetId: nextPreset,
                                    customSpeed: found ? found.speed : rule.customSpeed,
                                  });
                                }}
                                className="px-2.5 py-1 text-xs border border-slate-700 rounded-md bg-[#0B0F19] text-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                              >
                                <option value="music">Music &amp; Performance</option>
                                <option value="educational">
                                  Educational &amp; Explainer
                                </option>
                                <option value="podcast">Podcast &amp; Lecture</option>
                                <option value="custom">Custom Speed</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {rule.presetId === 'custom' ? (
                                <input
                                  type="number"
                                  min={0.25}
                                  max={4.0}
                                  step={0.05}
                                  value={rule.customSpeed}
                                  onChange={(e) => {
                                    const nextSpd = Math.min(
                                      4.0,
                                      Math.max(0.25, Number(e.target.value) || 1.0)
                                    );
                                    onUpdateRule(rule.id, { customSpeed: nextSpd });
                                    showToast(
                                      `Updated ${rule.channelName} (${formatSpeed(nextSpd)}×)`
                                    );
                                  }}
                                  className="w-20 px-2 py-1 text-right font-mono text-xs font-semibold tabular-nums bg-[#0B0F19] text-slate-100 border border-slate-700 rounded-md"
                                />
                              ) : (
                                <span className="font-mono text-sm font-semibold tabular-nums text-sky-300">
                                  {formatSpeed(effectiveSpeed)}×
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteRule(rule.id);
                                  showToast(`Removed rule for ${rule.channelName}`);
                                }}
                                className="p-1.5 text-slate-500 hover:text-rose-300 rounded-md transition-colors cursor-pointer"
                                title={`Remove ${rule.channelName} Channel Rule`}
                                aria-label={`Remove ${rule.channelName} Channel Rule`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                    <button
                      type="button"
                      disabled={safeCurrentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-[#0B0F19] border border-slate-700 rounded-md hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-[#0B0F19] cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Previous
                    </button>

                    <div className="flex items-center gap-1 overflow-x-auto">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (pageNum) => (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setCurrentPage(pageNum)}
                            className={`w-7 h-7 flex items-center justify-center text-xs font-mono tabular-nums font-semibold rounded-md transition-colors cursor-pointer ${
                              safeCurrentPage === pageNum
                                ? 'bg-slate-800/90 border-[1.5px] border-rose-400/80 text-rose-100'
                                : 'bg-[#0B0F19] border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            {pageNum}
                          </button>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={safeCurrentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-[#0B0F19] border border-slate-700 rounded-md hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-[#0B0F19] cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Bottom Data & Setup Bar (Moved out of Top Header) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 px-1 border-t border-slate-800/70">
        <span className="text-xs text-slate-500">
          Backup, restore, or reset your local Cadence configuration
        </span>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDefaultSettings();
              showToast(
                'Restored default settings & category profiles (Channel Rules and Lifetime Saved Count preserved).'
              );
            }}
            title="Resets settings and category profiles to defaults. Preserves Saved Channel Rules and Lifetime Saved Count."
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#111827] border border-slate-700/90 rounded-lg hover:bg-slate-800 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default Settings
          </button>
        </div>
      </div>

      {/* Release Notes Overlay Modal */}
      {releaseNotesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workbench-rn-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setReleaseNotesOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-[3px]"
        >
          <div className="relative w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden bg-[#0F172A] border border-slate-800 rounded-xl shadow-2xl shadow-black/70">
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[2.5px] pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, #dc2626 0%, rgba(220, 38, 38, 0.72) 45%, rgba(220, 38, 38, 0.16) 80%, rgba(220, 38, 38, 0) 100%)',
              }}
            />
            <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-[#0B0F19]">
              <div>
                <h2
                  id="workbench-rn-modal-title"
                  className="text-lg font-bold tracking-tight text-slate-50"
                >
                  Release Notes
                </h2>
                <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                  Cadence v{EXTENSION_VERSION} · Major milestones trigger update notices
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReleaseNotesOpen(false)}
                aria-label="Close release notes"
                title="Close (Esc)"
                className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#111827] border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800 hover:border-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-slate-800/90">
              {RELEASE_NOTES.map((entry, idx) => (
                <article key={entry.version} className="py-4 first:pt-3 last:pb-3">
                  <div className="flex items-baseline flex-wrap gap-2 text-xs mb-1.5">
                    <span className="font-mono text-sm font-bold text-slate-100 tabular-nums">
                      v{entry.version}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-400 tabular-nums">{entry.date}</span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        entry.tier === 'patch' ? 'text-slate-400' : 'text-rose-300'
                      }`}
                    >
                      {entry.tier === 'major'
                        ? 'Major Release'
                        : entry.tier === 'feature'
                          ? 'Feature Update'
                          : 'Patch Fix'}
                    </span>
                    {idx === 0 && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-emerald-400">Current</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed mb-2">
                    {entry.bannerSummary}
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-400 leading-relaxed list-disc pl-4 marker:text-slate-600">
                    {entry.highlights.map((hl) => (
                      <li key={hl.title}>
                        <strong className="font-semibold text-slate-200">{hl.title}:</strong>{' '}
                        {hl.detail}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-800 bg-[#0B0F19]">
              <span className="text-[11px] text-slate-500">
                Release history back to v1.5.0 · Stored locally
              </span>
              <button
                type="button"
                onClick={() => setReleaseNotesOpen(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#111827] border border-slate-700 rounded-md hover:bg-slate-800 hover:border-slate-600 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-Shifting Floating Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 pointer-events-none inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111827]/95 border border-emerald-500/45 text-slate-100 text-xs font-medium shadow-2xl shadow-black/60 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
