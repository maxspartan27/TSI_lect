/* Лекція 7 · Справжній DES (FIPS 46-3): IP, функція F першого раунду, 16 раундів */
(function () {
  var C = window.TZC;
  var KEY = C.fromHex("133457799bbcdff1"), PT = C.fromHex("0123456789abcdef");
  var T = C.desTrace(PT, KEY);
  var IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
  var R1 = T.rounds[0];
  var hx = function (b) { return C.bitsHex(b).toUpperCase(); };

  function bitsHtml(bits, group, extra) {
    var out = "";
    bits.forEach(function (b, i) {
      if (group && i && i % group === 0) out += '<span style="width:8px"></span>';
      out += '<i class="' + (b ? "one" : "") + (extra ? " " + extra(i) : "") + '">' + b + "</i>";
    });
    return out;
  }
  function row(S, parent, label, bits, group, extra) {
    var r = S.add('<div style="display:grid;grid-template-columns:120px 1fr;gap:10px;align-items:center;margin-bottom:6px"><span class="tzs-lbl" style="text-align:right">' + label + '</span><div class="tzs-bits" style="justify-content:flex-start">' + bitsHtml(bits, group, extra) + "</div></div>", parent);
    r.style.opacity = 0;
    return r;
  }

  TZS.define(7, {
    height: "470px", heightMobile: "720px",
    intro: { t: "Класичний тест-вектор DES", d: "Ключ <b>133457799BBCDFF1</b>, відкритий текст <b>0123456789ABCDEF</b>. Усі біти нижче обчислено справжнім алгоритмом DES." },
    note: "Обчислення: реалізація FIPS 46-3, перевірена тест-вектором 0123456789ABCDEF → 85E813540F0AB405.",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="margin-bottom:12px;gap:10px">' +
        '<div class="tzs-node"><small>Ключ K</small><span class="v">133457799BBCDFF1</span></div>' +
        '<div class="tzs-node"><small>Блок P</small><span class="v">0123456789ABCDEF</span></div>' +
        '<div class="tzs-node" id="rdBox"><small>Раунд</small><span class="v" id="rd">—</span></div>' +
        '<div class="tzs-node" id="lBox"><small>L</small><span class="v" id="L">—</span></div>' +
        '<div class="tzs-node" id="rBox"><small>R</small><span class="v" id="R">—</span></div>' +
        '<div class="tzs-node" id="cBox" style="opacity:.35"><small>Шифротекст C</small><span class="v" id="Cv">?</span></div></div>');
      S.add('<div id="work" style="overflow-x:auto"></div>');
      return { work: S.$("#work") };
    },
    steps: [
      { t: "64 біти відкритого тексту", d: "DES працює з блоком 64 біти. Розкладемо 0123456789ABCDEF на біти — по 8 у рядку (кожен рядок — один байт).",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="g" style="grid-template-columns:repeat(8,26px);gap:4px;justify-content:center;position:relative"></div>';
          var g = S.$("#g"), bits = C.bitsOf(PT);
          c.cells = bits.map(function (b, i) { return S.add('<span class="tzs-cell ' + (b ? "on" : "") + '" style="--cw:26px;--ch:26px;font-size:.72rem">' + b + "</span>", g); });
          return S.stagger(c.cells, function (e) { return S.show(e, 260, "scale(.4)"); }, 8);
        } },
      { t: "Початкова перестановка IP", d: "Біти переставляються за таблицею IP: на позицію 1 стає біт 58, на позицію 2 — біт 50… Перша половина (верхні 4 рядки) — <b>L₀</b>, друга — <b>R₀</b>.",
        run: function (S, c) {
          var cells = c.cells, pitch = 30;
          var anims = [];
          if (!S.instant) {
            IP.forEach(function (src, dst) {
              var s = src - 1, el = cells[s];
              var dx = (dst % 8 - s % 8) * pitch, dy = (Math.floor(dst / 8) - Math.floor(s / 8)) * pitch;
              anims.push(S.anim(el, [{ transform: "none" }, { transform: "translate(" + dx + "px," + dy + "px)" }], 1200, { noCommit: true, delay: (dst % 8) * 20 }));
            });
          }
          return Promise.all(anims).then(function () {
            T.ip.forEach(function (b, i) { cells[i].textContent = b; cells[i].className = "tzs-cell " + (b ? "on" : "") + (i < 32 ? "" : " okf"); });
            S.text("#L", hx(T.ip.slice(0, 32))); S.text("#R", hx(T.ip.slice(32)));
            S.text("#rd", "0 (після IP)");
            S.cls(S.$("#lBox"), "hot"); S.cls(S.$("#rBox"), "ok");
          });
        } },
      { t: "Раунд 1 · Розширення E: 32 → 48 біт", d: "Права половина R₀ розширюється до 48 біт: кожна група з 4 біт отримує по біту від сусідніх груп (виділено жовтим). Так один біт впливає одразу на два S-блоки.",
        run: function (S, c) {
          S.text("#rd", "1");
          c.work.innerHTML = '<div id="fr" style="min-width:560px"></div>';
          var f = S.$("#fr");
          var r0 = row(S, f, "R₀ (32)", R1.R, 4);
          var e = row(S, f, "E(R₀) (48)", R1.f.e, 6, function (i) { return i % 6 === 0 || i % 6 === 5 ? "hot" : ""; });
          return S.show(r0).then(function () { return S.show(e, 700, "translateY(-14px)"); });
        } },
      { t: "Раунд 1 · Додавання ключа K₁", d: "48-бітний раундовий ключ K₁ (отриманий з K через PC-1, зсуви та PC-2) складається з E(R₀) за модулем 2 — побітовий XOR.",
        run: function (S, c) {
          var f = S.$("#fr");
          var k = row(S, f, "K₁ (48)", R1.K, 6);
          var x = row(S, f, "E ⊕ K₁", R1.f.x, 6, function (i) { return R1.f.e[i] !== R1.f.x[i] ? "diff" : ""; });
          return S.show(k).then(function () { return S.show(x, 600); });
        } },
      { t: "Раунд 1 · Вісім S-блоків: 6 біт → 4 біти", d: "Кожна шістка біт іде у свій S-блок: крайні біти задають рядок (0–3), середні чотири — стовпець (0–15). Це <b>єдина нелінійна</b> частина DES.",
        run: function (S, c) {
          var f = S.$("#fr");
          var box = S.add('<div class="tzs-grid" style="grid-template-columns:repeat(8,1fr);gap:6px;margin:6px 0 6px 130px"></div>', f);
          var nodes = [];
          for (var i = 0; i < 8; i++) {
            var g6 = R1.f.x.slice(6 * i, 6 * i + 6), rw = (g6[0] << 1) | g6[5], col = (g6[1] << 3) | (g6[2] << 2) | (g6[3] << 1) | g6[4];
            var out = C.DES_S[i][rw * 16 + col];
            nodes.push(S.add('<div class="tzs-node" style="min-width:0;padding:6px 4px;opacity:0"><small>S' + (i + 1) + '</small><span class="tzs-small">р' + rw + " с" + col + '</span><span class="v">' + out.toString(16).toUpperCase() + "</span></div>", box));
          }
          return S.stagger(nodes, function (n) { return S.pop(n); }, 110).then(function () { var s = row(S, f, "S (32)", R1.f.s, 4); return S.show(s); });
        } },
      { t: "Раунд 1 · Перестановка P і обмін половин", d: function () { return "Результат S-блоків переставляється таблицею P — це f(R₀, K₁) = <b>" + hx(R1.f.p) + "</b>. Далі R₁ = L₀ ⊕ f = <b>" + hx(R1.nR) + "</b>, а L₁ = R₀. Половини міняються місцями."; },
        run: function (S, c) {
          var f = S.$("#fr");
          var p = row(S, f, "f = P(S)", R1.f.p, 4);
          var l0 = row(S, f, "L₀", R1.L, 4);
          var r1 = row(S, f, "R₁ = L₀ ⊕ f", R1.nR, 4, function (i) { return R1.L[i] !== R1.nR[i] ? "hot" : ""; });
          return S.show(p).then(function () { return S.show(l0); }).then(function () { return S.show(r1, 600); }).then(function () {
            S.text("#L", hx(R1.nL)); S.text("#R", hx(R1.nR));
            return S.all([S.pulse(S.$("#lBox")), S.pulse(S.$("#rBox"))]);
          });
        } },
      { t: "Раунди 2–16", d: "Та сама схема Фейстеля повторюється ще 15 разів, кожного разу з новим раундовим ключем Kᵢ. Таблиця показує половини після кожного раунду.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="lad" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:5px"></div>';
          var lad = S.$("#lad"), chain = Promise.resolve();
          T.rounds.forEach(function (r, i) {
            chain = chain.then(function () {
              var el = S.add('<div class="tzs-spread tzs-mono" style="padding:4px 10px;border-radius:8px;border:1px solid var(--tz-line);font-size:.78rem;gap:8px;opacity:0"><b style="color:var(--tz-muted)">' + String(i + 1).padStart(2, "0") + '</b><span style="color:var(--tz-acc)">L ' + hx(r.nL) + '</span><span style="color:var(--tz-ok)">R ' + hx(r.nR) + "</span></div>", lad);
              S.$("#rd").textContent = String(i + 1);
              S.$("#L").textContent = hx(r.nL); S.$("#R").textContent = hx(r.nR);
              return S.show(el, 220, "translateX(-10px)").then(function () { return S.wait(60); });
            });
          });
          return chain;
        } },
      { t: "Фінал: обмін половин та IP⁻¹", d: "Після 16-го раунду половини ставляться у порядку R₁₆L₁₆ і проходять кінцеву перестановку IP⁻¹. Розшифрування — та сама схема, лише ключі K₁₆…K₁ у зворотному порядку.",
        run: function (S) {
          var cb = S.$("#cBox");
          S.anim(cb, [{ opacity: .35 }, { opacity: 1 }], 400);
          return S.type("#Cv", C.toHex(T.out).toUpperCase(), 20).then(function () {
            var ok = C.toHex(T.out) === "85e813540f0ab405";
            S.cls(cb, ok ? "ok" : "bad");
            S.add('<span class="tzs-badge' + (ok ? "" : " bad") + '">' + (ok ? "✓" : "✗") + "</span>", cb);
            return S.pulse(cb, "ok");
          });
        } }
    ]
  });
})();
