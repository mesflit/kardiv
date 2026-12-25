import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  buildPhysicalAssetName,
  inspectArchiveEntries,
  isPrivateOrReservedIp,
  isSafeFilename,
  redactSecrets,
  validateDownloadUrl,
  validateManifest,
} from '../packages/shared/index.js';

const VALID_SHA = 'a'.repeat(64);

function makeValidManifest() {
  return {
    schemaVersion: 1,
    fileId: 'sample-iso',
    contentId: 'alpine-workstation-iso',
    filename: 'sample.iso',
    originalSize: 3000,
    sha256: VALID_SHA,
    chunkCount: 2,
    chunks: [
      {
        index: 0,
        filename: 'sample-iso__sample.iso.part000',
        size: 2000,
        sha256: 'b'.repeat(64),
        url: 'https://github.com/kardiv-archive/kardiv/releases/download/item%2Ftest%2Fv1/sample-iso__sample.iso.part000',
      },
      {
        index: 1,
        filename: 'sample-iso__sample.iso.part001',
        size: 1000,
        sha256: 'c'.repeat(64),
        url: 'https://github.com/kardiv-archive/kardiv/releases/download/item%2Ftest%2Fv1/sample-iso__sample.iso.part001',
      },
    ],
  };
}

test('validateManifest accepts a well-formed v1 manifest', () => {
  const res = validateManifest(makeValidManifest(), DEFAULT_CONFIG);
  assert.equal(res.valid, true, res.errors.join('; '));
});

test('validateManifest rejects mismatched total size, out-of-order chunks, and untrusted hosts', () => {
  const badSize = makeValidManifest();
  badSize.originalSize = 2999;
  assert.equal(validateManifest(badSize, DEFAULT_CONFIG).valid, false);

  const badOrder = makeValidManifest();
  badOrder.chunks[0].index = 1;
  badOrder.chunks[1].index = 0;
  assert.equal(validateManifest(badOrder, DEFAULT_CONFIG).valid, false);

  const badHost = makeValidManifest();
  badHost.chunks[0].url = 'https://evil.example.net/payload.part000';
  assert.equal(validateManifest(badHost, DEFAULT_CONFIG).valid, false);

  const oversizedChunk = makeValidManifest();
  oversizedChunk.chunks[0].size = DEFAULT_CONFIG.limits.githubMaxAssetBytes;
  oversizedChunk.originalSize = oversizedChunk.chunks[0].size + oversizedChunk.chunks[1].size;
  assert.equal(validateManifest(oversizedChunk, DEFAULT_CONFIG).valid, false);
});

test('isSafeFilename blocks path traversal, control chars, and reserved device names', () => {
  assert.equal(isSafeFilename('alpine-24.12.iso'), true);
  assert.equal(isSafeFilename('../etc/passwd'), false);
  assert.equal(isSafeFilename('foo/bar.zip'), false);
  assert.equal(isSafeFilename('foo\\bar.zip'), false);
  assert.equal(isSafeFilename('CON.txt'), false);
  assert.equal(isSafeFilename('bad\u0000name.bin'), false);
});

test('validateDownloadUrl enforces HTTPS and allowlisted hosts', () => {
  assert.equal(
    validateDownloadUrl('https://objects.githubusercontent.com/asset.bin', {
      allowedHosts: DEFAULT_CONFIG.security.allowedDownloadHosts,
    }).valid,
    true
  );
  assert.equal(
    validateDownloadUrl('http://github.com/asset.bin', {
      allowedHosts: DEFAULT_CONFIG.security.allowedDownloadHosts,
    }).valid,
    false
  );
  assert.equal(
    validateDownloadUrl('javascript:alert(1)', {
      allowedHosts: DEFAULT_CONFIG.security.allowedDownloadHosts,
    }).valid,
    false
  );
});

test('isPrivateOrReservedIp blocks loopback, RFC1918, cloud metadata, and IPv6 ULA/loopback', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.4.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('140.82.121.4'), false); // github.com public IP
});

test('inspectArchiveEntries catches Zip Slip and decompression bombs', () => {
  const slip = inspectArchiveEntries([
    { name: '../../.bashrc', compressedSize: 100, uncompressedSize: 200 },
  ]);
  assert.equal(slip.safe, false);

  const bomb = inspectArchiveEntries([
    { name: 'zeros.bin', compressedSize: 1024, uncompressedSize: 500 * 1024 * 1024 },
  ]);
  assert.equal(bomb.safe, false);

  const clean = inspectArchiveEntries([
    { name: 'docs/manual.pdf', compressedSize: 500000, uncompressedSize: 600000 },
  ]);
  assert.equal(clean.safe, true);
});

test('redactSecrets strips GitHub PATs and Bearer headers', () => {
  const leaked = 'Authorization: Bearer ghp_1234567890abcdef1234567890abcdef failed';
  const redacted = redactSecrets(leaked);
  assert.equal(redacted.includes('ghp_'), false);
  assert.equal(redacted.includes('[REDACTED'), true);
});

test('buildPhysicalAssetName produces ASCII-safe GitHub asset names for Unicode filenames', () => {
  assert.equal(isSafeFilename('应用宝.apk'), true);
  assert.equal(buildPhysicalAssetName('yingyongbao-apk', '应用宝.apk'), 'yingyongbao-apk__asset.apk');
  assert.equal(buildPhysicalAssetName('atlas-apk', 'Linotype Atlas.apk'), 'atlas-apk__Linotype-Atlas.apk');
});

