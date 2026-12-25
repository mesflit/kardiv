/**
 * Secure GitHub Flavored Markdown engine using `marked`, `highlight.js`, and `DOMPurify`.
 *
 * Security guarantees:
 * - Strips <script>, <iframe>, <object>, <embed>, <form>, <style>, SVG script payloads, and all on* handlers.
 * - Restricts URL schemes to http:, https:, mailto:, relative paths, and fragment anchors.
 * - Forces external links to open safely with rel="noopener noreferrer nofollow".
 */

import { Marked } from 'marked';
import createDOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import javascript from 'highlight.js/lib/languages/javascript';
import css from 'highlight.js/lib/languages/css';
import glsl from 'highlight.js/lib/languages/glsl';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('css', css);
hljs.registerLanguage('glsl', glsl);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);

const ALLOWED_TAGS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr', 'blockquote', 'pre', 'code', 'span',
  'ul', 'ol', 'li', 'input',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'strong', 'em', 'del', 's', 'a', 'img', 'details', 'summary',
];

const ALLOWED_ATTR = [
  'href', 'title', 'alt', 'src', 'class', 'target', 'rel',
  'type', 'checked', 'disabled', 'align', 'loading',
];

function createMarkedInstance() {
  const m = new Marked({
    gfm: true,
    breaks: false,
  });

  m.use({
    renderer: {
      code({ text, lang }) {
        const cleanLang = (lang || '').trim().toLowerCase();
        let highlighted;
        if (cleanLang && hljs.getLanguage(cleanLang)) {
          highlighted = hljs.highlight(text, { language: cleanLang }).value;
        } else {
          highlighted = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        }
        const cls = cleanLang ? ` class="hljs language-${cleanLang.replace(/[^a-z0-9-]/g, '')}"` : ' class="hljs"';
        return `<pre><code${cls}>${highlighted}</code></pre>\n`;
      },
      html({ text }) {
        // Preserve marked's own GFM task-list checkboxes while dropping raw embedded HTML
        const trimmed = String(text || '').trim();
        if (/^<input (?:checked="" )?disabled="" type="checkbox">$/.test(trimmed)) {
          return `${trimmed} `;
        }
        return '';
      },
    },
  });
  return m;
}

const markedInstance = createMarkedInstance();

/**
 * Renders Markdown to sanitized HTML. Accepts an optional windowLike (for Node/jsdom tests).
 */
export function renderSafeMarkdown(markdownText, windowLike = null) {
  const win = windowLike || (typeof window !== 'undefined' ? window : null);
  if (!win) {
    throw new Error('renderSafeMarkdown requires a DOM Window instance.');
  }
  const DOMPurify = createDOMPurify(win);

  DOMPurify.removeAllHooks();
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = (node.getAttribute('href') || '').trim();
      if (/^https?:\/\//i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      } else if (!href.startsWith('#') && !href.startsWith('/') && !href.startsWith('./') && !href.startsWith('mailto:')) {
        node.removeAttribute('href');
      }
    }
    if (node.tagName === 'IMG') {
      const src = (node.getAttribute('src') || '').trim();
      if (!/^https:\/\//i.test(src) && !src.startsWith('./') && !src.startsWith('/')) {
        node.removeAttribute('src');
      }
      node.setAttribute('loading', 'lazy');
    }
    if (node.tagName === 'INPUT') {
      if (node.getAttribute('type') !== 'checkbox') {
        node.remove();
      } else {
        node.setAttribute('disabled', '');
      }
    }
  });

  const rawHtml = markedInstance.parse(String(markdownText || ''));
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ADD_URI_SAFE_ATTR: ['type', 'checked', 'disabled', 'align', 'loading'],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'svg', 'math'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover', 'srcdoc'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|\/|\.\/|#)/i,
  });
}
