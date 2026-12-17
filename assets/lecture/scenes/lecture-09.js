/* Лекція 9 · RSA: генерація ключів, розширений Евклід, шифрування, «піднесення квадратом і множенням», факторизація */
(function () {
  var C = window.TZC;
  var p = 61, q = 53, n = p * q, phi = (p - 1) * (q - 1), e = 17;
  var EG = C.egcdTrace(e, phi), d = Number(EG.inv);
  var AB = "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ";
  var MSG = "КЛЮЧ";
  var M = MSG.split("").map(function (ch) { return AB.indexOf(ch) + 1; });
  var CT = M.map(function (m) { return Number(C.modPow(m, e, n)); });

  function kv(label, id, extra) { return '<div class="tzs-node" id="' + id + 'B" style="opacity:0"><small>' + label + '</small><span class="v" id="' + id + '">' + (extra || "") + "</span></div>"; }

  TZS.define(9, {
    height: "470px", heightMobile: "760px",
    intro: { t: "Класичний приклад: p = 61, q = 53", d: "Маленькі числа — щоб усе можна було перевірити вручну. Справжні ключі RSA мають модуль 2048–4096 біт." },
    note: "Навчальний приклад без доповнення (padding). У реальному RSA повідомлення обов'язково доповнюють за схемами OAEP або PSS.",
    setup: function (S) {
      S.add('<div class="tzs-row" style="gap:10px;margin-bottom:12px">' + kv("прості p, q", "pq") + '<div class="tzs-op">→</div>' + kv("модуль n = p·q", "n") + '<div class="tzs-op">→</div>' + kv("φ(n) = (p−1)(q−1)", "phi") + '<div class="tzs-op">→</div>' + kv("відкритий e", "e") + '<div class="tzs-op">→</div>' + kv("секретний d", "d") + "</div>");
      S.add('<div class="tzs-row" style="gap:12px;margin-bottom:12px"><div class="tzs-node" id="pub" style="opacity:0"><small>🔓 відкритий ключ</small><span class="v">(e, n) = (17, 3233)</span></div><div class="tzs-node" id="priv" style="opacity:0"><small>🔐 секретний ключ</small><span class="v">(d, n) = (' + d + ", 3233)</span></div></div>");
      S.add('<div id="work"></div>');
      return { work: S.$("#work") };
    },
    steps: [
      { t: "Два простих числа і модуль", d: "Обираємо прості <b>p = 61</b> і <b>q = 53</b> та тримаємо їх у секреті. Їх добуток <b>n = 3233</b> буде відкритим.",
        run: function (S) {
          S.text("#pq", "61, 53");
          return S.show("#pqB").then(function () { return S.show("#nB"); }).then(function () { return S.count("#n", 0, n, 900); });
        } },
      { t: "Функція Ейлера φ(n)", d: "φ(n) = (p − 1)(q − 1) = 60 · 52 = <b>3120</b> — кількість чисел, менших за n і взаємно простих з ним. Обчислити φ(n) легко лише тому, хто знає p і q.",
        run: function (S) { return S.show("#phiB").then(function () { return S.count("#phi", 0, phi, 900); }); } },
      { t: "Відкритий показник e = 17", d: "e має бути взаємно простим з φ(n): НСД(17, 3120) = 1 ✓. На практиці найчастіше беруть e = 65537.",
        run: function (S) { S.text("#e", "17 (НСД = 1)"); return S.show("#eB"); } },
      { t: "Секретний показник: розширений алгоритм Евкліда", d: "Шукаємо d таке, що e · d ≡ 1 (mod φ(n)). Розширений Евклід дає <b>d = " + d + "</b>. Перевірка: 17 · " + d + " = " + (17 * d) + " = " + Math.floor(17 * d / phi) + " · 3120 + 1 ✓",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="eg" style="grid-template-columns:repeat(5,minmax(60px,110px));gap:4px;justify-content:center"><span class="tzs-lbl">q</span><span class="tzs-lbl">r₀</span><span class="tzs-lbl">r₁</span><span class="tzs-lbl">t₀</span><span class="tzs-lbl">t₁</span></div>';
          var g = S.$("#eg");
          var items = [];
          EG.rows.forEach(function (r) { [r.q, r.r0, r.r1, r.t0, r.t1].forEach(function (v) { items.push(S.add('<span class="tzs-cell" style="--cw:100%;--ch:28px;opacity:0">' + String(v) + "</span>", g)); }); });
          return S.stagger(items, function (el) { return S.show(el, 220, "scale(.7)"); }, 35).then(function () {
            S.html("#d", d + " ✓"); return S.show("#dB");
          }).then(function () { S.cls(S.$("#dB"), "ok"); return S.all([S.show("#pub"), S.show("#priv")]); });
        } },
      { t: "Шифрування: c = mᵉ mod n", d: "Повідомлення «КЛЮЧ» кодуємо номерами літер в абетці: " + M.join(", ") + ". Кожне число шифруємо відкритим ключем — це може зробити будь-хто.",
        run: function (S, c) {
          c.work.innerHTML = '<div class="tzs-grid" id="enc" style="grid-template-columns:repeat(4,minmax(70px,140px));gap:10px;justify-content:center"></div>';
          var g = S.$("#enc"); c.cols = [];
          MSG.split("").forEach(function (ch, i) {
            var col = S.add('<div class="tzs-col" style="gap:6px"><span class="tzs-cell on" style="--cw:46px;--ch:46px;font-size:1.2rem">' + ch + '</span><span class="tzs-val">m = ' + M[i] + '</span><span class="tzs-node" style="min-width:0;padding:6px 10px"><small>c</small><span class="v" data-c>…</span></span><span class="tzs-node" style="min-width:0;padding:6px 10px;opacity:0" data-dec><small>cᵈ mod n</small><span class="v">…</span></span></div>', g);
            c.cols.push(col);
          });
          return S.stagger(c.cols, function (col, i) {
            var v = col.querySelector("[data-c]");
            return S.fly(S.$("#pub"), v, "^17 mod 3233", { ms: 700 }).then(function () { return S.count(v, 0, CT[i], 700); });
          }, 350);
        } },
      { t: "Як швидко піднести до 17-го степеня", d: "e = 17 = 10001₂. «Квадрат і множення»: на кожен біт — піднесення в квадрат, на кожну одиницю — ще множення на m. Замість 16 множень — 5 операцій, а для 2048-бітних показників це різниця між «миттєво» і «ніколи».",
        run: function (S, c) {
          var m0 = M[0], acc = 1, steps = [];
          "10001".split("").forEach(function (b, i) {
            acc = acc * acc % n; var t = "x² → " + acc;
            if (b === "1") { acc = acc * m0 % n; t += ", ×" + m0 + " → " + acc; }
            steps.push({ b: b, t: t, i: i });
          });
          var box = S.add('<div class="tzs-row" id="sam" style="gap:6px;margin-top:14px"></div>', c.work);
          return S.stagger(steps, function (s) {
            var el = S.add('<div class="tzs-node" style="min-width:0;padding:6px 10px;opacity:0"><small>біт ' + s.b + '</small><span class="v" style="font-size:.78rem">' + s.t + "</span></div>", box);
            return S.show(el, 300);
          }, 260);
        } },
      { t: "Розшифрування: m = cᵈ mod n", d: "Лише власник секретного d = " + d + " повертає числа назад: " + CT.map(function (x, i) { return x + "→" + M[i]; }).join(", ") + ". Слово «КЛЮЧ» відновлено.",
        run: function (S, c) {
          return S.stagger(c.cols, function (col, i) {
            var dn = col.querySelector("[data-dec]"), v = dn.querySelector(".v");
            return S.show(dn, 300).then(function () { return S.fly(S.$("#priv"), dn, "^" + d, { ms: 650, cls: "ok" }); }).then(function () { return S.count(v, 0, M[i], 600); }).then(function () { S.cls(dn, "ok"); });
          }, 300);
        } },
      { t: "Стійкість = складність факторизації", d: "Хто розкладе n на множники, той обчислить φ(n) і d. Для 3233 це кілька спроб ділення (знайдено 53 · 61). Для 2048-бітного n відомі алгоритми потребують астрономічного часу — на цьому й тримається RSA.",
        run: function (S, c) {
          var box = S.add('<div class="tzs-node" style="margin-top:12px"><small>атакувальник ділить 3233 на прості числа</small><span class="v" id="fac">…</span></div>', c.work);
          return S.show(box).then(function () {
            var pr = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53], chain = Promise.resolve();
            pr.forEach(function (x) { chain = chain.then(function () { S.$("#fac").textContent = "3233 / " + x + (n % x ? " ✗" : " = 61 ✓"); return S.wait(140); }); });
            return chain.then(function () { S.cls(box, "warn"); return S.pulse(box, "bad"); });
          });
        } }
    ]
  });
})();
