/* Лекція 16 · Пакетний фільтр за першим збігом, DMZ і NAT */
(function () {
  var RULES = [
    { n: 1, a: "ALLOW", t: "Інтернет → DMZ веб-сервер, TCP 443" },
    { n: 2, a: "ALLOW", t: "LAN → Інтернет, TCP 443 (через NAT)" },
    { n: 3, a: "DENY", t: "Будь-хто → LAN" },
    { n: 4, a: "DENY", t: "Усе інше (політика за замовчуванням)" }
  ];
  function evalPkt(S, c, from, label, hit, okTarget, natLabel) {
    var chain = S.fly(from, c.fw, label, { ms: 800, cls: "ghost" });
    for (var i = 0; i < hit; i++) (function (i) {
      chain = chain.then(function () {
        var r = c.rules[i]; S.cls(r, "hot");
        return S.wait(i + 1 === hit ? 450 : 320).then(function () { if (i + 1 < hit) { S.cls(r, "hot", false); r.classList.add("tzs-dim"); } });
      });
    })(i);
    return chain.then(function () {
      var r = c.rules[hit - 1], allow = RULES[hit - 1].a === "ALLOW";
      S.cls(r, "hot", false); S.cls(r, allow ? "ok" : "bad");
      if (!allow) {
        var log = S.add('<span class="tzs-chip bad">журнал: ' + label + " — відкинуто правилом " + hit + "</span>", c.log);
        S.pop(log);
        return S.pulse(c.fw, "bad").then(function () { return S.shake(c.fw); });
      }
      var p = Promise.resolve();
      if (natLabel) p = S.fly(c.fw, c.nat, label, { ms: 500 }).then(function () { S.cls(c.nat, "hot"); return S.wait(400); }).then(function () { return S.fly(c.nat, okTarget, natLabel, { ms: 800, cls: "ok" }); });
      else p = S.fly(c.fw, okTarget, label, { ms: 800, cls: "ok" });
      return p.then(function () { S.cls(okTarget, "ok"); return S.pulse(okTarget, "ok"); });
    }).then(function () { return S.wait(500); }).then(function () {
      c.rules.forEach(function (r) { r.className = "tzs-node"; r.style.textAlign = "left"; });
      [c.web, c.pc, c.db, c.inet, c.nat].forEach(function (e) { S.cls(e, "ok", false); S.cls(e, "hot", false); });
    });
  }

  TZS.define(16, {
    height: "520px", heightMobile: "860px",
    intro: { t: "Периметр: Інтернет — екран — DMZ і LAN", d: "Публічний вебсервер винесено в демілітаризовану зону (DMZ), а робочі станції й база даних — у внутрішній мережі (LAN). Пакети перевіряються правилами <b>згори вниз до першого збігу</b>." },
    note: "Адреси з діапазонів для документації (RFC 5737) та приватних мереж (RFC 1918).",
    setup: function (S) {
      S.add('<div class="tzs-spread" style="align-items:stretch;gap:14px">' +
        '<div class="tzs-col" style="flex:1;min-width:170px;align-items:stretch"><span class="tzs-lbl">Інтернет</span>' +
          '<div class="tzs-node" id="cli"><div style="font-size:24px">🧑‍💻</div><b>Клієнт</b><small>198.51.100.7</small></div>' +
          '<div class="tzs-node" id="att"><div style="font-size:24px">🦹</div><b>Атакувальник</b><small>203.0.113.66</small></div>' +
          '<div class="tzs-node" id="inet"><div style="font-size:24px">☁️</div><b>Сервер в Інтернеті</b><small>198.51.100.50:443</small></div></div>' +
        '<div class="tzs-col" style="flex:1.5;min-width:240px;align-items:stretch"><div class="tzs-node" id="fw" style="padding:12px"><div style="font-size:26px">🧱</div><b>Міжмережевий екран</b><small>зовнішня адреса 203.0.113.5</small><div class="tzs-col" id="rules" style="align-items:stretch;gap:5px;margin-top:8px"></div></div>' +
          '<div class="tzs-node" id="nat"><small>NAT</small><span class="tzs-small" id="natT">заміна адрес вихідних пакетів</span></div><div class="tzs-col" id="log" style="align-items:stretch;gap:4px"></div></div>' +
        '<div class="tzs-col" style="flex:1;min-width:170px;align-items:stretch"><span class="tzs-lbl">DMZ</span><div class="tzs-node" id="web"><div style="font-size:24px">🌍</div><b>Вебсервер</b><small>10.0.1.10:443</small></div>' +
          '<span class="tzs-lbl" style="margin-top:6px">Внутрішня мережа LAN</span><div class="tzs-node" id="pc"><div style="font-size:24px">🖥️</div><b>Робоча станція</b><small>192.168.1.20</small></div><div class="tzs-node" id="db"><div style="font-size:24px">🗄️</div><b>База даних</b><small>192.168.1.5:5432</small></div></div>' +
        "</div>");
      var rules = RULES.map(function (r) { return S.add('<div class="tzs-node" style="text-align:left;padding:6px 10px"><span class="tzs-small"><b style="color:' + (r.a === "ALLOW" ? "var(--tz-ok)" : "var(--tz-bad)") + '">' + r.n + ". " + r.a + "</b> " + r.t + "</span></div>", S.$("#rules")); });
      return { fw: S.$("#fw"), rules: rules, log: S.$("#log"), web: S.$("#web"), pc: S.$("#pc"), db: S.$("#db"), inet: S.$("#inet"), nat: S.$("#nat"), cli: S.$("#cli"), att: S.$("#att") };
    },
    steps: [
      { t: "Клієнт відкриває сайт (HTTPS)", d: "Пакет на 203.0.113.5:443 перевіряється правилом 1 — збіг, <b>ALLOW</b>. Екран перенаправляє його до вебсервера в DMZ.",
        run: function (S, c) { return evalPkt(S, c, c.cli, "TCP → :443", 1, c.web); } },
      { t: "Атака на базу даних", d: "Атакувальник стукає напряму до бази 192.168.1.5:5432. Правила 1 і 2 не підходять, правило 3 «Будь-хто → LAN» — <b>DENY</b>. Пакет відкинуто, спробу записано в журнал.",
        run: function (S, c) { return evalPkt(S, c, c.att, "TCP → БД :5432", 3, c.db); } },
      { t: "Спроба SSH до вебсервера", d: "Порт 22 на вебсервері не дозволено жодним правилом. Спрацьовує остання лінія оборони — <b>заборонено все, що не дозволено явно</b> (правило 4).",
        run: function (S, c) { return evalPkt(S, c, c.att, "TCP → :22 SSH", 4, c.web); } },
      { t: "Робоча станція йде в Інтернет через NAT", d: "Вихідний HTTPS з LAN дозволено правилом 2. NAT замінює приватну адресу джерела <b>192.168.1.20</b> на зовнішню <b>203.0.113.5</b> — внутрішня структура мережі прихована.",
        run: function (S, c) {
          S.text("#natT", "192.168.1.20 → 203.0.113.5");
          return evalPkt(S, c, c.pc, "src 192.168.1.20", 2, c.inet, "src 203.0.113.5");
        } },
      { t: "Відповідь повертається (stateful)", d: "Екран зі станом пам'ятає вихідне з'єднання, тож відповідь сервера пропускає назад і NAT повертає адресу 192.168.1.20. Незапитаний вхідний трафік до LAN так і лишиться забороненим.",
        run: function (S, c) {
          S.cls(c.nat, "hot");
          return S.fly(c.inet, c.fw, "відповідь", { ms: 700, cls: "ghost" }).then(function () { return S.fly(c.fw, c.nat, "dst 203.0.113.5", { ms: 500 }); }).then(function () { return S.fly(c.nat, c.pc, "dst 192.168.1.20", { ms: 800, cls: "ok" }); }).then(function () { S.cls(c.pc, "ok"); return S.pulse(c.pc, "ok"); });
        } },
      { t: "Порядок правил має значення", d: "Якби правило «DENY усе» стояло першим, жоден пакет не пройшов би — навіть клієнт до вебсервера. Перший збіг вирішує все, тому конкретні дозволи ставлять вище за загальні заборони.",
        run: function (S, c) {
          var list = S.$("#rules"), last = c.rules[3];
          S.cls(last, "warn");
          return S.anim(last, [{ transform: "none" }, { transform: "translateY(-" + (last.offsetTop - c.rules[0].offsetTop) + "px)" }], 700, { noCommit: true }).then(function () {
            list.insertBefore(last, list.firstChild);
            return S.fly(c.cli, c.fw, "TCP → :443", { ms: 700, cls: "ghost" });
          }).then(function () { S.cls(last, "warn", false); S.cls(last, "bad"); return S.shake(c.fw); });
        } }
    ]
  });
})();
