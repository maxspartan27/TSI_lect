/* ==========================================================================
   Квести, досвід (XP) і рівні — модуль оболонки
   --------------------------------------------------------------------------
   • XP за кожну навчальну дію (лекції, тести, тренажер, картки, нотатки…)
   • 3 щоденні квести (+ «Скриня дня»), 3 тижневі квести
   • Кампанія «Шлях захисника»: розділ на кожен модуль + фінальний бос
   • Рівні й ранги, журнал досвіду, віджет «Сьогодні», значок у шапці,
     блок квестів у кінці кожної лекції
   Зберігається лише в браузері: tzi.xp, tzi.qlog, tzi.qday, tzi.qdone, tzi.qflags
   ========================================================================== */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, plural = api.plural, S = api.state;
  var get = function (k, d) { return api.getJSON(k, d); }, put = function (k, v) { api.setJSON(k, v); };
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var OUT = function () { return window.TZI_OUTLINE || api.OUTLINE || {}; };

  /* ---------- Дати ---------- */
  var today = api.today;
  function monday(d) { d = new Date(d || Date.now()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
  function weekKey() { return "W" + api.dayKey(monday()); }
  function weekDays() { var m = monday(), a = []; for (var i = 0; i < 7; i++) { var d = new Date(m); d.setDate(m.getDate() + i); a.push(api.dayKey(d)); } return a; }
  function seedOf(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- Сховище ---------- */
  var XP = get("tzi.xp", null), LOG = get("tzi.qlog", {}), DONE = get("tzi.qdone", {}), FLAGS = get("tzi.qflags", {});
  function saveAll() {
    var keys = Object.keys(LOG).sort();
    while (keys.length > 70) delete LOG[keys.shift()];
    put("tzi.qlog", LOG); put("tzi.xp", XP); put("tzi.qdone", DONE); put("tzi.qflags", FLAGS);
  }
  function day(k) { k = k || today(); return LOG[k] = LOG[k] || {}; }
  function inc(f, n) { var d = day(); d[f] = (d[f] || 0) + (n || 1); return d[f]; }

  /* ---------- Рівні й ранги ---------- */
  function lvlStart(L) { return 50 * L * (L - 1); }            // 1:0 · 2:100 · 3:300 · 4:600 · 5:1000 …
  function levelOf(xp) { var L = 1; while (lvlStart(L + 1) <= xp) L++; return L; }
  var RANKS = [
    { l: 1, em: "🌱", t: "Новачок" }, { l: 3, em: "🔰", t: "Стажер з безпеки" }, { l: 5, em: "🛰️", t: "Аналітик SOC" },
    { l: 7, em: "🔐", t: "Криптоаналітик" }, { l: 9, em: "🏛️", t: "Архітектор PKI" }, { l: 12, em: "🛡️", t: "Аудитор ІБ" },
    { l: 15, em: "👑", t: "Магістр захисту інформації" }
  ];
  function rankOf(L) { var r = RANKS[0]; RANKS.forEach(function (x) { if (L >= x.l) r = x; }); return r; }
  function info() {
    var xp = XP.total, L = levelOf(xp), a = lvlStart(L), b = lvlStart(L + 1), r = rankOf(L);
    var nx = RANKS.filter(function (x) { return x.l > L; })[0];
    return { xp: xp, level: L, rank: r, next: nx, pct: Math.round((xp - a) / (b - a) * 100), left: b - xp, into: xp - a, span: b - a };
  }

  /* ---------- Нарахування XP ---------- */
  var pending = 0, pendT = 0, lvlT = 0, shownLevel = 0;
  // silent — без анімацій (перший запуск); однакові записи підряд (картки, час) зливаються в журналі
  function streakMult() { var st = api.streak(); return st >= 14 ? 1.3 : st >= 7 ? 1.2 : st >= 3 ? 1.1 : 1; }
  function award(xp, label, ic, silent) {
    xp = Math.round(xp * (silent ? 1 : streakMult()));
    if (!(xp > 0)) return;
    XP.total += xp;
    var last = XP.log[XP.log.length - 1], now = Date.now();
    if (last && last.t === label && now - last.at < 15 * 60000) { last.xp += xp; last.at = now; }
    else XP.log.push({ at: now, xp: xp, t: label, ic: ic || "✨" });
    if (XP.log.length > 80) XP.log = XP.log.slice(-80);
    inc("xp", xp);
    saveAll();
    if (silent) { shownLevel = levelOf(XP.total); return; }
    pending += xp;
    clearTimeout(pendT);
    pendT = setTimeout(function () { floatXp(pending); pending = 0; paintChip(true); }, 350);
    clearTimeout(lvlT);
    lvlT = setTimeout(function () { var L = levelOf(XP.total); if (L > shownLevel) { shownLevel = L; levelUp(L); } }, 900);
  }
  // Ліміти на день для дій, які легко «накрутити»
  function capped(field, cap) { var d = day(); d._c = d._c || {}; d._c[field] = (d._c[field] || 0) + 1; return d._c[field] <= cap; }

  /* ---------- Події від оболонки й модулів ---------- */
  api.on("*", function (d, type) {
    var dd = day();
    switch (type) {
      case "read":
        inc("read"); award(50, "Лекцію №" + d.num + " переглянуто", "📖"); hit(25, "Лекцію №" + d.num + " переглянуто", "📖");
        if (d.modDone) award(100, "Модуль " + d.module + " завершено", "🎉");
        break;
      case "lecquiz":
        inc("quiz"); if (d.perfect) inc("perfect");
        dd.qz = dd.qz || {};
        if (!dd.qz[d.num]) { dd.qz[d.num] = 1; award(20 + (d.perfect ? 30 : 0), "Самоперевірка лекції №" + d.num + (d.perfect ? " без помилок" : ""), d.perfect ? "🎯" : "✅"); hit(d.perfect ? 20 : 10, "Тест лекції №" + d.num, d.perfect ? "🎯" : "✅"); }
        break;
      case "exam":
        if (d.t >= 10 && d.pts >= 70) inc("examOk");
        if (d.mode === "exam" && d.t >= 20 && d.pts >= 74) inc("examPass");
        if (d.t >= 5) award(d.c * (d.mode === "exam" ? 4 : 3) + (d.t >= 10 && d.pts >= 90 ? 50 : 0), "Тренажер: " + d.c + "/" + d.t + " (" + (d.mode === "exam" ? "іспит" : "навчання") + ")", "📝");
        if (d.t >= 10 && d.pts >= 90) hit(20, "Тренажер на " + d.pts + " балів", "💥");
        if (d.t >= 10 && d.pts >= 90 && d.d && d.d <= 120) secret("s_speed");
        break;
      case "card":
        inc("cards"); if (capped("card", 150)) award(2, "Повторення карток", "🃏");
        if (d.g >= 3) hit(1, "Картки", "🃏");
        break;
      case "mistfix": inc("mistfix"); if (capped("mistfix", 40)) award(5, "Виправлені помилки", "🔧"); break;
      case "note": inc("notes"); if (capped("note", 6)) award(10, "Нотатка до лекції №" + d.num, "📝"); break;
      case "highlight": inc("hl"); if (capped("hl", 12)) award(3, "Виділення в лекції №" + d.num, "🖍️"); break;
      case "search": inc("search"); if (capped("search", 6)) award(2, "Знахідка через пошук", "🔎"); break;
      case "conspect":
        inc("conspect"); FLAGS["conspect_" + d.scope] = 1;
        if (capped("conspect", 3)) award(15, "Конспект: " + d.scope.replace(/^m/, "модуль ").replace(/^l/, "лекція №").replace("all", "весь курс"), "🖨️");
        break;
      case "tick": {
        var hr = new Date().getHours(); if (hr >= 23 || hr < 4) secret("s_night"); else if (hr >= 5 && hr < 7) secret("s_early");
        var s = inc("sec", d.sec || 10);
        if (s % 300 === 0 && s <= 7200) award(10, "Час навчання", "⏱️");
        break;
      }
      case "mapSelect": inc("map"); if (capped("map", 8)) award(2, "Карта знань", "🕸️"); break;
      case "answer": if (d.ok) hit(d.mode === "exam" ? 4 : 3, "Правильні відповіді в тренажері", "⚔️"); break;
      case "section":
        inc("secs"); award(3, "Прочитані розділи лекцій", "📑"); hit(4, "Прочитані розділи", "📑");
        if (d.all) award(25, "Усі розділи лекції №" + d.num + " прочитано", "🏁");
        break;
      case "term": inc("term"); if (capped("term", 15)) award(1, "Підказки термінів", "💡"); break;
      case "recall": inc("recall"); if (capped("recall", 10)) award(2, "«Згадаєте?» у лекції", "🧠"); break;
      case "present": secret("s_present"); break;
      case "poll": inc("poll"); secret("s_poll"); break;
      case "route": scheduleEval(); return;
      default: return;
    }
    saveAll();
    scheduleEval();
  });

  /* ============================================================
     КВЕСТИ
     ============================================================ */
  function unreadNext() { return api.LECTURES.filter(function (l) { return !S.read.has(l.num); })[0]; }
  function lastLecture() { var n = +api.store.get("tzi.last", 0); return api.BY_NUM[n] ? n : (api.LECTURES[0] || {}).num; }
  function mistCount() { return Object.keys(get("tzi.mistakes", {})).length; }
  function dueCards() { var s = get("tzi.srs", {}), now = Date.now(); return Object.keys(s).filter(function (k) { return s[k].d <= now; }).length; }

  var DAILY = [
    { id: "read1", cat: "read", ic: "📖", t: "Нова лекція", d: "Перегляньте до кінця лекцію, яку ще не завершили", goal: 1, f: "read", xp: 60, ok: function () { return !!unreadNext(); }, go: function () { var l = unreadNext(); return "#/lecture/" + (l ? l.num : lastLecture()); } },
    { id: "time15", cat: "read", ic: "⏱️", t: "15 хвилин фокусу", d: "Проведіть у лекціях 15 хвилин", goal: 900, f: "sec", xp: 40, unit: "хв", go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "time30", cat: "read", ic: "🧘", t: "Глибоке занурення", d: "Проведіть у лекціях 30 хвилин", goal: 1800, f: "sec", xp: 70, unit: "хв", go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "secs6", cat: "read", ic: "📑", t: "Уважний читач", d: "Прочитайте уважно 6 розділів лекцій (з чекпоінтом ✓)", goal: 6, f: "secs", xp: 45, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "quiz1", cat: "test", ic: "✅", t: "Самоперевірка", d: "Пройдіть тест у будь-якій лекції", goal: 1, f: "quiz", xp: 40, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "perfect1", cat: "test", ic: "🎯", t: "Снайпер", d: "Тест лекції без жодної помилки", goal: 1, f: "perfect", xp: 70, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "exam10", cat: "test", ic: "📝", t: "Розминка в тренажері", d: "Тест від 10 питань на 70+ балів", goal: 1, f: "examOk", xp: 60, go: function () { return "#/trainer/test?count=10&mode=learn&start=1"; } },
    { id: "mist3", cat: "test", ic: "🔧", t: "Робота над помилками", d: "Виправте 3 питання зі списку помилок", goal: 3, f: "mistfix", xp: 60, ok: function () { return mistCount() >= 3; }, go: function () { return "#/trainer/test?scope=mist&count=0&mode=learn&start=1"; } },
    { id: "cards10", cat: "mem", ic: "🃏", t: "Пам'ять у тонусі", d: "Оцініть 10 карток", goal: 10, f: "cards", xp: 40, go: function () { return "#/trainer/cards?start=1"; } },
    { id: "cards25", cat: "mem", ic: "🧠", t: "Інтервальний спринт", d: "Оцініть 25 карток", goal: 25, f: "cards", xp: 70, go: function () { return "#/trainer/cards?start=1"; } },
    { id: "note1", cat: "craft", ic: "✍️", t: "Власними словами", d: "Залиште нотатку до лекції", goal: 1, f: "notes", xp: 30, go: function () { return "#/lecture/" + lastLecture() + "?notes"; } },
    { id: "hl3", cat: "craft", ic: "🖍️", t: "Маркер", d: "Виділіть 3 ключові думки в лекціях (Аа → виділення)", goal: 3, f: "hl", xp: 30, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "search2", cat: "craft", ic: "🔎", t: "Дослідник", d: "Двічі відкрийте лекцію з результатів пошуку", goal: 2, f: "search", xp: 30, go: function () { return "#/search"; } },
    { id: "map3", cat: "craft", ic: "🕸️", t: "Картограф", d: "Дослідіть 3 вузли на карті знань", goal: 3, f: "map", xp: 30, go: function () { return "#/map"; } },
    { id: "term5", cat: "craft", ic: "💡", t: "Цікавинка", d: "Перегляньте 5 підказок термінів у тексті лекцій", goal: 5, f: "term", xp: 25, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "conspect1", cat: "craft", ic: "🖨️", t: "Конспектувальник", d: "Збережіть конспект у PDF або Markdown", goal: 1, f: "conspect", xp: 35, go: function () { return "#/conspect"; } }
  ];
  var WEEKLY = [
    { id: "w_read3", ic: "📚", t: "Три нові лекції", d: "Перегляньте 3 лекції за тиждень", goal: 3, sum: "read", xp: 150, go: function () { var l = unreadNext(); return "#/lecture/" + (l ? l.num : lastLecture()); } },
    { id: "w_days5", ic: "🔥", t: "П'ять днів із семи", d: "Навчайтеся (від 5 хв) у 5 різних днів", goal: 5, fn: function (ds) { return ds.filter(function (k) { return (S.days[k] || 0) >= 300; }).length; }, xp: 150, go: function () { return "#/lecture/" + lastLecture(); } },
    { id: "w_xp500", ic: "⚡", t: "Енергія тижня", d: "Наберіть 500 XP за тиждень", goal: 500, sum: "xp", xp: 120, go: function () { return "#/quests"; } },
    { id: "w_cards100", ic: "🃏", t: "Сто карток", d: "Оцініть 100 карток за тиждень", goal: 100, sum: "cards", xp: 150, go: function () { return "#/trainer/cards?start=1"; } },
    { id: "w_exam", ic: "⏱", t: "Залік у режимі «Іспит»", d: "Іспит від 20 питань на 74+ балів", goal: 1, sum: "examPass", xp: 160, go: function () { return "#/trainer/test?count=20&mode=exam&start=1"; } },
    { id: "w_daily5", ic: "🎁", t: "П'ять скринь", d: "Відкрийте «Скриню дня» 5 разів", goal: 5, fn: function (ds) { return ds.filter(function (k) { return DONE["db:" + k]; }).length; }, xp: 200, go: function () { return "#/quests"; } }
  ];

  function pickDaily() {
    var k = today(), qd = get("tzi.qday", {});
    if (qd.date === k && qd.ids && qd.ids.length === 3) return qd;
    var r = rng(seedOf("tzi" + k)), cats = ["read", "test", "mem", "craft"];
    for (var i = cats.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = cats[i]; cats[i] = cats[j]; cats[j] = t; }
    if (cats.indexOf("read") > 2) { cats.splice(cats.indexOf("read"), 1); cats.unshift("read"); }
    var ids = cats.slice(0, 3).map(function (c) { var opts = DAILY.filter(function (q) { return q.cat === c && (!q.ok || q.ok()); }); return opts.length ? opts[Math.floor(r() * opts.length)].id : null; }).filter(Boolean);
    while (ids.length < 3) { var rest = DAILY.filter(function (q) { return ids.indexOf(q.id) < 0 && (!q.ok || q.ok()); }); ids.push(rest[Math.floor(r() * rest.length)].id); }
    qd = { date: k, ids: ids, rr: 0 };
    put("tzi.qday", qd);
    return qd;
  }
  function reroll(id) {
    var qd = pickDaily();
    if (qd.rr >= 1 || DONE["d:" + qd.date + ":" + id]) return false;
    var q = DAILY.filter(function (x) { return x.id === id; })[0];
    var opts = DAILY.filter(function (x) { return qd.ids.indexOf(x.id) < 0 && (!x.ok || x.ok()) && x.cat !== q.cat; });
    if (!opts.length) return false;
    qd.ids[qd.ids.indexOf(id)] = opts[Math.floor(Math.random() * opts.length)].id; qd.rr++;
    put("tzi.qday", qd);
    return true;
  }
  function pickWeekly() {
    var r = rng(seedOf("tziW" + weekKey())), pool = WEEKLY.slice();
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    return pool.slice(0, 3);
  }
  function dailyState() {
    var qd = pickDaily(), d = day();
    return qd.ids.map(function (id) {
      var q = DAILY.filter(function (x) { return x.id === id; })[0]; if (!q) return null;
      var v = Math.min(q.goal, d[q.f] || 0), key = "d:" + qd.date + ":" + id;
      return { q: q, v: v, done: !!DONE[key] || v >= q.goal, key: key, p: Math.round(v / q.goal * 100) };
    }).filter(Boolean);
  }
  function weeklyState() {
    var ds = weekDays(), wk = weekKey();
    return pickWeekly().map(function (q) {
      var v = q.fn ? q.fn(ds) : ds.reduce(function (a, k) { return a + ((LOG[k] || {})[q.sum] || 0); }, 0);
      v = Math.min(q.goal, v);
      var key = "w:" + wk + ":" + q.id;
      return { q: q, v: v, done: !!DONE[key] || v >= q.goal, key: key, p: Math.round(v / q.goal * 100) };
    });
  }

  /* ---------- Кампанія «Шлях захисника» ---------- */
  var ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
  function examsFor(scope) {
    return get("tzi.exams", []).filter(function (x) {
      var s = x.s || (x.label === "Весь курс" ? "all" : /^Модуль (\d+)$/.test(x.label) ? "m" + x.label.slice(7) : "");
      return s === scope;
    });
  }
  function chapters() {
    var O = OUT(), srs = get("tzi.srs", {});
    var learnedBy = {}; Object.keys(srs).forEach(function (k) { var m = k.match(/^[cq](\d+)-/); if (m && srs[k].i >= 1) learnedBy[m[1]] = (learnedBy[m[1]] || 0) + 1; });
    return api.MODULES.map(function (m, mi) {
      var L = api.LECTURES.filter(function (l) { return l.module === m.id; });
      var withQ = L.filter(function (l) { return (O[l.num] || {}).q; });
      var cardsTotal = L.reduce(function (a, l) { var o = O[l.num] || {}; return a + (o.c || 0) + (o.q || 0); }, 0);
      var cardGoal = Math.max(1, Math.min(15, cardsTotal));
      var learned = L.reduce(function (a, l) { return a + (learnedBy[l.num] || 0); }, 0);
      var firstUnread = L.filter(function (l) { return !S.read.has(l.num); })[0];
      var firstNoQuiz = withQ.filter(function (l) { var q = S.quiz[l.num]; return !(q && q.best != null); })[0];
      var bestExam = examsFor("m" + m.id).filter(function (x) { return x.t >= 10; }).reduce(function (a, x) { return Math.max(a, Math.round(x.c / x.t * 100)); }, 0);
      var steps = [
        { id: "s1", ic: "📖", t: "Перегляньте всі лекції модуля", v: L.filter(function (l) { return S.read.has(l.num); }).length, goal: L.length, xp: 40, go: "#/lecture/" + (firstUnread || L[0]).num },
        { id: "s2", ic: "✅", t: "Пройдіть самоперевірки лекцій", v: withQ.length - withQ.filter(function (l) { var q = S.quiz[l.num]; return !(q && q.best != null); }).length, goal: Math.max(1, withQ.length), xp: 40, go: "#/lecture/" + (firstNoQuiz || L[0]).num },
        { id: "s3", ic: "🃏", t: "Вивчіть " + cardGoal + " " + plural(cardGoal, "картку", "картки", "карток") + " модуля", v: Math.min(cardGoal, learned), goal: cardGoal, xp: 40, go: "#/trainer/cards?deck=m" + m.id + "&start=1" },
        { id: "s4", ic: "🖨️", t: "Зберіть конспект модуля", v: FLAGS["conspect_m" + m.id] ? 1 : 0, goal: 1, xp: 30, go: "#/conspect?scope=m" + m.id },
        { id: "boss", ic: "⚔️", t: "Бос розділу: тест модуля на 74+ балів", sub: bestExam ? "Найкраще: " + bestExam + " балів" : "20 питань із лекцій модуля", v: bestExam >= 74 ? 1 : 0, goal: 1, xp: 80, boss: true, go: "#/trainer/test?scope=m" + m.id + "&count=20&mode=learn&start=1" }
      ];
      steps.forEach(function (s) { s.key = "c:m" + m.id + ":" + s.id; s.done = !!DONE[s.key] || s.v >= s.goal; s.p = Math.round(Math.min(s.v, s.goal) / s.goal * 100); });
      var done = steps.filter(function (s) { return s.done; }).length;
      return { m: m, roman: ROMAN[mi] || mi + 1, steps: steps, done: done, all: done === steps.length, key: "ch:m" + m.id, pct: Math.round(done / steps.length * 100) };
    });
  }
  function finale(chs) {
    chs = chs || chapters();
    var best = examsFor("all").filter(function (x) { return x.mode === "exam" && x.t >= 30; }).reduce(function (a, x) { return Math.max(a, Math.round(x.c / x.t * 100)); }, 0);
    var open = chs.every(function (c) { return c.all; });
    return { open: open, best: best, done: !!DONE.fin || (open && best >= 82), key: "fin" };
  }

  /* ---------- Перевірка виконання ---------- */
  var evalT = 0;
  function scheduleEval() { clearTimeout(evalT); evalT = setTimeout(evaluate, 250); }
  function complete(key, xp, label, ic, silent, opts) {
    if (DONE[key]) return false;
    DONE[key] = Date.now();
    award(xp, label, ic, silent);
    if (!silent) {
      setTimeout(function () { api.toast((opts && opts.head) || "Квест виконано!", label + " · +" + xp + " XP", { emoji: ic, kind: "gold", duration: 5200 }); }, 200);
      if (opts && opts.big) api.FX.confetti({ count: 180 });
    }
    return true;
  }
  function evaluate(silent) {
    var changed = false;
    var ds = dailyState();
    ds.forEach(function (s) { if (s.done && !DONE[s.key]) changed = complete(s.key, s.q.xp, s.q.t, s.q.ic, silent) || changed; });
    var dbKey = "db:" + today();
    if (ds.length === 3 && ds.every(function (s) { return s.done; }) && !DONE[dbKey]) {
      changed = complete(dbKey, 50, "Скриня дня відкрита — усі щоденні квести", "🎁", silent, { head: "Скриня дня!", big: true }) || changed;
    }
    weeklyState().forEach(function (s) { if (s.done && !DONE[s.key]) changed = complete(s.key, s.q.xp, "Тижневий: " + s.q.t, s.q.ic, silent) || changed; });
    var chs = chapters();
    chs.forEach(function (c) {
      c.steps.forEach(function (s) { if (s.done && !DONE[s.key]) changed = complete(s.key, s.xp, "Розділ " + c.roman + ": " + s.t, s.ic, silent, s.boss ? { head: "Бос переможений!", big: true } : null) || changed; });
      if (c.all && !DONE[c.key]) changed = complete(c.key, 200, "Розділ " + c.roman + " кампанії пройдено — " + c.m.title, c.m.icon || "🏅", silent, { head: "Розділ кампанії пройдено!", big: true }) || changed;
    });
    var f = finale(chs);
    if (f.done && !DONE.fin) changed = complete("fin", 500, "Фінальний бос переможений: підсумковий іспит курсу", "👑", silent, { head: "Кампанію завершено!", big: true }) || changed;
    var rs = raidState();
    if (rs.won && !DONE[rs.key]) changed = complete(rs.key, 250, "Бос тижня переможений: " + rs.B.t, rs.B.em, silent, { head: "Рейд завершено!", big: true }) || changed;
    if (!silent) checkSecrets();
    changed = checkColl(silent) || changed;
    if (changed) { saveAll(); api.checkAchievements(); }
    paintChip(false);
    paintNavBadge();
    if (S.view === "home") paintHome();
    if (S.view === "quests") renderView();
    if (S.view === "viewer") api.sendCtx();
  }

  /* ============================================================
     БОС ТИЖНЯ (рейд): спільна шкала здоров'я, яку «б'ють» навчальні дії
     ============================================================ */
  var BOSSES = [
    { em: "🦎", t: "Шифр-Хамелеон", d: "Щотижня міняє S-блоки й маскується під випадковий шум. Розплутайте його логіку." },
    { em: "🕷️", t: "Павук Sweet32", d: "Плете колізії в 64-бітних блоках старих шифрів. Довгі сесії — його сітка." },
    { em: "🎭", t: "Посередник MitM", d: "Тихо стоїть між сторонами й підмінює ключі. Без автентифікації його не видно." },
    { em: "🤖", t: "Бот-брутфорсер", d: "Перебирає мільярди ключів за секунду. Довжина ключа й знання — ваша броня." },
    { em: "🧟", t: "Ботнет-зомбі", d: "Тисячі заражених вузлів атакують периметр. Firewall і DMZ — перша лінія." },
    { em: "👁️", t: "Око LSASS", d: "Полює на паролі в пам'яті Windows. Захищені підсистеми ОС зачиняють йому очі." }
  ];
  var BOSS_HP = 400;
  function raid() {
    var wk = weekKey(), r = get("tzi.raid", null);
    if (!r || r.w !== wk) { var idx = seedOf("boss" + wk) % BOSSES.length; r = { w: wk, b: idx, dmg: 0, hits: [], seen: 0, warn: 0 }; put("tzi.raid", r); }
    return r;
  }
  function hit(n, label, ic) {
    var r = raid(); if (r.dmg >= BOSS_HP) return;
    r.dmg = Math.min(BOSS_HP, r.dmg + n);
    var h = r.hits[r.hits.length - 1];
    if (h && h.t === label && Date.now() - h.at < 15 * 60000) { h.d += n; h.at = Date.now(); } else r.hits.push({ at: Date.now(), d: n, t: label, ic: ic });
    if (r.hits.length > 10) r.hits = r.hits.slice(-10);
    var left = 1 - r.dmg / BOSS_HP, B = BOSSES[r.b];
    [0.5, 0.25].forEach(function (th, i) { if (left <= th && r.warn <= i) { r.warn = i + 1; api.toast("Бос тижня слабшає!", B.em + " " + B.t + ": " + Math.round(left * 100) + "% здоров'я", { emoji: "⚔️", kind: "ok" }); } });
    put("tzi.raid", r);
  }
  function raidState() { var r = raid(), B = BOSSES[r.b]; return { r: r, B: B, hp: BOSS_HP - r.dmg, pct: Math.round((BOSS_HP - r.dmg) / BOSS_HP * 100), won: r.dmg >= BOSS_HP, key: "raid:" + r.w }; }

  /* ============================================================
     КОЛЕКЦІЯ КАРТОК ШИФРІВ
     ============================================================ */
  var RAR = { c: ["Звичайна", "common"], r: ["Рідкісна", "rare"], e: ["Епічна", "epic"], l: ["Легендарна", "legend"] };
  function rd(n) { return S.read.has(n); }
  function qg(n) { var q = S.quiz[n]; if (!q || q.best == null) return !(OUT()[n] || {}).q && rd(n); return q.best / q.total >= 0.8; }
  function chDone(m) { return !!DONE["ch:m" + m]; }
  var COLL = [
    { id: "cc", em: "🏛️", t: "Common Criteria", r: "c", n: 2, f: "ISO/IEC 15408 — міжнародні критерії оцінки безпеки ІТ-продуктів; рівні довіри EAL1–EAL7.", how: "Перегляньте лекцію №2", ok: function () { return rd(2); } },
    { id: "tcsec", em: "📙", t: "«Оранжева книга»", r: "c", n: 3, f: "TCSEC (1983) — класи захищеності систем від D до A1, основа моделей DAC і MAC.", how: "Перегляньте лекцію №3", ok: function () { return rd(3); } },
    { id: "shannon", em: "🧠", t: "Клод Шеннон", r: "r", n: 4, f: "1949: «Теорія зв'язку в секретних системах» — розсіювання й перемішування як основа шифрів.", how: "Лекція №4 + тест на 80%+", ok: function () { return rd(4) && qg(4); } },
    { id: "feistel", em: "🪜", t: "Мережа Фейстеля", r: "c", n: 6, f: "Розшифрування — те саме шифрування з оберненим порядком підключів. Серце DES і ГОСТ.", how: "Перегляньте лекцію №6", ok: function () { return rd(6); } },
    { id: "des", em: "🧱", t: "DES", r: "r", n: 7, f: "1977: блок 64 біти, ключ 56 бітів, 16 раундів мережі Фейстеля.", how: "Лекція №7 + тест на 80%+", ok: function () { return rd(7) && qg(7); } },
    { id: "3des", em: "🧱", t: "3DES · EDE", r: "c", n: 8, f: "Три проходи DES (шифрування-розшифрування-шифрування) подовжують ефективний ключ.", how: "Перегляньте лекцію №8", ok: function () { return rd(8); } },
    { id: "rsa", em: "🗝️", t: "RSA", r: "e", n: 9, f: "Рівест, Шамір, Адлеман (1977): стійкість спирається на складність факторизації.", how: "Лекція №9 + пройдений розділ I кампанії", ok: function () { return rd(9) && chDone(1); } },
    { id: "sha", em: "#️⃣", t: "SHA-256", r: "c", n: 10, f: "Геш 256 бітів сімейства SHA-2, побудований за схемою Меркла — Дамґарда.", how: "Перегляньте лекцію №10", ok: function () { return rd(10); } },
    { id: "dstu4145", em: "✍️", t: "ДСТУ 4145", r: "r", n: 11, f: "Український стандарт цифрового підпису на еліптичних кривих.", how: "Лекція №11 + тест на 80%+", ok: function () { return rd(11) && qg(11); } },
    { id: "mitm", em: "🕵️", t: "Man-in-the-Middle", r: "c", n: 12, f: "Зловмисник непомітно стає між сторонами. Ліки — автентифікація ключів.", how: "Перегляньте лекцію №12", ok: function () { return rd(12); } },
    { id: "sbox", em: "🎲", t: "S-блок", r: "r", n: 13, f: "Таблиця нелінійної заміни — те, що не дає звести шифр до системи рівнянь.", how: "Лекція №13 + тест на 80%+", ok: function () { return rd(13) && qg(13); } },
    { id: "dh", em: "🤝", t: "Діффі — Хеллман", r: "e", n: 14, f: "1976: дві сторони узгоджують спільний секрет через відкритий канал.", how: "Лекція №14 + пройдений розділ II кампанії", ok: function () { return rd(14) && chDone(2); } },
    { id: "x509", em: "📜", t: "Сертифікат X.509", r: "c", n: 15, f: "Формат сертифіката відкритого ключа: хто, чий ключ, хто підписав, до коли дійсний.", how: "Перегляньте лекцію №15", ok: function () { return rd(15); } },
    { id: "dmz", em: "🔥", t: "Firewall і DMZ", r: "c", n: 16, f: "Фільтрація трафіку й «демілітаризована зона» для публічних сервісів.", how: "Перегляньте лекцію №16", ok: function () { return rd(16); } },
    { id: "bitlocker", em: "🪟", t: "BitLocker", r: "e", n: 17, f: "Шифрування дисків Windows; ключі можуть зберігатися в модулі TPM.", how: "Лекція №17 + пройдений розділ III кампанії", ok: function () { return rd(17) && chDone(3); } },
    { id: "aes", em: "💎", t: "AES · Rijndael", r: "r", n: 18, f: "Переможець конкурсу NIST (2000): блок 128 бітів, 10/12/14 раундів для ключів 128/192/256.", how: "Лекція №18 + тест на 80%+", ok: function () { return rd(18) && qg(18); } },
    { id: "gost", em: "🛡️", t: "ГОСТ 28147-89", r: "r", n: 19, f: "Блок 64 біти, ключ 256 бітів, 32 раунди й змінні S-блоки.", how: "Лекція №19 + тест на 80%+", ok: function () { return rd(19) && qg(19); } },
    { id: "ctr", em: "🔁", t: "Режим CTR", r: "c", n: 20, f: "Шифрується лічильник — блоковий шифр стає потоковим і паралельним.", how: "Перегляньте лекцію №20", ok: function () { return rd(20); } },
    { id: "blowfish", em: "🐡", t: "Blowfish", r: "c", n: 21, f: "Брюс Шнайєр, 1993: ключ до 448 бітів, ключозалежні S-блоки.", how: "Перегляньте лекцію №21", ok: function () { return rd(21); } },
    { id: "kalyna", em: "🌺", t: "Калина", r: "e", n: 22, f: "ДСТУ 7624:2014 — національний блоковий шифр України.", how: "Лекція №22 + пройдений розділ IV кампанії", ok: function () { return rd(22) && chDone(4); } },
    { id: "mukhomor", em: "🍄", t: "«Мухомор»", r: "r", n: 22, f: "Шифр із дворівневою архітектурою, розібраний у лекції про національні стандарти.", how: "Лекція №22 + тест на 80%+", ok: function () { return rd(22) && qg(22); } },
    { id: "rsb", em: "⚡", t: "RSB-32", r: "c", n: 23, f: "Один з алгоритмів-кандидатів, розглянутих разом з ADE у лекції №23.", how: "Перегляньте лекцію №23", ok: function () { return rd(23); } },
    { id: "enigma", em: "🎰", t: "Енігма", r: "l", f: "Роторна машина. Її злам (Реєвський, Тюрінг) — легенда криптоаналізу.", how: "Переможіть боса тижня", ok: function () { return Object.keys(DONE).some(function (k) { return k.indexOf("raid:") === 0; }); } },
    { id: "otp", em: "📓", t: "Одноразовий блокнот", r: "l", f: "Єдиний доведено абсолютно стійкий шифр — якщо ключ випадковий, довгий і не повторюється.", how: "Навчайтеся 7 днів поспіль", ok: function () { return api.streak() >= 7; } },
    { id: "qkd", em: "🌌", t: "Квантовий ключ", r: "l", f: "BB84 (1984): спроба підслухати ключ змінює квантовий стан і виявляється.", how: "Переможіть фінального боса кампанії", ok: function () { return !!DONE.fin; } }
  ];
  var COLL_KEY = "tzi.coll", HAVE = get(COLL_KEY, {}), revealQ = [], revealing = false;
  function checkColl(silent) {
    var fresh = [];
    COLL.forEach(function (c) { if (!HAVE[c.id] && c.ok()) { HAVE[c.id] = Date.now(); fresh.push(c); } });
    if (!fresh.length) return false;
    put(COLL_KEY, HAVE);
    if (!silent) { fresh.forEach(function (c) { award({ c: 15, r: 30, e: 60, l: 120 }[c.r], "Нова картка колекції: " + c.t, c.em); revealQ.push(c); }); nextReveal(); }
    return true;
  }
  function nextReveal() {
    if (revealing || !revealQ.length) return;
    revealing = true;
    var o = document.createElement("div"), c;
    o.className = "pack"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Нові картки колекції");
    if (revealQ.length >= 3) {
      var many = revealQ.splice(0, revealQ.length); c = many.filter(function (x) { return x.r === "l"; })[0] || many.filter(function (x) { return x.r === "e"; })[0] || many[0];
      o.classList.add("multi");
      o.innerHTML = '<div class="pack-in"><small>Пак відкрито: +' + many.length + " " + plural(many.length, "картка", "картки", "карток") + " · " + Object.keys(HAVE).length + " / " + COLL.length + '</small><div class="pack-fan">' + many.slice(0, 12).map(function (x, i) { return '<div class="pack-card" style="--i:' + i + ";--n:" + Math.min(12, many.length) + '">' + holo(x, true) + "</div>"; }).join("") + '</div><p class="pack-hint">Уся колекція — на сторінці «Квести» · натисніть, щоб продовжити</p></div>';
    } else {
      c = revealQ.shift();
      o.innerHTML = '<div class="pack-in"><small>Нова картка колекції · ' + Object.keys(HAVE).length + " / " + COLL.length + "</small>" + holo(c, true) + '<p class="pack-hint">Натисніть, щоб продовжити</p></div>';
    }
    document.body.appendChild(o);
    if (c.r === "e" || c.r === "l") api.FX.confetti({ count: c.r === "l" ? 220 : 140 });
    var close = function () { o.classList.add("out"); setTimeout(function () { o.remove(); revealing = false; nextReveal(); }, 380); };
    o.addEventListener("click", close); setTimeout(close, 5200);
  }
  function holo(c, have) {
    var R = RAR[c.r];
    if (!have) return '<div class="holo locked r-' + R[1] + '"><div class="holo-in"><span class="holo-em">?</span><b>???</b><small class="holo-r">' + R[0] + '</small><p>' + esc(c.how) + "</p></div></div>";
    return '<div class="holo r-' + R[1] + '" data-holo><div class="holo-in"><span class="holo-shine"></span><span class="holo-em">' + c.em + "</span><b>" + esc(c.t) + '</b><small class="holo-r">' + R[0] + (c.n ? " · лекція №" + c.n : "") + "</small><p>" + esc(c.f) + "</p></div></div>";
  }
  function bindHolo(scope) {
    scope.querySelectorAll("[data-holo]").forEach(function (h) {
      h.addEventListener("pointermove", function (e) { if (reduced) return; var r = h.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; h.style.setProperty("--rx", ((0.5 - y) * 16).toFixed(1) + "deg"); h.style.setProperty("--ry", ((x - 0.5) * 18).toFixed(1) + "deg"); h.style.setProperty("--mx", (x * 100).toFixed(0) + "%"); h.style.setProperty("--my", (y * 100).toFixed(0) + "%"); });
      h.addEventListener("pointerleave", function () { h.style.setProperty("--rx", "0deg"); h.style.setProperty("--ry", "0deg"); });
    });
  }

  /* ============================================================
     СЕКРЕТНІ КВЕСТИ
     ============================================================ */
  var SECRETS = [
    { id: "s_night", em: "🦉", t: "Нічна сова", d: "Вчитися після 23:00", hint: "Коли всі сплять…" },
    { id: "s_early", em: "🌅", t: "Ранній птах", d: "Вчитися між 5:00 і 7:00", hint: "Схід сонця й шифри" },
    { id: "s_speed", em: "⚡", t: "Швидкострільний", d: "Тест від 10 питань на 90+ балів менш ніж за 2 хвилини", hint: "Швидкість + точність" },
    { id: "s_hacker", em: "💻", t: "Справжній хакер", d: "Увімкнути тему «Хакер»", hint: "Зелене на чорному" },
    { id: "s_triple", em: "🎯", t: "Перфекціоніст", d: "Три тести лекцій без помилок за один день", hint: "Тричі в яблучко" },
    { id: "s_marathon", em: "🏃", t: "Марафонець", d: "Переглянути 3 лекції за день", hint: "Довга дистанція" },
    { id: "s_present", em: "🎤", t: "На кафедрі", d: "Запустити режим презентації лекції", hint: "Вийдіть до аудиторії" },
    { id: "s_poll", em: "🗳️", t: "Голос аудиторії", d: "Провести опитування в режимі презентації", hint: "Спитайте зал" },
    { id: "s_carto", em: "🧭", t: "Картограф-дослідник", d: "10 вузлів на карті знань за день", hint: "Мапа не територія" }
  ];
  function secret(id) {
    var key = "s:" + id; if (DONE[key]) return;
    var S2 = SECRETS.filter(function (x) { return x.id === id; })[0]; if (!S2) return;
    complete(key, 75, "Секретний квест: " + S2.t, S2.em, false, { head: "🔓 Секретний квест!", big: true });
    saveAll();
  }
  function checkSecrets() {
    var d = day();
    if ((d.perfect || 0) >= 3) secret("s_triple");
    if ((d.read || 0) >= 3) secret("s_marathon");
    if ((d.map || 0) >= 10) secret("s_carto");
    if (document.documentElement.getAttribute("data-theme") === "hacker") secret("s_hacker");
  }
  new MutationObserver(function () { if (document.documentElement.getAttribute("data-theme") === "hacker") setTimeout(function () { secret("s_hacker"); }, 600); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* Спільні дані для сертифіката й інших модулів */
  api.Q = {
    info: function () { return info(); },
    collection: function () { return { have: COLL.filter(function (c) { return HAVE[c.id]; }), total: COLL.length }; },
    chapters: function () { return chapters(); },
    done: function () { return DONE; },
    streakMult: streakMult
  };

  /* ---------- Перший запуск: досвід за вже зроблене ---------- */
  function bootstrap() {
    XP = { total: 0, log: [] };
    var xp = S.read.size * 50;
    Object.keys(S.quiz).forEach(function (n) { var q = S.quiz[n]; if (q && q.best != null) xp += 20 + (q.best === q.total ? 30 : 0); });
    get("tzi.exams", []).forEach(function (x) { if (x.t >= 5) xp += x.c * 3; });
    xp += Math.min(2000, get("tzi.srsReviews", 0) * 2);
    xp += Object.keys(S.notes).filter(function (k) { return (S.notes[k] || "").trim(); }).length * 10;
    xp += Math.floor(Object.keys(S.days).reduce(function (a, k) { return a + Math.min(7200, S.days[k] || 0); }, 0) / 300) * 10;
    if (xp > 0) XP.log.push({ at: Date.now(), xp: xp, t: "Досвід за попередні заняття", ic: "🗂️" });
    XP.total = xp;
    put("tzi.xp", XP);
    evaluate(true); // кампанія: уже виконані кроки зараховуються без тостів
  }

  /* ============================================================
     ВІДОБРАЖЕННЯ
     ============================================================ */
  function ring(pct, size, label, sub) {
    var r = size / 2 - 5, c = 2 * Math.PI * r;
    return '<span class="xr" style="width:' + size + "px;height:" + size + 'px"><svg viewBox="0 0 ' + size + " " + size + '" aria-hidden="true"><defs><linearGradient id="xrg' + size + '" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2, #8b5cf6)"/></linearGradient></defs>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" class="xr-bg"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" class="xr-fg" stroke="url(#xrg' + size + ')" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '" style="--c:' + c.toFixed(1) + '"/></svg><span class="xr-t"><b>' + label + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></span>";
  }

  /* Значок рівня в шапці */
  var chip = document.createElement("a");
  chip.className = "xp-chip"; chip.href = "#/quests"; chip.id = "xpChip"; chip.setAttribute("aria-label", "Квести й рівень");
  var acts = document.querySelector(".topbar-actions");
  if (acts) acts.insertBefore(chip, acts.firstChild);
  function paintChip(pop) {
    var I = info();
    var mu = streakMult();
    chip.innerHTML = ring(I.pct, 38, I.level) + '<span class="xp-meta"><b>' + esc(I.rank.t) + "</b><small>" + I.xp + " XP" + (mu > 1 ? ' · <em class="xp-mult" title="Бонус за серію днів">🔥×' + mu + "</em>" : "") + "</small></span>";
    chip.title = "Рівень " + I.level + " · " + I.rank.t + " · до наступного " + I.left + " XP";
    if (pop && !reduced) { chip.classList.remove("pop"); void chip.offsetWidth; chip.classList.add("pop"); }
  }
  function floatXp(n) {
    if (!(n > 0)) return;
    var f = document.createElement("span"); f.className = "xp-float"; f.textContent = "+" + n + " XP" + (streakMult() > 1 ? " 🔥" : "");
    chip.appendChild(f); setTimeout(function () { f.remove(); }, 1600);
  }
  function levelUp(L) {
    if (document.querySelector(".pack")) { setTimeout(function () { levelUp(L); }, 1200); return; } // спершу дочекатися картки колекції
    var r = rankOf(L), was = rankOf(L - 1), newRank = r !== was;
    var o = document.createElement("div"); o.className = "lvl-up"; o.setAttribute("role", "status");
    o.innerHTML = '<div class="lvl-card"><span class="lvl-burst" aria-hidden="true"></span><small>Новий рівень</small><b class="lvl-n">' + L + "</b>" +
      "<p>" + (newRank ? "Новий ранг: " + r.em + " <strong>" + esc(r.t) + "</strong>" : r.em + " " + esc(r.t)) + '</p><span class="lvl-hint">Натисніть, щоб продовжити</span></div>';
    document.body.appendChild(o);
    api.FX.confetti({ count: 200 });
    var close = function () { o.classList.add("out"); setTimeout(function () { o.remove(); }, 400); };
    o.addEventListener("click", close); setTimeout(close, 3600);
    api.checkAchievements();
  }

  /* Пункт меню «Квести» */
  var nav = document.querySelector(".side-links"), navA = null;
  if (nav) {
    navA = document.createElement("a");
    navA.className = "nav-home"; navA.href = "#/quests"; navA.setAttribute("data-view", "quests");
    navA.innerHTML = '<span class="nav-ico alt"><svg class="i"><use href="#i-trophy"/></svg></span><span class="nav-meta"><b>Квести <em class="q-badge" id="qBadge" hidden></em></b><small>Рівні, щоденні завдання, кампанія</small></span>';
    var tr = nav.querySelector('[data-view="trainer"]');
    nav.insertBefore(navA, tr ? tr : null);
  }
  function paintNavBadge() {
    var b = $("qBadge"); if (!b) return;
    var left = dailyState().filter(function (s) { return !s.done; }).length;
    b.hidden = !left; b.textContent = left;
  }

  /* Віджет «Сьогодні» на головній */
  var homeBox = null;
  function paintHome() {
    var anchor = $("modules"); if (!anchor) return;
    if (!homeBox) {
      homeBox = document.createElement("section"); homeBox.className = "today reveal in"; homeBox.id = "today"; homeBox.setAttribute("aria-label", "Сьогодні");
      anchor.parentNode.insertBefore(homeBox, anchor);
    }
    var I = info(), ds = dailyState(), chs = chapters(), cur = chs.filter(function (c) { return !c.all; })[0], due = dueCards(), mist = mistCount();
    var doneN = ds.filter(function (s) { return s.done; }).length;
    homeBox.innerHTML =
      '<a class="td-lvl" href="#/quests">' + ring(I.pct, 74, I.level, "рівень") + '<span><small>' + I.rank.em + " Ранг</small><b>" + esc(I.rank.t) + "</b><em>" + I.xp + " XP · ще " + I.left + " до рівня " + (I.level + 1) + "</em></span></a>" +
      '<div class="td-daily"><div class="td-h"><b>Квести дня</b><span>' + doneN + " / 3" + (doneN === 3 ? " · 🎁 скриню відкрито" : "") + '</span></div><div class="td-list">' +
        ds.map(function (s) { return '<a class="td-q' + (s.done ? " done" : "") + '" href="' + (s.done ? "#/quests" : s.q.go()) + '" style="--qp:' + s.p + '"><em>' + (s.done ? "✓" : s.q.ic) + "</em><span><b>" + esc(s.q.t) + "</b><small>" + fmtV(s) + " · +" + s.q.xp + " XP</small></span></a>"; }).join("") + "</div></div>" +
      '<div class="td-side">' + (function () { var rs = raidState(); return '<a class="td-mini td-boss" href="#/quests" style="--hp:' + rs.pct + '%"><em>' + rs.B.em + "</em><span><b>" + (rs.won ? "Бос тижня переможений ✓" : "Бос тижня · " + rs.pct + "% HP") + "</b><small>" + esc(rs.B.t) + '</small><i class="hp"><i></i></i></span></a>'; })() +
        (due ? '<a class="td-mini" href="#/trainer/cards?start=1"><em>🃏</em><span><b>' + due + "</b><small>" + plural(due, "картка чекає", "картки чекають", "карток чекають") + " повторення</small></span></a>" : '<a class="td-mini" href="#/trainer/cards"><em>🃏</em><span><b>Картки</b><small>' + (Object.keys(get("tzi.srs", {})).length ? "На сьогодні все повторено ✓" : "Почніть інтервальне повторення") + "</small></span></a>") +
        (mist ? '<a class="td-mini" href="#/trainer/test?scope=mist&count=0&mode=learn&start=1"><em>🔧</em><span><b>' + mist + "</b><small>" + plural(mist, "помилка", "помилки", "помилок") + " на повтор</small></span></a>" : "") +
        (cur ? '<a class="td-mini" href="#/quests"><em>🗺️</em><span><b>Розділ ' + cur.roman + " · " + cur.pct + "%</b><small>" + esc(cur.m.title) + "</small></span></a>" : '<a class="td-mini" href="#/quests"><em>👑</em><span><b>Фінальний бос</b><small>Підсумковий іспит курсу</small></span></a>') +
      "</div>";
  }
  api.onHome(paintHome);
  function fmtV(s) { return s.q.unit === "хв" ? Math.floor(s.v / 60) + " / " + Math.round(s.q.goal / 60) + " хв" : s.v + " / " + s.q.goal; }

  /* Блок квестів у кінці лекції */
  api.onLectureCtx(function (ctx) {
    var I = info();
    var rs = raidState();
    ctx.quests = { boss: rs.won ? null : { em: rs.B.em, t: rs.B.t, pct: rs.pct }, level: I.level, rank: I.rank.em + " " + I.rank.t, xp: I.xp, pct: I.pct, left: I.left, daily: dailyState().map(function (s) { return { ic: s.q.ic, t: s.q.t, p: s.p, done: s.done }; }) };
  });

  /* ---------- Розділ «Квести» ---------- */
  var view = document.createElement("section");
  view.id = "quests"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));
  var clockT = 0, firstPaint = true;
  function untilMidnight() { var n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); var s = Math.max(0, Math.round((m - n) / 1000)); return String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
  function daysLeftWeek() { var d = (new Date().getDay() + 6) % 7; return 7 - d; }

  function questCard(s, kind, i, canReroll) {
    var q = s.q;
    return '<article class="qc' + (s.done ? " done" : "") + '" style="--i:' + i + ";--qp:" + s.p + '"><div class="qc-top"><span class="qc-ic">' + (s.done ? "✓" : q.ic) + '</span><span class="qc-xp">+' + q.xp + " XP</span></div>" +
      "<h4>" + esc(q.t) + "</h4><p>" + esc(q.d) + '</p><div class="qc-bar"><i></i></div><div class="qc-foot"><span>' + (kind === "d" ? fmtV(s) : s.v + " / " + q.goal) + "</span>" +
      (s.done ? '<span class="qc-ok">Виконано</span>' : (canReroll ? '<button class="btn small ghost" data-rr="' + q.id + '" title="Замінити квест (1 раз на день)">↻</button>' : "") + '<a class="btn small" href="' + esc(q.go()) + '">Перейти →</a>') + "</div></article>";
  }

  function bossHtml() {
    var rs = raidState(), r = rs.r, now = new Date(), end = monday(); end.setDate(end.getDate() + 7); end.setHours(0, 0, 0, 0);
    var hLeft = Math.max(0, Math.round((end - now) / 3600000)), segs = 20, on = Math.ceil(rs.pct / 100 * segs);
    return '<div class="q-sec"><div class="q-sh"><h3>⚔️ Бос тижня</h3><span class="q-clock">' + (rs.won ? "переможено! новий бос — у понеділок" : "до кінця рейду " + (hLeft > 48 ? Math.round(hLeft / 24) + " дн." : hLeft + " год")) + "</span></div>" +
      '<article class="boss' + (rs.won ? " won" : "") + '"><div class="boss-em">' + rs.B.em + '</div><div class="boss-main"><small>Рейд тижня · ' + BOSS_HP + " HP</small><h4>" + esc(rs.B.t) + "</h4><p>" + esc(rs.B.d) + "</p>" +
      '<div class="boss-hp" aria-label="Здоров\'я боса ' + rs.pct + '%">' + Array.apply(null, Array(segs)).map(function (_, i) { return "<i" + (i < on ? ' class="on"' : "") + "></i>"; }).join("") + '</div><div class="boss-num"><b>' + rs.hp + " / " + BOSS_HP + " HP</b><span>" + (rs.won ? "+250 XP і легендарна картка «Енігма» (за першу перемогу)" : "Нагорода: +250 XP") + "</span></div></div>" +
      '<div class="boss-side"><b>Як бити</b><ul><li>⚔️ Правильна відповідь у тренажері — 3 (в іспиті 4)</li><li>📖 Лекцію переглянуто — 25 · 📑 розділ — 4</li><li>✅ Тест лекції — 10, без помилок — 20</li><li>🃏 Картка «Добре/Легко» — 1 · 💥 90+ балів — 20</li></ul>' +
      (r.hits.length ? '<b>Останні удари</b><ul class="boss-hits">' + r.hits.slice(-4).reverse().map(function (h) { return "<li><em>" + h.ic + "</em>" + esc(h.t) + "<b>−" + h.d + "</b></li>"; }).join("") + "</ul>" : "") + "</div></article></div>";
  }
  function collHtml() {
    var have = COLL.filter(function (c) { return HAVE[c.id]; }).length, by = { c: 0, r: 0, e: 0, l: 0 };
    COLL.forEach(function (c) { if (HAVE[c.id]) by[c.r]++; });
    return '<div class="q-sec"><div class="q-sh"><h3>🃏 Колекція шифрів</h3><span class="q-clock">' + have + " / " + COLL.length + " · " + ["c", "r", "e", "l"].map(function (k) { return '<span class="rar r-' + RAR[k][1] + '">' + RAR[k][0] + " " + by[k] + "</span>"; }).join(" ") + "</span></div>" +
      '<div class="holo-grid">' + COLL.map(function (c, i) { return '<div class="holo-cell" style="--i:' + Math.min(i, 14) + '">' + holo(c, !!HAVE[c.id]) + "</div>"; }).join("") + "</div></div>";
  }
  function secretsHtml() {
    var n = SECRETS.filter(function (x) { return DONE["s:" + x.id]; }).length;
    return '<div class="q-sec"><div class="q-sh"><h3>🔒 Секретні квести</h3><span class="q-clock">' + n + " / " + SECRETS.length + " знайдено · по +75 XP</span></div><div class=\"sq-grid\">" +
      SECRETS.map(function (x) { var on = !!DONE["s:" + x.id]; return '<div class="sq' + (on ? " on" : "") + '"><em>' + (on ? x.em : "❔") + "</em><span><b>" + (on ? esc(x.t) : "???") + "</b><small>" + esc(on ? x.d : "Підказка: " + x.hint) + "</small></span></div>"; }).join("") + "</div></div>";
  }
  function renderView() {
    clearInterval(clockT);
    var I = info(), ds = dailyState(), ws = weeklyState(), chs = chapters(), f = finale(chs), qd = pickDaily();
    var dDone = ds.filter(function (s) { return s.done; }).length, chest = !!DONE["db:" + today()];
    var total = Object.keys(DONE).length, chests = Object.keys(DONE).filter(function (k) { return k.indexOf("db:") === 0; }).length;
    var anim = firstPaint ? " anim" : ""; firstPaint = false;
    var nodes = chs.map(function (c, i) { return { t: "Розділ " + c.roman, s: c.m.title, ic: c.m.icon || "🛡️", st: c.all ? "done" : c.done ? "active" : (i === 0 || chs[i - 1].done ? "active" : "idle"), pct: c.pct, id: "ch" + c.m.id }; });
    nodes.push({ t: "Фінал", s: "Підсумковий іспит", ic: "👑", st: f.done ? "done" : f.open ? "active" : "locked", pct: f.done ? 100 : 0, id: "chfin" });

    view.innerHTML =
      '<div class="page-head reveal in"><div><span class="eyebrow"><i></i> Гейміфікація</span><h1>Квести</h1><p class="lead">Досвід за кожну навчальну дію, щоденні й тижневі завдання та кампанія «Шлях захисника» — від основ до фінального іспиту.</p></div></div>' +

      '<div class="qh' + anim + '"><div class="qh-ring">' + ring(I.pct, 148, I.level, "рівень") + '</div><div class="qh-info"><small>' + I.rank.em + " Поточний ранг</small><h2>" + esc(I.rank.t) + "</h2>" +
        '<div class="qh-bar"><i style="--w:' + I.pct + '%"></i></div><p>' + I.into + " / " + I.span + " XP до рівня " + (I.level + 1) + (I.next ? " · ранг «" + esc(I.next.t) + "» з рівня " + I.next.l : "") + "</p>" +
        '<div class="qh-stats"><div><b>' + I.xp + "</b><span>XP усього</span></div><div><b>" + (day().xp || 0) + "</b><span>XP сьогодні</span></div><div><b>" + total + "</b><span>квестів виконано</span></div><div><b>" + chests + "</b><span>" + plural(chests, "скриня", "скрині", "скринь") + "</span></div><div><b>" + api.streak() + "</b><span>" + plural(api.streak(), "день", "дні", "днів") + " поспіль</span></div></div></div></div>" +

      '<div class="q-sec"><div class="q-sh"><h3>☀️ Щоденні квести</h3><span class="q-clock">оновлення через <b id="qClock">' + untilMidnight() + "</b></span></div>" +
        '<div class="qc-grid' + anim + '">' + ds.map(function (s, i) { return questCard(s, "d", i, qd.rr < 1); }).join("") +
        '<article class="qc chest' + (chest ? " open" : "") + '" style="--i:3"><div class="chest-box" aria-hidden="true"><span class="lid"></span><span class="base"></span><span class="glow"></span></div><h4>Скриня дня</h4><p>' + (chest ? "Відкрито! +50 XP. Повертайтеся завтра — нові квести опівночі." : "Виконайте всі три квести дня, щоб відкрити: +50 XP.") + '</p><div class="chest-dots">' + ds.map(function (s) { return "<i" + (s.done ? ' class="on"' : "") + "></i>"; }).join("") + "</div></article></div>" +
        (qd.rr < 1 && dDone < 3 ? '<p class="tr-hint">Квест не підходить? Його можна замінити кнопкою ↻ — один раз на день.</p>' : "") + "</div>" +

      bossHtml() +
      '<div class="q-sec"><div class="q-sh"><h3>📅 Тижневі квести</h3><span class="q-clock">' + daysLeftWeek() + " " + plural(daysLeftWeek(), "день", "дні", "днів") + " до нового тижня</span></div>" +
        '<div class="qc-grid' + anim + '">' + ws.map(function (s, i) { return questCard(s, "w", i, false); }).join("") + "</div></div>" +

      '<div class="q-sec"><div class="q-sh"><h3>🗺️ Кампанія «Шлях захисника»</h3><span class="q-clock">' + chs.filter(function (c) { return c.all; }).length + " / " + chs.length + " розділів</span></div>" +
        '<div class="qmap' + anim + '"><div class="qmap-line"><i style="--w:' + Math.round(chs.filter(function (c) { return c.all; }).length / chs.length * 100) + '%"></i></div>' +
          nodes.map(function (n, i) { return '<a class="qn ' + n.st + '" href="#' + n.id + '" data-jump="' + n.id + '" style="--i:' + i + ";--qp:" + n.pct + '"><span class="qn-dot"><em>' + (n.st === "done" ? "✓" : n.st === "locked" ? "🔒" : n.ic) + "</em></span><b>" + esc(n.t) + "</b><small>" + esc(n.s) + "</small></a>"; }).join("") + "</div>" +
        '<div class="qch-grid">' + chs.map(function (c) {
          return '<article class="qch' + (c.all ? " done" : "") + '" id="ch' + c.m.id + '"><div class="qch-h"><span class="qch-ic">' + (c.m.icon || "🛡️") + "</span><div><small>Розділ " + c.roman + " · модуль " + c.m.id + "</small><h4>" + esc(c.m.title) + "</h4></div><span class=\"qch-p\">" + c.pct + '%</span></div><div class="bar"><i style="width:' + c.pct + '%"></i></div><ol class="qst">' +
            c.steps.map(function (s) { return '<li class="' + (s.done ? "done" : "") + (s.boss ? " boss" : "") + '"><em>' + (s.done ? "✓" : s.ic) + "</em><span><b>" + esc(s.t) + "</b><small>" + (s.sub ? esc(s.sub) + " · " : "") + Math.min(s.v, s.goal) + " / " + s.goal + " · +" + s.xp + " XP</small></span>" + (s.done ? "" : '<a class="btn small' + (s.boss ? " primary" : "") + '" href="' + esc(s.go) + '">' + (s.boss ? "У бій" : "Перейти") + "</a>") + "</li>"; }).join("") +
            '</ol><p class="qch-r">Нагорода за розділ: <b>+200 XP</b>' + (c.all ? " · отримано ✓" : "") + "</p></article>";
        }).join("") +
        '<article class="qch final' + (f.done ? " done" : f.open ? "" : " locked") + '" id="chfin"><div class="qch-h"><span class="qch-ic">👑</span><div><small>Фінал кампанії</small><h4>Фінальний бос: підсумковий іспит курсу</h4></div></div>' +
          "<p>Режим «Іспит», від 30 питань з усіх лекцій, результат від 82 балів (B і вище)." + (f.best ? " Ваш найкращий: <b>" + f.best + "</b>." : "") + "</p>" +
          (f.done ? '<p class="qch-r">Перемога! <b>+500 XP</b> і звання «Захисник інформації» 🏆</p>' : f.open ? '<a class="btn primary" href="#/trainer/test?scope=all&count=30&mode=exam&start=1">⚔️ Почати фінальний іспит</a>' : '<p class="qch-r">🔒 Відкриється, коли всі розділи кампанії буде пройдено. Тренуватися можна вже зараз у <a href="#/trainer/test">тренажері</a>.</p>') + "</article></div></div>" +

      collHtml() + secretsHtml() +
      '<div class="q-sec q-two"><article class="panel"><h3>' + api.icon("trophy") + 'Ранги</h3><ol class="ranks">' + RANKS.map(function (r) { var on = I.level >= r.l; return '<li class="' + (on ? "on" : "") + (r === I.rank ? " cur" : "") + '"><em>' + r.em + "</em><b>" + esc(r.t) + "</b><small>рівень " + r.l + "+ · " + lvlStart(r.l) + " XP</small></li>"; }).join("") + "</ol></article>" +
        '<article class="panel"><h3>' + api.icon("chart") + 'Журнал досвіду</h3><div class="xlog">' + (XP.log.length ? XP.log.slice(-14).reverse().map(function (x) { return '<div><em>' + x.ic + "</em><span>" + esc(x.t) + "<small>" + new Date(x.at).toLocaleString("uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</small></span><b>+" + x.xp + "</b></div>"; }).join("") : '<p class="muted-empty">Тут з\'являтимуться нарахування XP.</p>') + "</div>" +
        '<details class="xp-rules"><summary>Як нараховується досвід</summary><ul><li>Лекцію переглянуто — 50 XP, модуль завершено — +100</li><li>Самоперевірка лекції — 20 XP, без помилок — 50 (раз на день для кожної лекції)</li><li>Тренажер — 3 XP за правильну відповідь (в іспиті — 4), 90+ балів — бонус 50</li><li>Картка — 2 XP · виправлена помилка — 5 · 5 хв навчання — 10</li><li>Нотатка — 10 · виділення — 3 · пошук — 2 · конспект — 15 (із денними лімітами)</li><li>Прочитаний розділ (чекпоінт ✓ у лекції) — 3 · усі розділи лекції — 25 · підказка терміна — 1</li><li>Серія днів: від 3 днів поспіль ×1,1, від 7 — ×1,2, від 14 — ×1,3 до всього досвіду</li><li>Квести, скриня дня, бос тижня, картки колекції й розділи кампанії — власні нагороди</li></ul></details></article></div>';

    bindHolo(view);
    var rsn = raid(), bossEl = view.querySelector(".boss");
    if (bossEl && rsn.seen < rsn.dmg && !reduced) { var gained = rsn.dmg - rsn.seen; bossEl.classList.add("hit"); var fl = document.createElement("span"); fl.className = "boss-dmg"; fl.textContent = "−" + gained; bossEl.querySelector(".boss-em").appendChild(fl); }
    rsn.seen = rsn.dmg; put("tzi.raid", rsn);
    view.querySelectorAll("[data-rr]").forEach(function (b) { b.addEventListener("click", function () { if (reroll(b.dataset.rr)) { api.toast("Квест замінено", "Наступна заміна — завтра", { emoji: "↻" }); renderView(); } }); });
    view.querySelectorAll("[data-jump]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); var t = $(a.dataset.jump); if (t) { t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }); t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); } }); });
    clockT = setInterval(function () { var c = $("qClock"); if (!c || view.hidden) { clearInterval(clockT); return; } c.textContent = untilMidnight(); if (c.textContent === "00:00:00") setTimeout(evaluate, 1500); }, 1000);
    api.FX.reveal(view);
  }

  api.addView("quests", { hash: "#/quests", title: "Квести", render: function () { firstPaint = true; renderView(); } });
  api.addCommands(function () {
    var list = [{ g: "Квести", ic: "trophy", t: "Квести, рівень і кампанія", s: "Рівень " + info().level + " · " + info().xp + " XP", run: function () { location.hash = "#/quests"; } }];
    dailyState().forEach(function (s) { if (!s.done) list.push({ g: "Квести", ic: "sparkle", t: "Квест дня: " + s.q.t, s: s.q.d + " · " + fmtV(s), run: function () { location.hash = s.q.go(); } }); });
    return list;
  });

  /* ---------- Досягнення ---------- */
  var cnt = function (pre) { return Object.keys(DONE).filter(function (k) { return k.indexOf(pre) === 0; }).length; };
  api.addAchievement({ id: "q10", em: "🗒️", t: "Шукач пригод", d: "10 виконаних квестів", ok: function () { return cnt("d:") + cnt("w:") >= 10; } });
  api.addAchievement({ id: "q50", em: "🧭", t: "Ветеран квестів", d: "50 виконаних квестів", ok: function () { return cnt("d:") + cnt("w:") >= 50; } });
  api.addAchievement({ id: "chest7", em: "🎁", t: "Скарбник", d: "7 відкритих скринь дня", ok: function () { return cnt("db:") >= 7; } });
  api.addAchievement({ id: "ch1", em: "🗺️", t: "Перший розділ", d: "Пройти розділ кампанії", ok: function () { return cnt("ch:") >= 1; } });
  api.addAchievement({ id: "chAll", em: "🏰", t: "Усі розділи", d: "Пройти всі розділи кампанії", ok: function () { return cnt("ch:") >= api.MODULES.length; } });
  api.addAchievement({ id: "fin", em: "👑", t: "Захисник інформації", d: "Перемогти фінального боса", ok: function () { return !!DONE.fin; } });
  api.addAchievement({ id: "raid1", em: "⚔️", t: "Рейдер", d: "Перемогти боса тижня", ok: function () { return cnt("raid:") >= 1; } });
  api.addAchievement({ id: "coll10", em: "🃏", t: "Колекціонер шифрів", d: "10 карток у колекції", ok: function () { return Object.keys(HAVE).length >= 10; } });
  api.addAchievement({ id: "collAll", em: "🌈", t: "Повна колекція", d: "Усі картки колекції шифрів", ok: function () { return Object.keys(HAVE).length >= COLL.length; } });
  api.addAchievement({ id: "secret3", em: "🔓", t: "Шукач таємниць", d: "3 секретні квести", ok: function () { return cnt("s:") >= 3; } });
  api.addAchievement({ id: "lvl5", em: "⭐", t: "Рівень 5", d: "Досягти 5 рівня", ok: function () { return levelOf(XP.total) >= 5; } });
  api.addAchievement({ id: "lvl10", em: "🌟", t: "Рівень 10", d: "Досягти 10 рівня", ok: function () { return levelOf(XP.total) >= 10; } });

  /* ---------- Панель у «Моєму прогресі» ---------- */
  api.onStats(function (host) {
    var I = info(), chs = chapters();
    var el = document.createElement("article"); el.className = "panel wide reveal";
    var last14 = []; for (var i = 13; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = api.dayKey(d); last14.push({ k: k, v: (LOG[k] || {}).xp || 0 }); }
    var mx = Math.max(50, Math.max.apply(null, last14.map(function (x) { return x.v; })));
    el.innerHTML = '<div class="panel-head"><h3>' + api.icon("trophy") + 'Квести й досвід</h3><a class="btn small" href="#/quests">Відкрити квести</a></div>' +
      '<div class="qs-row">' + ring(I.pct, 92, I.level, "рівень") + '<div class="tr-stats"><div><b>' + I.xp + "</b><span>XP усього</span></div><div><b>" + esc(I.rank.t) + "</b><span>ранг " + I.rank.em + "</span></div><div><b>" + (cnt("d:") + cnt("w:")) + "</b><span>квестів</span></div><div><b>" + cnt("db:") + "</b><span>скринь</span></div><div><b>" + chs.filter(function (c) { return c.all; }).length + "/" + chs.length + "</b><span>розділів кампанії</span></div></div></div>" +
      '<div class="tr-spark xp-spark">' + last14.map(function (x) { return '<i style="height:' + Math.max(4, x.v / mx * 100) + '%" class="' + (x.v ? "a" : "c") + '" title="' + x.k + ": " + x.v + ' XP"></i>'; }).join("") + '</div><p class="tr-hint">XP за останні 14 днів</p>';
    host.appendChild(el);
  });

  /* ---------- Старт ---------- */
  if (!XP || typeof XP.total !== "number") bootstrap();
  XP.log = XP.log || [];
  shownLevel = levelOf(XP.total);
  paintChip(false);
  setTimeout(function () { evaluate(false); }, 900);
  // Новий день (вкладку не закривали) — нові квести
  var dayNow = today();
  setInterval(function () { if (today() !== dayNow) { dayNow = today(); evaluate(false); } }, 60000);
});
