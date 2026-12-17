/* Лекція 13 · LFSR з многочленом x⁴ + x³ + 1: такти, період 15, слабкість (Берлекемп — Мессі) */
(function () {
  var SEED = [1, 0, 0, 1]; // зліва направо: s(n+3) s(n+2) s(n+1) s(n)
  function step(r) { var fb = r[0] ^ r[3]; return { out: r[3], fb: fb, next: [fb, r[0], r[1], r[2]] }; }
  var SEQ = [], STATES = [], r = SEED.slice();
  for (var i = 0; i < 15; i++) { STATES.push(r.join("")); var s = step(r); SEQ.push(s.out); r = s.next; }
  var PERIOD_OK = r.join("") === SEED.join("");
  var ONES = SEQ.filter(function (b) { return b; }).length;

  function tick(S, c, slow) {
    var st = step(c.reg), cells = c.cells;
    if (S.instant || !slow) {
      c.reg = st.next;
      cells.forEach(function (el, i) { el.textContent = c.reg[i]; el.classList.toggle("on", !!c.reg[i]); });
      addOut(S, c, st.out, false);
      return Promise.resolve();
    }
    S.cls(cells[0], "hot"); S.cls(cells[3], "hot"); S.cls(c.xor, "hot");
    return S.all([S.fly(cells[0], c.xor, String(c.reg[0]), { ms: 500, cls: "warn" }), S.fly(cells[3], c.xor, String(c.reg[3]), { ms: 500, cls: "warn" })]).then(function () {
      S.text(c.xorV, c.reg[0] + " ⊕ " + c.reg[3] + " = " + st.fb);
      return S.fly(cells[3], c.out, String(st.out), { ms: 600, arc: -30 });
    }).then(function () {
      var pitch = cells[1].getBoundingClientRect().left - cells[0].getBoundingClientRect().left;
      return S.all(cells.slice(0, 3).map(function (el) { return S.anim(el, [{ transform: "none" }, { transform: "translateX(" + pitch + "px)" }], 450, { noCommit: true }); }));
    }).then(function () {
      return S.fly(c.xor, cells[0], String(st.fb), { ms: 500, cls: "ok", arc: -40 });
    }).then(function () {
      c.reg = st.next;
      cells.forEach(function (el, i) { el.textContent = c.reg[i]; el.classList.toggle("on", !!c.reg[i]); el.classList.remove("hot"); });
      S.cls(c.xor, "hot", false);
      addOut(S, c, st.out, true);
      return S.pulse(cells[0], "ok");
    });
  }
  function addOut(S, c, bit, anim) {
    c.outN++;
    var b = S.add('<i class="' + (bit ? "one" : "") + '">' + bit + "</i>", c.stream);
    var stEl = S.add('<span class="tzs-chip tzs-mono" style="padding:2px 7px">' + c.reg.join("") + "</span>", c.states);
    S.$("#oc").textContent = c.outN;
    if (anim) { S.pop(b); S.pop(stEl); }
  }

  TZS.define(13, {
    height: "430px", heightMobile: "640px",
    intro: { t: "Найпростіший генератор псевдовипадкових бітів", d: "Регістр з 4 комірок. На кожному такті крайній правий біт виходить у потік, решта зсуваються вправо, а в звільнену ліву комірку записується XOR бітів-«відводів»." },
    note: "Рекурента sₙ₊₄ = sₙ₊₃ ⊕ sₙ (характеристичний многочлен x⁴ + x³ + 1 примітивний над GF(2)). Початковий стан 1001.",
    setup: function (S) {
      S.add('<div class="tzs-row" style="gap:18px;margin:6px 0 18px;align-items:center">' +
        '<div class="tzs-node" id="xor" style="min-width:0"><small>зворотний зв\'язок</small><span class="v" id="xorV">s₃ ⊕ s₀</span></div>' +
        '<div class="tzs-row" id="reg" style="gap:8px"></div>' +
        '<div class="tzs-op">→</div><div class="tzs-node" id="out" style="min-width:0"><small>вихід</small><b>sₙ</b></div></div>');
      var cells = SEED.map(function (b) { return S.add('<span class="tzs-cell ' + (b ? "on" : "") + '" style="--cw:54px;--ch:54px;font-size:1.3rem">' + b + "</span>", S.$("#reg")); });
      S.add('<div class="tzs-node" style="text-align:left;margin-bottom:10px"><small>вихідна послідовність · бітів: <span id="oc">0</span></small><div class="tzs-bits" id="stream" style="justify-content:flex-start;margin-top:6px;min-height:24px"></div></div>');
      S.add('<div class="tzs-node" style="text-align:left"><small>стани регістра після кожного такту</small><div class="tzs-row" id="states" style="justify-content:flex-start;gap:5px;margin-top:6px;min-height:26px"></div></div>');
      return { reg: SEED.slice(), cells: cells, xor: S.$("#xor"), xorV: S.$("#xorV"), out: S.$("#out"), stream: S.$("#stream"), states: S.$("#states"), outN: 0 };
    },
    steps: [
      { t: "Такт 1: відводи, вихід, зсув", d: "XOR крайніх бітів дає новий лівий біт, правий біт виходить у потік, решта зсувається. Жодної «справжньої» випадковості — лише детермінована лінійна операція.",
        run: function (S, c) { return tick(S, c, true); } },
      { t: "Такти 2–4", d: "Усе повторюється. Вихідна послідовність виглядає хаотично, але повністю визначається початковим станом і відводами.",
        run: function (S, c) { return tick(S, c, true).then(function () { return tick(S, c, true); }).then(function () { return tick(S, c, true); }); } },
      { t: "Такти 5–15: регістр повертається в 1001", d: "Після 15 тактів стан знову 1001 — період <b>15 = 2⁴ − 1</b>. Регістр пройшов усі ненульові стани: це максимальний період, бо многочлен x⁴ + x³ + 1 примітивний.",
        run: function (S, c) {
          var chain = Promise.resolve();
          for (var k = 0; k < 11; k++) chain = chain.then(function () { return tick(S, c, false).then(function () { return S.wait(160); }); });
          return chain.then(function () { S.cls(S.$("#reg"), "ok"); var last = c.states.lastElementChild; if (last) last.className = "tzs-chip ok tzs-mono"; return S.pulse(c.cells[0], PERIOD_OK ? "ok" : "bad"); });
        } },
      { t: "Статистика виглядає добре", d: "За період: <b>" + ONES + " одиниць і " + (15 - ONES) + " нулів</b> — майже ідеальний баланс; серії однакових бітів різної довжини трапляються «як випадково». LFSR проходить прості статистичні тести.",
        run: function (S, c) { return S.stagger(Array.prototype.slice.call(c.stream.children), function (b) { return S.pulse(b); }, 40); } },
      { t: "Але криптографічно LFSR слабкий", d: "Алгоритм Берлекемпа — Мессі відновлює відводи регістра довжини L лише за <b>2L = 8</b> вихідними бітами. Після цього атакувальник передбачає весь потік. Тому LFSR комбінують нелінійно або використовують CSPRNG.",
        run: function (S, c) {
          var bits = Array.prototype.slice.call(c.stream.children, 0, 8);
          bits.forEach(function (b) { b.classList.add("hot"); });
          return S.stagger(bits, function (b) { return S.pulse(b, "bad"); }, 80).then(function () { S.cls(c.xor, "bad"); return S.shake(c.xor); });
        } }
    ]
  });
})();
