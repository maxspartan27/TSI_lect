/* Лекція 21 · RC4: KSA і PRGA на справжньому 256-байтному S-блоці (тест-вектор Key / Plaintext) */
(function () {
  var C = window.TZC;
  var KEY = C.utf8("Key"), PT = C.utf8("Plaintext");
  var KS = C.rc4(KEY, PT.length);
  var CT = C.toHex(KS.map(function (k, i) { return k ^ PT[i]; })).toUpperCase();
  function col(v) { return "hsl(" + Math.round(v / 256 * 330) + ",72%,52%)"; }

  function paint(c) { for (var i = 0; i < 256; i++) { c.cells[i].style.background = col(c.S[i]); c.cells[i].title = "S[" + i + "] = " + c.S[i]; } }
  function swapAnim(S, c, a, b) {
    var t = c.S[a]; c.S[a] = c.S[b]; c.S[b] = t;
    var ea = c.cells[a], eb = c.cells[b];
    if (S.instant || a === b) { ea.style.background = col(c.S[a]); eb.style.background = col(c.S[b]); return Promise.resolve(); }
    var pa = ea.getBoundingClientRect(), pb = eb.getBoundingClientRect(), dx = pb.left - pa.left, dy = pb.top - pa.top;
    S.cls(ea, "hot"); S.cls(eb, "hot");
    return S.all([
      S.anim(ea, [{ transform: "none" }, { transform: "translate(" + dx / 2 + "px," + (dy / 2 - 26) + "px) scale(1.6)" }, { transform: "translate(" + dx + "px," + dy + "px)" }], 700, { noCommit: true }),
      S.anim(eb, [{ transform: "none" }, { transform: "translate(" + -dx / 2 + "px," + (-dy / 2 + 26) + "px) scale(1.6)" }, { transform: "translate(" + -dx + "px," + -dy + "px)" }], 700, { noCommit: true })
    ]).then(function () { ea.style.background = col(c.S[a]); eb.style.background = col(c.S[b]); S.cls(ea, "hot", false); S.cls(eb, "hot", false); });
  }
  function mark(c, i, j) {
    c.cells.forEach(function (e) { e.style.outline = ""; });
    if (i != null) c.cells[i].style.outline = "2px solid var(--tz-text)";
    if (j != null) c.cells[j].style.outline = "2px dashed var(--tz-warn)";
  }

  TZS.define(21, {
    height: "480px", heightMobile: "760px",
    intro: { t: "S-блок із 256 байтів — увесь стан RC4", d: "Кожна комірка — один байт S[i], колір відповідає його значенню. На старті S[i] = i, тож бачимо плавну веселку. Ключ — рядок «Key»." },
    note: "Перевірка: RC4(«Key») ⊕ «Plaintext» = BBF316E8D940AF0AD3 (класичний тест-вектор). RC4 заборонено в TLS (RFC 7465, 2015).",
    setup: function (S) {
      var w = S.add('<div class="tzs-spread" style="align-items:flex-start;gap:18px;justify-content:center"></div>');
      var g = S.add('<div class="tzs-grid" id="sg" style="grid-template-columns:repeat(16,20px);gap:3px"></div>', w);
      var cells = []; for (var i = 0; i < 256; i++) cells.push(S.add('<span style="width:20px;height:20px;border-radius:4px;display:block"></span>', g));
      var side = S.add('<div class="tzs-col" style="align-items:stretch;min-width:240px;gap:8px"><div class="tzs-node"><small>фаза</small><b id="ph">Ініціалізація</b></div><div class="tzs-node"><small>лічильники</small><span class="v" id="ij">i = 0, j = 0</span></div><div class="tzs-node" id="ksB" style="text-align:left"><small>гама (keystream)</small><span class="v" id="ks">—</span></div><div class="tzs-node" id="ctB" style="text-align:left;opacity:.35"><small>шифротекст = гама ⊕ «Plaintext»</small><span class="v" id="ct">—</span></div></div>', w);
      var c = { cells: cells, S: [] };
      for (i = 0; i < 256; i++) c.S.push(i);
      paint(c);
      return c;
    },
    steps: [
      { t: "Ініціалізація: S[i] = i", d: "Масив S заповнюється значеннями 0…255 по порядку. Поки що жодної секретності — веселка йде від червоного до фіолетового.",
        run: function (S, c) { return S.stagger(c.cells.filter(function (_, i) { return i % 17 === 0; }), function (e) { return S.pulse(e); }, 30); } },
      { t: "KSA: перемішування ключем", d: "Для i = 0…255: <b>j = (j + S[i] + K[i mod 3]) mod 256</b>, потім S[i] ↔ S[j]. Ключ «Key» = 4B 65 79 визначає всю послідовність обмінів. Перші обміни — повільно.",
        run: function (S, c) {
          S.text("#ph", "KSA (перемішування)");
          c.j = 0; c.i = 0;
          var chain = Promise.resolve();
          for (var k = 0; k < 6; k++) chain = chain.then(function () {
            var i = c.i; c.j = (c.j + c.S[i] + KEY[i % KEY.length]) & 255;
            S.$("#ij").textContent = "i = " + i + ", j = " + c.j + " (K=" + KEY[i % 3].toString(16).toUpperCase() + ")";
            mark(c, i, c.j);
            return swapAnim(S, c, i, c.j).then(function () { c.i++; return S.wait(150); });
          });
          return chain;
        } },
      { t: "KSA: решта 250 обмінів", d: "Після 256 кроків S — перестановка, повністю залежна від ключа. Веселка розсипалася на «шум» кольорів.",
        run: function (S, c) {
          mark(c);
          if (S.instant) { for (; c.i < 256; c.i++) { c.j = (c.j + c.S[c.i] + KEY[c.i % 3]) & 255; var t = c.S[c.i]; c.S[c.i] = c.S[c.j]; c.S[c.j] = t; } paint(c); return Promise.resolve(); }
          return new Promise(function (res, rej) {
            (function f() {
              if (S.tok.dead) return rej({ cancelled: true });
              for (var n = 0; n < Math.max(2, Math.round(4 * (S.tok.speed || 1))) && c.i < 256; n++, c.i++) {
                c.j = (c.j + c.S[c.i] + KEY[c.i % 3]) & 255;
                var t = c.S[c.i]; c.S[c.i] = c.S[c.j]; c.S[c.j] = t;
                c.cells[c.i].style.background = col(c.S[c.i]); c.cells[c.j].style.background = col(c.S[c.j]);
              }
              S.$("#ij").textContent = "i = " + Math.min(c.i, 255) + ", j = " + c.j;
              if (c.i < 256) requestAnimationFrame(f); else res();
            })();
          });
        } },
      { t: "PRGA: генерація гами", d: "Тепер i = (i+1), j = (j + S[i]), обмін S[i] ↔ S[j], і вихідний байт — <b>S[(S[i] + S[j]) mod 256]</b>. Стан змінюється на кожному кроці, тож гама не повторюється найближчим часом.",
        run: function (S, c) {
          S.text("#ph", "PRGA (генерація)");
          c.i = 0; c.j = 0; c.out = [];
          var chain = Promise.resolve();
          for (var k = 0; k < PT.length; k++) chain = chain.then(function () {
            c.i = (c.i + 1) & 255; c.j = (c.j + c.S[c.i]) & 255;
            mark(c, c.i, c.j);
            return swapAnim(S, c, c.i, c.j).then(function () {
              var idx = (c.S[c.i] + c.S[c.j]) & 255, b = c.S[idx];
              c.out.push(b);
              S.$("#ij").textContent = "i = " + c.i + ", j = " + c.j + " → S[" + idx + "]";
              c.cells[idx].style.outline = "3px solid var(--tz-ok)";
              S.$("#ks").textContent = c.out.map(function (x) { return x.toString(16).toUpperCase().padStart(2, "0"); }).join(" ");
              return S.wait(S.instant ? 0 : 160);
            });
          });
          return chain.then(function () { mark(c); });
        } },
      { t: "Шифрування — XOR з гамою", d: "Гама ⊕ «Plaintext» = <b>" + CT + "</b> — точно як у тест-векторі. Розшифрування — та сама операція з тією самою гамою.",
        run: function (S) {
          var b = S.$("#ctB");
          S.anim(b, [{ opacity: .35 }, { opacity: 1 }], 300);
          return S.type("#ct", CT, 24).then(function () { var ok = CT === "BBF316E8D940AF0AD3"; S.cls(b, ok ? "ok" : "bad"); S.add('<span class="tzs-badge">' + (ok ? "✓" : "✗") + "</span>", b); return S.pulse(b, "ok"); });
        } },
      { t: "Чому RC4 більше не використовують", d: "Перші байти гами статистично зміщені (наприклад, другий байт помітно частіше дорівнює 0). На цих зміщеннях побудовано практичні атаки на WEP і TLS, тож у 2015 році RC4 у TLS заборонили (RFC 7465).",
        run: function (S) { S.cls(S.$("#ksB"), "bad"); return S.shake(S.$("#ksB")); } }
    ]
  });
})();
