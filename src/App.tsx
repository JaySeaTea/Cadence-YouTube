import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveTab,
  CategoryPreset,
  CategoryPresetId,
  ChannelRule,
  ExtensionEventLog,
  ExtensionSettings,
  SavedTimeByDay,
  SimulatedVideo,
} from './types/extension';
import {
  DEFAULT_PRESETS,
  DEFAULT_SETTINGS,
  DEFAULT_TOTAL_TIME_SAVED_SEC,
  EXTENSION_VERSION,
  getLatestNotifiableRelease,
  INITIAL_CHANNEL_RULES,
} from './data/initialData';
import {
  addSavedTimeDeltaToDayMap,
  buildSampleSavedTimeByDay,
  parseLocalDateKey,
} from './utils/savedTimeAnalytics';
import {
  downloadCwsExtensionZip,
  downloadExtensionZip,
} from './extension/generateExtensionZip';
import { SimulatorWorkspace } from './components/SimulatorWorkspace';
import { ChannelRulesManager } from './components/ChannelRulesManager';
import { ExtensionCodeViewer } from './components/ExtensionCodeViewer';
import { InstallGuide } from './components/InstallGuide';
import { ToolbarLayoutLab } from './components/ToolbarLayoutLab';
import { BrandComparisonLab } from './components/BrandComparisonLab';
import { ExternalLink } from 'lucide-react';

const LEGACY_V1_KEYS = [
  'cadence_ext_settings_v1',
  'cadence_ext_presets_v1',
  'cadence_ext_rules_v1',
  'cadence_ext_updated_at_v1',
];

const STORAGE_KEYS = {
  settings: 'cadence_ext_settings_v2',
  presets: 'cadence_ext_presets_v2',
  rules: 'cadence_ext_rules_v2',
  timeSaved: 'cadence_ext_time_saved_v2',
  savedByDay: 'cadence_ext_saved_by_day_v1',
  timeSavedSince: 'cadence_ext_time_saved_since_v1',
  updatedAt: 'cadence_ext_updated_at_v2',
};

if (typeof window !== 'undefined') {
  try {
    for (const legacyKey of LEGACY_V1_KEYS) {
      localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore storage access errors
  }
}

function currentTimeString(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function mergeRuleLists(primary: ChannelRule[], secondary: ChannelRule[]): ChannelRule[] {
  const merged = [...primary];
  for (const candidate of secondary) {
    const exists = merged.some(
      (r) =>
        (candidate.handle &&
          r.handle &&
          r.handle.toLowerCase() === candidate.handle.toLowerCase()) ||
        r.channelName.toLowerCase() === candidate.channelName.toLowerCase()
    );
    if (!exists) {
      merged.push(candidate);
    }
  }
  return merged;
}

function normalizeSettingsSchema(
  raw: Partial<ExtensionSettings> | undefined
): ExtensionSettings {
  const merged: ExtensionSettings = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  delete (merged as unknown as Record<string, unknown>).autoRememberManualSpeed;
  const rawVersion = raw?.settingsSchemaVersion ?? 1;
  if (rawVersion < 3) {
    merged.convertShortsToWatch =
      typeof raw?.convertShortsToWatch === 'boolean' ? raw.convertShortsToWatch : true;
  }
  if (rawVersion < 5) {
    merged.disableVideoPreviews =
      typeof raw?.disableVideoPreviews === 'boolean' ? raw.disableVideoPreviews : true;
  }
  if (rawVersion < 6) {
    merged.showWatchLaterRemoveAction =
      typeof raw?.showWatchLaterRemoveAction === 'boolean'
        ? raw.showWatchLaterRemoveAction
        : true;
  }
  if (rawVersion < 7) {
    merged.popupTimeSavedDisplay = 'daily';
    merged.barTimeSavedDisplay = 'daily';
  }
  if (rawVersion < 8) {
    merged.showEndBannerOnEndCards =
      typeof raw?.showEndBannerOnEndCards === 'boolean'
        ? raw.showEndBannerOnEndCards
        : false;
  }
  if (rawVersion < 9) {
    merged.defaultTheaterMode =
      raw?.defaultTheaterMode === 'off' ||
      raw?.defaultTheaterMode === 'shorts' ||
      raw?.defaultTheaterMode === 'always'
        ? raw.defaultTheaterMode
        : 'off';
    merged.settingsSchemaVersion = 9;
  }
  if (rawVersion < 10) {
    merged.watchBarCollapsed =
      typeof raw?.watchBarCollapsed === 'boolean' ? raw.watchBarCollapsed : false;
    merged.settingsSchemaVersion = 10;
  }
  if (typeof merged.watchBarCollapsed !== 'boolean') {
    merged.watchBarCollapsed = false;
  }
  if (
    merged.defaultTheaterMode !== 'off' &&
    merged.defaultTheaterMode !== 'shorts' &&
    merged.defaultTheaterMode !== 'always'
  ) {
    merged.defaultTheaterMode = 'off';
  }
  if (
    merged.popupTimeSavedDisplay !== 'total' &&
    merged.popupTimeSavedDisplay !== 'daily' &&
    merged.popupTimeSavedDisplay !== 'off'
  ) {
    merged.popupTimeSavedDisplay = 'daily';
  }
  if (
    merged.barTimeSavedDisplay !== 'total' &&
    merged.barTimeSavedDisplay !== 'daily' &&
    merged.barTimeSavedDisplay !== 'off'
  ) {
    merged.barTimeSavedDisplay = 'daily';
  }
  return merged;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('simulator');
  const [optionsFocusRequest, setOptionsFocusRequest] = useState<{
    panel?: '01' | '02' | '03' | '04';
    modal?: 'release-notes';
    nonce: number;
  } | null>(null);
  const latestNotifiableVersion = getLatestNotifiableRelease().version;
  const [pendingUpdateNotice, setPendingUpdateNotice] = useState<string | null>(latestNotifiableVersion);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const hadInitialLocalRulesRef = useRef<boolean>(
    typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.rules) !== null
  );
  const userMutatedRef = useRef<boolean>(false);

  const [settings, setSettings] = useState<ExtensionSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.settings);
      return saved ? normalizeSettingsSchema(JSON.parse(saved)) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [presets, setPresets] = useState<CategoryPreset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.presets);
      return saved ? JSON.parse(saved) : DEFAULT_PRESETS;
    } catch {
      return DEFAULT_PRESETS;
    }
  });

  const [rules, setRules] = useState<ChannelRule[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.rules);
      return saved ? JSON.parse(saved) : INITIAL_CHANNEL_RULES;
    } catch {
      return INITIAL_CHANNEL_RULES;
    }
  });

  const [totalTimeSavedSec, setTotalTimeSavedSec] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.timeSaved);
      return saved !== null ? Math.max(0, parseInt(saved, 10) || 0) : DEFAULT_TOTAL_TIME_SAVED_SEC;
    } catch {
      return DEFAULT_TOTAL_TIME_SAVED_SEC;
    }
  });

  const [savedTimeByDay, setSavedTimeByDay] = useState<SavedTimeByDay>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.savedByDay);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as SavedTimeByDay;
        }
      }
      const existingTotalRaw = localStorage.getItem(STORAGE_KEYS.timeSaved);
      const seedTarget =
        existingTotalRaw !== null
          ? Math.max(0, parseInt(existingTotalRaw, 10) || 0)
          : DEFAULT_TOTAL_TIME_SAVED_SEC;
      return seedTarget > 0 ? buildSampleSavedTimeByDay(seedTarget) : {};
    } catch {
      return buildSampleSavedTimeByDay(DEFAULT_TOTAL_TIME_SAVED_SEC);
    }
  });

  const [timeSavedSince, setTimeSavedSince] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.timeSavedSince);
      const parsed = saved ? Number(saved) : 0;
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } catch {
      // Ignore storage read error
    }
    const keys = Object.entries(savedTimeByDay)
      .filter(([, v]) => Number(v) > 0)
      .map(([k]) => k)
      .sort();
    return keys.length > 0 ? parseLocalDateKey(keys[0]).getTime() : Date.now();
  });

  const [logs, setLogs] = useState<ExtensionEventLog[]>(() => [
    {
      id: 'init-1',
      timestamp: currentTimeString(),
      action: 'Applied 1.5× speed',
      detail: 'Orbital Mechanics Lab (@orbitalmechanics) · Educational & Explainer',
    },
    {
      id: 'init-2',
      timestamp: currentTimeString(),
      action: 'Playlist guard armed',
      detail: 'Watch Later & creator playlist end-of-video auto-advance blocked',
    },
  ]);

  const pushStateToServer = async (
    nextSettings: ExtensionSettings,
    nextPresets: CategoryPreset[],
    nextRules: ChannelRule[],
    nextTimeSaved: number
  ) => {
    try {
      await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: nextSettings,
          presets: nextPresets,
          rules: nextRules,
          totalTimeSavedSec: nextTimeSaved,
        }),
      });
    } catch {
      // Offline or local-only fallback still persisted in localStorage
    }
  };

  const markUserMutation = () => {
    userMutatedRef.current = true;
    try {
      localStorage.setItem(STORAGE_KEYS.updatedAt, new Date().toISOString());
    } catch {
      // Ignore storage quota errors
    }
  };

  // Hydrate optional local gitignored runtime state if present without writing personal data by default
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data.exists || !data.state) {
          return;
        }

        const srv = data.state;
        const localUpdatedAt = localStorage.getItem(STORAGE_KEYS.updatedAt);

        if (!hadInitialLocalRulesRef.current) {
          if (srv.settings) setSettings(normalizeSettingsSchema(srv.settings));
          if (Array.isArray(srv.presets)) setPresets(srv.presets);
          if (Array.isArray(srv.rules)) setRules(srv.rules);
          if (typeof srv.totalTimeSavedSec === 'number') setTotalTimeSavedSec(srv.totalTimeSavedSec);
          if (srv.updatedAt) {
            localStorage.setItem(STORAGE_KEYS.updatedAt, srv.updatedAt);
          }
        } else if (srv.updatedAt && (!localUpdatedAt || srv.updatedAt > localUpdatedAt)) {
          if (srv.settings) setSettings(normalizeSettingsSchema(srv.settings));
          if (Array.isArray(srv.presets)) setPresets(srv.presets);
          if (Array.isArray(srv.rules)) setRules(srv.rules);
          if (typeof srv.totalTimeSavedSec === 'number') setTotalTimeSavedSec(srv.totalTimeSavedSec);
          localStorage.setItem(STORAGE_KEYS.updatedAt, srv.updatedAt);
        }
      } catch {
        // Fallback to localStorage seamlessly
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage & gitignored runtime state when user makes updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      localStorage.setItem(STORAGE_KEYS.presets, JSON.stringify(presets));
      localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules));
      localStorage.setItem(STORAGE_KEYS.timeSaved, String(totalTimeSavedSec));
      localStorage.setItem(STORAGE_KEYS.savedByDay, JSON.stringify(savedTimeByDay));
      localStorage.setItem(STORAGE_KEYS.timeSavedSince, String(timeSavedSince));
    } catch {
      // Ignore storage quota errors
    }

    if (userMutatedRef.current) {
      pushStateToServer(settings, presets, rules, totalTimeSavedSec);
    }
  }, [settings, presets, rules, totalTimeSavedSec, savedTimeByDay, timeSavedSince]);

  const handleAddTimeSaved = (deltaSec: number) => {
    const delta = Math.max(0, Math.floor(deltaSec));
    if (delta <= 0) return;
    markUserMutation();
    setTotalTimeSavedSec((prev) => prev + delta);
    setSavedTimeByDay((prev) => addSavedTimeDeltaToDayMap(prev, delta));
  };

  const handleResetTimeSaved = () => {
    const nowTs = Date.now();
    markUserMutation();
    setTotalTimeSavedSec(0);
    setSavedTimeByDay({});
    setTimeSavedSince(nowTs);
    addLog('Reset lifetime time saved', 'Time saved counter and daily buckets reset to 0s');
  };

  const handleRestoreSavedTimeData = (
    nextByDay: SavedTimeByDay,
    nextTotalSec: number,
    nextSince?: number
  ) => {
    markUserMutation();
    setSavedTimeByDay(nextByDay);
    setTotalTimeSavedSec(Math.max(0, Math.floor(nextTotalSec)));
    if (typeof nextSince === 'number' && Number.isFinite(nextSince) && nextSince > 0) {
      setTimeSavedSince(Math.floor(nextSince));
    }
    addLog('Restored saved-time history', 'Loaded daily saved-time buckets into Option A store');
  };

  const addLog = (action: string, detail: string) => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: currentTimeString(),
        action,
        detail,
      },
      ...prev.slice(0, 29),
    ]);
  };

  const handleUpdateSettings = (patch: Partial<ExtensionSettings>) => {
    markUserMutation();
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdatePresetSpeed = (
    id: Exclude<CategoryPresetId, 'custom'>,
    speed: number
  ) => {
    const clean = Math.round(Math.min(4.0, Math.max(0.25, speed)) * 100) / 100;
    markUserMutation();
    setPresets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, speed: clean } : p))
    );
    addLog(`Updated ${id} profile`, `Category target speed set to ${clean}×`);
  };

  const handleSaveChannelFromSimulator = (
    video: Pick<SimulatedVideo, 'channelName' | 'handle' | 'channelId'>,
    speed: number,
    presetId: CategoryPresetId,
    sourceLabel: string
  ) => {
    markUserMutation();
    setRules((prev) => {
      const idx = prev.findIndex(
        (r) =>
          (video.channelId && r.channelId === video.channelId) ||
          r.handle.toLowerCase() === video.handle.toLowerCase() ||
          r.channelName.toLowerCase() === video.channelName.toLowerCase()
      );
      const updatedRule: ChannelRule = {
        id: idx >= 0 ? prev[idx].id : `rule-${Date.now()}`,
        channelName: video.channelName,
        handle: video.handle,
        channelId: video.channelId,
        presetId,
        customSpeed: speed,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      if (idx >= 0) {
        const clone = [...prev];
        clone[idx] = updatedRule;
        return clone;
      }
      return [updatedRule, ...prev];
    });
    addLog(
      `Saved ${speed}× for ${video.channelName}`,
      `${video.handle} · ${sourceLabel}`
    );
  };

  const handleAddRule = (newRuleData: Omit<ChannelRule, 'id' | 'updatedAt'>) => {
    markUserMutation();
    setRules((prev) => {
      const existingIdx = prev.findIndex(
        (r) =>
          r.handle.toLowerCase() === newRuleData.handle.toLowerCase() ||
          r.channelName.toLowerCase() === newRuleData.channelName.toLowerCase()
      );
      const entry: ChannelRule = {
        ...newRuleData,
        id: existingIdx >= 0 ? prev[existingIdx].id : `rule-${Date.now()}`,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = entry;
        return next;
      }
      return [entry, ...prev];
    });
    addLog(
      `Added channel rule`,
      `${newRuleData.channelName} (${newRuleData.handle})`
    );
  };

  const handleImportRules = (importedRules: ChannelRule[]) => {
    markUserMutation();
    setRules((prev) => mergeRuleLists(importedRules, prev));
    addLog('Imported channel rules', `Merged ${importedRules.length} channel entries`);
  };

  const handleUpdateRule = (id: string, patch: Partial<ChannelRule>) => {
    markUserMutation();
    setRules((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
          : r
      )
    );
  };

  const handleDeleteRule = (id: string) => {
    markUserMutation();
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearChannelFromSimulator = (id: string, channelName: string) => {
    markUserMutation();
    setRules((prev) => prev.filter((r) => r.id !== id));
    addLog(
      `Cleared rule for ${channelName}`,
      `Reverted to default speed (${settings.defaultSpeed}×)`
    );
  };

  const handleResetDefaultSettings = () => {
    markUserMutation();
    setSettings({ ...DEFAULT_SETTINGS });
    setPresets(DEFAULT_PRESETS.map((p) => ({ ...p })));
    addLog(
      'Reset to default settings',
      'Restored default toggles, Theater Mode, readout options, and category speed profiles (channel rules and Global Lifetime Saved Count preserved)'
    );
  };

  const handleDownloadZip = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await downloadExtensionZip(settings, presets, rules);
      addLog(
        `Exported Chrome extension v${EXTENSION_VERSION} (.zip)`,
        `Bundled Manifest V3 files with ${rules.length} channel rules`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCwsZip = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await downloadCwsExtensionZip();
      addLog(
        `Exported clean CWS.zip (v${EXTENSION_VERSION})`,
        'Bundled Chrome Web Store package with 0 sample rules and minimal permissions'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'simulator', label: 'Live Simulator' },
    { id: 'layout', label: 'v1.8.0 Layout Lab' },
    { id: 'branding', label: 'Brand Lab' },
    { id: 'rules', label: 'Channel Rules' },
    { id: 'code', label: 'Extension Files' },
    { id: 'install', label: 'Install Guide' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F19] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-[#0F1624] border-b border-slate-800/90">
        <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line brand mark + wordmark */}
          <a
            href="#simulator"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('simulator');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-100 font-display whitespace-nowrap shrink-0"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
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
              <path
                d="M4.7 14.2H9.35V16.6H4.7A1.2 1.2 0 0 1 4.7 14.2Z"
                fill="#DC2626"
              />
            </svg>
            <span>Cadence</span>
          </a>

          {/* Zone 2: 4 clean single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveTab(item.id);
                  }}
                  className={`py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-slate-100 font-semibold underline decoration-red-500 decoration-2 underline-offset-8'
                      : 'hover:text-slate-100 hover:underline hover:underline-offset-8'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Store link & 1 primary action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="https://chromewebstore.google.com/detail/cadence-%E2%80%94-youtube-speed-c/flocdmlnhefmnkigiihbiloloinpfffe"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              title="View and install Cadence directly from the official Chrome Web Store"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
              <span>Chrome Store</span>
            </a>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isExporting}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExporting ? 'Packaging .zip...' : 'Download (.zip)'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile View Switcher */}
      <div className="md:hidden bg-[#0F1624] border-b border-slate-800/90 px-4 py-2 overflow-x-auto">
        <div className="flex items-center gap-5 text-xs font-medium text-slate-400">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'text-slate-100 font-semibold underline decoration-red-500 decoration-2 underline-offset-4'
                  : 'hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-6 py-8 sm:py-10">
        {activeTab === 'simulator' && (
          <SimulatorWorkspace
            settings={settings}
            presets={presets}
            rules={rules}
            logs={logs}
            totalTimeSavedSec={totalTimeSavedSec}
            savedTimeByDay={savedTimeByDay}
            pendingUpdateNotice={pendingUpdateNotice}
            onDismissUpdateNotice={(sourceLabel?: string) => {
              const dismissedVer = pendingUpdateNotice || latestNotifiableVersion;
              setPendingUpdateNotice(null);
              addLog(
                `Dismissed v${dismissedVer} update notice`,
                sourceLabel
                  ? `Cleared banner & popup notice from ${sourceLabel}`
                  : 'Cleared update notice across Watch Bar and Toolbar Popup'
              );
            }}
            onSimulateUpdateNotice={() => {
              setPendingUpdateNotice(latestNotifiableVersion);
              addLog(
                `Simulated update to v${latestNotifiableVersion}`,
                'chrome.runtime.onInstalled (reason: "update") — surfaced Watch Bar notice & Popup card'
              );
            }}
            onAddTimeSaved={handleAddTimeSaved}
            onUpdateSettings={handleUpdateSettings}
            onSaveChannelRule={handleSaveChannelFromSimulator}
            onClearChannelRule={handleClearChannelFromSimulator}
            onAddLog={addLog}
            onNavigateToRules={() => {
              setOptionsFocusRequest(null);
              setActiveTab('rules');
            }}
            onNavigateToSavedAnalytics={() => {
              setOptionsFocusRequest({ panel: '02', nonce: Date.now() });
              setActiveTab('rules');
            }}
            onOpenReleaseNotes={() => {
              setOptionsFocusRequest({ modal: 'release-notes', nonce: Date.now() });
              setActiveTab('rules');
            }}
            onNavigateToLayoutLab={() => setActiveTab('layout')}
          />
        )}

        {activeTab === 'layout' && (
          <ToolbarLayoutLab onBackToSimulator={() => setActiveTab('simulator')} />
        )}

        {activeTab === 'branding' && <BrandComparisonLab />}

        {activeTab === 'rules' && (
          <ChannelRulesManager
            settings={settings}
            presets={presets}
            rules={rules}
            totalTimeSavedSec={totalTimeSavedSec}
            savedTimeByDay={savedTimeByDay}
            timeSavedSince={timeSavedSince}
            onResetTimeSaved={handleResetTimeSaved}
            onRestoreSavedTimeData={handleRestoreSavedTimeData}
            onUpdatePresetSpeed={handleUpdatePresetSpeed}
            onUpdateSettings={handleUpdateSettings}
            onAddRule={handleAddRule}
            onImportRules={handleImportRules}
            onResetDefaultSettings={handleResetDefaultSettings}
            onUpdateRule={handleUpdateRule}
            onDeleteRule={handleDeleteRule}
            focusRequest={optionsFocusRequest}
            onConsumeFocusRequest={() => setOptionsFocusRequest(null)}
          />
        )}

        {activeTab === 'code' && (
          <ExtensionCodeViewer
            settings={settings}
            presets={presets}
            rules={rules}
            onDownloadZip={handleDownloadZip}
            onDownloadCwsZip={handleDownloadCwsZip}
          />
        )}

        {activeTab === 'install' && (
          <InstallGuide
            ruleCount={rules.length}
            onDownloadZip={handleDownloadZip}
            onDownloadCwsZip={handleDownloadCwsZip}
            onNavigateToRules={() => setActiveTab('rules')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-800/90 bg-[#0F1624] mt-12">
        <div className="max-w-[1320px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span className="tabular-nums">
            Cadence — YouTube Speed Controller &amp; Autoplay Stop · v{EXTENSION_VERSION} · Manifest V3 Browser Extension
          </span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Inspect Source
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('install')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Chrome Setup Steps
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
