/**
 * Client-side search engine for Kardiv static search-index.json.
 *
 * Features:
 * - Case-insensitive matching across title, description, tags, categories, filenames, publisher, version
 * - Typo-tolerant Levenshtein matching on word tokens
 * - Weighted relevance scoring
 * - Safe HTML match highlighting (HTML-escapes content before wrapping <mark>)
 * - Combined category, delivery mode, and tag filters
 */

import { escapeHtml } from '../../../packages/shared/index.js';

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function levenshtein(a, b, maxDist = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function scoreField(fieldText, queryToken, weight) {
  const lower = String(fieldText || '').toLowerCase();
  if (!lower) return 0;

  // Exact full or word-prefix match gets highest weight
  if (lower === queryToken) return weight * 2.2;
  if (lower.includes(queryToken)) {
    const startsWord = lower.startsWith(queryToken) || new RegExp(`[\\s._/-]${queryToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(lower);
    return startsWord ? weight * 1.5 : weight;
  }

  // Fuzzy Levenshtein match on tokens >= 4 chars
  if (queryToken.length >= 4) {
    const maxDist = queryToken.length >= 7 ? 2 : 1;
    const words = tokenize(lower);
    for (const w of words) {
      if (w.length < 3) continue;
      const dist = levenshtein(queryToken, w, maxDist);
      if (dist <= maxDist) {
        return weight * (dist === 1 ? 0.65 : 0.4);
      }
    }
  }
  return 0;
}

export function searchDocuments(documents, query, filters = {}) {
  const { category = '', delivery = '', tag = '', sort = 'relevance' } = filters;
  const queryTokens = tokenize(query);

  let pool = documents.filter((doc) => {
    if (category && !(doc.categories || []).includes(category)) return false;
    if (tag && !(doc.tags || []).includes(tag)) return false;
    if (delivery === 'split' && !doc.hasSplitFiles) return false;
    if (delivery === 'direct' && doc.hasSplitFiles) return false;
    return true;
  });

  let scored;
  if (queryTokens.length === 0) {
    scored = pool.map((doc) => ({ doc, score: 1, matchedTokens: [] }));
  } else {
    scored = [];
    for (const doc of pool) {
      let totalScore = 0;
      let matchedCount = 0;
      const matchedTokens = [];

      for (const token of queryTokens) {
        const sTitle = scoreField(doc.name, token, 12);
        const sTags = Math.max(0, ...(doc.tags || []).map((t) => scoreField(t, token, 9)));
        const sCats = Math.max(0, ...(doc.categories || []).map((c) => scoreField(c, token, 7)));
        const sFiles = Math.max(0, ...(doc.filenames || []).map((f) => scoreField(f, token, 6)));
        const sPub = scoreField(doc.publisher, token, 5);
        const sVer = scoreField(doc.version, token, 5);
        const sSummary = scoreField(doc.summary, token, 4);

        const tokenScore = sTitle + sTags + sCats + sFiles + sPub + sVer + sSummary;
        if (tokenScore > 0) {
          totalScore += tokenScore;
          matchedCount += 1;
          matchedTokens.push(token);
        }
      }

      // Require all tokens to match for multi-word queries (with fuzzy tolerance)
      if (matchedCount === queryTokens.length) {
        scored.push({ doc, score: totalScore, matchedTokens });
      }
    }
  }

  scored.sort((a, b) => {
    if (sort === 'updated') return Date.parse(b.doc.updatedAt) - Date.parse(a.doc.updatedAt);
    if (sort === 'added') return Date.parse(b.doc.uploadedAt) - Date.parse(a.doc.uploadedAt);
    if (sort === 'size-desc') return (b.doc.totalSize || 0) - (a.doc.totalSize || 0);
    if (sort === 'size-asc') return (a.doc.totalSize || 0) - (b.doc.totalSize || 0);
    if (sort === 'name') return a.doc.name.localeCompare(b.doc.name);
    return b.score - a.score || Date.parse(b.doc.updatedAt) - Date.parse(a.doc.updatedAt);
  });

  return scored;
}

/**
 * Safely highlights matched query substrings inside HTML-escaped text.
 */
export function highlightText(rawText, query) {
  const safe = escapeHtml(rawText);
  const tokens = tokenize(query).filter((t) => t.length >= 2);
  if (tokens.length === 0) return safe;

  const escapedRegex = tokens
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  if (!escapedRegex) return safe;
  return safe.replace(new RegExp(`(${escapedRegex})`, 'gi'), '<mark class="search-hit">$1</mark>');
}
