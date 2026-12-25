import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderSafeMarkdown } from '../web/src/lib/markdown-engine.js';

const { window: domWindow } = new JSDOM('<!doctype html><html><body></body></html>');

test('renderSafeMarkdown renders GFM tables, code blocks, task lists, and safe external links', () => {
  const md = `
## Heading

- [x] Verified digest

| Col A | Col B |
| --- | --- |
| 1 | 2 |

[Docs](https://example.org/docs)

\`\`\`bash
sha256sum file.iso
\`\`\`
`;
  const html = renderSafeMarkdown(md, domWindow);
  assert.match(html, /<h2>Heading<\/h2>/);
  assert.match(html, /<table>/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /rel="noopener noreferrer nofollow"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /language-bash/);
});

test('renderSafeMarkdown neutralizes XSS scripts, event handlers, iframes, and javascript: URIs', () => {
  const malicious = `
<script>window.__pwned = true;</script>
<img src="x" onerror="alert(1)" />
<iframe src="https://evil.example/embed"></iframe>
[Click me](javascript:alert(1))
[Data link](data:text/html,<script>alert(1)</script>)
<svg onload="alert(1)"></svg>
`;
  const html = renderSafeMarkdown(malicious, domWindow);
  assert.equal(html.toLowerCase().includes('<script'), false);
  assert.equal(html.toLowerCase().includes('onerror'), false);
  assert.equal(html.toLowerCase().includes('onload'), false);
  assert.equal(html.toLowerCase().includes('<iframe'), false);
  assert.equal(html.toLowerCase().includes('javascript:'), false);
  assert.equal(html.toLowerCase().includes('data:text/html'), false);
});
