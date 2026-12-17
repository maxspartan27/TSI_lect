/* Лекція 4 · Перебір ключів шифру Цезаря vs абсолютна стійкість одноразового блокнота */
(function () {
  var AB = "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ".split("");
  var N = AB.length; // 33
  var K = 5, PLAIN = "ЗАХИСТ";
  function idx(ch) { return AB.indexOf(ch); }
  function shift(word, k) { return word.split("").map(function (ch) { return AB[(idx(ch) + k + N * 2) % N]; }).join(""); }
  var CIPH = shift(PLAIN, K);
  var OTP_KEY = "ЮЩПАМЕ";
  function vadd(m, k) { return m.split("").map(function (ch, i) { return AB[(idx(ch) + idx(k[i])) % N]; }).join(""); }
  function vsub(c, m) { return c.split("").map(function (ch, i) { return AB[(idx(ch) - idx(m[i]) + N) % N]; }).join(""); }
  var OTP_C = vadd(PLAIN, OTP_KEY);
  var ALT = ["ЗАХИСТ", "ПАРОЛЬ", "СВІТЛО"];

  function cells(S, word, parent, cls) {
    var row = S.add('<div class="tzs-row" style="gap:6px"></div>', parent);
    return word.split("").map(function (ch) { return S.add('<span class="tzs-cell ' + (cls || "") + '" style="--cw:38px;--ch:42px;font-size:1rem">' + ch + "</span>", row); });
  }

  TZS.define(4, {
    height: "480px", heightMobile: "620px",
    intro: { t: "Ключів лише 33 — і це вирок", d: "Шифр Цезаря зсуває кожну літеру на k позицій. Подивимося, як швидко його ламає повний перебір, і чому одноразовий блокнот перебором не зламати взагалі." },
    note: "Український алфавіт: 33 літери (з Ґ, Є, І, Ї, Й, Ь). Ключ Цезаря k = 5.",
    setup: function (S) {
      var top = S.add('<div style="overflow-x:auto;padding-bottom:4px"><div style="position:relative;width:max-content;margin:0 auto"><div class="tzs-row" id="ab1" style="gap:2px;flex-wrap:nowrap;justify-content:flex-start"></div><div style="overflow:hidden;margin-top:4px" id="ab2w"><div class="tzs-row" id="ab2" style="gap:2px;flex-wrap:nowrap;justify-content:flex-start;width:max-content"></div></div></div></div>');
      AB.forEach(function (ch) { S.add('<span class="tzs-cell" style="--cw:22px;--ch:26px;font-size:.72rem;border-radius:5px">' + ch + "</span>", S.$("#ab1")); });
      AB.concat(AB).forEach(function (ch) { S.add('<span class="tzs-cell on" style="--cw:22px;--ch:26px;font-size:.72rem;border-radius:5px">' + ch + "</span>", S.$("#ab2")); });
      var a1 = S.$("#ab1").children;
      S.$("#ab2w").style.width = Math.ceil(a1[a1.length - 1].getBoundingClientRect().right - a1[0].getBoundingClientRect().left) + "px";
      S.$("#ab1").style.width = "max-content";
      var mid = S.add('<div class="tzs-spread" style="margin-top:16px;justify-content:center;gap:28px"><div class="tzs-col"><span class="tzs-lbl">Відкритий текст</span><div id="pw"></div></div><div class="tzs-op">→</div><div class="tzs-col"><span class="tzs-lbl">Шифротекст</span><div id="cw"></div></div></div>');
      var pc = cells(S, PLAIN, S.$("#pw")), cc = cells(S, "······", S.$("#cw"));
      S.add('<div id="bottom" style="margin-top:16px"></div>');
      return { pc: pc, cc: cc, bottom: S.$("#bottom") };
    },
    steps: [
      { t: "Ключ — зсув алфавіту на k = 5", d: "Нижній рядок зсувається на 5 позицій: А → Д, Б → Е… Ключем є лише число зсуву, а отже, можливих ключів усього <b>33</b>.",
        run: function (S) {
          var pitch = S.$("#ab1").children[1].getBoundingClientRect().left - S.$("#ab1").children[0].getBoundingClientRect().left;
          return S.anim(S.$("#ab2"), [{ transform: "translateX(0)" }, { transform: "translateX(" + (-K * pitch) + "px)" }], 1400);
        } },
      { t: "Шифрування: ЗАХИСТ → " + CIPH, d: "Кожна літера замінюється тією, що стоїть під нею у зсунутому алфавіті. Структура мови (частоти, повтори) переходить у шифротекст без змін.",
        run: function (S, c) {
          var chain = Promise.resolve();
          PLAIN.split("").forEach(function (ch, i) {
            chain = chain.then(function () {
              var a = S.$("#ab1").children[idx(ch)];
              S.cls(c.pc[i], "hot"); S.cls(a, "hot");
              return S.fly(c.pc[i], c.cc[i], ch + "→" + CIPH[i], { ms: 600 }).then(function () {
                S.cls(c.pc[i], "hot", false); S.cls(a, "hot", false);
                c.cc[i].classList.add("on");
                return S.text(c.cc[i], CIPH[i]);
              });
            });
          });
          return chain;
        } },
      { t: "Атака: перебираємо всі 33 ключі", d: "Криптоаналітик не знає k, тож просто розшифровує шифротекст кожним можливим зсувом. Комп'ютер робить це за мікросекунди.",
        run: function (S, c) {
          c.bottom.innerHTML = '<div class="tzs-spread" style="margin-bottom:8px"><span class="tzs-lbl">Перебір ключів</span><span class="tzs-val" id="kc">0 / 33</span></div><div class="tzs-grid" id="cand" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:5px"></div>';
          var g = S.$("#cand"), list = [];
          for (var k = 0; k < N; k++) list.push(S.add('<span class="tzs-chip" style="justify-content:space-between;font-family:\'JetBrains Mono\',monospace;opacity:0"><b style="color:var(--tz-muted)">' + k + "</b>" + shift(CIPH, -k) + "</span>", g));
          return S.stagger(list, function (el, i) { S.$("#kc").textContent = (i + 1) + " / 33"; return S.show(el, 250, "scale(.8)"); }, 45);
        } },
      { t: "Лише один варіант має сенс", d: "З 33 кандидатів осмислений тільки «ЗАХИСТ» при k = 5. Ключовий простір у ~5 біт (log₂33) — це нуль стійкості. Шеннон: стійкість починається з <b>ентропії ключа</b>.",
        run: function (S) {
          var all = S.$$("#cand .tzs-chip");
          all.forEach(function (e, i) { e.classList.toggle("tzs-dim", i !== K); });
          all[K].className = "tzs-chip ok";
          return S.pulse(all[K], "ok");
        } },
      { t: "Одноразовий блокнот: ключ довжиною з повідомлення", d: "Тепер кожна літера має власний випадковий зсув: ключ «" + OTP_KEY + "». Шифротекст «" + OTP_C + "» вже не зберігає жодної структури мови.",
        run: function (S, c) {
          c.bottom.innerHTML = '<div class="tzs-col" id="otp" style="align-items:stretch;gap:8px"></div>';
          var o = S.$("#otp");
          var r1 = S.add('<div class="tzs-spread" style="justify-content:center;gap:10px"><span class="tzs-lbl" style="width:150px">Ключ (випадковий)</span><span class="tzs-val" style="letter-spacing:.3em">' + OTP_KEY + "</span></div>", o);
          var r2 = S.add('<div class="tzs-spread" style="justify-content:center;gap:10px"><span class="tzs-lbl" style="width:150px">Шифротекст</span><span class="tzs-val" style="letter-spacing:.3em;color:var(--tz-bad)">' + OTP_C + "</span></div>", o);
          return S.show(r1).then(function () { return S.show(r2); });
        } },
      { t: "Перебір більше не допомагає", d: "Той самий шифротекст «" + OTP_C + "» з різними ключами дає <b>будь-яке</b> повідомлення такої довжини: «ЗАХИСТ», «ПАРОЛЬ», «СВІТЛО»… Шифротекст не несе інформації про відкритий текст — це <b>абсолютна стійкість</b> за Шенноном.",
        run: function (S) {
          var o = S.$("#otp");
          var chain = Promise.resolve();
          ALT.forEach(function (w) {
            chain = chain.then(function () {
              var r = S.add('<div class="tzs-spread" style="justify-content:center;gap:10px"><span class="tzs-small" style="width:150px">ключ «' + vsub(OTP_C, w) + '»</span><span class="tzs-chip ok" style="letter-spacing:.25em;font-family:\'JetBrains Mono\',monospace">' + w + "</span></div>", o);
              return S.show(r, 400);
            });
          });
          return chain;
        } },
      { t: "Ціна абсолютної стійкості", d: "Умова Шеннона: ентропія ключа ≥ ентропії повідомлення. Ключ має бути <b>справді випадковим</b>, <b>не коротшим</b> за повідомлення і використовуватися <b>лише один раз</b>. Тому на практиці застосовують шифри з обчислювальною стійкістю.",
        run: function (S) { return S.stagger(S.$$("#otp .tzs-chip"), function (e) { return S.pulse(e, "ok"); }, 150); } }
    ]
  });
})();
