export type CategoryPresetId = 'music' | 'educational' | 'podcast' | 'custom';

export interface CategoryPreset {
  id: Exclude<CategoryPresetId, 'custom'>;
  label: string;
  description: string;
  speed: number;
}

export interface ChannelRule {
  id: string;
  channelName: string;
  handle: string;
  channelId?: string;
  presetId: CategoryPresetId;
  customSpeed: number;
  updatedAt: string;
}

export type SavedTimeDisplayMode = 'total' | 'daily' | 'off';
export type PopupSavedTimeDisplayMode = SavedTimeDisplayMode;
export type DefaultTheaterMode = 'off' | 'shorts' | 'always';

export type SavedTimeByDay = Record<string, number>;

export interface ExtensionSettings {
  enabled: boolean;
  perChannelSpeedEnabled: boolean;
  defaultSpeed: number;
  stopAfterVideoEnds: boolean;
  showInPageControlBar: boolean;
  showSpeedToast: boolean;
  convertShortsToWatch: boolean;
  disableVideoPreviews: boolean;
  showWatchLaterRemoveAction: boolean;
  showEndBannerOnEndCards?: boolean;
  defaultTheaterMode?: DefaultTheaterMode;
  watchBarCollapsed?: boolean;
  popupTimeSavedDisplay?: SavedTimeDisplayMode;
  barTimeSavedDisplay?: SavedTimeDisplayMode;
  settingsSchemaVersion?: number;
}

export type PlaylistContextMode =
  | 'youtube_home'
  | 'watch_later'
  | 'creator_playlist'
  | 'standalone';

export interface SimulatedVideo {
  id: string;
  title: string;
  channelName: string;
  handle: string;
  channelId: string;
  subscribers: string;
  publishedLabel: string;
  viewsLabel: string;
  durationSec: number;
  thumbnailUrl: string;
  suggestedCategory: Exclude<CategoryPresetId, 'custom'>;
  summary: string;
  isLiveStream?: boolean;
  initialLiveEdgeSec?: number;
  isVerticalShort?: boolean;
}

export interface ExtensionEventLog {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
}

export type ReleaseNoteTier = 'major' | 'feature' | 'patch';

export interface ReleaseNoteHighlight {
  title: string;
  detail: string;
}

export interface ReleaseNoteEntry {
  version: string;
  date: string;
  tier: ReleaseNoteTier;
  notify: boolean;
  bannerSummary: string;
  highlights: ReleaseNoteHighlight[];
}

export type ActiveTab = 'simulator' | 'layout' | 'branding' | 'rules' | 'code' | 'install';
