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
