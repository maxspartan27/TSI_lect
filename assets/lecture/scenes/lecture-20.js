/* Лекція 20 · ГОСТ 28147-89 на зображенні: проста заміна, гамування, гамування зі зворотним зв'язком, повтор синхропосилки */
(function () {
  var C = window.TZC;
  var RK = C.magmaKeys(C.fromHex("8899aabbccddeeff0011223344556677fedcba98765432100123456789abcdef"));
  var IV = C.fromHex("1234567890abcdef");
  var W = 64, H = 64;
  var C1 = 0x01010104, C2 = 0x01010101;

  function draw(kind) {
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var x = cv.getContext("2d");
    x.fillStyle = "#e8edf6"; x.fillRect(0, 0, W, H);
    if (kind === 1) {
      x.fillStyle = "#1e3a8a";
      x.beginPath(); x.moveTo(32, 4); x.lineTo(56, 13); x.lineTo(56, 30); x.quadraticCurveTo(56, 50, 32, 60); x.quadraticCurveTo(8, 50, 8, 30); x.lineTo(8, 13); x.closePath(); x.fill();
      x.fillStyle = "#facc15"; x.fillRect(16, 26, 32, 10);
      x.fillStyle = "#e8edf6"; x.font = "bold 13px sans-serif"; x.textAlign = "center"; x.fillText("ТЗІ", 32, 22);
    } else {
      x.fillStyle = "#991b1b"; x.beginPath(); x.arc(32, 32, 24, 0, 6.283); x.fill();
      x.fillStyle = "#e8edf6"; x.font = "bold 14px sans-serif"; x.textAlign = "center"; x.fillText("КЛЮЧ", 32, 37);
    }
    var d = x.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H);
    for (var i = 0; i < W * H; i++) { var g = (d[4 * i] * 0.3 + d[4 * i + 1] * 0.59 + d[4 * i + 2] * 0.11); out[i] = Math.round(g / 32) * 32 & 255; }
    return out;
  }
  function enc(b) { return C.magmaEncryptBytes(RK, b); }
  function xor(a, b) { var o = new Uint8Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] ^ b[i]; return o; }
  function ecb(p) { var o = new Uint8Array(p.length); for (var i = 0; i < p.length; i += 8) o.set(enc(p.subarray(i, i + 8)), i); return o; }
  function gamma(p) {
    var y = enc(IV), dv = new DataView(y.buffer);
    var n3 = dv.getUint32(0), n4 = dv.getUint32(4), o = new Uint8Array(p.length), blk = new Uint8Array(8), bv = new DataView(blk.buffer);
    for (var i = 0; i < p.length; i += 8) {
      n3 = (n3 + C2) >>> 0;
      n4 = ((n4 + C1 - 1) % 0xffffffff) + 1;
      bv.setUint32(0, n3); bv.setUint32(4, n4);
      o.set(xor(p.subarray(i, i + 8), enc(blk)), i);
    }
    return o;
  }
  function cfb(p) { var o = new Uint8Array(p.length), prev = IV; for (var i = 0; i < p.length; i += 8) { var c = xor(p.subarray(i, i + 8), enc(prev)); o.set(c, i); prev = c; } return o; }
  var P1 = draw(1), P2 = draw(2);
  var R = { plain: P1, ecb: ecb(P1), ctr: gamma(P1), cfb: cfb(P1) };
  R.reuse = xor(R.ctr, gamma(P2));
  var uniq = {}; for (var i = 0; i < R.ecb.length; i += 8) uniq[C.toHex(R.ecb.subarray(i, i + 8))] = 1;
  var UNIQ = Object.keys(uniq).length, BLOCKS = W * H / 8;

  function color(b, mode) {
    if (mode === "plain" || mode === "reuse") { var v = mode === "reuse" ? 255 - b : b; return [v, v, v]; }
    var h = (b * 137) % 360 / 60, cc = 0.75, xx = cc * (1 - Math.abs(h % 2 - 1)), r = 0, g = 0, bl = 0;
    if (h < 1) { r = cc; g = xx; } else if (h < 2) { r = xx; g = cc; } else if (h < 3) { g = cc; bl = xx; } else if (h < 4) { g = xx; bl = cc; } else if (h < 5) { r = xx; bl = cc; } else { r = cc; bl = xx; }
    var m = 0.15; return [(r + m) * 255, (g + m) * 255, (bl + m) * 255];
  }
  function paint(cv, bytes, mode, rows) {
    var x = cv.getContext("2d"), img = x.getImageData(0, 0, W, H);
    for (var y = 0; y < rows; y++) for (var i = 0; i < W; i++) {
      var k = y * W + i, c = color(bytes[k], mode);
      img.data[4 * k] = c[0]; img.data[4 * k + 1] = c[1]; img.data[4 * k + 2] = c[2]; img.data[4 * k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }
  function scan(S, cv, bytes, mode) {
    if (S.instant) { paint(cv, bytes, mode, H); return Promise.resolve(); }
    var t0 = performance.now(), dur = S.ms(1500);
    return new Promise(function (res, rej) {
      (function f(now) {
        if (S.tok.dead) return rej({ cancelled: true });
        var p = Math.min(1, (now - t0) / dur);
        paint(cv, bytes, mode, Math.ceil(p * H));
        if (p < 1) requestAnimationFrame(f); else res();
      })(t0);
    });
  }
  function panel(S, id, title) {
    return '<div class="tzs-col" style="gap:6px;opacity:0" id="' + id + 'W"><span class="tzs-lbl" style="text-align:center;max-width:170px">' + title + '</span><canvas id="' + id + '" width="64" height="64" style="width:150px;height:150px;image-rendering:pixelated;border-radius:12px;border:1.5px solid var(--tz-line2);background:var(--tz-bg2)"></canvas></div>';
  }

  TZS.define(20, {
    height: "430px", heightMobile: "760px",
    intro: { t: "Картинка 64×64 — це 512 блоків по 8 байтів", d: "Шифруємо однаковим ключем у трьох режимах ГОСТ 28147-89. Зашифровані байти показано кольорами: однакові байти — однаковий колір." },
    note: "Шифрування справжнім алгоритмом «Магма». Гама формується з синхропосилки за схемою ГОСТ 28147-89 (накопичувачі N3/N4, константи C1 = 01010104h, C2 = 01010101h).",
    setup: function (S) {
      S.add('<div class="tzs-row" style="gap:18px;align-items:flex-start">' + panel(S, "cP", "Відкрите зображення") + panel(S, "cE", "Проста заміна (ECB)") + panel(S, "cG", "Гамування (CTR)") + panel(S, "cF", "Гамування зі зворотним зв'язком (CFB)") + panel(S, "cR", "C₁ ⊕ C₂ при повторі синхропосилки") + "</div>");
      S.add('<div class="tzs-row" id="facts" style="gap:8px;margin-top:14px"></div>');
      return {};
    },
    steps: [
      { t: "Відкрите зображення", d: "Логотип 64 × 64 пікселі, 8 рівнів сірого. Великі однотонні ділянки означають багато <b>однакових</b> 8-байтних блоків.",
        run: function (S) { return S.show("#cPW").then(function () { return scan(S, S.$("#cP"), R.plain, "plain"); }); } },
      { t: "Режим простої заміни", d: "Кожен блок шифрується незалежно тим самим ключем. Однакові блоки відкритого тексту дають <b>однакові</b> шифроблоки — і контур логотипа проступає крізь шифр.",
        run: function (S) { return S.show("#cEW").then(function () { return scan(S, S.$("#cE"), R.ecb, "ecb"); }); } },
      { t: "Скільки різних шифроблоків?", d: "З " + BLOCKS + " блоків лише <b>" + UNIQ + "</b> різних. Аналітик, не знаючи ключа, бачить, де повторюються дані. Тому простою заміною шифрують лише ключі та короткі випадкові дані.",
        run: function (S) { var f = S.add('<span class="tzs-chip bad">ECB: ' + UNIQ + " унікальних блоків із " + BLOCKS + "</span>", S.$("#facts")); return S.pop(f).then(function () { return S.pulse(S.$("#cE"), "bad"); }); } },
      { t: "Режим гамування", d: "Шифр генерує гаму з синхропосилки та лічильника, і вона XOR-иться з даними. Кожен блок гами унікальний, тож однакові блоки відкритого тексту стають різними — <b>білий шум</b>.",
        run: function (S) { return S.show("#cGW").then(function () { return scan(S, S.$("#cG"), R.ctr, "ctr"); }); } },
      { t: "Гамування зі зворотним зв'язком", d: "Наступний блок гами отримують шифруванням <b>попереднього шифроблока</b>. Результат так само схожий на шум, а помилка в одному шифроблоці зачіпає ще й наступний.",
        run: function (S) { return S.show("#cFW").then(function () { return scan(S, S.$("#cF"), R.cfb, "cfb"); }); } },
      { t: "Повтор синхропосилки — катастрофа", d: "Якщо дві картинки зашифровано гамуванням з <b>тією самою</b> синхропосилкою, гама однакова. Тоді C₁ ⊕ C₂ = P₁ ⊕ P₂ — гама зникає, і обидва зображення проступають без ключа. Синхропосилку ніколи не можна повторювати.",
        run: function (S) {
          return S.show("#cRW").then(function () { return scan(S, S.$("#cR"), R.reuse, "reuse"); }).then(function () {
            var f = S.add('<span class="tzs-chip bad">C₁ ⊕ C₂ = P₁ ⊕ P₂ — гама скоротилася</span>', S.$("#facts"));
            return S.pop(f);
          });
        } }
    ]
  });
})();
