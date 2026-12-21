import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateLiveBehindExit,
  LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS,
} from '../shared/liveDvr.ts';

function baseInput(overrides: Partial<Parameters<typeof evaluateLiveBehindExit>[0]> = {}) {
  return {
    nowMs: 100_000,
    isPaused: false,
    inBackwardSeekGrace: false,
    pendingSeekActive: false,
    catchupActive: true,
    verifiedLagSec: 1.64,
    rawNearHead: false,
    pinnedAtLiveBufferCeiling: false,
    psIsAtHead: false as boolean | null,
    badgeAtHead: false,
    nearHeadWaitSinceMs: 0,
    ...overrides,
  };
}

describe('evaluateLiveBehindExit (#53 Live DVR catch-up)', () => {
  it('holds catch-up when psIsAtHead is false and badgeAtHead is false (#53 snapshot scenario)', () => {
    const first = evaluateLiveBehindExit(baseInput());
    assert.deepEqual(first, {
      shouldExit: false,
      nextNearHeadWaitSinceMs: 100_000,
    });

    // Still inside 15s timeout -> keep waiting at catch-up speed
    const mid = evaluateLiveBehindExit(
      baseInput({ nowMs: 100_000 + 14_999, nearHeadWaitSinceMs: first.nextNearHeadWaitSinceMs })
    );
    assert.deepEqual(mid, {
      shouldExit: false,
      nextNearHeadWaitSinceMs: 100_000,
    });
  });

  it('exits once the 15-second near-live safety timeout elapses', () => {
    const res = evaluateLiveBehindExit(
      baseInput({
        nowMs: 100_000 + LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS,
        nearHeadWaitSinceMs: 100_000,
      })
    );
    assert.deepEqual(res, {
      shouldExit: true,
      nextNearHeadWaitSinceMs: 0,
    });
  });

  it('resets the safety timer when lag moves above 2.5s, pauses, or seeks', () => {
    assert.deepEqual(
      evaluateLiveBehindExit(baseInput({ verifiedLagSec: 3.1, nearHeadWaitSinceMs: 100_000 })),
      { shouldExit: false, nextNearHeadWaitSinceMs: 0 }
    );
    assert.deepEqual(
      evaluateLiveBehindExit(baseInput({ isPaused: true, nearHeadWaitSinceMs: 100_000 })),
      { shouldExit: true, nextNearHeadWaitSinceMs: 0 }
    );
    assert.deepEqual(
      evaluateLiveBehindExit(
        baseInput({ inBackwardSeekGrace: true, nearHeadWaitSinceMs: 100_000 })
      ),
      { shouldExit: false, nextNearHeadWaitSinceMs: 0 }
    );
    assert.deepEqual(
      evaluateLiveBehindExit(baseInput({ pendingSeekActive: true, nearHeadWaitSinceMs: 100_000 })),
      { shouldExit: false, nextNearHeadWaitSinceMs: 0 }
    );
  });

  it('exits immediately on physical buffer ceiling pin even if psIsAtHead is false', () => {
    assert.deepEqual(
      evaluateLiveBehindExit(
        baseInput({
          verifiedLagSec: 3.2,
          pinnedAtLiveBufferCeiling: true,
          nearHeadWaitSinceMs: 100_000,
        })
      ),
      { shouldExit: true, nextNearHeadWaitSinceMs: 0 }
    );
  });

  it('exits on legacy <= 2.0s fallback when psIsAtHead is unavailable (null) or badgeAtHead flips true', () => {
    assert.deepEqual(
      evaluateLiveBehindExit(
        baseInput({ psIsAtHead: null, verifiedLagSec: 1.8, nearHeadWaitSinceMs: 100_000 })
      ),
      { shouldExit: true, nextNearHeadWaitSinceMs: 0 }
    );
    assert.deepEqual(
      evaluateLiveBehindExit(
        baseInput({ badgeAtHead: true, verifiedLagSec: 1.8, nearHeadWaitSinceMs: 100_000 })
      ),
      { shouldExit: true, nextNearHeadWaitSinceMs: 0 }
    );
  });
});
