/* Лекція 22 · Національний конкурс 2007–2010 і шар «Підстановка — Дифузія — Підстановка» */
(function () {
  var C = window.TZC;
  var CANDS = [
    { ic: "🌸", t: "Калина", s: "переможець" },
    { ic: "🍄", t: "Мухомор", s: "головний фіналіст (ХНУРЕ)" },
    { ic: "🌀", t: "Лабіринт", s: "кандидат" },
    { ic: "🧩", t: "ADE", s: "кандидат" },
    { ic: "🔁", t: "RSB-32", s: "кандидат" }
  ];
  function mix(a) { var g = C.gmul; return [g(a[0], 2) ^ g(a[1], 3) ^ a[2] ^ a[3], a[0] ^ g(a[1], 2) ^ g(a[2], 3) ^ a[3], a[0] ^ a[1] ^ g(a[2], 2) ^ g(a[3], 3), g(a[0], 3) ^ a[1] ^ a[2] ^ g(a[3], 2)]; }
  function sub(a) { return a.map(function (b) { return C.SBOX[b]; }); }
  var XA = [0x32, 0x88, 0x31, 0xe0], XB = [0x33, 0x88, 0x31, 0xe0];
  var ST = [{ a: XA, b: XB, l: "вхід" }];
  ST.push({ a: sub(XA), b: sub(XB), l: "S" });
  ST.push({ a: mix(ST[1].a), b: mix(ST[1].b), l: "D (MDS)" });
  ST.push({ a: sub(ST[2].a), b: sub(ST[2].b), l: "S" });
  var hx = function (b) { return b.toString(16).padStart(2, "0"); };

  function column(S, parent, i) {
    var st = ST[i], n = 0;
    var col = S.add('<div class="tzs-col" style="gap:5px;opacity:0"><span class="tzs-lbl">' + st.l + "</span></div>", parent);
    for (var k = 0; k < 4; k++) {
      var d = st.a[k] !== st.b[k]; if (d) n++;
      S.add('<div style="display:flex;gap:3px"><span class="tzs-cell" style="--cw:40px;--ch:32px">' + hx(st.a[k]) + '</span><span class="tzs-cell ' + (d ? "diff" : "") + '" style="--cw:40px;--ch:32px">' + hx(st.b[k]) + "</span></div>", col);
    }
    S.add('<span class="tzs-chip ' + (n > 1 ? "bad" : "hot") + '">активних: ' + n + "</span>", col);
    return col;
  }

  TZS.define(22, {
    height: "440px", heightMobile: "760px",
    intro: { t: "Від ГОСТ 28147-89 до власного стандарту", d: "64-бітний блок і повільна програмна реалізація ГОСТ 28147-89 змусили Україну шукати новий блоковий шифр. Пройдемо шлях конкурсу, а потім подивимося на принцип, що лежить в основі сучасних шифрів." },
    note: "Ілюстрація шару SDS використовує S-блок і MDS-матрицю AES як відомий приклад; у «Мухоморі» та «Калині» свої S-блоки та MDS-матриці, але принцип той самий.",
    setup: function (S) {
      S.add('<div class="tzs-row" id="tl" style="gap:8px;margin-bottom:12px;flex-wrap:nowrap;overflow-x:auto"></div>');
      S.add('<div id="work"></div>');
      return { tl: S.$("#tl"), work: S.$("#work") };
    },
    steps: [
      { t: "2007: оголошено конкурс", d: "Держспецзв'язку оголошує національний конкурс блокових симетричних шифрів (БСШ). Потрібен був шифр з більшим блоком, вищою швидкодією на сучасних процесорах і запасом стійкості на десятиліття.",
        run: function (S, c) {
          var a = S.add('<div class="tzs-node" style="opacity:0"><small>до 2007</small><b>ГОСТ 28147-89</b><small>блок 64 біти</small></div>', c.tl);
          var b = S.add('<div class="tzs-op" style="opacity:0">→</div>', c.tl);
          var d = S.add('<div class="tzs-node hot" style="opacity:0"><small>2007</small><b>Конкурс БСШ</b><small>Держспецзв\'язку</small></div>', c.tl);
          return S.show(a).then(function () { S.cls(a, "bad"); return S.show(b); }).then(function () { return S.show(d); });
        } },
      { t: "П'ять провідних кандидатів", d: "Серед найсильніших учасників — «Калина», «Мухомор», «Лабіринт», ADE та RSB-32. Їх оцінювали за стійкістю, швидкодією та зручністю реалізації.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="cands" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px"></div>';
          c.cards = CANDS.map(function (k) { return S.add('<div class="tzs-node" style="opacity:0"><div style="font-size:30px">' + k.ic + "</div><b>" + k.t + "</b><small>" + k.s + "</small></div>", S.$("#cands")); });
          return S.stagger(c.cards, function (e) { return S.pop(e); }, 160);
        } },
      { t: "2010: підсумки — перемагає «Калина»", d: "Конкурс завершився у 2010 році. «Мухомор» школи ХНУРЕ став головним фіналістом, а переможцем визнано «Калину».",
        run: function (S, c) {
          var chain = S.wait(200);
          c.cards.slice(2).forEach(function (e) { chain = chain.then(function () { e.classList.add("tzs-dim"); return S.wait(200); }); });
          return chain.then(function () { S.cls(c.cards[1], "warn"); return S.pulse(c.cards[1]); }).then(function () { S.cls(c.cards[0], "ok"); return S.pulse(c.cards[0], "ok"); });
        } },
      { t: "ДСТУ 7624:2014 «Калина»", d: "«Калину» затверджено національним стандартом <b>ДСТУ 7624:2014</b>: блоки 128, 256 і 512 біт, ключі до 512 біт.",
        run: function (S, c) {
          var a = S.add('<div class="tzs-op" style="opacity:0">→</div>', c.tl), d = S.add('<div class="tzs-node ok" style="opacity:0"><small>2014</small><b>ДСТУ 7624:2014</b><small>«Калина»</small></div>', c.tl);
          return S.show(a).then(function () { return S.show(d); }).then(function () { return S.pulse(d, "ok"); });
        } },
      { t: "Принцип SDS: спершу S-шар", d: "Два 4-байтні вектори відрізняються одним байтом (32 → 33). S-блоки діють побайтно: значення змінюються нелінійно, але «активним» лишається <b>один</b> байт.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-row" id="sds" style="gap:16px;align-items:flex-start"></div>';
          var w = S.$("#sds"), a = column(S, w, 0), op = S.add('<div class="tzs-op" style="margin-top:70px;opacity:0">S</div>', w), b = column(S, w, 1);
          return S.show(a).then(function () { return S.show(op); }).then(function () { return S.show(b); });
        } },
      { t: "D-шар: MDS-матриця розносить різницю", d: "Множення на MDS-матрицю над GF(2⁸) робить кожен вихідний байт залежним від усіх вхідних. Для матриці 4 × 4 «число розгалуження» = 5: активних байтів на вході й виході разом щонайменше п'ять — тут <b>1 → 4</b>.",
        run: function (S) {
          var w = S.$("#sds"), op = S.add('<div class="tzs-op" style="margin-top:70px;opacity:0">D</div>', w), col = column(S, w, 2);
          return S.show(op).then(function () { return S.show(col, 700); }).then(function () { return S.stagger(Array.prototype.slice.call(col.querySelectorAll(".diff")), function (e) { return S.pulse(e, "bad"); }, 100); });
        } },
      { t: "Ще один S-шар — і нелінійність скрізь", d: "Тепер кожен із чотирьох активних байтів знову проходить S-блок. Чергування нелінійної підстановки й лінійної дифузії за кілька раундів робить кожен біт шифротексту залежним від кожного біта входу й ключа.",
        run: function (S) {
          var w = S.$("#sds"), op = S.add('<div class="tzs-op" style="margin-top:70px;opacity:0">S</div>', w), col = column(S, w, 3);
          return S.show(op).then(function () { return S.show(col, 600); });
        } }
    ]
  });
})();
