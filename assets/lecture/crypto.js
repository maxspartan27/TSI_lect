/* ============================================================
   TZC — навчальна криптобібліотека для анімованих розборів
   SHA-256 (FIPS 180-4), AES-128 (FIPS 197), «Магма» ГОСТ 28147-89
   (RFC 8891), RC4, DES (FIPS 46-3), модульна арифметика BigInt.
   Перевіряється офіційними тест-векторами (TZC.selfTest()).
   Увага: код навчальний, не для захисту реальних даних.
   ============================================================ */
(function (G) {
  "use strict";
  if (G.TZC) return;
  function hex2(b) { return (b & 255).toString(16).padStart(2, "0"); }
  function toHex(bytes) { return Array.prototype.map.call(bytes, hex2).join(""); }
  function fromHex(s) {
    s = (s || "").replace(/[^0-9a-f]/gi, "");
    if (s.length % 2) s += "0";
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function bits(byte) { var r = []; for (var i = 7; i >= 0; i--) r.push((byte >> i) & 1); return r; }
  function popcount(x) { x = x - ((x >> 1) & 0x55555555); x = (x & 0x33333333) + ((x >> 2) & 0x33333333); return (((x + (x >> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }

  /* ---------- SHA-256 (FIPS 180-4) ---------- */
  var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(msg, trace) {
    if (typeof msg === "string") msg = utf8(msg);
    var l = msg.length, bl = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(bl);
    m.set(msg); m[l] = 0x80;
    var bitsLen = l * 8;
    m[bl - 4] = (bitsLen >>> 24) & 255; m[bl - 3] = (bitsLen >>> 16) & 255; m[bl - 2] = (bitsLen >>> 8) & 255; m[bl - 1] = bitsLen & 255;
    m[bl - 5] = Math.floor(l / 0x20000000) & 255;
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Uint32Array(64);
    for (var o = 0; o < bl; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) | (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var a0 = w[i - 15], a1 = w[i - 2];
        var s0 = ((a0 >>> 7) | (a0 << 25)) ^ ((a0 >>> 18) | (a0 << 14)) ^ (a0 >>> 3);
        var s1 = ((a1 >>> 17) | (a1 << 15)) ^ ((a1 >>> 19) | (a1 << 13)) ^ (a1 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + hh) | 0;
      if (trace) trace.push(H.map(function (x) { return (x >>> 0).toString(16).padStart(8, "0"); }).join(""));
    }
    if (trace) trace.padded = m;
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) { out[i * 4] = H[i] >>> 24; out[i * 4 + 1] = H[i] >>> 16; out[i * 4 + 2] = H[i] >>> 8; out[i * 4 + 3] = H[i]; }
    return out;
  }

  /* ---------- AES-128 (FIPS 197) з трасуванням ---------- */
  var SBOX = new Uint8Array(256), INV = new Uint8Array(256);
  (function () {
    var p = 1, q = 1;
    do {
      p = p ^ ((p << 1) & 255) ^ (p & 0x80 ? 0x1b : 0);
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 0x09;
      var x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
      SBOX[p] = (x ^ 0x63) & 255;
    } while (p !== 1);
    SBOX[0] = 0x63;
    for (var i = 0; i < 256; i++) INV[SBOX[i]] = i;
  })();
  function xt(a) { return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255; }
  function gmul(a, b) { var r = 0; while (b) { if (b & 1) r ^= a; a = xt(a); b >>= 1; } return r; }
  function aesExpand(key) {
    var w = new Uint8Array(176), rcon = 1;
    w.set(key);
    for (var i = 16; i < 176; i += 4) {
      var t = [w[i - 4], w[i - 3], w[i - 2], w[i - 1]];
      if (i % 16 === 0) {
        t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
        rcon = xt(rcon);
      }
      for (var j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
    }
    var rk = [];
    for (i = 0; i < 11; i++) rk.push(w.slice(i * 16, i * 16 + 16));
    return rk;
  }
  /* state[] — 16 байтів у порядку стовпців (як у FIPS 197): s[r + 4c] */
  function subBytes(s) { return s.map(function (b) { return SBOX[b]; }); }
  function shiftRows(s) { var o = new Uint8Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[r + 4 * c] = s[r + 4 * ((c + r) % 4)]; return o; }
  function mixColumns(s) {
    var o = new Uint8Array(16);
    for (var c = 0; c < 4; c++) {
      var a = s.slice(4 * c, 4 * c + 4);
      o[4 * c] = gmul(a[0], 2) ^ gmul(a[1], 3) ^ a[2] ^ a[3];
      o[4 * c + 1] = a[0] ^ gmul(a[1], 2) ^ gmul(a[2], 3) ^ a[3];
      o[4 * c + 2] = a[0] ^ a[1] ^ gmul(a[2], 2) ^ gmul(a[3], 3);
      o[4 * c + 3] = gmul(a[0], 3) ^ a[1] ^ a[2] ^ gmul(a[3], 2);
    }
    return o;
  }
  function addKey(s, k) { return s.map(function (b, i) { return b ^ k[i]; }); }
  function aesTrace(pt, key) {
    var rk = aesExpand(key), s = Uint8Array.from(pt), steps = [];
    steps.push({ round: 0, op: "input", state: s, key: rk[0] });
    s = addKey(s, rk[0]); steps.push({ round: 0, op: "addKey", state: s, key: rk[0] });
    for (var r = 1; r <= 10; r++) {
      s = subBytes(s); steps.push({ round: r, op: "sub", state: s, key: rk[r] });
      s = shiftRows(s); steps.push({ round: r, op: "shift", state: s, key: rk[r] });
      if (r < 10) { s = mixColumns(s); steps.push({ round: r, op: "mix", state: s, key: rk[r] }); }
      s = addKey(s, rk[r]); steps.push({ round: r, op: "addKey", state: s, key: rk[r] });
    }
    return { steps: steps, out: s, roundKeys: rk };
  }
  function aesEncrypt(pt, key) { return aesTrace(pt, key).out; }

  /* ---------- «Магма» — ГОСТ 28147-89 / ГОСТ Р 34.12-2015 (RFC 8891) ---------- */
  var PI = [
    [12, 4, 6, 2, 10, 5, 11, 9, 14, 8, 13, 7, 0, 3, 15, 1],
    [6, 8, 2, 3, 9, 10, 5, 12, 1, 14, 4, 7, 11, 13, 0, 15],
    [11, 3, 5, 8, 2, 15, 10, 13, 14, 1, 7, 4, 12, 9, 6, 0],
    [12, 8, 2, 1, 13, 4, 15, 6, 7, 0, 10, 5, 3, 14, 9, 11],
    [7, 15, 5, 10, 8, 1, 6, 13, 0, 9, 3, 14, 11, 4, 2, 12],
    [5, 13, 15, 6, 9, 2, 12, 10, 11, 7, 8, 1, 4, 3, 14, 0],
    [8, 14, 2, 5, 6, 9, 1, 12, 15, 4, 11, 0, 13, 10, 3, 7],
    [1, 7, 14, 13, 0, 5, 8, 3, 4, 15, 10, 6, 9, 12, 11, 2]
  ];
  function magmaT(a) { var r = 0; for (var i = 0; i < 8; i++) r |= PI[i][(a >>> (4 * i)) & 15] << (4 * i); return r >>> 0; }
  function magmaG(k, a) { var x = magmaT((a + k) >>> 0); return ((x << 11) | (x >>> 21)) >>> 0; }
  function magmaKeys(key) {
    var k = [];
    for (var i = 0; i < 8; i++) k.push(((key[4 * i] << 24) | (key[4 * i + 1] << 16) | (key[4 * i + 2] << 8) | key[4 * i + 3]) >>> 0);
    var rk = [];
    for (i = 0; i < 24; i++) rk.push(k[i % 8]);
    for (i = 7; i >= 0; i--) rk.push(k[i]);
    return rk;
  }
  /* Блок 64 біти як [a1 (старші 32), a0 (молодші 32)] */
  function magmaBlock(rk, a1, a0) {
    for (var i = 0; i < 31; i++) { var t = a0; a0 = (magmaG(rk[i], a0) ^ a1) >>> 0; a1 = t; }
    a1 = (magmaG(rk[31], a0) ^ a1) >>> 0;
    return [a1, a0];
  }
  function magmaEncryptBytes(rk, b) {
    var a1 = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0, a0 = ((b[4] << 24) | (b[5] << 16) | (b[6] << 8) | b[7]) >>> 0;
    var r = magmaBlock(rk, a1, a0), o = new Uint8Array(8);
    for (var i = 0; i < 4; i++) { o[i] = r[0] >>> (24 - 8 * i); o[4 + i] = r[1] >>> (24 - 8 * i); }
    return o;
  }

  /* ---------- RC4 ---------- */
  function rc4(key, n) {
    var S = new Uint8Array(256), i, j = 0, t;
    for (i = 0; i < 256; i++) S[i] = i;
    for (i = 0; i < 256; i++) { j = (j + S[i] + key[i % key.length]) & 255; t = S[i]; S[i] = S[j]; S[j] = t; }
    var out = new Uint8Array(n); i = 0; j = 0;
    for (var k = 0; k < n; k++) { i = (i + 1) & 255; j = (j + S[i]) & 255; t = S[i]; S[i] = S[j]; S[j] = t; out[k] = S[(S[i] + S[j]) & 255]; }
    return out;
  }

  /* ---------- Модульна арифметика (BigInt) ---------- */
  function big(x) { return typeof x === "bigint" ? x : BigInt(x); }
  function modPow(b, e, m) { b = big(b); e = big(e); m = big(m); var r = 1n; b %= m; if (b < 0n) b += m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
  function gcd(a, b) { a = big(a); b = big(b); while (b) { var t = a % b; a = b; b = t; } return a < 0n ? -a : a; }
  function egcdTrace(a, m) {
    /* Розширений Евклід із таблицею кроків (для показу) */
    a = big(a); m = big(m);
    var rows = [], r0 = m, r1 = a, t0 = 0n, t1 = 1n;
    while (r1 !== 0n) {
      var q = r0 / r1;
      rows.push({ q: q, r0: r0, r1: r1, t0: t0, t1: t1 });
      var r2 = r0 - q * r1, t2 = t0 - q * t1;
      r0 = r1; r1 = r2; t0 = t1; t1 = t2;
    }
    var inv = r0 === 1n ? ((t0 % m) + m) % m : null;
    return { rows: rows, gcd: r0, inv: inv };
  }
  function modInv(a, m) { return egcdTrace(a, m).inv; }
  function isPrime(n) {
    n = big(n);
    if (n < 2n) return false;
    var small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
    for (var i = 0; i < small.length; i++) { if (n % small[i] === 0n) return n === small[i]; }
    var d = n - 1n, s = 0;
    while (d % 2n === 0n) { d /= 2n; s++; }
    for (i = 0; i < small.length; i++) {
      var x = modPow(small[i], d, n);
      if (x === 1n || x === n - 1n) continue;
      var ok = false;
      for (var r = 1; r < s; r++) { x = x * x % n; if (x === n - 1n) { ok = true; break; } }
      if (!ok) return false;
    }
    return true;
  }
  function bytesToBig(b) { var r = 0n; for (var i = 0; i < b.length; i++) r = (r << 8n) | BigInt(b[i]); return r; }


  /* ---------- DES (FIPS 46-3) з трасуванням раундів ---------- */
  var DES_IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
  var DES_FP = [40,8,48,16,56,24,64,32,39,7,47,15,55,23,63,31,38,6,46,14,54,22,62,30,37,5,45,13,53,21,61,29,36,4,44,12,52,20,60,28,35,3,43,11,51,19,59,27,34,2,42,10,50,18,58,26,33,1,41,9,49,17,57,25];
  var DES_E = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
  var DES_P = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
  var DES_PC1 = [57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
  var DES_PC2 = [14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
  var DES_SH = [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
  var DES_S = [
    [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
    [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
    [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
    [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
    [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
    [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
    [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
    [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11]
  ];
  function bitsOf(bytes) { var r = []; for (var i = 0; i < bytes.length; i++) for (var j = 7; j >= 0; j--) r.push((bytes[i] >> j) & 1); return r; }
  function perm(src, table) { return table.map(function (p) { return src[p - 1]; }); }
  function bitsHex(b) { var s = ""; for (var i = 0; i < b.length; i += 4) s += ((b[i] << 3) | (b[i + 1] << 2) | (b[i + 2] << 1) | b[i + 3]).toString(16); return s; }
  function bitsBytes(b) { var o = new Uint8Array(b.length / 8); for (var i = 0; i < b.length; i++) o[i >> 3] |= b[i] << (7 - (i & 7)); return o; }
  function rotl(a, n) { return a.slice(n).concat(a.slice(0, n)); }
  function desKeys(key) {
    var k = perm(bitsOf(key), DES_PC1), C = k.slice(0, 28), D = k.slice(28), out = [];
    for (var r = 0; r < 16; r++) { C = rotl(C, DES_SH[r]); D = rotl(D, DES_SH[r]); out.push(perm(C.concat(D), DES_PC2)); }
    return out;
  }
  function desF(R, K) {
    var e = perm(R, DES_E), x = e.map(function (b, i) { return b ^ K[i]; }), s = [];
    for (var i = 0; i < 8; i++) {
      var g = x.slice(6 * i, 6 * i + 6), row = (g[0] << 1) | g[5], col = (g[1] << 3) | (g[2] << 2) | (g[3] << 1) | g[4];
      var v = DES_S[i][row * 16 + col];
      s.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1);
    }
    var p = perm(s, DES_P);
    return { e: e, x: x, s: s, p: p };
  }
  /* decrypt=true — ті самі раунди з ключами у зворотному порядку */
  function desTrace(block, key, decrypt) {
    var ks = desKeys(key); if (decrypt) ks = ks.slice().reverse();
    var ip = perm(bitsOf(block), DES_IP), L = ip.slice(0, 32), R = ip.slice(32), rounds = [];
    for (var r = 0; r < 16; r++) {
      var f = desF(R, ks[r]), nR = L.map(function (b, i) { return b ^ f.p[i]; });
      rounds.push({ r: r + 1, L: L, R: R, K: ks[r], f: f, nL: R, nR: nR });
      L = R; R = nR;
    }
    var out = bitsBytes(perm(R.concat(L), DES_FP));
    return { ip: ip, rounds: rounds, out: out, keys: ks };
  }
  function des(block, key, decrypt) { return desTrace(block, key, decrypt).out; }

  /* ---------- Самоперевірка тест-векторами ---------- */
  function selfTest() {
    var r = {};
    r.sha256 = toHex(sha256("abc")) === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    r.aes = toHex(aesEncrypt(fromHex("00112233445566778899aabbccddeeff"), fromHex("000102030405060708090a0b0c0d0e0f"))) === "69c4e0d86a7b0430d8cdb78070b4c55a";
    r.magma = toHex(magmaEncryptBytes(magmaKeys(fromHex("ffeeddccbbaa99887766554433221100f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff")), fromHex("fedcba9876543210"))) === "4ee901e5c2d8ca3d";
    r.rc4 = toHex(rc4(utf8("Key"), 9).map(function (k, i) { return k ^ utf8("Plaintext")[i]; })) === "bbf316e8d940af0ad3";
    r.des = toHex(des(fromHex("0123456789abcdef"), fromHex("133457799bbcdff1"))) === "85e813540f0ab405";
    r.desDec = toHex(des(fromHex("85e813540f0ab405"), fromHex("133457799bbcdff1"), true)) === "0123456789abcdef";
    r.rsa = modPow(modPow(65, 17, 3233), 2753, 3233) === 65n;
    return r;
  }

  G.TZC = {
    hex2: hex2, toHex: toHex, fromHex: fromHex, utf8: utf8, bits: bits, popcount: popcount,
    sha256: sha256, sha256Trace: function (m) { var t = []; var out = sha256(m, t); return { out: out, states: t, padded: t.padded }; },
    SBOX: SBOX, INV_SBOX: INV, xtime: xt, gmul: gmul,
    aesExpand: aesExpand, subBytes: subBytes, shiftRows: shiftRows, mixColumns: mixColumns, addKey: addKey, aesTrace: aesTrace, aesEncrypt: aesEncrypt,
    MAGMA_PI: PI, magmaT: magmaT, magmaG: magmaG, magmaKeys: magmaKeys, magmaBlock: magmaBlock, magmaEncryptBytes: magmaEncryptBytes,
    rc4: rc4,
    desTrace: desTrace, des: des, desKeys: desKeys, desF: desF, bitsOf: bitsOf, bitsHex: bitsHex, DES_S: DES_S,
    modPow: modPow, gcd: gcd, egcdTrace: egcdTrace, modInv: modInv, isPrime: isPrime, bytesToBig: bytesToBig,
    selfTest: selfTest
  };
})(typeof window !== "undefined" ? window : globalThis);
