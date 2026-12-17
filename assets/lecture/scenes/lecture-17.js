/* Лекція 17 · Windows: SAS → Winlogon → LSASS/SAM → маркер доступу → SRM і DACL */
(function () {
  var ACES = [
    { t: "Deny", who: "Студенти", r: "Запис" },
    { t: "Allow", who: "Користувачі", r: "Читання" },
    { t: "Allow", who: "Олександр (власник)", r: "Повний доступ" }
  ];
  function node(id, ic, t, s, extra) { return '<div class="tzs-node" id="' + id + '"' + (extra || "") + '><div style="font-size:22px">' + ic + "</div><b>" + t + "</b><small>" + s + "</small></div>"; }

  function access(S, c, right) {
    var chain = S.fly(c.exp, c.srm, "відкрити: " + right, { ms: 800, cls: "ghost" }).then(function () { S.cls(c.srm, "hot"); });
    var decided = null;
    ACES.forEach(function (a, i) {
      chain = chain.then(function () {
        if (decided) return;
        var el = c.aces[i]; S.cls(el, "hot");
        var groupHit = a.who === "Студенти" || a.who === "Користувачі";
        var rightHit = a.r === right || a.r === "Повний доступ";
        return S.wait(600).then(function () {
          S.cls(el, "hot", false);
          if (groupHit && rightHit) {
            decided = a.t === "Allow" ? "ok" : "bad";
            S.cls(el, decided);
            S.html(c.verdict, decided === "ok" ? "✓ Доступ надано: ACE " + (i + 1) + " (" + a.t + " " + a.who + ")" : "✗ Відмовлено: ACE " + (i + 1) + " (" + a.t + " " + a.who + ")");
          } else el.classList.add("tzs-dim");
        });
      });
    });
    return chain.then(function () {
      c.verdict.className = "tzs-chip " + decided;
      return S.pop(c.verdict);
    }).then(function () {
      S.cls(c.srm, "hot", false);
      return decided === "ok" ? S.fly(c.srm, c.file, "дескриптор: " + right, { ms: 800, cls: "ok" }).then(function () { S.cls(c.file, "ok"); return S.pulse(c.file, "ok"); })
        : S.fly(c.srm, c.exp, "ACCESS_DENIED", { ms: 800, cls: "bad" }).then(function () { return S.shake(c.exp); });
    });
  }

  TZS.define(17, {
    height: "520px", heightMobile: "880px",
    intro: { t: "Марія входить у систему і відкриває файл", d: "Марія — член груп «Студенти» і «Користувачі». Простежимо, хто й що перевіряє — від натискання Ctrl+Alt+Del до відкриття файла «Звіт_ТЗІ.docx»." },
    setup: function (S) {
      S.add('<div class="tzs-spread" style="align-items:stretch;gap:12px">' +
        '<div class="tzs-col" style="flex:1;min-width:180px;align-items:stretch"><span class="tzs-lbl">Режим користувача</span>' +
          node("user", "👩‍🎓", "Марія", "клавіатура") + node("wl", "🔐", "Winlogon", "захищений робочий стіл") + node("exp", "🗂️", "Explorer.exe", "процес Марії") + "</div>" +
        '<div class="tzs-col" style="flex:1.2;min-width:210px;align-items:stretch"><span class="tzs-lbl">Підсистема безпеки</span>' +
          node("lsa", "🛡️", "LSASS", "локальний центр безпеки") + node("sam", "🗃️", "SAM", "геші паролів") +
          '<div class="tzs-node" id="tok" style="opacity:0;text-align:left"><small>маркер доступу (Access Token)</small><div class="tzs-row" id="tokC" style="justify-content:flex-start;gap:4px;margin-top:4px"></div></div></div>' +
        '<div class="tzs-col" style="flex:1.3;min-width:230px;align-items:stretch"><span class="tzs-lbl">Режим ядра</span>' +
          node("srm", "⚖️", "Security Reference Monitor", "перевірка доступу") +
          '<div class="tzs-node" id="file" style="text-align:left"><b>📄 Звіт_ТЗІ.docx</b><small>DACL (записи перевіряються по порядку)</small><div class="tzs-col" id="aces" style="align-items:stretch;gap:4px;margin-top:6px"></div></div>' +
          '<span class="tzs-chip" id="verdict" style="opacity:0;justify-content:center">—</span>' +
          '<div class="tzs-node" id="audit" style="opacity:0"><small>SACL → журнал безпеки</small><span class="tzs-small" id="auditT"></span></div></div>' +
        "</div>");
      var aces = ACES.map(function (a, i) { return S.add('<div class="tzs-node" style="text-align:left;padding:5px 10px"><span class="tzs-small"><b style="color:' + (a.t === "Deny" ? "var(--tz-bad)" : "var(--tz-ok)") + '">' + (i + 1) + ". " + a.t + "</b> · " + a.who + " · " + a.r + "</span></div>", S.$("#aces")); });
      return { user: S.$("#user"), wl: S.$("#wl"), exp: S.$("#exp"), lsa: S.$("#lsa"), sam: S.$("#sam"), tok: S.$("#tok"), srm: S.$("#srm"), file: S.$("#file"), aces: aces, verdict: S.$("#verdict") };
    },
    steps: [
      { t: "Ctrl+Alt+Del — безпечна послідовність (SAS)", d: "Цю комбінацію не може перехопити жодна прикладна програма: її отримує лише <b>Winlogon</b>. Так система гарантує, що вікно входу справжнє, а не підробка, яка краде паролі.",
        run: function (S, c) { S.cls(c.user, "hot"); return S.fly(c.user, c.wl, "Ctrl+Alt+Del", { ms: 800, cls: "warn" }).then(function () { S.cls(c.wl, "hot"); return S.pulse(c.wl); }); } },
      { t: "Автентифікація: LSASS і SAM", d: "Winlogon передає облікові дані до <b>LSASS</b>. Той обчислює геш пароля і порівнює зі збереженим у базі <b>SAM</b> (у домені — з контролером Active Directory).",
        run: function (S, c) {
          return S.fly(c.wl, c.lsa, "логін + пароль", { ms: 800 }).then(function () { S.cls(c.lsa, "hot"); return S.fly(c.lsa, c.sam, "геш?", { ms: 600, cls: "ghost" }); })
            .then(function () { S.cls(c.sam, "ok"); return S.fly(c.sam, c.lsa, "✓ збіг", { ms: 600, cls: "ok" }); });
        } },
      { t: "Маркер доступу", d: "LSASS створює <b>маркер доступу</b>: SID користувача, SID усіх його груп і привілеї. Далі система не питає пароль — вона дивиться в маркер.",
        run: function (S, c) {
          return S.show(c.tok).then(function () {
            return S.stagger(["SID: S-1-5-21-…-1104 (Марія)", "Група: Студенти", "Група: Користувачі", "Привілей: SeShutdownPrivilege"], function (t) { var ch = S.add('<span class="tzs-chip hot">' + t + "</span>", S.$("#tokC")); return S.pop(ch); }, 160);
          });
        } },
      { t: "Сеанс отримує копію маркера", d: "Оболонка Explorer.exe і всі програми, які запускає Марія, діють від її імені з копією цього маркера. Кожен запит до об'єкта несе маркер із собою.",
        run: function (S, c) { [c.user, c.wl, c.lsa, c.sam].forEach(function (e) { S.cls(e, "hot", false); S.cls(e, "ok", false); }); return S.fly(c.tok, c.exp, "🎫 маркер", { ms: 900 }).then(function () { S.cls(c.exp, "hot"); return S.pulse(c.exp); }); } },
      { t: "Відкрити на читання: SRM перебирає DACL", d: "Монітор безпеки в ядрі порівнює SID з маркера із записами ACE по черзі. ACE 1 забороняє <b>запис</b> — до читання не стосується. ACE 2 дозволяє читання групі «Користувачі» — <b>доступ надано</b>.",
        run: function (S, c) { return access(S, c, "Читання"); } },
      { t: "Відкрити на запис: заборона спрацьовує першою", d: "Тепер запит на запис. ACE 1 <b>Deny</b> для групи «Студенти» збігається одразу — перевірку зупинено, доступ заборонено. Тому записи Deny розміщують на початку списку.",
        run: function (S, c) {
          c.aces.forEach(function (a) { a.className = "tzs-node"; a.style.textAlign = "left"; });
          S.cls(c.file, "ok", false); c.verdict.style.opacity = 0;
          return access(S, c, "Запис");
        } },
      { t: "Аудит за SACL", d: "Якщо в дескрипторі задано SACL, невдала спроба запису фіксується в журналі безпеки Windows (подія 4656). Так адміністратор бачить, хто і коли намагався порушити політику.",
        run: function (S) { S.text("#auditT", "Марія · Звіт_ТЗІ.docx · запис · ВІДМОВЛЕНО"); S.cls(S.$("#audit"), "warn"); return S.show("#audit"); } }
    ]
  });
})();
