import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampSpeed,
  computeClampedEffectiveSpeed,
  findMatchingRuleInList,
  formatCompactSpeed,
  formatDisplaySpeed,
  resolveSpeedFromRule,
} from '../shared/speed.ts';

const PRESETS = [
  { id: 'slow', label: 'Slow', speed: 1.0 },
  { id: 'normal', label: 'Normal', speed: 1.5 },
  { id: 'fast', label: 'Fast', speed: 2.0 },
];

describe('speed clamping and formatting', () => {
  it('clamps speeds into [0.25, 4.0] and rounds to 2 decimals', () => {
    assert.equal(clampSpeed(0.1), 0.25);
    assert.equal(clampSpeed(9.9), 4.0);
    assert.equal(clampSpeed(1.555), 1.56);
    assert.equal(clampSpeed(Number.NaN), 1.0);
  });

  it('formats display and compact speeds consistently', () => {
    assert.equal(formatDisplaySpeed(1), '1.0');
    assert.equal(formatDisplaySpeed(1.5), '1.5');
    assert.equal(formatDisplaySpeed(1.25), '1.25');
    assert.equal(formatDisplaySpeed(2.0), '2.0');
    assert.equal(formatCompactSpeed(1.0), '1');
    assert.equal(formatCompactSpeed(1.5), '1.5');
    assert.equal(formatCompactSpeed(1.25), '1.25');
  });
});

describe('channel rule matching precedence', () => {
  const rules = [
    { id: 'by-name', channelName: 'Shared Name', presetId: 'slow' },
    { id: 'by-handle', handle: '@SharedHandle', channelName: 'Shared Name', presetId: 'normal' },
    {
      id: 'by-id',
      channelId: 'UC123456789',
      handle: '@OtherHandle',
      channelName: 'Other Name',
      presetId: 'fast',
    },
  ];

  it('prefers channelId over handle and channelName', () => {
    const matched = findMatchingRuleInList(rules, {
      channelId: 'UC123456789',
      handle: '@sharedhandle',
      channelName: 'Shared Name',
    });
    assert.equal(matched?.id, 'by-id');
  });

  it('prefers normalized @handle over channelName', () => {
    const matched = findMatchingRuleInList(rules, {
      channelId: 'UC_UNLISTED',
      handle: '  @SHAREDHANDLE  ',
      channelName: 'Shared Name',
    });
    assert.equal(matched?.id, 'by-handle');
  });

  it('falls back to normalized channelName when id and handle miss', () => {
    const matched = findMatchingRuleInList(rules, {
      channelId: '',
      handle: '@none',
      channelName: '  shared name ',
    });
    assert.equal(matched?.id, 'by-name');
  });

  it('returns null for missing metadata or unmatched channels', () => {
    assert.equal(findMatchingRuleInList(rules, null), null);
    assert.equal(
      findMatchingRuleInList(rules, { channelId: 'UC_MISS', handle: '@miss', channelName: 'Miss' }),
      null
    );
  });

  it('resolves preset, custom, and default fallback speeds', () => {
    assert.equal(resolveSpeedFromRule(null, PRESETS, 1.25), 1.25);
    assert.equal(resolveSpeedFromRule({ presetId: 'fast' }, PRESETS, 1.0), 2.0);
    assert.equal(
      resolveSpeedFromRule({ presetId: 'custom', customSpeed: 1.75 }, PRESETS, 1.0),
      1.75
    );
    assert.equal(
      resolveSpeedFromRule({ presetId: 'deleted-preset', customSpeed: 1.4 }, PRESETS, 1.0),
      1.4
    );
  });
});

describe('Live DVR vs non-DVR speed clamping', () => {
  it('forces 1.0x when disabled', () => {
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: false,
        configuredSpeed: 1.75,
        isLiveAtHead: false,
        isLive: false,
        isDvrSupported: true,
        hasSessionOverride: false,
        isNonDvrClampedForVideo: false,
      }),
      1.0
    );
  });

  it('clamps faster-than-live speeds to 1.0x at the live edge', () => {
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: true,
        configuredSpeed: 1.5,
        isLiveAtHead: true,
        isLive: true,
        isDvrSupported: true,
        hasSessionOverride: true,
        isNonDvrClampedForVideo: false,
      }),
      1.0
    );
  });

  it('allows slower-than-1.0x at live head and catch-up speed behind live head', () => {
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: true,
        configuredSpeed: 0.75,
        isLiveAtHead: true,
        isLive: true,
        isDvrSupported: true,
        hasSessionOverride: false,
        isNonDvrClampedForVideo: false,
      }),
      0.75
    );
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: true,
        configuredSpeed: 1.5,
        isLiveAtHead: false,
        isLive: true,
        isDvrSupported: true,
        hasSessionOverride: false,
        isNonDvrClampedForVideo: false,
      }),
      1.5
    );
  });

  it('clamps non-DVR slow-down to 1.0x only after catch-up without an active session override', () => {
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: true,
        configuredSpeed: 0.75,
        isLiveAtHead: false,
        isLive: true,
        isDvrSupported: false,
        hasSessionOverride: false,
        isNonDvrClampedForVideo: true,
      }),
      1.0
    );
    assert.equal(
      computeClampedEffectiveSpeed({
        enabled: true,
        configuredSpeed: 0.75,
        isLiveAtHead: false,
        isLive: true,
        isDvrSupported: false,
        hasSessionOverride: true,
        isNonDvrClampedForVideo: true,
      }),
      0.75
    );
  });
});
