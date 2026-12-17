/* Лекція 3 · Монітор звернень і мандатна модель Белла — ЛаПадули */
(function () {
  var LV = ["Н", "ДСК", "Т", "ЦТ"];
  var LVN = ["Несекретно", "Для службового користування", "Таємно", "Цілком таємно"];
  var SUBJ = [
    { id: "gen", ic: "🎖️", t: "Генерал", l: 3 },
    { id: "an", ic: "🧑‍💼", t: "Аналітик", l: 2 },
    { id: "cl", ic: "🗂️", t: "Діловод", l: 1 }
  ];
  var OBJ = [
    { id: "plan", ic: "🗺️", t: "Оперативний план", l: 3 },
    { id: "rep", ic: "📑", t: "Звіт розвідки", l: 2 },
    { id: "ord", ic: "📋", t: "Наказ по частині", l: 1 },
    { id: "ann", ic: "📢", t: "Оголошення", l: 0 }
  ];
  var REQ = [
    { s: "an", o: "rep", op: "read" },
    { s: "an", o: "plan", op: "read" },
    { s: "gen", o: "ord", op: "read" },
    { s: "gen", o: "ann", op: "write" },
    { s: "cl", o: "rep", op: "write" }
  ];
  function find(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }
  function decide(r) {
    var s = find(SUBJ, r.s), o = find(OBJ, r.o);
    if (r.op === "read") return s.l >= o.l ? { ok: true, why: "L(суб'єкта) " + LV[s.l] + " ≥ L(об'єкта) " + LV[o.l] + " — читання вниз дозволено" } : { ok: false, why: "«Не читати вгору»: " + LV[s.l] + " < " + LV[o.l] };
    return o.l >= s.l ? { ok: true, why: "L(об'єкта) " + LV[o.l] + " ≥ L(суб'єкта) " + LV[s.l] + " — запис угору дозволено" } : { ok: false, why: "«Не писати вниз»: інакше " + LV[s.l] + "-дані витечуть у " + LV[o.l] };
  }
  function request(S, c, k) {
    var r = REQ[k], s = c.S[r.s], o = c.O[r.o], m = c.mon, d = decide(r);
    var label = (r.op === "read" ? "📖 читати " : "✏️ писати ") + "«" + find(OBJ, r.o).t + "»";
    S.cls(s, "hot");
    return S.fly(s, m, label, { ms: 900, cls: "ghost" }).then(function () {
      S.cls(m, "hot");
      S.html(c.rule, d.why);
      return S.show(c.rule, 300);
    }).then(function () { return S.wait(600); }).then(function () {
      S.cls(m, "hot", false);
      var log = S.add('<div class="tzs-spread tzs-small" style="padding:3px 8px;border-radius:8px;border:1px solid var(--tz-line);gap:6px"><span>' + find(SUBJ, r.s).t + " → " + (r.op === "read" ? "читати" : "писати") + " «" + find(OBJ, r.o).t + '»</span><span class="tzs-chip ' + (d.ok ? "ok" : "bad") + '">' + (d.ok ? "дозволено" : "відмова") + "</span></div>", c.log);
      S.show(log, 300);
      if (d.ok) {
        return S.link(m, o, { cls: "ok", from: "r", to: "l" }).then(function () { return S.fly(m, o, d.ok ? "✓ доступ" : "", { cls: "ok", ms: 700 }); }).then(function () { S.cls(o, "ok"); return S.pulse(o, "ok"); });
      }
      S.cls(m, "bad");
      return S.fly(m, s, "✗ відмовлено", { cls: "bad", ms: 700 }).then(function () { return S.shake(s); }).then(function () { S.cls(m, "bad", false); });
    }).then(function () { return S.wait(300); }).then(function () {
      S.cls(s, "hot", false);
      Object.keys(c.O).forEach(function (k) { S.cls(c.O[k], "ok", false); });
      S.clearLinks();
    });
  }

  function lvChip(l) { var cls = ["", "hot", "warn", "bad"][l]; return '<span class="tzs-chip ' + (cls === "warn" ? "" : cls) + '" style="font-size:.66rem;padding:2px 7px">' + LVN[l] + "</span>"; }

  TZS.define(3, {
    height: "500px", heightMobile: "760px",
    intro: { t: "Кожне звернення проходить через монітор", d: "Монітор звернень — ядро захисту, через яке проходить <b>кожен</b> запит суб'єкта до об'єкта. Тут він застосовує мандатну політику Белла — ЛаПадули з чотирма рівнями секретності." },
    setup: function (S) {
      var w = S.add('<div class="tzs-spread" style="align-items:stretch;gap:14px"></div>');
      var subj = S.add('<div class="tzs-col" style="flex:1;min-width:170px;align-items:stretch"><span class="tzs-lbl">Суб\'єкти (допуск)</span></div>', w);
      var mid = S.add('<div class="tzs-col" style="flex:1.2;min-width:200px;align-items:stretch"><div class="tzs-node" id="mon" style="padding:14px"><div style="font-size:28px">🛡️</div><b>Монітор звернень</b><small>завжди викликається · захищений · перевірний</small></div><div class="tzs-node tzs-small" id="rule" style="opacity:0;text-align:left;color:var(--tz-text)"></div><span class="tzs-lbl" style="margin-top:4px">Журнал аудиту</span><div class="tzs-col" id="log" style="align-items:stretch;gap:5px"></div></div>', w);
      var obj = S.add('<div class="tzs-col" style="flex:1;min-width:170px;align-items:stretch"><span class="tzs-lbl">Об\'єкти (гриф)</span></div>', w);
      var c = { S: {}, O: {}, mon: S.$("#mon"), rule: S.$("#rule"), log: S.$("#log") };
      SUBJ.forEach(function (s) { c.S[s.id] = S.add('<div class="tzs-node" style="text-align:left"><b>' + s.ic + " " + s.t + "</b>" + lvChip(s.l) + "</div>", subj); });
      OBJ.forEach(function (o) { c.O[o.id] = S.add('<div class="tzs-node" style="text-align:left"><b>' + o.ic + " " + o.t + "</b>" + lvChip(o.l) + "</div>", obj); });
      return c;
    },
    steps: [
      { t: "Аналітик читає звіт свого рівня", d: "Просте правило безпеки: суб'єкт може <b>читати</b> об'єкт, якщо його рівень допуску не нижчий за гриф об'єкта. «Таємно» ≥ «Таємно» — доступ надано.", run: function (S, c) { return request(S, c, 0); } },
      { t: "«Не читати вгору»", d: "Аналітик з допуском «Таємно» намагається прочитати «Цілком таємний» план. Монітор відмовляє і фіксує спробу в журналі аудиту.", run: function (S, c) { return request(S, c, 1); } },
      { t: "Читати вниз можна", d: "Генерал з допуском «Цілком таємно» читає наказ з грифом «ДСК» — рівень допуску вищий, доступ дозволено.", run: function (S, c) { return request(S, c, 2); } },
      { t: "«Не писати вниз» (*-властивість)", d: "Генерал хоче записати в несекретне оголошення. Навіть якщо він не має злого наміру, програма від його імені могла б скопіювати туди секретні дані. Тому запис униз заборонено.", run: function (S, c) { return request(S, c, 3); } },
      { t: "Запис угору дозволено", d: "Діловод («ДСК») дописує дані до «Таємного» звіту. Інформація рухається лише вгору за рівнями секретності — витоку немає (хоча прочитати звіт діловод не зможе).", run: function (S, c) { return request(S, c, 4); } },
      { t: "Три вимоги до монітора звернень", d: "Монітор має бути <b>завжди викликаним</b> (жодного обхідного шляху), <b>захищеним від втручання</b> і <b>досить малим</b>, щоб його можна було перевірити. Журнал аудиту — основа підзвітності за «Оранжевою книгою».",
        run: function (S, c) {
          S.cls(c.mon, "ok");
          return S.pulse(c.mon, "ok").then(function () { return S.stagger(S.$$("#log > div"), function (e) { return S.pulse(e); }, 120); });
        } }
    ]
  });
})();
