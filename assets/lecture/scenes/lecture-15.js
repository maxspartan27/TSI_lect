/* Лекція 15 · Перевірка ланцюжка сертифікатів X.509 (дійсний і підроблений) */
(function () {
  function cert(id, ic, who, issuer, extra) {
    return '<div class="tzs-node" id="' + id + '" style="text-align:left;opacity:0;width:100%"><div class="tzs-spread" style="gap:8px"><b>' + ic + " " + who + '</b><span class="tzs-chip" data-st>очікує</span></div><small>видавець: ' + issuer + "</small>" + (extra || "") + '<div class="tzs-row" data-checks style="justify-content:flex-start;gap:5px;margin-top:6px"></div></div>';
  }
  function check(S, el, txt, ok) {
    ok = ok !== false;
    var ch = S.add('<span class="tzs-chip ' + (ok ? "ok" : "bad") + '">' + (ok ? "✓ " : "✗ ") + txt + "</span>", el.querySelector("[data-checks]"));
    return S.pop(ch);
  }
  function status(S, el, ok, txt) {
    var st = el.querySelector("[data-st]");
    st.className = "tzs-chip " + (ok ? "ok" : "bad"); st.textContent = txt;
    S.cls(el, ok ? "ok" : "bad");
    return S.pulse(el, ok ? "ok" : "bad");
  }

  TZS.define(15, {
    height: "500px", heightMobile: "780px",
    intro: { t: "Звідки браузер знає, що сайт справжній?", d: "Сервер надсилає не один сертифікат, а <b>ланцюжок</b>. Браузер перевіряє кожну ланку знизу вгору, аж до кореневого ЦС, якому довіряє наперед." },
    note: "Домен shop.example.ua та назви ЦС вигадані. Порядок перевірок відповідає RFC 5280 (спрощено).",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="align-items:stretch;gap:16px">' +
        '<div class="tzs-col" style="flex:0 0 170px;min-width:150px"><div class="tzs-actor" id="br"><div class="tzs-ava">🌐</div><b>Браузер</b><small>https://shop.example.ua</small></div>' +
        '<div class="tzs-node" id="store" style="width:100%;text-align:left"><small>сховище довіри ОС/браузера</small><span class="tzs-chip" style="margin-top:4px">🏛️ Root CA «Довіра-UA»</span><span class="tzs-chip" style="margin-top:4px">🏛️ ще ~150 коренів</span></div>' +
        '<div class="tzs-node" id="lock" style="width:100%;opacity:0"><div style="font-size:30px">🔒</div><b id="lockT">З\'єднання захищене</b></div></div>' +
        '<div class="tzs-col" id="chainCol" style="flex:1;min-width:240px;align-items:stretch;gap:10px">' +
          cert("root", "🏛️", "Root CA «Довіра-UA»", "сам себе (самопідписаний)") +
          cert("inter", "🏢", "Проміжний ЦС «Довіра-UA TLS»", "Root CA «Довіра-UA»") +
          cert("leaf", "🛒", "shop.example.ua", "Проміжний ЦС «Довіра-UA TLS»", '<small>чинний: 01.03.2026 — 01.03.2027</small>') +
        "</div>" +
        '<div class="tzs-col" style="flex:0 0 150px;min-width:130px"><div class="tzs-node" id="ocsp" style="width:100%"><div style="font-size:24px">📋</div><b>CRL / OCSP</b><small>статус відкликання</small></div></div>' +
        "</div>");
      return {};
    },
    steps: [
      { t: "Сервер надсилає ланцюжок", d: "Під час TLS-рукостискання сайт передає свій сертифікат і сертифікат проміжного ЦС. Кореневий сертифікат браузер уже має у своєму сховищі.",
        run: function (S) {
          return S.stagger(["#leaf", "#inter", "#root"], function (id) { return S.show(id, 450, "translateX(30px)"); }, 220).then(function () {
            return S.fly(S.$("#leaf"), S.$("#br"), "ланцюжок", { ms: 800 });
          });
        } },
      { t: "Сертифікат сайту: ім'я і строк дії", d: "Перевіряємо, що в полі subjectAltName є саме <b>shop.example.ua</b>, а сьогоднішня дата лежить між notBefore і notAfter.",
        run: function (S) { var l = S.$("#leaf"); S.cls(l, "hot"); return check(S, l, "ім'я домену").then(function () { return check(S, l, "строк дії"); }); } },
      { t: "Підпис сайту ← ключ проміжного ЦС", d: "Підпис у сертифікаті сайту перевіряємо <b>відкритим ключем видавця</b> — проміжного ЦС. Збіг означає: сертифікат справді видав цей ЦС і його ніхто не змінював.",
        run: function (S) {
          var l = S.$("#leaf"), i = S.$("#inter");
          return S.link(i, l, { cls: "hot", from: "b", to: "t", vertical: true }).then(function () { return S.fly(i, l, "🔑 перевірка підпису", { ms: 800 }); }).then(function () { return check(S, l, "підпис видавця"); });
        } },
      { t: "Чи не відкликано сертифікат?", d: "Навіть чинний сертифікат могли відкликати (наприклад, після крадіжки ключа). Браузер звертається до списку відкликаних сертифікатів (CRL) або сервісу OCSP.",
        run: function (S) {
          var l = S.$("#leaf"), o = S.$("#ocsp");
          return S.fly(l, o, "серійний номер?", { ms: 700, cls: "ghost" }).then(function () { S.cls(o, "ok"); return S.fly(o, l, "good", { ms: 700, cls: "ok" }); }).then(function () { return check(S, l, "не відкликано"); }).then(function () { return status(S, l, true, "довірений"); });
        } },
      { t: "Проміжний ЦС ← кореневий ЦС", d: "Тепер та сама перевірка для проміжного сертифіката: строк, обмеження (basicConstraints: CA=true) і підпис кореневого ЦС.",
        run: function (S) {
          var i = S.$("#inter"), r = S.$("#root");
          S.cls(i, "hot");
          return S.link(r, i, { cls: "hot", from: "b", to: "t", vertical: true }).then(function () { return S.fly(r, i, "🔑 підпис кореня", { ms: 800 }); }).then(function () { return check(S, i, "підпис"); }).then(function () { return check(S, i, "CA = true"); }).then(function () { return status(S, i, true, "довірений"); });
        } },
      { t: "Корінь — у сховищі довіри", d: "Кореневий сертифікат самопідписаний, тож довіра до нього не випливає з підпису: вона існує тому, що його заздалегідь вклали у <b>сховище довіри</b> ОС чи браузера. Ланцюжок замкнувся — замок зачинено.",
        run: function (S) {
          var r = S.$("#root"), st = S.$("#store");
          S.cls(r, "hot");
          return S.fly(st, r, "є у сховищі ✓", { ms: 800, cls: "ok" }).then(function () { return check(S, r, "довірений корінь"); }).then(function () { return status(S, r, true, "якір довіри"); }).then(function () {
            S.cls(S.$("#br"), "ok"); S.cls(S.$("#lock"), "ok"); return S.show("#lock", 500);
          });
        } },
      { t: "А якщо сертифікат підробили?", d: "Зловмисник у тій самій мережі Wi-Fi підставляє власний сертифікат для shop.example.ua, підписаний ним самим. Ланцюжок обривається: видавця немає у сховищі довіри — браузер показує попередження.",
        run: function (S) {
          S.clearLinks();
          ["#root", "#inter"].forEach(function (id) { var e = S.$(id); S.cls(e, "ok", false); S.cls(e, "hot", false); e.classList.add("tzs-dim"); });
          var l = S.$("#leaf");
          l.querySelector("[data-checks]").innerHTML = "";
          l.querySelector("b").textContent = "🛒 shop.example.ua (підробка)";
          l.querySelector("small").textContent = "видавець: «Super Trusted CA» (сам себе)";
          var stc = l.querySelector("[data-st]"); stc.className = "tzs-chip"; stc.textContent = "перевірка…";
          S.cls(l, "ok", false); S.cls(l, "hot", false);
          S.$("#lock").innerHTML = '<div style="font-size:30px">⚠️</div><b>Попередження: з\'єднання не захищене</b>';
          S.cls(S.$("#lock"), "ok", false); S.cls(S.$("#lock"), "bad"); S.cls(S.$("#br"), "ok", false); S.cls(S.$("#br"), "bad");
          return check(S, l, "ім'я домену", true).then(function () { return check(S, l, "видавець не в сховищі", false); }).then(function () { return status(S, l, false, "недовірений"); }).then(function () { return S.shake(S.$("#lock")); });
        } }
    ]
  });
})();
