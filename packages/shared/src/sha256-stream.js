/**
 * Pure-JavaScript incremental FIPS 180-4 SHA-256 implementation.
 *
 * Why this exists alongside Web Crypto:
 * `crypto.subtle.digest()` requires the entire payload in memory at once.
 * When reconstructing multi-gigabyte split files directly to disk via the
 * File System Access API, we hash every chunk sequentially with O(1) memory
 * so we never hold a multi-gigabyte buffer in RAM and never skip full-file
 * integrity verification.
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function createSha256Stream() {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const block = new Uint8Array(64);
  const w = new Uint32Array(64);
  let blockOffset = 0;
  let totalBytes = 0;
  let finalized = false;

  function compress(buf, offset) {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] =
        ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  function update(input) {
    if (finalized) {
      throw new Error('Cannot update a finalized SHA-256 stream.');
    }
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    let pos = 0;
    totalBytes += bytes.length;

    if (blockOffset > 0) {
      const needed = 64 - blockOffset;
      const toCopy = Math.min(needed, bytes.length);
      block.set(bytes.subarray(0, toCopy), blockOffset);
      blockOffset += toCopy;
      pos += toCopy;
      if (blockOffset === 64) {
        compress(block, 0);
        blockOffset = 0;
      }
    }

    while (pos + 64 <= bytes.length) {
      compress(bytes, pos);
      pos += 64;
    }

    if (pos < bytes.length) {
      block.set(bytes.subarray(pos), 0);
      blockOffset = bytes.length - pos;
    }
    return api;
  }

  function digestHex() {
    if (finalized) {
      throw new Error('SHA-256 stream already finalized.');
    }
    finalized = true;

    const bitLenHigh = Math.floor((totalBytes * 8) / 0x100000000) >>> 0;
    const bitLenLow = (totalBytes * 8) >>> 0;

    block[blockOffset++] = 0x80;
    if (blockOffset > 56) {
      block.fill(0, blockOffset, 64);
      compress(block, 0);
      blockOffset = 0;
    }
    block.fill(0, blockOffset, 56);

    block[56] = (bitLenHigh >>> 24) & 0xff;
    block[57] = (bitLenHigh >>> 16) & 0xff;
    block[58] = (bitLenHigh >>> 8) & 0xff;
    block[59] = bitLenHigh & 0xff;
    block[60] = (bitLenLow >>> 24) & 0xff;
    block[61] = (bitLenLow >>> 16) & 0xff;
    block[62] = (bitLenLow >>> 8) & 0xff;
    block[63] = bitLenLow & 0xff;

    compress(block, 0);

    const words = [h0, h1, h2, h3, h4, h5, h6, h7];
    return words.map((n) => n.toString(16).padStart(8, '0')).join('');
  }

  const api = { update, digestHex };
  return api;
}

export function sha256Hex(bytes) {
  return createSha256Stream().update(bytes).digestHex();
}
