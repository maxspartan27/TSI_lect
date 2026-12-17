/* Лекція 11 · Цифровий підпис: геш + RSA, перевірка, підміна в дорозі */
(function () {
  var C = window.TZC;
  var n = 3233, e = 17, d = 2753;
  var M = "Переказати 1000 грн на рахунок №4417", MX = "Переказати 9000 грн на рахунок №4417";
  function h(msg) { var x = C.sha256(msg); return ((x[0] << 8) | x[1]) % n; }
  var HM = h(M), SIG = Number(C.modPow(HM, d, n)), VER = Number(C.modPow(SIG, e, n)), HX = h(MX);
  var FULL = C.toHex(C.sha256(M)), FULLX = C.toHex(C.sha256(MX));

  TZS.define(11, {
    height: "470px", heightMobile: "760px",
    intro: { t: "Підпис = геш, зашифрований секретним ключем", d: "Аліса надсилає Бобу платіжне доручення. Підпис має довести дві речі: <b>хто</b> автор і що текст <b>не змінено</b>." },
    note: "Навчальні ключі RSA (n = 3233, e = 17, d = 2753). Тому геш SHA-256 скорочено: h = (перші 16 біт гешу) mod n. У реальних схемах (RSA-PSS, ДСТУ 4145) підписують повний геш з ключами 2048+ біт.",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="align-items:flex-start;gap:12px">' +
        '<div class="tzs-col" style="flex:1;min-width:210px;align-items:stretch"><div class="tzs-actor" id="alice"><div class="tzs-ava">👩‍💼</div><b>Аліса</b><small>🔐 d = 2753</small></div>' +
          '<div class="tzs-node" id="aMsg" style="opacity:0;text-align:left"><small>повідомлення</small><span class="tzs-small" style="color:var(--tz-text)">' + M + '</span></div>' +
          '<div class="tzs-node" id="aHash" style="opacity:0"><small>h = SHA-256 (скор.) mod n</small><span class="v" id="aH">…</span></div>' +
          '<div class="tzs-node" id="aSig" style="opacity:0"><small>підпис s = hᵈ mod n</small><span class="v" id="aS">…</span></div></div>' +
        '<div class="tzs-col" style="flex:.8;min-width:160px"><div class="tzs-node" id="chan" style="width:100%"><small>канал зв\'язку</small><span class="tzs-small" id="chanTxt">—</span></div><div class="tzs-actor" id="mal" style="opacity:.3"><div class="tzs-ava">🦹</div><b>Мелорі</b><small>без секретного ключа</small></div></div>' +
        '<div class="tzs-col" style="flex:1;min-width:210px;align-items:stretch"><div class="tzs-actor" id="bob"><div class="tzs-ava">🧑‍💼</div><b>Боб</b><small>🔓 e = 17, n = 3233</small></div>' +
          '<div class="tzs-node" id="bMsg" style="opacity:0;text-align:left"><small>отримано</small><span class="tzs-small" id="bMsgT" style="color:var(--tz-text)">' + M + '</span></div>' +
          '<div class="tzs-node" id="bH" style="opacity:0"><small>h′ = геш отриманого</small><span class="v" id="bHv">…</span></div>' +
          '<div class="tzs-node" id="bV" style="opacity:0"><small>sᵉ mod n</small><span class="v" id="bVv">…</span></div></div>' +
        "</div>");
      return {};
    },
    steps: [
      { t: "Аліса формує повідомлення", d: "«" + M + "». Підписувати весь текст асиметричним алгоритмом довго, тому спершу обчислюють його геш.",
        run: function (S) { S.cls(S.$("#alice"), "hot"); return S.show("#aMsg"); } },
      { t: "Геш повідомлення", d: "SHA-256 = " + FULL.slice(0, 24) + "… Для навчального ключа беремо перші 16 біт за модулем n: <b>h = " + HM + "</b>.",
        run: function (S) { return S.show("#aHash").then(function () { return S.count("#aH", 0, HM, 800); }); } },
      { t: "Підписання секретним ключем", d: "s = hᵈ mod n = " + HM + "<sup>2753</sup> mod 3233 = <b>" + SIG + "</b>. Обчислити s може лише власник секретного d.",
        run: function (S) { return S.show("#aSig").then(function () { return S.count("#aS", 0, SIG, 900); }).then(function () { S.cls(S.$("#aSig"), "hot"); return S.pulse(S.$("#aSig")); }); } },
      { t: "Надсилання (повідомлення, підпис)", d: "Повідомлення йде відкритим текстом разом із підписом. Підпис не приховує зміст — він засвідчує автора і цілісність.",
        run: function (S) {
          return S.fly(S.$("#aSig"), S.$("#chan"), "M + s=" + SIG, { ms: 800 }).then(function () {
            S.text("#chanTxt", "M, s = " + SIG);
            return S.fly(S.$("#chan"), S.$("#bob"), "M + s", { ms: 800 });
          }).then(function () { S.cls(S.$("#bob"), "hot"); return S.show("#bMsg"); });
        } },
      { t: "Боб перевіряє відкритим ключем", d: "Боб сам рахує геш отриманого тексту: h′ = " + HM + ". І «відкриває» підпис: sᵉ mod n = " + SIG + "<sup>17</sup> mod 3233 = " + VER + ". <b>h′ = sᵉ</b> — підпис дійсний.",
        run: function (S) {
          return S.show("#bH").then(function () { return S.count("#bHv", 0, HM, 700); }).then(function () { return S.show("#bV"); }).then(function () { return S.count("#bVv", 0, VER, 700); }).then(function () {
            S.cls(S.$("#bH"), "ok"); S.cls(S.$("#bV"), "ok"); S.cls(S.$("#bob"), "ok");
            S.add('<span class="tzs-badge">✓</span>', S.$("#bV"));
            return S.pulse(S.$("#bV"), "ok");
          });
        } },
      { t: "Мелорі змінює суму в дорозі", d: "Друге доручення перехоплює Мелорі і виправляє <b>1000 → 9000</b>. Підпис s = " + SIG + " вона залишає — створити новий без секретного ключа Аліси неможливо.",
        run: function (S) {
          ["#bH", "#bV", "#bob"].forEach(function (id) { S.cls(S.$(id), "ok", false); });
          var b = S.$("#bV .tzs-badge"); if (b) b.remove();
          S.anim(S.$("#mal"), [{ opacity: .3 }, { opacity: 1 }], 400);
          S.cls(S.$("#mal"), "bad");
          return S.fly(S.$("#alice"), S.$("#chan"), "M + s", { ms: 700 }).then(function () {
            return S.fly(S.$("#mal"), S.$("#chan"), "1000 → 9000", { cls: "bad", ms: 700 });
          }).then(function () {
            S.text("#chanTxt", "M′ (9000 грн), s = " + SIG);
            S.cls(S.$("#chan"), "bad");
            return S.fly(S.$("#chan"), S.$("#bob"), "M′ + s", { cls: "bad", ms: 800 });
          }).then(function () { S.html("#bMsgT", MX.replace("9000", '<span class="tzs-hl">9000</span>')); return S.pulse(S.$("#bMsg"), "bad"); });
        } },
      { t: "Перевірка не проходить", d: "Геш зміненого тексту інший: h′ = <b>" + HX + "</b> (SHA-256 = " + FULLX.slice(0, 16) + "…), а sᵉ mod n як і раніше = " + VER + ". Значення не збігаються — Боб відхиляє доручення.",
        run: function (S) {
          return S.count("#bHv", HM, HX, 700).then(function () {
            S.cls(S.$("#bH"), "bad"); S.cls(S.$("#bV"), "ok"); S.cls(S.$("#bob"), "bad");
            S.add('<span class="tzs-badge bad">✗</span>', S.$("#bH"));
            return S.shake(S.$("#bH"));
          });
        } }
    ]
  });
})();
