import type { ChannelMeta, ChannelSpeedRule, SpeedPreset } from './types';

export function normalizeText(str: string | null | undefined): string {
  return (str || '').trim().toLowerCase();
}

export function formatDisplaySpeed(speed: number): string {
  return Number(speed).toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1');
}

export function formatCompactSpeed(speed: number): string {
  return String(Math.round((Number(speed) || 1.0) * 100) / 100);
}

export function clampSpeed(val: number): number {
  return Math.round(Math.min(4.0, Math.max(0.25, Number(val) || 1.0)) * 100) / 100;
}

export function findMatchingRuleInList(
  rules: ChannelSpeedRule[],
  meta: ChannelMeta | null | undefined
): ChannelSpeedRule | null {
  if (!meta) return null;
  const chId = meta.channelId || '';
  const handle = normalizeText(meta.handle);
  const name = normalizeText(meta.channelName);

  return (
    rules.find((r) => Boolean(chId && r.channelId && r.channelId === chId)) ||
    rules.find((r) => Boolean(handle && normalizeText(r.handle) === handle)) ||
    rules.find((r) => Boolean(name && normalizeText(r.channelName) === name)) ||
    null
  );
}

export function resolveSpeedFromRule(
  rule: ChannelSpeedRule | null | undefined,
  presets: SpeedPreset[],
  defaultSpeed: number
): number {
  if (!rule) return Number(defaultSpeed) || 1.0;
  if (rule.presetId === 'custom') return Number(rule.customSpeed) || 1.0;
  const preset = presets.find((p) => p.id === rule.presetId);
  return preset ? Number(preset.speed) : Number(rule.customSpeed) || 1.0;
}

export interface LiveSpeedClampInput {
  enabled: boolean;
  configuredSpeed: number;
  isLiveAtHead: boolean;
  isLive: boolean;
  isDvrSupported: boolean | null | undefined;
  hasSessionOverride: boolean;
  isNonDvrClampedForVideo: boolean;
}

export function computeClampedEffectiveSpeed(input: LiveSpeedClampInput): number {
  if (!input.enabled) return 1.0;
  if (input.isLiveAtHead && input.configuredSpeed > 1.01) {
    return 1.0;
  }
  if (
    input.isLive &&
    input.isDvrSupported === false &&
    input.configuredSpeed < 0.99 &&
    input.isNonDvrClampedForVideo &&
    !input.hasSessionOverride
  ) {
    return 1.0;
  }
  return input.configuredSpeed;
}
