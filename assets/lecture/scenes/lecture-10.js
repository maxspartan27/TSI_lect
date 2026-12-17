/* Лекція 10 · SHA-256: доповнення, ланцюжок Меркла — Дамґарда, лавинний ефект */
(function () {
  var C = window.TZC;
  var M1 = "Технології захисту інформації. Лекція 10: геш-функції";
  var M2 = "Технології захисту інформації. Лекція 11: геш-функції";
  var T1 = C.sha256Trace(M1), T2 = C.sha256Trace(M2);
  var B1 = C.utf8(M1).length, PAD = T1.padded, NB = PAD.length / 64;
  var IV = "6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19";
  var H1 = C.toHex(T1.out), H2 = C.toHex(T2.out);
  function bits(hex) { var o = []; for (var i = 0; i < hex.length; i++) { var v = parseInt(hex[i], 16); for (var j = 3; j >= 0; j--) o.push((v >> j) & 1); } return o; }
  var BA = bits(H1), BB = bits(H2), DIFF = BA.reduce(function (n, b, i) { return n + (b !== BB[i] ? 1 : 0); }, 0);
  var short = function (h) { return h.slice(0, 16) + "…" + h.slice(-8); };

  function bitGrid(S, parent, title, arr, id) {
    var w = S.add('<div class="tzs-col" style="gap:6px"><span class="tzs-lbl">' + title + '</span><div class="tzs-grid" id="' + id + '" style="grid-template-columns:repeat(16,11px);gap:2px"></div></div>', parent);
    var g = w.querySelector(".tzs-grid");
    return arr.map(function (b) { return S.add('<span class="tzs-cell ' + (b ? "on" : "") + '" style="--cw:11px;--ch:11px;border-radius:3px;border-width:1px;opacity:0"></span>', g); });
  }

  TZS.define(10, {
    height: "450px", heightMobile: "700px",
    intro: { t: "Як SHA-256 «перемелює» повідомлення", d: "Повідомлення будь-якої довжини перетворюється на 256 біт. Подивимося на внутрішній конвеєр і на те, що відбувається, коли змінюється одна цифра." },
    note: "Усі значення — справжній SHA-256 (FIPS 180-4) рядка у кодуванні UTF-8.",
    setup: function (S) {
      S.add('<div class="tzs-node" style="margin-bottom:12px;text-align:left"><small>повідомлення</small><span class="tzs-mono" id="msg" style="font-size:.9rem">' + S.esc(M1) + '</span></div>');
      S.add('<div id="work"></div>');
      return { work: S.$("#work") };
    },
    steps: [
      { t: "Текст → байти UTF-8", d: "Кириличні літери в UTF-8 займають по 2 байти, тому " + M1.length + " символів дають <b>" + B1 + " байти</b>. Геш-функція працює саме з байтами.",
        run: function (S, c) {
          c.work.innerHTML = '<div style="overflow-x:auto"><div class="tzs-col" id="blocks" style="gap:6px;align-items:flex-start;width:max-content;margin:0 auto"></div></div><div class="tzs-row" id="legend" style="gap:8px;margin-top:8px"></div>';
          c.cells = [];
          for (var b = 0; b < NB; b++) {
            var r = S.add('<div style="display:flex;gap:2px;align-items:center"><span class="tzs-lbl" style="width:70px">блок ' + (b + 1) + "</span></div>", S.$("#blocks"));
            for (var i = 0; i < 64; i++) c.cells.push(S.add('<span class="tzs-cell" style="--cw:9px;--ch:20px;border-radius:2px;border-width:1px;opacity:.15"></span>', r));
          }
          var msg = c.cells.slice(0, B1);
          return S.stagger(msg, function (el) { el.classList.add("on"); return S.anim(el, [{ opacity: .15 }, { opacity: 1 }], 150); }, 12);
        } },
      { t: "Доповнення до кратного 512 біт", d: "Додається біт «1» (байт 0x80), нулі та 64-бітна довжина повідомлення (" + B1 * 8 + " біт). Разом — <b>" + PAD.length + " байтів = " + NB + " блоки по 512 біт</b>. Довжина в кінці захищає від частини атак на розширення.",
        run: function (S, c) {
          var pad = c.cells.slice(B1);
          S.html("#legend", '<span class="tzs-chip hot">дані</span><span class="tzs-chip" style="color:var(--tz-warn)">0x80</span><span class="tzs-chip">нулі</span><span class="tzs-chip ok">довжина (64 біти)</span>');
          return S.stagger(pad, function (el, i) {
            var abs = B1 + i;
            if (abs === B1) el.style.background = "var(--tz-warn)";
            else if (abs >= PAD.length - 8) { el.classList.add("okf"); }
            return S.anim(el, [{ opacity: .15 }, { opacity: abs >= PAD.length - 8 || abs === B1 ? 1 : .45 }], 150);
          }, 10);
        } },
      { t: "Блок 1: функція стиснення", d: "Стан починається з фіксованого вектора IV (дробові частини квадратних коренів перших простих чисел). Функція стиснення f змішує IV з блоком 1 за 64 раунди і дає проміжний стан H₁.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-row" id="chain" style="gap:10px"></div>';
          var ch = S.$("#chain");
          c.iv = S.add('<div class="tzs-node"><small>IV</small><span class="v" style="font-size:.72rem">' + short(IV) + "</span></div>", ch);
          c.m1 = S.add('<div class="tzs-node" style="opacity:0"><small>блок 1</small><b>512 біт</b></div>', ch);
          c.f1 = S.add('<div class="tzs-node" style="opacity:0"><small>f</small><b>64 раунди</b></div>', ch);
          c.h1 = S.add('<div class="tzs-node" style="opacity:0"><small>H₁</small><span class="v" style="font-size:.72rem">' + short(T1.states[0]) + "</span></div>", ch);
          return S.show(c.m1).then(function () { return S.show(c.f1); }).then(function () {
            return S.all([S.fly(c.iv, c.f1, "IV"), S.fly(c.m1, c.f1, "M₁", { cls: "warn" })]);
          }).then(function () { S.cls(c.f1, "hot"); return S.pulse(c.f1); }).then(function () { return S.show(c.h1); });
        } },
      { t: "Блок 2 → підсумковий геш", d: "H₁ стає «ключем» для наступного блоку — це і є конструкція <b>Меркла — Дамґарда</b>: f(H₁, M₂) = H₂. Останній стан і є SHA-256 повідомлення.",
        run: function (S, c) {
          var ch = S.$("#chain");
          var m2 = S.add('<div class="tzs-node" style="opacity:0"><small>блок 2</small><b>512 біт</b></div>', ch);
          var f2 = S.add('<div class="tzs-node" style="opacity:0"><small>f</small><b>64 раунди</b></div>', ch);
          var h2 = S.add('<div class="tzs-node" style="opacity:0;flex-basis:100%;max-width:640px"><small>SHA-256</small><span class="v" style="font-size:.8rem">' + H1 + "</span></div>", ch);
          S.cls(c.f1, "hot", false);
          return S.show(m2).then(function () { return S.show(f2); }).then(function () {
            return S.all([S.fly(c.h1, f2, "H₁"), S.fly(m2, f2, "M₂", { cls: "warn" })]);
          }).then(function () { S.cls(f2, "hot"); return S.show(h2); }).then(function () { S.cls(h2, "ok"); return S.pulse(h2, "ok"); });
        } },
      { t: "Міняємо одну цифру: «10» → «11»", d: "Друге повідомлення відрізняється одним символом (а в бітах — лише одним бітом байта «0» → «1»). Обчислюємо його геш.",
        run: function (S, c) {
          S.html("#msg", S.esc(M1.slice(0, M1.indexOf("10"))) + '<span class="tzs-hl">11</span>' + S.esc(M1.slice(M1.indexOf("10") + 2)));
          c.work.innerHTML = '<div class="tzs-col" style="gap:6px"><div class="tzs-node" style="max-width:640px;width:100%"><small>SHA-256 («…10…»)</small><span class="v" style="font-size:.78rem">' + H1 + '</span></div><div class="tzs-node" id="hB" style="max-width:640px;width:100%;opacity:0"><small>SHA-256 («…11…»)</small><span class="v" style="font-size:.78rem;color:var(--tz-bad)">' + H2 + "</span></div></div>";
          return S.show("#hB", 600).then(function () { return S.pulse(S.$("#hB"), "bad"); });
        } },
      { t: "Лавинний ефект: " + DIFF + " з 256 біт", d: "Порівнюємо геші побітово: змінилося <b>" + DIFF + " біт</b> — близько половини, як для випадкової пари. За гешем неможливо здогадатися, наскільки «близькі» вхідні дані.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-row" id="bg" style="gap:22px;align-items:flex-start"></div>';
          var w = S.$("#bg");
          var a = bitGrid(S, w, "геш «…10…»", BA, "ga"), b = bitGrid(S, w, "геш «…11…»", BB, "gb");
          var dg = bitGrid(S, w, "різниця (XOR)", BA.map(function (x, i) { return x ^ BB[i]; }), "gd");
          dg.forEach(function (el) { if (el.classList.contains("on")) { el.classList.remove("on"); el.classList.add("diff"); } });
          var cnt = S.add('<div class="tzs-node"><small>змінених біт</small><span class="tzs-big" id="dc">0</span><small>з 256</small></div>', w);
          return S.stagger([a, b, dg], function (arr) { return S.stagger(arr, function (el) { return S.anim(el, [{ opacity: 0 }, { opacity: 1 }], 120); }, 2); }, 300).then(function () { return S.count("#dc", 0, DIFF, 900); });
        } },
      { t: "Навіщо це потрібно", d: "Лавинний ефект — практична умова стійкості до <b>прообразу</b> і <b>колізій</b>: щоб знайти повідомлення під заданий геш, доводиться перебирати ~2²⁵⁶ варіантів, а пару з однаковим гешем — ~2¹²⁸ (парадокс днів народження).",
        run: function (S) { return S.pulse(S.$("#dc"), "ok"); } }
    ]
  });
})();
