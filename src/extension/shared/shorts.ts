import type { AnchorAttributeAdapter, CanonicalAnchorHrefState } from './types';

const SHORTS_PATH_PATTERN = /^\/shorts\/([a-zA-Z0-9_-]{6,24})(?:\/|$)/;

export function parseShortsIdFromHref(
  rawHref: string | null | undefined,
  origin: string = 'https://www.youtube.com'
): string {
  if (!rawHref) return '';
  try {
    const parsed = new URL(rawHref, origin);
    const match = parsed.pathname.match(SHORTS_PATH_PATTERN);
    if (match && match[1]) {
      return match[1];
    }
  } catch (_) {}
  return '';
}

export function buildWatchUrlFromShortsHref(
  rawHref: string | null | undefined,
  origin: string = 'https://www.youtube.com'
): string {
  if (!rawHref) return '';
  try {
    const parsed = new URL(rawHref, origin);
    const match = parsed.pathname.match(SHORTS_PATH_PATTERN);
    if (!match || !match[1]) return '';
    const nextParams = new URLSearchParams();
    nextParams.set('v', match[1]);
    const tVal = parsed.searchParams.get('t');
    if (tVal) nextParams.set('t', tVal);
    return '/watch?' + nextParams.toString();
  } catch (_) {}
  return '';
}

export function getCanonicalAnchorHrefStateFromAdapter(
  anchor: AnchorAttributeAdapter | null | undefined
): CanonicalAnchorHrefState | null {
  if (!anchor) return null;
  const rawHref = anchor.getAttribute('href') || '';
  let origShortsHref = anchor.getAttribute('data-cadence-orig-shorts-href') || '';
  const rewrittenHref = anchor.getAttribute('data-cadence-watch-href') || '';
  if (rewrittenHref && rawHref && rawHref !== rewrittenHref) {
    anchor.removeAttribute('data-cadence-orig-shorts-href');
    anchor.removeAttribute('data-cadence-watch-href');
    origShortsHref = '';
  }
  const isShortsUrl = rawHref.includes('/shorts/');
  const effectiveShortsHref = origShortsHref || (isShortsUrl ? rawHref : '');
  return {
    rawHref,
    origShortsHref,
    effectiveShortsHref,
    isShorts: Boolean(effectiveShortsHref),
  };
}

export const SHORTS_BROWSE_FALLBACK_INTERVAL_MS = 10_000;
export const SHORTS_DETACHED_FALLBACK_INTERVAL_MS = 1_500;

export interface ShortsSyncPolicyInput {
  isWatchPage: boolean;
  observerAttached: boolean;
  hasReceivedConfig: boolean;
  msSinceLastFallback: number;
}

export interface ShortsSyncPolicyDecision {
  observeDom: boolean;
  runFallback: boolean;
}

export function resolveShortsSyncPolicy(
  input: ShortsSyncPolicyInput
): ShortsSyncPolicyDecision {
  if (input.isWatchPage) {
    return { observeDom: false, runFallback: false };
  }
  const fallbackIntervalMs = input.observerAttached
    ? SHORTS_BROWSE_FALLBACK_INTERVAL_MS
    : SHORTS_DETACHED_FALLBACK_INTERVAL_MS;
  return {
    observeDom: true,
    runFallback:
      input.hasReceivedConfig && input.msSinceLastFallback >= fallbackIntervalMs,
  };
}
