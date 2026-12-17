/* Лекція 19 · ГОСТ 28147-89 («Магма»): раундова функція на справжніх даних і 32 раунди з розкладом підключів */
(function () {
  var C = window.TZC;
  var KEY = C.fromHex("ffeeddccbbaa99887766554433221100f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff");
  var PT = C.fromHex("fedcba9876543210");
  var RK = C.magmaKeys(KEY);
  var KS = []; for (var i = 0; i < 8; i++) KS.push(RK[i]);
  var h8 = function (v) { return (v >>> 0).toString(16).padStart(8, "0"); };
  var N2 = 0xfedcba98, N1 = 0x76543210;
  var SUM = (N1 + RK[0]) >>> 0, SB = C.magmaT(SUM), ROT = ((SB << 11) | (SB >>> 21)) >>> 0, NEW = (ROT ^ N2) >>> 0;
  var SCHED = []; for (i = 0; i < 32; i++) SCHED.push(i < 24 ? i % 8 : 31 - i);
  var OUT = C.toHex(C.magmaEncryptBytes(RK, PT));
  var SUBN = "₀₁₂₃₄₅₆₇";
  function bits32(v) { var o = []; for (var j = 31; j >= 0; j--) o.push((v >>> j) & 1); return o; }

  TZS.define(19, {
    height: "480px", heightMobile: "780px",
    intro: { t: "Тест-вектор «Магми» (RFC 8891)", d: "Ключ 256 біт = вісім 32-бітних підключів K0…K7. Блок 64 біти ділиться на накопичувачі <b>N2 = fedcba98</b> і <b>N1 = 76543210</b>. Усе нижче — справжні обчислення." },
    note: "S-блоки — набір id-tc26-gost-28147-param-Z (ГОСТ Р 34.12-2015 / RFC 8891). Оригінальний ГОСТ 28147-89 дозволяв задавати S-блоки окремо.",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="gap:10px;margin-bottom:10px">' +
        '<div class="tzs-node" id="n2B"><small>N2</small><span class="v" id="n2">' + h8(N2) + '</span></div>' +
        '<div class="tzs-node" id="n1B"><small>N1</small><span class="v" id="n1">' + h8(N1) + '</span></div>' +
        '<div class="tzs-node"><small>раунд</small><span class="v" id="rd">1</span></div>' +
        '<div class="tzs-node" id="ctB" style="opacity:.35"><small>шифротекст</small><span class="v" id="ct">?</span></div></div>');
      var ks = S.add('<div class="tzs-row" style="gap:5px;margin-bottom:12px"></div>');
      var kc = KS.map(function (k, j) { return S.add('<span class="tzs-chip tzs-mono" style="font-size:.7rem">K' + j + " " + h8(k) + "</span>", ks); });
      S.add('<div id="work" style="overflow-x:auto"></div>');
      return { kc: kc, work: S.$("#work") };
    },
    steps: [
      { t: "Крок 1: додавання за модулем 2³²", d: "f(N1, K0) починається з додавання: 76543210 + ffeeddcc = <b>" + h8(SUM) + "</b> (перенос за межі 32 біт відкидається). Це не XOR — додавання з переносами вносить нелінійність між розрядами.",
        run: function (S, c) {
          S.cls(c.kc[0], "hot"); S.cls(S.$("#n1B"), "hot");
          c.work.innerHTML = '<div class="tzs-row" style="gap:10px"><div class="tzs-node"><small>N1</small><span class="v">' + h8(N1) + '</span></div><div class="tzs-op">⊞</div><div class="tzs-node"><small>K0</small><span class="v">' + h8(RK[0]) + '</span></div><div class="tzs-op">=</div><div class="tzs-node" id="sum" style="opacity:0"><small>mod 2³²</small><span class="v">' + h8(SUM) + "</span></div></div>";
          return S.show("#sum", 500).then(function () { return S.pulse(S.$("#sum")); });
        } },
      { t: "Крок 2: вісім S-блоків 4 × 4", d: "32 біти ділимо на вісім 4-бітних частин. Кожна проходить свій S-блок πᵢ (таблиця з 16 значень): " + h8(SUM) + " → <b>" + h8(SB) + "</b>. Це єдина нелінійна операція раунду.",
        run: function (S, c) {
          var w = S.add('<div class="tzs-grid" style="grid-template-columns:repeat(8,minmax(52px,1fr));gap:6px;margin-top:12px"></div>', c.work);
          var cells = [];
          for (var j = 7; j >= 0; j--) {
            var inN = (SUM >>> (4 * j)) & 15, outN = (SB >>> (4 * j)) & 15;
            cells.push(S.add('<div class="tzs-node" style="min-width:0;padding:6px 4px;opacity:0"><span class="v">' + inN.toString(16) + '</span><small>π' + SUBN[j] + '</small><span class="v" style="color:var(--tz-ok)">' + outN.toString(16) + "</span></div>", w));
          }
          return S.stagger(cells, function (e) { return S.pop(e); }, 110);
        } },
      { t: "Крок 3: циклічний зсув на 11 біт", d: "Результат S-блоків циклічно зсувається вліво на 11 позицій: " + h8(SB) + " → <b>" + h8(ROT) + "</b>. Зсув «перекидає» вихід кожного S-блока на входи сусідніх у наступному раунді.",
        run: function (S, c) {
          var row = S.add('<div style="margin-top:12px;overflow:hidden"><div class="tzs-bits" id="rot" style="justify-content:flex-start;flex-wrap:nowrap;width:max-content"></div></div>', c.work);
          var r = S.$("#rot"), b = bits32(SB), els = b.map(function (x, j) { return S.add('<i class="' + (x ? "one" : "") + (j < 11 ? " hot" : "") + '">' + x + "</i>", r); });
          if (S.instant) { bits32(ROT).forEach(function (x, j) { els[j].className = x ? "one" : ""; els[j].textContent = x; }); return Promise.resolve(); }
          var pitch = els[1].getBoundingClientRect().left - els[0].getBoundingClientRect().left;
          return S.all(els.map(function (el, j) { var dest = (j - 11 + 32) % 32; return S.anim(el, [{ transform: "none" }, { transform: "translate(" + (dest - j) * pitch + "px," + (j < 11 ? -18 : 0) + "px)", offset: .5 }, { transform: "translateX(" + (dest - j) * pitch + "px)" }], 1100, { noCommit: true }); })).then(function () {
            bits32(ROT).forEach(function (x, j) { els[j].className = x ? "one" : ""; els[j].textContent = x; });
          });
        } },
      { t: "Крок 4: XOR з N2 і обмін", d: "f ⊕ N2 = " + h8(ROT) + " ⊕ " + h8(N2) + " = <b>" + h8(NEW) + "</b>. Це нове значення N1, а старе N1 переходить у N2 — класична мережа Фейстеля.",
        run: function (S, c) {
          S.add('<div class="tzs-row" style="gap:10px;margin-top:12px"><div class="tzs-node"><small>f</small><span class="v">' + h8(ROT) + '</span></div><div class="tzs-op">⊕</div><div class="tzs-node"><small>N2</small><span class="v">' + h8(N2) + '</span></div><div class="tzs-op">=</div><div class="tzs-node ok" id="nw"><small>нове N1</small><span class="v">' + h8(NEW) + "</span></div></div>", c.work);
          return S.pop(S.$("#nw")).then(function () {
            return S.all([S.fly(S.$("#n1B"), S.$("#n2B"), h8(N1), { ms: 800 }), S.fly(S.$("#nw"), S.$("#n1B"), h8(NEW), { ms: 900, cls: "ok" })]);
          }).then(function () { S.text("#n2", h8(N1)); S.text("#n1", h8(NEW)); S.cls(S.$("#n1B"), "ok"); });
        } },
      { t: "Розклад підключів: K0…K7 тричі, потім K7…K0", d: "32 раунди використовують підключі в порядку <b>K0…K7, K0…K7, K0…K7, K7…K0</b>. Розгортання ключа немає — тому схема проста, але й уразлива до атак на зв'язаних ключах.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="sch" style="grid-template-columns:repeat(16,minmax(30px,1fr));gap:4px"></div>';
          c.sc = SCHED.map(function (k, j) { return S.add('<span class="tzs-cell" style="--cw:100%;--ch:34px;font-size:.7rem;opacity:0' + (j >= 24 ? ";border-color:var(--tz-warn)" : "") + '">K' + k + "</span>", S.$("#sch")); });
          c.sc[0].classList.add("okf");
          return S.stagger(c.sc, function (e) { return S.show(e, 200, "scale(.6)"); }, 25);
        } },
      { t: "Раунди 2–32", d: "Та сама функція повторюється з підключем за розкладом. В останньому, 32-му раунді половини не міняються місцями — завдяки цьому розшифрування виконується тією самою схемою з оберненим порядком ключів.",
        run: function (S, c) {
          S.cls(S.$("#n1B"), "ok", false);
          var a1 = NEW, a0 = N1, chain = Promise.resolve();
          var st = { a1: N1, a0: NEW };
          for (var r = 1; r < 32; r++) (function (r) {
            chain = chain.then(function () {
              var k = RK[r], g = C.magmaG(k, st.a0);
              if (r < 31) { var t = st.a0; st.a0 = (g ^ st.a1) >>> 0; st.a1 = t; } else { st.a1 = (g ^ st.a1) >>> 0; }
              c.sc[r - 1].classList.remove("hot"); c.sc[r].classList.add("hot", "okf");
              c.kc.forEach(function (x, j) { x.classList.toggle("hot", j === SCHED[r]); });
              S.$("#rd").textContent = String(r + 1);
              S.$("#n1").textContent = h8(st.a0); S.$("#n2").textContent = h8(st.a1);
              return S.wait(110);
            });
          })(r);
          return chain;
        } },
      { t: "Результат збігається з еталоном", d: "Шифротекст <b>" + OUT + "</b> — точно як у RFC 8891. Блок 64 біти (проблема Sweet32 для великих обсягів даних) і відсутність розгортання ключа — головні причини, чому на зміну ГОСТ 28147-89 прийшли нові стандарти.",
        run: function (S) {
          var b = S.$("#ctB");
          S.anim(b, [{ opacity: .35 }, { opacity: 1 }], 300);
          return S.type("#ct", OUT, 22).then(function () { var ok = OUT === "4ee901e5c2d8ca3d"; S.cls(b, ok ? "ok" : "bad"); S.add('<span class="tzs-badge' + (ok ? "" : " bad") + '">' + (ok ? "✓" : "✗") + "</span>", b); return S.pulse(b, "ok"); });
        } }
    ]
  });
})();
