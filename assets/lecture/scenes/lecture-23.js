/* Лекція 23 · Cache-Timing атака на табличний S-блок і захист bit-slicing (constant-time) */
(function () {
  var K = 0xA7, P = 0x3C, IDX = P ^ K, LINE = IDX >> 6;
  var BYTES = [0x3C, 0x9B, 0xA7, 0x01, 0xFF, 0x52, 0xC8, 0x6E];
  var hx = function (b) { return "0x" + b.toString(16).toUpperCase().padStart(2, "0"); };
  var bin = function (b) { return b.toString(2).padStart(8, "0"); };

  TZS.define(23, {
    height: "460px", heightMobile: "780px",
    intro: { t: "Шифр ідеальний — реалізація ні", d: "Програмний S-блок у вигляді таблиці в пам'яті: швидко, але час доступу залежить від того, чи є потрібний рядок у кеші. А індекс таблиці залежить від ключа." },
    note: "Спрощена модель Flush+Reload: таблиця 256 байтів = 4 лінії кешу по 64 байти; секретний байт ключа K = 0xA7.",
    setup: function (S) {
      S.add('<div id="work"></div>');
      return { work: S.$("#work") };
    },
    steps: [
      { t: "S-блок лежить у 4 лініях кешу", d: "Таблиця з 256 байтів займає 4 лінії кешу по 64 байти. Процесор завантажує в кеш лінію цілком, щойно програма звертається до будь-якого її байта.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-spread" style="align-items:flex-start;gap:16px"><div class="tzs-col" id="lines" style="flex:1.4;min-width:260px;align-items:stretch;gap:8px"></div><div class="tzs-col" id="side" style="flex:1;min-width:220px;align-items:stretch;gap:8px"></div></div>';
          c.lines = [0, 1, 2, 3].map(function (l) {
            return S.add('<div class="tzs-node" style="text-align:left;opacity:0;display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center"><b>лінія ' + l + '</b><span class="tzs-small tzs-mono">S[' + (l * 64) + "…" + (l * 64 + 63) + ']</span><span class="tzs-chip" data-s>—</span><div class="tzs-bar" style="grid-column:1/-1;height:8px"><i style="width:0"></i></div></div>', S.$("#lines"));
          });
          return S.stagger(c.lines, function (e) { return S.show(e, 350, "translateX(-12px)"); }, 120);
        } },
      { t: "Атакувальник очищує кеш (Flush)", d: "Процес-шпигун на тому самому процесорі витісняє всі лінії таблиці з кешу. Тепер будь-яке звернення до таблиці буде повільним — крім тих, які зробить жертва.",
        run: function (S, c) {
          var a = S.add('<div class="tzs-actor" id="spy"><div class="tzs-ava">🕵️</div><b>Шпигун</b><small>той самий CPU</small></div>', S.$("#side"));
          return S.pop(a).then(function () {
            return S.stagger(c.lines, function (e) { var s = e.querySelector("[data-s]"); s.textContent = "не в кеші"; s.className = "tzs-chip"; return S.fly(S.$("#spy"), e, "flush", { ms: 500, cls: "ghost" }); }, 120);
          });
        } },
      { t: "Жертва шифрує: S[P ⊕ K]", d: "Шифрування звертається до S[P ⊕ K] = S[" + hx(P) + " ⊕ K] = S[" + IDX + "]. Цей індекс лежить у <b>лінії " + LINE + "</b> — вона потрапляє в кеш.",
        run: function (S, c) {
          var v = S.add('<div class="tzs-node" id="vic"><div style="font-size:24px">🔐</div><b>Жертва: шифрування</b><small>P = ' + hx(P) + ", K = ?</small></div>", S.$("#side"));
          return S.pop(v).then(function () { return S.fly(v, c.lines[LINE], "S[P⊕K]", { ms: 800 }); }).then(function () {
            var s = c.lines[LINE].querySelector("[data-s]"); s.textContent = "у кеші"; s.className = "tzs-chip hot"; S.cls(c.lines[LINE], "hot");
            return S.pulse(c.lines[LINE]);
          });
        } },
      { t: "Reload: вимірюємо час доступу", d: "Шпигун читає по байту з кожної лінії й міряє час. Лінія " + LINE + " відповідає за ~40 тактів (кеш), решта — за ~300 (оперативна пам'ять). Отже, жертва зверталась до лінії " + LINE + ": (P ⊕ K) ≫ 6 = " + LINE + ".",
        run: function (S, c) {
          S.cls(c.lines[LINE], "hot", false);
          return S.stagger(c.lines, function (e, l) {
            var hit = l === LINE, bar = e.querySelector(".tzs-bar i"), s = e.querySelector("[data-s]");
            bar.style.background = hit ? "var(--tz-ok)" : "var(--tz-bad)";
            s.textContent = hit ? "≈ 40 тактів" : "≈ 300 тактів"; s.className = "tzs-chip " + (hit ? "ok" : "bad");
            return S.bar(bar, hit ? 13 : 100, 700);
          }, 200);
        } },
      { t: "Біти ключа витекли", d: "Шпигун знає P = " + hx(P) + " = " + bin(P) + ". Лінія " + LINE + " означає, що старші 2 біти P ⊕ K дорівнюють " + LINE.toString(2).padStart(2, "0") + ", а отже, старші біти ключа = <b>" + (K >> 6).toString(2).padStart(2, "0") + "</b> (справжній K = " + bin(K) + "). Повторюючи вимірювання з різними P і таблицями, атакувальник збирає весь ключ.",
        run: function (S) {
          var n = S.add('<div class="tzs-node bad"><small>витік</small><span class="v">K = ' + (K >> 6).toString(2).padStart(2, "0") + '??????</span></div>', S.$("#side"));
          return S.pop(n).then(function () { return S.shake(n); });
        } },
      { t: "Bit-slicing: 8 блоків як бітова матриця", d: "Захист — не звертатися до пам'яті за секретним індексом взагалі. Беремо 8 незалежних байтів (8 блоків) і записуємо їх рядками бітової матриці 8 × 8.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-spread" style="align-items:flex-start;gap:18px;justify-content:center"><div class="tzs-col" style="gap:4px"><span class="tzs-lbl">байти → рядки</span><div class="tzs-grid" id="bm" style="grid-template-columns:52px repeat(8,26px);gap:3px;position:relative"></div></div><div class="tzs-col" id="side2" style="min-width:230px;align-items:stretch;gap:8px"></div></div>';
          var g = S.$("#bm"); c.bm = [];
          BYTES.forEach(function (b, r) {
            S.add('<span class="tzs-small tzs-mono" style="align-self:center">' + hx(b) + "</span>", g);
            for (var j = 7; j >= 0; j--) { var bit = (b >> j) & 1; c.bm.push(S.add('<span class="tzs-cell ' + (bit ? "on" : "") + '" style="--cw:26px;--ch:26px;opacity:0;font-size:.72rem">' + bit + "</span>", g)); }
          });
          return S.stagger(c.bm, function (e) { return S.show(e, 200, "scale(.4)"); }, 6);
        } },
      { t: "Транспонування: стовпці стають регістрами", d: "Матрицю транспонуємо: тепер у регістрі b₇ — старші біти всіх 8 блоків, у b₀ — молодші. Одна логічна операція над регістром обробляє відразу всі блоки.",
        run: function (S, c) {
          var pitch = 29, anims = [];
          if (!S.instant) c.bm.forEach(function (el, k) { var r = Math.floor(k / 8), col = k % 8; anims.push(S.anim(el, [{ transform: "none" }, { transform: "translate(" + (r - col) * pitch + "px," + (col - r) * pitch + "px)" }], 1100, { noCommit: true, delay: (r + col) * 25 })); });
          return Promise.all(anims).then(function () {
            var labels = S.$$("#bm > .tzs-small");
            var hdr = S.$("#bm").previousElementSibling; if (hdr) hdr.textContent = "бітові площини → регістри";
            BYTES.forEach(function (_, r) { for (var col = 0; col < 8; col++) { var bit = (BYTES[col] >> (7 - r)) & 1, el = c.bm[r * 8 + col]; el.textContent = bit; el.classList.toggle("on", !!bit); } labels[r].textContent = "b" + (7 - r); });
          });
        } },
      { t: "S-блок як логічна схема — завжди однаковий час", d: "S-блок обчислюється фіксованою послідовністю AND, XOR, NOT над регістрами-площинами. Жодних звернень до таблиць за секретним індексом — час виконання <b>однаковий для будь-яких даних і ключа</b>. Кешу нічого «розповідати».",
        run: function (S) {
          var side = S.$("#side2");
          var ops = ["t₁ = b₇ ⊕ b₅", "t₂ = b₆ ∧ t₁", "t₃ = ¬(b₄ ⊕ t₂)", "…≈ 100 логічних операцій…", "y₀…y₇ готові для всіх 8 блоків"];
          return S.stagger(ops, function (t) { var e = S.add('<span class="tzs-chip hot tzs-mono">' + t + "</span>", side); return S.pop(e); }, 200).then(function () {
            var tb = S.add('<div class="tzs-node ok"><small>час для будь-яких входів</small><div class="tzs-col" style="gap:4px;align-items:stretch;margin-top:6px"><div class="tzs-bar"><i style="width:0;background:var(--tz-ok)"></i></div><div class="tzs-bar"><i style="width:0;background:var(--tz-ok)"></i></div><div class="tzs-bar"><i style="width:0;background:var(--tz-ok)"></i></div></div></div>', side);
            return S.show(tb).then(function () { return S.all(Array.prototype.map.call(tb.querySelectorAll(".tzs-bar i"), function (b) { return S.bar(b, 70, 900); })); });
          });
        } },
      { t: "SIMD множить ефект", d: "На 64-бітному регістрі одна операція обробляє 64 блоки, з AVX2 — 256, з AVX-512 — <b>512 блоків</b> за інструкцію. Bit-slicing дає і стійкість до кеш-атак, і високу пропускну здатність, тому розробники шифрів дедалі частіше закладають таку реалізацію ще на етапі проєктування.",
        run: function (S) {
          var side = S.$("#side2");
          var w = S.add('<div class="tzs-node"><small>блоків за одну інструкцію</small><span class="tzs-big" id="simd">8</span><small id="simdL">8-бітний приклад</small></div>', side);
          return S.show(w).then(function () {
            var chain = Promise.resolve();
            [[64, "регістр 64 біти"], [256, "AVX2"], [512, "AVX-512"]].forEach(function (x) { chain = chain.then(function () { S.text("#simdL", x[1]); return S.count("#simd", +S.$("#simd").textContent, x[0], 600); }); });
            return chain.then(function () { S.cls(w, "ok"); return S.pulse(w, "ok"); });
          });
        } }
    ]
  });
})();
