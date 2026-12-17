/* Лекція 18 · Дифузія AES: один біт змінює весь блок (справжній AES-128, вектор FIPS-197) */
(function () {
  var C = window.TZC;
  var KEY = C.fromHex("000102030405060708090a0b0c0d0e0f");
  var PA = C.fromHex("00112233445566778899aabbccddeeff");
  var PB = Uint8Array.from(PA); PB[0] ^= 0x01;
  var RK = C.aesExpand(KEY);

  function matrix(S, title, id) {
    var el = S.add('<div class="tzs-col" id="' + id + '"><span class="tzs-lbl">' + title + '</span><div class="tzs-grid" style="grid-template-columns:repeat(4,var(--cw));--cw:44px;--ch:40px"></div></div>');
    var g = el.querySelector(".tzs-grid"), cells = [];
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) {
      var d = S.h('<span class="tzs-cell"></span>');
      g.appendChild(d); cells[r + 4 * c] = d;
    }
    return { el: el, cells: cells };
  }
  function paint(c, a, b) {
    var n = 0;
    for (var i = 0; i < 16; i++) {
      c.A.cells[i].textContent = C.hex2(a[i]);
      c.B.cells[i].textContent = C.hex2(b[i]);
      var d = a[i] !== b[i]; if (d) n++;
      c.B.cells[i].classList.toggle("diff", d);
      c.A.cells[i].classList.toggle("hot", d);
    }
    c.a = a; c.b = b;
    return n;
  }
  function bitsDiff(a, b) { var n = 0; for (var i = 0; i < 16; i++) n += C.popcount(a[i] ^ b[i]); return n; }

  function apply(S, c, fnA, fnB, label, cellsFx) {
    var na = fnA(c.a), nb = fnB(c.b);
    S.text(c.op, label);
    var n = paint(c, na, nb);
    S.text(c.cnt, n + " / 16");
    S.bar(c.barEl, n / 16 * 100, 500);
    if (cellsFx && !S.instant) return S.stagger(c.A.cells.concat(c.B.cells), function (el) { return S.anim(el, [{ transform: "rotateX(90deg)" }, { transform: "none" }], 380, { noCommit: true }); }, 12);
    return S.wait(300);
  }
  function shiftAnim(S, c) {
    if (S.instant) return Promise.resolve();
    var pitch = c.A.cells[4].getBoundingClientRect().left - c.A.cells[0].getBoundingClientRect().left;
    var ps = [];
    [c.A, c.B].forEach(function (M) {
      for (var r = 1; r < 4; r++) for (var col = 0; col < 4; col++) {
        var el = M.cells[r + 4 * col], dest = col - r < 0 ? col - r + 4 : col - r;
        ps.push(S.anim(el, [{ transform: "none" }, { transform: "translateX(" + (dest - col) * pitch + "px)" }], 700, { noCommit: true, delay: r * 90 }));
      }
    });
    return Promise.all(ps);
  }

  TZS.define(18, {
    height: "430px",
    intro: { t: "Два блоки відрізняються лише одним бітом", d: "Подивимось, як AES-128 розносить цю різницю по всьому стану. Обчислення справжні: ключ і відкритий текст узято з тест-вектора <b>FIPS-197</b>." },
    note: "Ключ 000102…0e0f, блок A = 00112233…eeff (FIPS-197, додаток C.1), блок B відрізняється молодшим бітом першого байта.",
    setup: function (S) {
      var top = S.add('<div class="tzs-spread" style="margin-bottom:14px"><div><span class="tzs-lbl">Раунд</span><span class="tzs-big" id="rd">—</span></div><div style="text-align:center"><span class="tzs-lbl">Операція</span><span class="tzs-val" id="op" style="font-size:1.05rem">Вхідні дані</span></div><div style="text-align:right;min-width:170px"><span class="tzs-lbl">Різних байтів</span><span class="tzs-big" id="cnt">1 / 16</span><div class="tzs-bar" style="margin-top:6px"><i id="bar"></i></div></div></div>');
      var row = S.add('<div class="tzs-row" style="gap:28px;align-items:flex-start"></div>');
      var A = matrix(S, "Стан A", "mA"), B = matrix(S, "Стан B (1 біт інакше)", "mB");
      row.appendChild(A.el); row.appendChild(B.el);
      var fin = S.add('<div class="tzs-row" id="fin" style="margin-top:16px;opacity:0;flex-direction:column;gap:6px"></div>');
      var c = { A: A, B: B, op: S.$("#op"), cnt: S.$("#cnt"), barEl: S.$("#bar"), rd: S.$("#rd"), fin: fin };
      paint(c, PA, PB);
      c.barEl.style.width = (1 / 16 * 100) + "%";
      return c;
    },
    steps: [
      { t: "Вхід: блоки A і B майже однакові", d: "Різниця — <b>один біт</b> у першому байті (00 → 01). Червоним позначено байти, що відрізняються. Стан AES — матриця 4×4, байти записано по стовпцях.",
        run: function (S, c) { return S.stagger([c.A.cells[0], c.B.cells[0]], function (e) { return S.pulse(e, "bad"); }, 150); } },
      { t: "Раунд 0 · AddRoundKey", d: "Обидва блоки XOR-яться з тим самим ключем. XOR лише «перефарбовує» байти — різниця залишається в одному байті.",
        run: function (S, c) { S.text(c.rd, "0"); return apply(S, c, function (s) { return C.addKey(s, RK[0]); }, function (s) { return C.addKey(s, RK[0]); }, "AddRoundKey ⊕ K₀", true); } },
      { t: "Раунд 1 · SubBytes", d: "Кожен байт замінюється через S-блок (обернення в GF(2⁸) + афінне перетворення). Нелінійно, але <b>побайтно</b> — різниця не поширюється.",
        run: function (S, c) { S.text(c.rd, "1"); return apply(S, c, C.subBytes, C.subBytes, "SubBytes (S-блок)", true); } },
      { t: "Раунд 1 · ShiftRows", d: "Рядок r циклічно зсувається вліво на r позицій. Байти з одного стовпця розходяться по різних стовпцях — це підготовка до змішування.",
        run: function (S, c) { S.text(c.op, "ShiftRows ⟲"); return shiftAnim(S, c).then(function () { paint(c, C.shiftRows(c.a), C.shiftRows(c.b)); }); } },
      { t: "Раунд 1 · MixColumns — вибух різниці", d: "Кожен стовпець множиться на MDS-матрицю над GF(2⁸). Один змінений байт впливає на <b>всі чотири</b> байти свого стовпця: 1 → 4.",
        run: function (S, c) {
          S.text(c.op, "MixColumns × MDS");
          var col = [0, 1, 2, 3].map(function (r) { return c.B.cells[r]; });
          return S.stagger(col, function (e) { return S.pulse(e); }, 90).then(function () { return apply(S, c, C.mixColumns, C.mixColumns, "MixColumns × MDS", true); });
        } },
      { t: "Раунд 1 · AddRoundKey", d: "Додаємо раундовий ключ K₁. Після першого раунду відрізняються вже 4 байти з 16.",
        run: function (S, c) { return apply(S, c, function (s) { return C.addKey(s, RK[1]); }, function (s) { return C.addKey(s, RK[1]); }, "AddRoundKey ⊕ K₁", false); } },
      { t: "Раунд 2: різниця охоплює весь стан", d: "ShiftRows розносить 4 змінені байти в 4 різні стовпці, а MixColumns «розмазує» кожен на свій стовпець: 4 → <b>16</b>. Повна дифузія всього за два раунди.",
        run: function (S, c) {
          S.text(c.rd, "2");
          return apply(S, c, C.subBytes, C.subBytes, "SubBytes", true)
            .then(function () { S.text(c.op, "ShiftRows ⟲"); return shiftAnim(S, c); })
            .then(function () { paint(c, C.shiftRows(c.a), C.shiftRows(c.b)); return S.wait(250); })
            .then(function () { return apply(S, c, C.mixColumns, C.mixColumns, "MixColumns × MDS", true); })
            .then(function () { return apply(S, c, function (s) { return C.addKey(s, RK[2]); }, function (s) { return C.addKey(s, RK[2]); }, "AddRoundKey ⊕ K₂", false); })
            .then(function () { return S.pulse(c.cnt, "bad"); });
        } },
      { t: "Раунди 3–10 і результат", d: function (S, c) { return "Решта раундів лише перемішує вже повністю «заражений» стан. Шифротексти A і B відрізняються в <b>" + (c.bits || 0) + " бітах зі 128</b> — близько половини, як і має бути для доброго шифру."; },
        run: function (S, c) {
          var chain = Promise.resolve();
          for (var r = 3; r <= 10; r++) (function (r) {
            chain = chain.then(function () {
              S.text(c.rd, String(r), false);
              var f = function (s) { s = C.shiftRows(C.subBytes(s)); if (r < 10) s = C.mixColumns(s); return C.addKey(s, RK[r]); };
              return apply(S, c, f, f, r < 10 ? "Повний раунд" : "Останній раунд (без MixColumns)", false).then(function () { return S.wait(120); });
            });
          })(r);
          return chain.then(function () {
            c.bits = bitsDiff(c.a, c.b);
            S.text(c.op, "Шифротекст");
            var ok = C.toHex(c.a) === "69c4e0d86a7b0430d8cdb78070b4c55a";
            c.fin.innerHTML = '<span class="tzs-chip ' + (ok ? "ok" : "bad") + '">' + (ok ? "✓" : "✗") + " A = " + C.toHex(c.a) + " — збігається з FIPS-197</span>" +
              '<span class="tzs-chip bad">B = ' + C.toHex(c.b) + "</span>" +
              '<span class="tzs-chip hot">Різних бітів: ' + c.bits + " / 128</span>";
            S.P.ui();
            return S.show(c.fin, 600);
          });
        } }
    ]
  });
})();
