/* Лекція 12 · Повний перебір ключів: 40, 56, 80 і 128 біт при 10¹² спроб/с */
(function () {
  var RATE = 1e12, YEAR = 365.25 * 24 * 3600, UNIVERSE = 1.38e10 * YEAR;
  var KEYS = [
    { n: 40, t: "40 біт", s: "експортні шифри 1990-х" },
    { n: 56, t: "56 біт", s: "DES" },
    { n: 80, t: "80 біт", s: "застарілий мінімум" },
    { n: 128, t: "128 біт", s: "AES-128, «Калина»" }
  ];
  KEYS.forEach(function (k) { k.avg = Math.pow(2, k.n - 1) / RATE; });
  var SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  function sci(x) {
    if (x < 1000) return (Math.round(x * 100) / 100).toString().replace(".", ",");
    var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
    return m.toFixed(1).replace(".", ",") + "·10" + String(e).split("").map(function (c) { return SUP[c]; }).join("");
  }
  function human(sec) {
    if (sec < 60) return sci(sec) + " с";
    if (sec < 3600) return sci(sec / 60) + " хв";
    if (sec < 86400 * 2) return sci(sec / 3600) + " год";
    if (sec < YEAR) return sci(sec / 86400) + " діб";
    return sci(sec / YEAR) + " років";
  }
  var MILES = [
    { t: 1, l: "1 секунда" }, { t: 11 * 3600, l: "11 годин" }, { t: 1e6 * YEAR, l: "1 мільйон років" }, { t: UNIVERSE, l: "вік Всесвіту (1,38·10¹⁰ років)" }
  ];

  function setClock(S, c, sec) {
    c.clock = sec;
    S.text(c.clk, human(sec), false);
    var ps = [];
    KEYS.forEach(function (k, i) {
      var f = Math.min(1, sec / k.avg), row = c.rows[i];
      ps.push(S.bar(row.bar, Math.max(f * 100, f > 0 ? 0.6 : 0), 1200));
      row.pct.textContent = f >= 1 ? "ключ знайдено" : (f * 100 < 0.01 ? "< 0,01 %" : (f * 100).toFixed(f < 0.1 ? 3 : 1).replace(".", ",") + " %");
      if (f >= 1 && !row.done) { row.done = true; S.cls(row.el, "bad"); row.el.querySelector(".tzs-chip").className = "tzs-chip bad"; row.el.querySelector(".tzs-chip").textContent = "зламано"; ps.push(S.pulse(row.el, "bad")); }
    });
    return Promise.all(ps);
  }
  function tickClock(S, c, to) {
    var from = Math.max(c.clock, 0.01);
    if (S.instant) return setClock(S, c, to);
    var steps = 14, chain = Promise.resolve();
    for (var i = 1; i <= steps; i++) (function (i) {
      chain = chain.then(function () {
        var v = Math.exp(Math.log(from) + (Math.log(to) - Math.log(from)) * i / steps);
        return S.all([setClock(S, c, v), S.wait(110)]);
      });
    })(i);
    return chain;
  }

  TZS.define(12, {
    height: "440px", heightMobile: "640px",
    intro: { t: "Чотири ключі — один атакувальник", d: "Атакувальник перебирає <b>10¹² ключів за секунду</b> (велика GPU-ферма). У середньому ключ знаходиться після перебору половини простору: T = 2ⁿ⁻¹ / 10¹²." },
    note: "Шкала часу логарифмічна. Розрахунок: середній час = 2ⁿ⁻¹ / 10¹² с; рік = 365,25 доби.",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="margin-bottom:14px"><div><span class="tzs-lbl">Час атаки</span><span class="tzs-big" id="clk">0 с</span></div><div style="text-align:right"><span class="tzs-lbl">Швидкість</span><span class="tzs-val" style="font-size:1.05rem">10¹² ключів/с</span></div></div>');
      var rows = KEYS.map(function (k) {
        var el = S.add('<div class="tzs-node" style="text-align:left;margin-bottom:8px;display:grid;grid-template-columns:minmax(120px,1fr) 3fr auto;gap:12px;align-items:center"><div><b>' + k.t + '</b><small>' + k.s + '</small></div><div><div class="tzs-spread tzs-small" style="margin-bottom:4px"><span>простір 2<sup>' + k.n + "</sup> ≈ " + sci(Math.pow(2, k.n)) + "</span><span>в середньому " + human(k.avg) + '</span></div><div class="tzs-bar"><i></i></div></div><div class="tzs-col" style="gap:3px;align-items:flex-end"><span class="tzs-chip">тримається</span><span class="tzs-small tzs-mono" data-p>0 %</span></div></div>');
        return { el: el, bar: el.querySelector(".tzs-bar i"), pct: el.querySelector("[data-p]"), done: false };
      });
      return { rows: rows, clk: S.$("#clk"), clock: 0 };
    },
    steps: [
      { t: "Ключовий простір росте експоненційно", d: "Кожен додатковий біт ключа <b>подвоює</b> кількість варіантів. 128 біт — це не «в 3,2 раза більше», ніж 40, а в 2⁸⁸ ≈ 3·10²⁶ раза.",
        run: function (S, c) { return S.stagger(c.rows.map(function (r) { return r.el; }), function (e) { return S.show(e, 400, "translateX(-14px)"); }, 120); } },
      { t: "Через 1 секунду", d: "40-бітний ключ знайдено в середньому за <b>" + human(KEYS[0].avg) + "</b>. Інші майже не зрушили.",
        run: function (S, c) { return tickClock(S, c, MILES[0].t); } },
      { t: "Через 11 годин: DES впав", d: "56 біт DES — в середньому <b>" + human(KEYS[1].avg) + "</b>. Ще 1998 року спеціалізована машина EFF DES Cracker знайшла ключ DES за 56 годин. Саме тому DES замінили на 3DES, а згодом на AES.",
        run: function (S, c) { return tickClock(S, c, MILES[1].t); } },
      { t: "Через мільйон років", d: "80-бітний ключ «тримається» в середньому <b>" + human(KEYS[2].avg) + "</b>. Для однієї ферми це довго, але в 1000 разів потужніший атакувальник впорається за ~19 років. Тому для нових систем 80 біт вважають недостатніми.",
        run: function (S, c) { return tickClock(S, c, MILES[2].t); } },
      { t: "Через вік Всесвіту", d: "128 біт: в середньому <b>" + human(KEYS[3].avg) + "</b>. За 13,8 млрд років перебрано мізерну частку простору. Повний перебір тут фізично безглуздий.",
        run: function (S, c) { return tickClock(S, c, MILES[3].t).then(function () { S.cls(c.rows[3].el, "ok"); var ch = c.rows[3].el.querySelector(".tzs-chip"); ch.className = "tzs-chip ok"; ch.textContent = "стійкий"; return S.pulse(c.rows[3].el, "ok"); }); } },
      { t: "Обчислювальна безпека", d: "Шифр вважають обчислювально стійким, якщо <b>найкраща відома атака</b> потребує ресурсів, що перевищують можливості противника протягом усього строку життя секрету. Повний перебір — лише верхня межа: криптоаналіз шукає коротші шляхи.",
        run: function (S, c) { return S.pulse(c.clk); } }
    ]
  });
})();
