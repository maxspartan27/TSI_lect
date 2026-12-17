/* Лекція 8 · Атака «зустріч посередині» на подвійне шифрування (навчальний 16-бітний шифр, 8-бітні ключі) */
(function () {
  /* Навчальний оборотний шифр: XOR ключа, додавання, S-блок PRESENT по ніблах, циклічний зсув; два раунди */
  var SB = [0xC, 5, 6, 0xB, 9, 0, 0xA, 0xD, 3, 0xE, 0xF, 8, 4, 7, 1, 2], SBI = [];
  SB.forEach(function (v, i) { SBI[v] = i; });
  function sub(x, t) { return t[x & 15] | (t[(x >> 4) & 15] << 4) | (t[(x >> 8) & 15] << 8) | (t[(x >> 12) & 15] << 12); }
  function rotl(x, r) { return ((x << r) | (x >>> (16 - r))) & 0xffff; }
  function rotr(x, r) { return ((x >>> r) | (x << (16 - r))) & 0xffff; }
  function E(k, x) {
    for (var r = 0; r < 2; r++) {
      x ^= (k << 8) | (k ^ (0x5A + r));
      x = (x + ((k * 0x9E37 + r * 0x3C1) & 0xffff)) & 0xffff;
      x = rotl(sub(x, SB), 5);
    }
    return x;
  }
  function D(k, x) {
    for (var r = 1; r >= 0; r--) {
      x = sub(rotr(x, 5), SBI);
      x = (x - ((k * 0x9E37 + r * 0x3C1) & 0xffff) + 0x10000) & 0xffff;
      x ^= (k << 8) | (k ^ (0x5A + r));
    }
    return x;
  }
  var K1 = 0x3B, K2 = 0xC6, P1 = 0xCAFE, P2 = 0xBEEF;
  var C1 = E(K2, E(K1, P1)), C2 = E(K2, E(K1, P2));
  var FWD = {}; for (var k = 0; k < 256; k++) { var m = E(k, P1); (FWD[m] = FWD[m] || []).push(k); }
  var HITS = []; for (k = 0; k < 256; k++) { var mm = D(k, C1); if (FWD[mm]) FWD[mm].forEach(function (a) { HITS.push({ k1: a, k2: k }); }); }
  var GOOD = HITS.filter(function (h) { return E(h.k2, E(h.k1, P2)) === C2; });
  var h4 = function (v) { return v.toString(16).toUpperCase().padStart(4, "0"); }, h2 = function (v) { return v.toString(16).toUpperCase().padStart(2, "0"); };

  function grid(S, parent, title, id) {
    var w = S.add('<div class="tzs-col" style="gap:6px"><span class="tzs-lbl">' + title + '</span><div class="tzs-grid" id="' + id + '" style="grid-template-columns:repeat(16,12px);gap:2px"></div><span class="tzs-val" id="' + id + 'n">0 / 256</span></div>', parent);
    var g = w.querySelector(".tzs-grid"), cells = [];
    for (var i = 0; i < 256; i++) cells.push(S.add('<span class="tzs-cell" style="--cw:12px;--ch:12px;border-radius:3px;border-width:1px"></span>', g));
    return cells;
  }
  function sweep(S, cells, cnt, fn) {
    if (S.instant) { cells.forEach(function (c, i) { fn(c, i); }); cnt.textContent = "256 / 256"; return Promise.resolve(); }
    var i = 0;
    return new Promise(function (res, rej) {
      (function tick() {
        if (S.tok.dead) return rej({ cancelled: true });
        for (var n = 0; n < Math.max(2, Math.round(6 * (S.tok.speed || 1))) && i < 256; n++, i++) fn(cells[i], i);
        cnt.textContent = i + " / 256";
        if (i < 256) requestAnimationFrame(tick); else res();
      })();
    });
  }

  TZS.define(8, {
    height: "460px", heightMobile: "720px",
    intro: { t: "Два ключі — але не вдвічі сильніше", d: "Шифруємо двічі: C = E<sub>K2</sub>(E<sub>K1</sub>(P)). Здавалося б, ключ подвоївся і перебір має зрости з 2ⁿ до 2²ⁿ. Атака «зустріч посередині» показує, що ні." },
    note: "Навчальний 16-бітний шифр з 8-бітними ключами (оборотний, два раунди: XOR ключа, додавання, S-блок PRESENT, циклічний зсув). Принцип атаки той самий, що й для 2DES.",
    setup: function (S) {
      S.add('<div class="tzs-row" id="pipe" style="gap:10px;margin-bottom:14px">' +
        '<div class="tzs-node"><small>P₁</small><span class="v">' + h4(P1) + '</span></div><div class="tzs-op">→</div>' +
        '<div class="tzs-node" id="e1"><small>E</small><b>K1 = ?</b></div><div class="tzs-op">→</div>' +
        '<div class="tzs-node" id="midN"><small>проміжне X</small><span class="v" id="midV">????</span></div><div class="tzs-op">→</div>' +
        '<div class="tzs-node" id="e2"><small>E</small><b>K2 = ?</b></div><div class="tzs-op">→</div>' +
        '<div class="tzs-node"><small>C₁</small><span class="v">' + h4(C1) + "</span></div></div>");
      var w = S.add('<div class="tzs-row" style="gap:30px;align-items:flex-start"></div>');
      var f = grid(S, w, "Таблиця «вперед»: X = E<sub>k</sub>(P₁)", "fw");
      var b = grid(S, w, "Пошук «назад»: D<sub>k</sub>(C₁) у таблиці", "bw");
      var info = S.add('<div class="tzs-col" style="min-width:200px;align-items:stretch"><div class="tzs-node"><small>Наївний перебір</small><span class="tzs-big" id="naive">2¹⁶ = 65 536</span></div><div class="tzs-node" id="mitmBox"><small>Зустріч посередині</small><span class="tzs-big" id="mitm" style="color:var(--tz-ok)">0</span><small>операцій шифрування</small></div><div class="tzs-col" id="hits" style="align-items:stretch;gap:4px"></div></div>', w);
      return { f: f, b: b, hits: S.$("#hits"), ops: 0 };
    },
    steps: [
      { t: "Відома пара: P₁ → C₁", d: "Атакувальник має відкритий текст і шифротекст. Перебрати всі пари (K1, K2) — це 256 × 256 = <b>65 536</b> подвійних шифрувань. Для 2DES з 56-бітними ключами — 2¹¹².",
        run: function (S) { return S.all([S.pulse(S.$("#e1")), S.pulse(S.$("#e2"))]); } },
      { t: "Крок «вперед»: шифруємо P₁ усіма K1", d: "Для кожного з 256 ключів обчислюємо X = E<sub>k</sub>(P₁) і запам'ятовуємо пару (X, k) у таблиці. Це 256 шифрувань і 256 записів пам'яті.",
        run: function (S, c) {
          S.cls(S.$("#e1"), "hot");
          return sweep(S, c.f, S.$("#fwn"), function (cell, i) { cell.classList.add("on"); cell.title = "k=" + h2(i) + " → X=" + h4(E(i, P1)); }).then(function () {
            return S.count("#mitm", 0, 256, 600);
          });
        } },
      { t: "Крок «назад»: розшифровуємо C₁ усіма K2", d: "Для кожного k обчислюємо D<sub>k</sub>(C₁) і шукаємо результат у таблиці. Збіг означає: існує пара ключів, для якої «середини» зустрілися.",
        run: function (S, c) {
          S.cls(S.$("#e1"), "hot", false); S.cls(S.$("#e2"), "hot");
          var hitK2 = {}; HITS.forEach(function (h) { hitK2[h.k2] = h; });
          return sweep(S, c.b, S.$("#bwn"), function (cell, i) {
            cell.classList.add(hitK2[i] ? "diff" : "on");
            if (hitK2[i]) { c.f[hitK2[i].k1].classList.remove("on"); c.f[hitK2[i].k1].classList.add("diff"); }
          }).then(function () {
            S.count("#mitm", 256, 512, 600);
            var chain = Promise.resolve();
            HITS.forEach(function (h) {
              chain = chain.then(function () {
                var e = S.add('<span class="tzs-chip bad" data-k1="' + h.k1 + '" data-k2="' + h.k2 + '">збіг: K1=' + h2(h.k1) + ", K2=" + h2(h.k2) + "</span>", c.hits);
                return S.pop(e).then(function () { return S.all([S.pulse(c.f[h.k1], "bad"), S.pulse(c.b[h.k2], "bad")]); });
              });
            });
            return chain;
          });
        } },
      { t: "Відсіюємо хибні збіги другою парою", d: "Збігів може бути кілька: 16-бітний блок «вміщує» не всі 2¹⁶ пар ключів однозначно. Перевіряємо кандидатів на другій відомій парі P₂ → C₂ — лишається справжня пара.",
        run: function (S, c) {
          var chips = S.$$("#hits .tzs-chip");
          return S.stagger(chips, function (ch) {
            var ok = GOOD.some(function (g) { return g.k1 === +ch.dataset.k1 && g.k2 === +ch.dataset.k2; });
            ch.className = "tzs-chip " + (ok ? "ok" : "");
            if (!ok) ch.classList.add("tzs-dim");
            ch.textContent = (ok ? "✓ " : "✗ ") + ch.textContent.replace(/^збіг: /, "");
            return ok ? S.pulse(ch, "ok") : S.wait(100);
          }, 250).then(function () {
            var g = GOOD[0];
            S.html(S.$("#e1"), "<small>E</small><b>K1 = " + h2(g.k1) + "</b>"); S.html(S.$("#e2"), "<small>E</small><b>K2 = " + h2(g.k2) + "</b>");
            S.text("#midV", h4(E(g.k1, P1)));
            S.cls(S.$("#e1"), "ok"); S.cls(S.$("#e2"), "ok"); S.cls(S.$("#midN"), "ok");
            return S.pulse(S.$("#midN"), "ok");
          });
        } },
      { t: "Підсумок: 2·2ⁿ замість 2²ⁿ", d: "Знадобилося близько <b>512</b> шифрувань (+ пам'ять на 256 записів) замість 65 536. Для 2DES це ≈ 2⁵⁷ замість 2¹¹² — подвійне шифрування додає лише 1 біт стійкості. Тому використовують <b>3DES (EDE)</b>: «зустріч посередині» для нього дає ~2¹¹².",
        run: function (S) { S.cls(S.$("#mitmBox"), "ok"); return S.pulse(S.$("#mitmBox"), "ok"); } }
    ]
  });
})();
