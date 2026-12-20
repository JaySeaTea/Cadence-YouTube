export interface ChannelMeta {
  videoId?: string;
  channelId?: string;
  channelName?: string;
  handle?: string;
  isAd?: boolean;
  isLive?: boolean;
  hasPlaylist?: boolean;
}

export interface ChannelSpeedRule {
  id?: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  presetId?: string;
  customSpeed?: number;
}

export interface SpeedPreset {
  id: string;
  label?: string;
  speed: number;
}

export interface CanonicalAnchorHrefState {
  rawHref: string;
  origShortsHref: string;
  effectiveShortsHref: string;
  isShorts: boolean;
}

export interface AnchorAttributeAdapter {
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
}
