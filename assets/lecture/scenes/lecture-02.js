/* Лекція 2 · Класифікація інформації за режимом доступу + трискладовий тест */
(function () {
  var BINS = [
    { id: "open", ic: "🌐", t: "Відкрита", s: "доступ для всіх" },
    { id: "conf", ic: "🔐", t: "Конфіденційна", s: "режим визначає власник" },
    { id: "secret", ic: "🛡️", t: "Таємна", s: "таємниця за законом" },
    { id: "service", ic: "📁", t: "Службова", s: "гриф «ДСК»" }
  ];
  var DOCS = [
    { ic: "🌿", t: "Дані про стан довкілля в місті", bin: "open", why: "Екологічну інформацію закон забороняє відносити до ІзОД." },
    { ic: "🛒", t: "База клієнтів інтернет-магазину", bin: "conf", why: "Персональні дані: режим доступу встановлює власник." },
    { ic: "🧪", t: "Рецептура соусу (ноу-хау компанії)", bin: "conf", why: "Комерційна таємниця юридичної особи." },
    { ic: "🩺", t: "Діагноз у медичній картці пацієнта", bin: "secret", why: "Лікарська таємниця — різновид професійної." },
    { ic: "🏦", t: "Виписка з банківського рахунку", bin: "secret", why: "Банківська таємниця." },
    { ic: "🎖️", t: "План оборонного об'єкта «Цілком таємно»", bin: "secret", why: "Державна таємниця, гриф встановлює закон." },
    { ic: "📝", t: "Доповідна записка з рекомендаціями до рішення", bin: "service", why: "Внутрішньовідомча кореспонденція — гриф «ДСК»." }
  ];

  function sortDocs(S, c, idx) {
    var chain = Promise.resolve();
    idx.forEach(function (i) {
      chain = chain.then(function () {
        var d = DOCS[i], card = c.card;
        card.innerHTML = '<small>вхідний документ</small><div style="font-size:30px;line-height:1.2">' + d.ic + "</div><b>" + d.t + '</b><span class="tzs-small">' + d.why + "</span>";
        card.className = "tzs-node hot";
        return S.show(card, 450).then(function () { return S.wait(700); }).then(function () {
          var bin = c.bins[d.bin];
          return S.fly(card, bin.el, d.ic + " " + d.t.split(" ").slice(0, 2).join(" ") + "…", { ms: 900 }).then(function () {
            var chip = S.add('<span class="tzs-chip">' + d.ic + " " + d.t + "</span>", bin.list);
            bin.n++; S.text(bin.cnt, String(bin.n));
            card.className = "tzs-node dim";
            return S.all([S.pop(chip), S.pulse(bin.el, d.bin === "open" ? "ok" : "")]);
          });
        });
      });
    });
    return chain;
  }

  TZS.define(2, {
    height: "470px", heightMobile: "640px",
    intro: { t: "Сім документів — чотири режими доступу", d: "Вся інформація поділяється на <b>відкриту</b> та <b>інформацію з обмеженим доступом</b>, яка буває рівно трьох видів: конфіденційна, таємна і службова." },
    setup: function (S) {
      S.add('<div class="tzs-row" style="margin-bottom:16px;min-height:150px"><div class="tzs-node" id="card" style="max-width:420px;opacity:0"></div></div>');
      var row = S.add('<div class="tzs-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px"></div>');
      var bins = {};
      BINS.forEach(function (b) {
        var el = S.add('<div class="tzs-node" style="text-align:left;min-height:150px"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + b.ic + " " + b.t + '</b><span class="tzs-big" style="font-size:1.3rem">0</span></div><small>' + b.s + '</small><div class="tzs-col" style="align-items:flex-start;gap:5px;margin-top:8px"></div></div>', row);
        bins[b.id] = { el: el, cnt: el.querySelector(".tzs-big"), list: el.querySelector(".tzs-col"), n: 0 };
      });
      S.add('<div class="tzs-node" id="test" style="display:none;margin-top:14px;text-align:left"></div>');
      return { card: S.$("#card"), bins: bins, test: S.$("#test") };
    },
    steps: [
      { t: "Відкрита інформація", d: "Будь-яка інформація, яку закон не відніс до ІзОД, — <b>відкрита</b>. А дані про довкілля, аварії чи використання бюджетних коштів обмежувати взагалі заборонено.",
        run: function (S, c) { return sortDocs(S, c, [0]); } },
      { t: "Конфіденційна: вирішує власник", d: "Відомості про фізичну особу та інформація юридичних осіб (крім суб'єктів владних повноважень): персональні дані, комерційна таємниця, ноу-хау. Режим доступу встановлює <b>сам власник</b>, наприклад договором NDA.",
        run: function (S, c) { return sortDocs(S, c, [1, 2]); } },
      { t: "Таємна: режим встановлює закон", d: "Державна, професійна (лікарська, адвокатська), банківська таємниця, таємниця досудового розслідування. Для державної таємниці є три грифи: «Особливої важливості», «Цілком таємно», «Таємно».",
        run: function (S, c) { return sortDocs(S, c, [3, 4, 5]); } },
      { t: "Службова: гриф «ДСК»", d: "Внутрішньовідомча кореспонденція, доповідні записки, рекомендації до прийняття рішень, що <b>не є</b> державною таємницею. Гриф — «Для службового користування».",
        run: function (S, c) { return sortDocs(S, c, [6]); } },
      { t: "Трискладовий тест для доповідної записки", d: "Обмежити доступ можна лише за <b>сукупності</b> трьох умов (ч. 2 ст. 6 ЗУ «Про доступ до публічної інформації»). Якщо хоч одна не виконується — інформація має бути відкритою.",
        run: function (S, c) {
          var t = c.test;
          t.style.display = "block";
          t.innerHTML = '<small>трискладовий тест · «Доповідна записка з рекомендаціями до рішення»</small><div class="tzs-col" id="checks" style="align-items:stretch;gap:8px;margin-top:8px"></div><div id="verdict" style="margin-top:10px;opacity:0"></div>';
          var items = ["1. Законний інтерес (національна безпека, громадський порядок, права інших осіб…)", "2. Розголошення може завдати істотної шкоди цьому інтересу", "3. Шкода від розголошення переважає суспільний інтерес"];
          var host = t.querySelector("#checks");
          return S.show(t, 450).then(function () {
            var chain = Promise.resolve();
            items.forEach(function (txt) {
              chain = chain.then(function () {
                var r = S.add('<div class="tzs-spread" style="padding:8px 12px;border-radius:10px;border:1px solid var(--tz-line)"><span class="tzs-small" style="color:var(--tz-text)">' + txt + '</span><span class="tzs-chip">перевірка…</span></div>', host);
                return S.show(r, 350).then(function () { return S.wait(500); }).then(function () {
                  var chip = r.querySelector(".tzs-chip");
                  chip.className = "tzs-chip ok"; chip.textContent = "✓ виконано";
                  return S.pop(chip);
                });
              });
            });
            return chain.then(function () {
              var v = t.querySelector("#verdict");
              v.innerHTML = '<span class="tzs-chip ok" style="font-size:.85rem">⇒ Обмежити доступ: гриф «Для службового користування»</span>';
              S.cls(t, "ok");
              return S.show(v, 400);
            });
          });
        } }
    ]
  });
})();
