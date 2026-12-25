import test from 'node:test';
import assert from 'node:assert/strict';
import { highlightText, searchDocuments } from '../web/src/lib/search-engine.js';

const DOCS = [
  {
    id: 'fieldguide-open-cartography',
    name: 'Field Guide to Open Cartography',
    summary: 'Monograph on projection geometry and relief shading.',
    publisher: 'Helvetia Open Press',
    version: '2.1',
    categories: ['books-documents'],
    tags: ['cartography', 'epub', 'pdf'],
    filenames: ['fieldguide-open-cartography-v2.1.pdf'],
    updatedAt: '2026-12-12T11:15:00Z',
    uploadedAt: '2026-02-11T09:00:00Z',
    totalSize: 250000000,
    hasSplitFiles: false,
  },
  {
    id: 'alpine-workstation-iso',
    name: 'Alpine Workstation LTS (24.12)',
    summary: 'Minimal reproducible Linux workstation image.',
    publisher: 'Alpine Workstation Community',
    version: '24.12.1',
    categories: ['operating-systems'],
    tags: ['linux', 'iso', 'split-archive'],
    filenames: ['alpine-workstation-24.12.1-x86_64.iso'],
    updatedAt: '2026-12-19T17:45:00Z',
    uploadedAt: '2026-06-04T14:00:00Z',
    totalSize: 4209067950,
    hasSplitFiles: true,
  },
];

test('searchDocuments handles case-insensitive, filename, and typo-tolerant queries', () => {
  // Typo: "cartografy" (edit distance 2 from "cartography")
  const typoHits = searchDocuments(DOCS, 'cartografy');
  assert.equal(typoHits.length, 1);
  assert.equal(typoHits[0].doc.id, 'fieldguide-open-cartography');

  // Filename & version match
  const fileHits = searchDocuments(DOCS, 'x86_64.iso');
  assert.equal(fileHits.length, 1);
  assert.equal(fileHits[0].doc.id, 'alpine-workstation-iso');

  // Combined delivery filter
  const splitOnly = searchDocuments(DOCS, '', { delivery: 'split' });
  assert.equal(splitOnly.length, 1);
  assert.equal(splitOnly[0].doc.id, 'alpine-workstation-iso');
});

test('highlightText safely escapes HTML before inserting mark tags', () => {
  const out = highlightText('<script>alert(1)</script> Alpine ISO', 'alpine');
  assert.equal(out.includes('<script>'), false);
  assert.equal(out.includes('&lt;script&gt;'), true);
  assert.equal(out.includes('<mark class="search-hit">Alpine</mark>'), true);
});
