/* Лекція 14 · Узгодження ключа Діффі — Хеллмана: фарби і справжні числа */
(function () {
  var C = window.TZC;
  var p = 23, g = 5, a = 6, b = 15;
  var A = Number(C.modPow(g, a, p)), B = Number(C.modPow(g, b, p));
  var SA = Number(C.modPow(B, a, p)), SB = Number(C.modPow(A, b, p));
  var COL = { pub: "#facc15", a: "#ef4444", b: "#3b82f6", A: "#f97316", B: "#22c55e", s: "#8b5a2b" };

  function blob(color, label, id) {
    return '<div class="tzs-col" style="gap:4px" ' + (id ? 'id="' + id + '"' : "") + '><span style="width:44px;height:44px;border-radius:50%;background:' + color + ';box-shadow:inset -6px -8px 0 rgba(0,0,0,.18),0 6px 16px -6px ' + color + ';display:block"></span><span class="tzs-mono tzs-small">' + label + "</span></div>";
  }

  TZS.define(14, {
    height: "440px",
    intro: { t: "Як домовитися про секрет, коли всі підслуховують?", d: "Аліса і Боб спілкуються відкритим каналом, Єва бачить кожне повідомлення. Фарби — наочна аналогія, а числа поруч — справжні обчислення за модулем <b>p = 23</b>." },
    note: "Аналогія з фарбами: змішати легко, «розділити» суміш назад практично неможливо — так само, як обчислити дискретний логарифм для великого p.",
    setup: function (S) {
      S.add(
        '<div class="tzs-spread" style="align-items:flex-start;gap:10px">' +
          '<div class="tzs-col" id="alice" style="width:30%;min-width:150px"><div class="tzs-actor" id="aA"><div class="tzs-ava">👩‍💻</div><b>Аліса</b></div><div class="tzs-row" id="aPal" style="gap:8px;min-height:64px"></div><div class="tzs-node" id="aBox" style="opacity:0"><small>обчислення</small><span class="v" id="aCalc"></span></div></div>' +
          '<div class="tzs-col" style="width:34%;min-width:170px">' +
            '<div class="tzs-node" id="chan" style="width:100%"><small>відкритий канал</small><div class="tzs-row" id="pubRow" style="gap:8px;min-height:40px;margin-top:6px"></div></div>' +
            '<div class="tzs-actor" id="eve" style="margin-top:8px"><div class="tzs-ava">🕵️‍♀️</div><b>Єва</b><small id="eveSees">бачить: —</small></div>' +
            '<div class="tzs-node" id="eveTry" style="opacity:0;margin-top:6px;width:100%"><small>Єва шукає a: 5ˣ mod 23 = 8</small><span class="v" id="eveX">x = 1</span></div>' +
          "</div>" +
          '<div class="tzs-col" id="bob" style="width:30%;min-width:150px"><div class="tzs-actor" id="bA"><div class="tzs-ava">👨‍💻</div><b>Боб</b></div><div class="tzs-row" id="bPal" style="gap:8px;min-height:64px"></div><div class="tzs-node" id="bBox" style="opacity:0"><small>обчислення</small><span class="v" id="bCalc"></span></div></div>' +
        "</div>"
      );
      return {};
    },
    steps: [
      { t: "Публічні параметри: p = 23, g = 5", d: "Простий модуль <b>p</b> і генератор <b>g</b> відомі всім — і Єві теж. У фарбовій аналогії це спільна жовта фарба.",
        run: function (S) {
          var pub = S.add(blob(COL.pub, "g=5, p=23", "pubPaint"), S.$("#pubRow"));
          return S.pop(pub).then(function () {
            var aP = S.add(blob(COL.pub, "g=5"), S.$("#aPal")), bP = S.add(blob(COL.pub, "g=5"), S.$("#bPal"));
            aP.style.opacity = 0; bP.style.opacity = 0;
            return S.all([S.fly(pub, aP, "g, p", { cls: "warn" }), S.fly(pub, bP, "g, p", { cls: "warn" })]).then(function () { return S.all([S.pop(aP), S.pop(bP)]); });
          }).then(function () { S.text("#eveSees", "бачить: p=23, g=5"); });
        } },
      { t: "Кожен обирає власний секрет", d: "Аліса таємно обирає <b>a = 6</b> (червона фарба), Боб — <b>b = 15</b> (синя). Ці числа <b>ніколи</b> не передаються каналом.",
        run: function (S) {
          var x = S.add(blob(COL.a, "a = 6 🔒", "aSec"), S.$("#aPal")), y = S.add(blob(COL.b, "b = 15 🔒", "bSec"), S.$("#bPal"));
          S.cls(S.$("#aA"), "hot"); S.cls(S.$("#bA"), "hot");
          return S.all([S.pop(x), S.pop(y)]);
        } },
      { t: "Змішування: A = gᵃ mod p, B = gᵇ mod p", d: "Аліса обчислює <b>A = 5⁶ mod 23 = " + A + "</b> (помаранчева суміш), Боб — <b>B = 5¹⁵ mod 23 = " + B + "</b> (зелена). Піднести до степеня легко, а от «розмішати» назад — ні.",
        run: function (S) {
          var ab = S.$("#aBox"), bb = S.$("#bBox");
          S.html("#aCalc", "A = 5<sup>6</sup> mod 23 = <b id='aV'>…</b>"); S.html("#bCalc", "B = 5<sup>15</sup> mod 23 = <b id='bV'>…</b>");
          return S.all([S.show(ab), S.show(bb)]).then(function () {
            return S.all([S.count("#aV", 0, A, 900), S.count("#bV", 0, B, 900)]);
          }).then(function () {
            var x = S.add(blob(COL.A, "A = " + A, "aPub"), S.$("#aPal")), y = S.add(blob(COL.B, "B = " + B, "bPub"), S.$("#bPal"));
            return S.all([S.pop(x), S.pop(y)]);
          });
        } },
      { t: "Обмін сумішами через відкритий канал", d: "Аліса надсилає <b>A = " + A + "</b>, Боб — <b>B = " + B + "</b>. Єва перехоплює обидва числа, але секретів a і b у неї немає.",
        run: function (S) {
          var ch = S.$("#chan");
          return S.all([
            S.fly(S.$("#aPub"), ch, "A = " + A, { ms: 900 }).then(function () { return S.fly(ch, S.$("#bA"), "A = " + A, { ms: 900 }); }),
            S.fly(S.$("#bPub"), ch, "B = " + B, { ms: 900, cls: "ok" }).then(function () { return S.fly(ch, S.$("#aA"), "B = " + B, { ms: 900, cls: "ok" }); }),
            S.wait(700).then(function () { return S.fly(ch, S.$("#eve"), "копія", { cls: "bad", ms: 700 }); })
          ]).then(function () {
            S.cls(S.$("#eve"), "bad");
            var r = S.$("#pubRow");
            S.add(blob(COL.A, "A=" + A), r); S.add(blob(COL.B, "B=" + B), r);
            return S.text("#eveSees", "бачить: 23, 5, " + A + ", " + B);
          });
        } },
      { t: "Спільний секрет без передачі секрету", d: "Аліса: <b>Bᵃ = " + B + "⁶ mod 23 = " + SA + "</b>. Боб: <b>Aᵇ = " + A + "¹⁵ mod 23 = " + SB + "</b>. Обидва отримали <b>" + SA + "</b>, бо (gᵇ)ᵃ = (gᵃ)ᵇ = gᵃᵇ. Коричнева суміш однакова в обох.",
        run: function (S) {
          S.html("#aCalc", "s = " + B + "<sup>6</sup> mod 23 = <b id='aS'>…</b>"); S.html("#bCalc", "s = " + A + "<sup>15</sup> mod 23 = <b id='bS'>…</b>");
          return S.all([S.count("#aS", 0, SA, 800), S.count("#bS", 0, SB, 800)]).then(function () {
            var x = S.add(blob(COL.s, "s = " + SA), S.$("#aPal")), y = S.add(blob(COL.s, "s = " + SB), S.$("#bPal"));
            S.cls(S.$("#aBox"), "ok"); S.cls(S.$("#bBox"), "ok");
            S.cls(S.$("#aA"), "ok"); S.cls(S.$("#bA"), "ok");
            return S.all([S.pop(x), S.pop(y)]).then(function () { return S.all([S.pulse(x, "ok"), S.pulse(y, "ok")]); });
          });
        } },
      { t: "Єва: задача дискретного логарифма", d: "Щоб знайти секрет, Єві треба розв'язати 5ˣ ≡ " + A + " (mod 23). Для p = 23 це кілька спроб, але для p завдовжки <b>2048 біт</b> перебір триватиме довше, ніж існує Всесвіт. Тому на практиці p — величезне.",
        run: function (S) {
          var box = S.$("#eveTry");
          return S.show(box).then(function () {
            var chain = Promise.resolve();
            for (var x = 1; x <= a; x++) (function (x) {
              chain = chain.then(function () {
                var v = Number(C.modPow(g, x, p));
                S.$("#eveX").textContent = "x = " + x + " → 5^" + x + " mod 23 = " + v + (v === A ? "  ✓" : "");
                return S.wait(380);
              });
            })(x);
            return chain.then(function () { S.cls(box, "warn"); return S.pulse(box, "bad"); });
          });
        } },
      { t: "Слабке місце — відсутність автентифікації", d: "Сам протокол не перевіряє, <b>з ким</b> ви узгоджуєте ключ. Якщо Єва підмінить A і B своїми значеннями, вийде атака «людина посередині». Тому на практиці значення підписують ЕЦП або сертифікатами PKI.",
        run: function (S) {
          var ch = S.$("#chan");
          S.cls(ch, "warn");
          return S.pulse(ch, "bad").then(function () { return S.fly(S.$("#eve"), ch, "A′ підміна?", { cls: "bad", ms: 800 }); });
        } }
    ]
  });
})();
