export const LIVE_NEAR_HEAD_WAIT_LAG_SEC = 2.5;
export const LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS = 15_000;

export interface LiveBehindExitInput {
  nowMs: number;
  isPaused: boolean;
  inBackwardSeekGrace: boolean;
  pendingSeekActive: boolean;
  catchupActive: boolean;
  verifiedLagSec: number;
  rawNearHead: boolean;
  pinnedAtLiveBufferCeiling: boolean;
  psIsAtHead: boolean | null;
  badgeAtHead: boolean;
  nearHeadWaitSinceMs: number;
  safetyTimeoutMs?: number;
}

export interface LiveBehindExitDecision {
  shouldExit: boolean;
  nextNearHeadWaitSinceMs: number;
}

/**
 * Pure decision rule for clearing liveHeadHysteresisBehind without relying on ps.seekableEnd.
 * When actively catching up and YouTube explicitly reports psIsAtHead === false (and badgeAtHead
 * is false), hold catch-up until YouTube flips live head, the physical video buffer hits the
 * live ceiling, or the bounded safety timeout elapses.
 */
export function evaluateLiveBehindExit(input: LiveBehindExitInput): LiveBehindExitDecision {
  if (input.inBackwardSeekGrace || input.pendingSeekActive) {
    return { shouldExit: false, nextNearHeadWaitSinceMs: 0 };
  }

  if (!input.isPaused && input.catchupActive && input.pinnedAtLiveBufferCeiling) {
    return { shouldExit: true, nextNearHeadWaitSinceMs: 0 };
  }

  const mustWaitForYoutubeSignal =
    !input.isPaused &&
    input.catchupActive &&
    input.psIsAtHead === false &&
    !input.badgeAtHead;

  if (mustWaitForYoutubeSignal) {
    if (input.verifiedLagSec <= LIVE_NEAR_HEAD_WAIT_LAG_SEC) {
      const startMs =
        input.nearHeadWaitSinceMs > 0 ? input.nearHeadWaitSinceMs : input.nowMs;
      const timeoutMs =
        typeof input.safetyTimeoutMs === 'number' && input.safetyTimeoutMs >= 0
          ? input.safetyTimeoutMs
          : LIVE_NEAR_HEAD_SAFETY_TIMEOUT_MS;

      if (input.nowMs - startMs >= timeoutMs) {
        return { shouldExit: true, nextNearHeadWaitSinceMs: 0 };
      }
      return { shouldExit: false, nextNearHeadWaitSinceMs: startMs };
    }
    return { shouldExit: false, nextNearHeadWaitSinceMs: 0 };
  }

  const shouldExit =
    (!input.isPaused &&
      input.catchupActive &&
      (input.verifiedLagSec <= 2.0 || input.rawNearHead)) ||
    input.verifiedLagSec <= 2.0;

  return { shouldExit, nextNearHeadWaitSinceMs: 0 };
}
