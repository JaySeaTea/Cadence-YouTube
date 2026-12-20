import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildWatchUrlFromShortsHref,
  getCanonicalAnchorHrefStateFromAdapter,
  parseShortsIdFromHref,
} from '../shared/shorts.ts';

function makeMockAnchor(initialAttrs: Record<string, string>) {
  const attrs = new Map(Object.entries(initialAttrs));
  return {
    getAttribute(name: string) {
      return attrs.has(name) ? attrs.get(name)! : null;
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
    has(name: string) {
      return attrs.has(name);
    },
  };
}

describe('parseShortsIdFromHref', () => {
  it('parses relative and absolute Shorts URLs', () => {
    assert.equal(parseShortsIdFromHref('/shorts/abcDEF12345'), 'abcDEF12345');
    assert.equal(
      parseShortsIdFromHref('https://www.youtube.com/shorts/xyz_987-654/?feature=share'),
      'xyz_987-654'
    );
  });

  it('rejects non-Shorts and malformed URLs', () => {
    assert.equal(parseShortsIdFromHref('/watch?v=abcDEF12345'), '');
    assert.equal(parseShortsIdFromHref('/shorts/ab'), '');
    assert.equal(parseShortsIdFromHref('/@creator/shorts'), '');
    assert.equal(parseShortsIdFromHref(''), '');
    assert.equal(parseShortsIdFromHref(null), '');
  });
});

describe('buildWatchUrlFromShortsHref', () => {
  it('converts Shorts href to /watch URL and preserves timestamp param t', () => {
    assert.equal(buildWatchUrlFromShortsHref('/shorts/abcDEF12345'), '/watch?v=abcDEF12345');
    assert.equal(
      buildWatchUrlFromShortsHref('/shorts/abcDEF12345?feature=share&t=42'),
      '/watch?v=abcDEF12345&t=42'
    );
  });

  it('returns empty string for non-Shorts URLs', () => {
    assert.equal(buildWatchUrlFromShortsHref('/watch?v=abcDEF12345'), '');
    assert.equal(buildWatchUrlFromShortsHref('/feed/subscriptions'), '');
  });
});

describe('getCanonicalAnchorHrefStateFromAdapter (recycled card validation)', () => {
  it('preserves rewrite metadata when href still matches rewritten target', () => {
    const anchor = makeMockAnchor({
      href: '/watch?v=abcDEF12345',
      'data-cadence-orig-shorts-href': '/shorts/abcDEF12345',
      'data-cadence-watch-href': '/watch?v=abcDEF12345',
    });

    const state = getCanonicalAnchorHrefStateFromAdapter(anchor);
    assert.deepEqual(state, {
      rawHref: '/watch?v=abcDEF12345',
      origShortsHref: '/shorts/abcDEF12345',
      effectiveShortsHref: '/shorts/abcDEF12345',
      isShorts: true,
    });
    assert.equal(anchor.has('data-cadence-orig-shorts-href'), true);
    assert.equal(anchor.has('data-cadence-watch-href'), true);
  });

  it('clears stale markers when YouTube recycles a card slot to a new watch video', () => {
    const anchor = makeMockAnchor({
      href: '/watch?v=NEW_VIDEO_99',
      'data-cadence-orig-shorts-href': '/shorts/OLD_SHORT_11',
      'data-cadence-watch-href': '/watch?v=OLD_SHORT_11',
    });

    const state = getCanonicalAnchorHrefStateFromAdapter(anchor);
    assert.deepEqual(state, {
      rawHref: '/watch?v=NEW_VIDEO_99',
      origShortsHref: '',
      effectiveShortsHref: '',
      isShorts: false,
    });
    assert.equal(anchor.has('data-cadence-orig-shorts-href'), false);
    assert.equal(anchor.has('data-cadence-watch-href'), false);
  });

  it('clears stale markers and uses the new Shorts URL when recycled to another Short', () => {
    const anchor = makeMockAnchor({
      href: '/shorts/NEW_SHORT_22',
      'data-cadence-orig-shorts-href': '/shorts/OLD_SHORT_11',
      'data-cadence-watch-href': '/watch?v=OLD_SHORT_11',
    });

    const state = getCanonicalAnchorHrefStateFromAdapter(anchor);
    assert.deepEqual(state, {
      rawHref: '/shorts/NEW_SHORT_22',
      origShortsHref: '',
      effectiveShortsHref: '/shorts/NEW_SHORT_22',
      isShorts: true,
    });
    assert.equal(anchor.has('data-cadence-orig-shorts-href'), false);
    assert.equal(anchor.has('data-cadence-watch-href'), false);
  });

  it('returns null for null anchor', () => {
    assert.equal(getCanonicalAnchorHrefStateFromAdapter(null), null);
  });
});
