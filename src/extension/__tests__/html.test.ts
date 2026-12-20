import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml } from '../shared/html.ts';

describe('escapeHtml', () => {
  it('escapes HTML special characters and quotes', () => {
    assert.equal(
      escapeHtml(`<script>alert("x" & 'y')</script>`),
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
    );
  });

  it('prevents attribute breakout payloads in titles and tooltips', () => {
    const payload = `" onmouseover="alert(1)" data-x='foo'`;
    assert.equal(
      escapeHtml(payload),
      '&quot; onmouseover=&quot;alert(1)&quot; data-x=&#39;foo&#39;'
    );
  });

  it('safely handles null, undefined, numbers, and plain strings', () => {
    assert.equal(escapeHtml(null), '');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml(1.75), '1.75');
    assert.equal(escapeHtml('Veritasium'), 'Veritasium');
  });
});
