/* ============================================================
   Тренажер курсу: підсумковий тест і картки для повторення
   Дані: assets/content/quiz.js і cards.js (генерує tools/extract.mjs).
   • Тест: весь курс / модуль / лекція / мої помилки; 10–усі питань;
     «Навчання» (пояснення одразу) або «Іспит» (таймер, результат у кінці).
   • Картки: інтервальне повторення (спрощений SM-2) — нові, до повторення, вивчені.
   Зберігається лише в браузері: tzi.exams, tzi.mistakes, tzi.srs.
   ============================================================ */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, plural = api.plural;
  var QUIZ = null, CARDS = null, loading = null;
  var DAY = 864e5;

  function load() {
    if (QUIZ) return Promise.resolve();
    if (!loading) loading = Promise.all([api.loadScript("assets/content/quiz.js"), api.loadScript("assets/content/cards.js")]).then(function () {
      QUIZ = window.TZI_QUIZ || []; CARDS = window.TZI_CARDS || [];
      QUIZ.forEach(function (q) { var L = api.BY_NUM[q.n]; q.m = L ? L.module : 0; });
      CARDS.forEach(function (c) { var L = api.BY_NUM[c.n]; c.m = L ? L.module : 0; });
    });
    return loading;
  }
  var get = function (k, d) { return api.getJSON(k, d); }, put = function (k, v) { api.setJSON(k, v); };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function lecName(n) { var L = api.BY_NUM[n]; return "Лекція №" + n + (L ? ". " + L.title : ""); }
  function grade(p) {
    var pts = Math.round(p * 100);
    var e = pts >= 90 ? ["A", "відмінно"] : pts >= 82 ? ["B", "дуже добре"] : pts >= 74 ? ["C", "добре"] : pts >= 64 ? ["D", "задовільно"] : pts >= 60 ? ["E", "достатньо"] : ["FX", "незадовільно"];
    return { pts: pts, ects: e[0], word: e[1] };
  }
  function fmtSec(s) { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }

  /* ---------- Розділ ---------- */
  var view = document.createElement("section");
  view.id = "trainer"; view.className = "page view"; view.hidden = true;
  $("main").insertBefore(view, $("viewer"));
  var tab = "test", run = null, timerT = 0, keyH = null;

  var SCOPE_RE = /^(all|mist|m\d+|l\d+)$/;
  function render(h) {
    stopRun();
    h = h || location.hash;
    if (/cards/.test(h)) tab = "cards"; else if (/test/.test(h)) tab = "test";
    // Глибокі посилання: #/trainer/test?scope=m2&count=20&mode=exam&start=1 · #/trainer/cards?deck=l14&start=1
    var P = new URLSearchParams(h.indexOf("?") >= 0 ? h.slice(h.indexOf("?") + 1) : ""), autostart = P.get("start") === "1";
    if (tab === "test") {
      if (SCOPE_RE.test(P.get("scope") || "")) cfg.scope = P.get("scope");
      if (/^(0|10|20|30)$/.test(P.get("count") || "")) cfg.count = +P.get("count");
      if (/^(learn|exam)$/.test(P.get("mode") || "")) cfg.mode = P.get("mode");
    } else if (SCOPE_RE.test(P.get("deck") || "") && P.get("deck") !== "mist") ccfg.deck = P.get("deck");
    if (autostart) try { history.replaceState(null, "", "#/trainer/" + tab); } catch (e) {}
    view.innerHTML = '<div class="page-head reveal in"><div><span class="eyebrow"><i></i> Самоперевірка</span><h1>Тренажер</h1><p class="lead">Підсумковий тест за курсом чи модулем і картки для повторення — питання та поняття з усіх ' + api.LECTURES.length + " лекцій.</p></div>" +
      '<div class="chips" role="tablist"><button class="chip" role="tab" data-tab="test" aria-selected="' + (tab === "test") + '">📝 Тест</button><button class="chip" role="tab" data-tab="cards" aria-selected="' + (tab === "cards") + '">🃏 Картки</button></div></div><div id="trBody"><p class="muted-empty">Завантаження…</p></div>';
    view.querySelector(".chips").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) { stopRun(); location.hash = "#/trainer/" + (b.dataset.tab === "cards" ? "cards" : "test"); } });
    load().then(function () {
      if (tab === "cards") { cardsSetup(); if (autostart && $("crStart") && !$("crStart").disabled) $("crStart").click(); }
      else { testSetup(); if (autostart && $("trStart") && !$("trStart").disabled) startTest(); }
    }, function () { $("trBody").innerHTML = '<p class="muted-empty">Не вдалося завантажити питання. Запустіть <code>npm run build</code>, щоб згенерувати assets/content/.</p>'; });
  }
  function stopRun() { clearInterval(timerT); run = null; if (keyH) { document.removeEventListener("keydown", keyH); keyH = null; } }

  /* ============================================================
     ТЕСТ
     ============================================================ */
  var cfg = get("tzi.trainerCfg", { scope: "all", count: 20, mode: "learn" });
  function pool(scope) {
    var mist = get("tzi.mistakes", {});
    if (scope === "all") return QUIZ;
    if (scope === "mist") return QUIZ.filter(function (q) { return mist[q.id]; });
    if (/^m\d+$/.test(scope)) return QUIZ.filter(function (q) { return q.m === +scope.slice(1); });
    if (/^l\d+$/.test(scope)) return QUIZ.filter(function (q) { return q.n === +scope.slice(1); });
    return QUIZ;
  }
  function testSetup() {
    stopRun();
    var mist = Object.keys(get("tzi.mistakes", {})).length, hist = get("tzi.exams", []);
    var scopes = [["all", "Весь курс", QUIZ.length]].concat(api.MODULES.map(function (m) { return ["m" + m.id, "Модуль " + m.id, pool("m" + m.id).length]; }));
    if (mist) scopes.push(["mist", "Мої помилки", mist]);
    var lecOpts = api.LECTURES.map(function (l) { var c = pool("l" + l.num).length; return c ? '<option value="l' + l.num + '"' + (cfg.scope === "l" + l.num ? " selected" : "") + ">№" + l.num + ". " + esc(l.title) + " (" + c + ")</option>" : ""; }).join("");
    if (cfg.scope === "mist" && !mist) cfg.scope = "all";
    $("trBody").innerHTML =
      '<div class="tr-grid"><article class="panel tr-setup">' +
        "<h3>" + api.icon("quiz") + "Налаштування тесту</h3>" +
        '<div class="tr-field"><span class="tzl">Обсяг</span><div class="chips" data-k="scope">' + scopes.map(function (s) { return '<button class="chip" data-v="' + s[0] + '" aria-selected="' + (cfg.scope === s[0]) + '">' + s[1] + " <span>" + s[2] + "</span></button>"; }).join("") + "</div>" +
          '<select class="tr-select" id="trLec" aria-label="Окрема лекція"><option value="">…або окрема лекція</option>' + lecOpts + "</select></div>" +
        '<div class="tr-field"><span class="tzl">Кількість питань</span><div class="chips" data-k="count">' + [10, 20, 30, 0].map(function (n) { return '<button class="chip" data-v="' + n + '" aria-selected="' + (cfg.count === n) + '">' + (n || "Усі") + "</button>"; }).join("") + "</div></div>" +
        '<div class="tr-field"><span class="tzl">Режим</span><div class="chips" data-k="mode"><button class="chip" data-v="learn" aria-selected="' + (cfg.mode === "learn") + '">🎓 Навчання</button><button class="chip" data-v="exam" aria-selected="' + (cfg.mode === "exam") + '">⏱ Іспит</button></div>' +
          '<p class="tr-hint" id="trHint"></p></div>' +
        '<button class="btn primary big" id="trStart">' + api.icon("play") + "Почати</button>" +
      "</article>" +
      '<article class="panel"><h3>' + api.icon("chart") + "Останні спроби</h3>" + (hist.length ? '<div class="tr-hist">' + hist.slice(-8).reverse().map(function (x) { var g = grade(x.c / x.t); return '<div class="tr-h"><b class="g g-' + g.ects + '">' + g.pts + '</b><span><b>' + esc(x.label) + "</b><small>" + x.c + " / " + x.t + " · " + (x.mode === "exam" ? "іспит" : "навчання") + " · " + new Date(x.at).toLocaleDateString("uk-UA") + "</small></span><em>" + g.ects + "</em></div>"; }).join("") + "</div>" : '<p class="muted-empty">Ще немає спроб. Почніть з навчального режиму — після кожної відповіді буде пояснення.</p>') +
      (mist ? '<p class="tr-hint">Помилок для повторення: <b>' + mist + "</b>. Правильна відповідь прибирає питання з цього списку.</p>" : "") + "</article></div>";
    function hint() { var n = pool(cfg.scope).length, c = cfg.count ? Math.min(cfg.count, n) : n; $("trHint").textContent = cfg.mode === "exam" ? "Без підказок; таймер — 1 хв на питання (" + c + " хв). Результат і пояснення — наприкінці." : "Після кожної відповіді — правильний варіант і пояснення з лекції."; $("trStart").disabled = !n; }
    $("trBody").querySelectorAll(".chips[data-k]").forEach(function (g) {
      g.addEventListener("click", function (e) {
        var b = e.target.closest("[data-v]"); if (!b) return;
        var k = g.dataset.k; cfg[k] = k === "count" ? +b.dataset.v : b.dataset.v;
        g.querySelectorAll("[data-v]").forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); });
        if (k === "scope") $("trLec").value = "";
        put("tzi.trainerCfg", cfg); hint();
      });
    });
    $("trLec").addEventListener("change", function (e) {
      if (!e.target.value) return;
      cfg.scope = e.target.value; put("tzi.trainerCfg", cfg);
      $("trBody").querySelectorAll('.chips[data-k="scope"] [data-v]').forEach(function (x) { x.setAttribute("aria-selected", "false"); });
      hint();
    });
    $("trStart").addEventListener("click", startTest);
    hint();
  }
  function scopeLabel(s) { if (s === "all") return "Весь курс"; if (s === "mist") return "Мої помилки"; if (s[0] === "m") return "Модуль " + s.slice(1); if (s[0] === "l") return lecName(+s.slice(1)); return s; }

  function startTest() {
    var p = shuffle(pool(cfg.scope)), n = cfg.count ? Math.min(cfg.count, p.length) : p.length;
    var items = p.slice(0, n).map(function (q) { var order = shuffle(q.opts.map(function (_, i) { return i; })); return { q: q, order: order, pick: null }; });
    run = { items: items, i: 0, mode: cfg.mode, scope: cfg.scope, t0: Date.now(), limit: cfg.mode === "exam" ? n * 60 : 0 };
    if (run.limit) timerT = setInterval(function () {
      var left = run.limit - (Date.now() - run.t0) / 1000, el = $("trClock");
      if (el) { el.textContent = fmtSec(left); el.classList.toggle("warn", left < 60); }
      if (left <= 0) finishTest(true);
    }, 500);
    keyH = function (e) {
      if (!run || e.target.closest("input, textarea, select")) return;
      var it = run.items[run.i];
      if (/^[1-9]$/.test(e.key) && +e.key <= it.order.length) { e.preventDefault(); choose(+e.key - 1); }
      else if (e.key === "Enter") { var nb = $("trNext"); if (nb && !nb.disabled) { e.preventDefault(); nb.click(); } }
    };
    document.addEventListener("keydown", keyH);
    showQ();
  }
  function showQ() {
    var it = run.items[run.i], q = it.q, total = run.items.length, answered = it.pick != null;
    var learnShow = run.mode === "learn" && answered;
    $("trBody").innerHTML = '<article class="panel tr-run">' +
      '<div class="tr-top"><span class="tzl">' + esc(scopeLabel(run.scope)) + " · " + (run.mode === "exam" ? "іспит" : "навчання") + '</span><span class="tr-count">' + (run.i + 1) + " / " + total + "</span>" + (run.limit ? '<span class="tr-clock" id="trClock">' + fmtSec(run.limit - (Date.now() - run.t0) / 1000) + "</span>" : "") + '<button class="btn small ghost" id="trQuit">Завершити</button></div>' +
      '<div class="bar tr-bar"><i style="width:' + (run.i / total * 100) + '%"></i></div>' +
      '<div class="tr-q"><small>' + esc(lecName(q.n)) + "</small><h2>" + esc(q.q) + "</h2></div>" +
      '<div class="tr-opts">' + it.order.map(function (oi, k) {
        var cls = "";
        if (learnShow) cls = oi === q.ok ? "ok" : k === it.pick ? "bad" : "dim";
        else if (answered && k === it.pick) cls = "sel";
        return '<button class="tr-opt ' + cls + '" data-k="' + k + '"' + (learnShow ? " disabled" : "") + '><kbd>' + (k + 1) + "</kbd><span>" + esc(q.opts[oi]) + "</span></button>";
      }).join("") + "</div>" +
      (learnShow ? '<div class="tr-exp ' + (it.order[it.pick] === q.ok ? "ok" : "bad") + '"><b>' + (it.order[it.pick] === q.ok ? "✓ Правильно" : "✗ Неправильно") + "</b>" + (q.exp ? "<p>" + esc(q.exp) + "</p>" : "") + '<a href="' + api.lectureUrl(q.n, "sec-quiz") + '">Відкрити лекцію №' + q.n + " →</a></div>" : "") +
      '<div class="tr-nav"><span class="tr-hint">Клавіші: <kbd>1</kbd>–<kbd>' + it.order.length + "</kbd> вибір, <kbd>Enter</kbd> далі</span>" +
      '<button class="btn primary" id="trNext"' + (answered ? "" : " disabled") + ">" + (run.i + 1 < total ? "Далі →" : "Результат") + "</button></div></article>";
    $("trBody").querySelector(".tr-opts").addEventListener("click", function (e) { var b = e.target.closest(".tr-opt"); if (b && !b.disabled) choose(+b.dataset.k); });
    $("trNext").addEventListener("click", function () { if (run.i + 1 < run.items.length) { run.i++; showQ(); } else finishTest(false); });
    $("trQuit").addEventListener("click", function () { if (confirm("Завершити тест зараз? Питання без відповіді зарахуються як неправильні.")) finishTest(false); });
    var card = $("trBody").querySelector(".tr-run");
    if (!answered && card.animate && api.FX.enabled()) card.animate([{ opacity: 0, transform: "translateX(24px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
  }
  function choose(k) {
    var it = run.items[run.i];
    if (run.mode === "learn" && it.pick != null) return;
    it.pick = k;
    var mist = get("tzi.mistakes", {}), ok = it.order[k] === it.q.ok;
    if (run.mode === "learn") { if (ok) { if (mist[it.q.id]) api.emit("mistfix", { id: it.q.id }); delete mist[it.q.id]; } else mist[it.q.id] = (mist[it.q.id] || 0) + 1; put("tzi.mistakes", mist); }
    api.emit("answer", { ok: ok, n: it.q.n, mode: run.mode });
    showQ();
  }
  function finishTest(timeout) {
    if (!run) return;
    clearInterval(timerT);
    var r = run; run = null;
    if (keyH) { document.removeEventListener("keydown", keyH); keyH = null; }
    var mist = get("tzi.mistakes", {}), correct = 0, byLec = {};
    r.items.forEach(function (it) {
      var ok = it.pick != null && it.order[it.pick] === it.q.ok;
      if (ok) correct++;
      if (r.mode === "exam") { if (ok) { if (mist[it.q.id]) api.emit("mistfix", { id: it.q.id }); delete mist[it.q.id]; } else mist[it.q.id] = (mist[it.q.id] || 0) + 1; }
      var b = byLec[it.q.n] = byLec[it.q.n] || { c: 0, t: 0 }; b.t++; if (ok) b.c++;
    });
    put("tzi.mistakes", mist);
    var total = r.items.length, g = grade(total ? correct / total : 0), dur = (Date.now() - r.t0) / 1000;
    var hist = get("tzi.exams", []);
    hist.push({ at: Date.now(), label: scopeLabel(r.scope), s: r.scope, mode: r.mode, c: correct, t: total, d: Math.round(dur) });
    put("tzi.exams", hist.slice(-40));
    api.emit("exam", { scope: r.scope, mode: r.mode, c: correct, t: total, pts: g.pts, timeout: !!timeout, d: Math.round(dur) });
    var wrong = r.items.filter(function (it) { return !(it.pick != null && it.order[it.pick] === it.q.ok); });
    $("trBody").innerHTML = '<div class="tr-grid"><article class="panel tr-result">' +
      '<div class="tr-score g-' + g.ects + '"><b>' + g.pts + "</b><small>балів зі 100</small></div>" +
      "<div><h3>" + (g.pts >= 90 ? "Блискуче!" : g.pts >= 74 ? "Добрий результат" : g.pts >= 60 ? "Зараховано" : "Варто повторити") + '</h3><p class="lead">' + correct + " з " + total + " правильних · оцінка <b>" + g.ects + "</b> (" + g.word + ") · час " + fmtSec(dur) + (timeout ? " · час вичерпано" : "") + "</p>" +
      '<p class="tr-hint">Шкала ECTS орієнтовна: A ≥ 90, B ≥ 82, C ≥ 74, D ≥ 64, E ≥ 60 балів.</p>' +
      '<div class="tr-actions"><button class="btn primary" id="trAgain">' + api.icon("play") + 'Ще раз</button>' + (wrong.length ? '<button class="btn" id="trMist">Повторити помилки (' + Object.keys(mist).length + ")</button>" : "") + '<a class="btn ghost" href="#/trainer/cards">🃏 До карток</a></div></div></article>' +
      '<article class="panel"><h3>' + api.icon("chart") + 'За лекціями</h3><div class="mod-bars">' + Object.keys(byLec).sort(function (a, b) { return a - b; }).map(function (n) { var b = byLec[n], pc = Math.round(b.c / b.t * 100); return '<a class="mod-bar-row" href="' + api.lectureUrl(+n, "sec-quiz") + '"><span class="ico">№' + n + "</span><div><b>" + esc((api.BY_NUM[n] || {}).title || "") + '</b><div class="bar"><i style="width:' + pc + "%;" + (pc < 60 ? "background:var(--danger)" : "") + '"></i></div></div><span class="v">' + b.c + "/" + b.t + "</span></a>"; }).join("") + "</div></article>" +
      (wrong.length ? '<article class="panel wide"><h3>' + api.icon("x") + "Розбір помилок</h3>" + wrong.map(function (it) { var q = it.q; return '<div class="tr-wrong"><small>' + esc(lecName(q.n)) + "</small><b>" + esc(q.q) + "</b>" + (it.pick != null ? '<p class="bad">Ваша відповідь: ' + esc(q.opts[it.order[it.pick]]) + "</p>" : '<p class="bad">Без відповіді</p>') + '<p class="ok">Правильно: ' + esc(q.opts[q.ok]) + "</p>" + (q.exp ? '<p class="exp">' + esc(q.exp) + "</p>" : "") + "</div>"; }).join("") + "</article>" : "") + "</div>";
    $("trAgain").addEventListener("click", testSetup);
    if ($("trMist")) $("trMist").addEventListener("click", function () { cfg.scope = "mist"; put("tzi.trainerCfg", cfg); startTest(); });
    if (g.pts >= 90) api.FX.confetti({ count: 160 });
    api.toast("Тест завершено: " + g.pts + " балів", correct + " / " + total + " · " + g.ects, { emoji: g.pts >= 90 ? "🎓" : g.pts >= 60 ? "📊" : "📚", kind: g.pts >= 90 ? "gold" : "ok" });
    api.checkAchievements();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ============================================================
     КАРТКИ: ІНТЕРВАЛЬНЕ ПОВТОРЕННЯ
     ============================================================ */
  var ccfg = get("tzi.cardsCfg", { deck: "all", quiz: true, limit: 20 });
  function deck() {
    var list = CARDS.map(function (c) { return { id: c.id, n: c.n, m: c.m, icon: c.icon, front: c.front, back: c.back, kind: c.kind }; });
    if (ccfg.quiz) QUIZ.forEach(function (q) { list.push({ id: "q" + q.id, n: q.n, m: q.m, icon: "❓", front: q.q, back: q.opts[q.ok] + (q.exp ? "\n\n" + q.exp : ""), kind: "quiz" }); });
    if (/^m\d+$/.test(ccfg.deck)) list = list.filter(function (c) { return c.m === +ccfg.deck.slice(1); });
    if (/^l\d+$/.test(ccfg.deck)) list = list.filter(function (c) { return c.n === +ccfg.deck.slice(1); });
    return list;
  }
  function status(list) {
    var srs = get("tzi.srs", {}), now = Date.now(), s = { fresh: [], due: [], learned: 0 };
    list.forEach(function (c) { var r = srs[c.id]; if (!r) s.fresh.push(c); else if (r.d <= now) s.due.push(c); else s.learned++; });
    s.due.sort(function (a, b) { return srs[a.id].d - srs[b.id].d; });
    return s;
  }
  function cardsSetup() {
    stopRun();
    var list = deck(), st = status(list);
    var decks = [["all", "Усі"]].concat(api.MODULES.map(function (m) { return ["m" + m.id, "Модуль " + m.id]; }));
    var lecOpts = api.LECTURES.map(function (l) { return '<option value="l' + l.num + '"' + (ccfg.deck === "l" + l.num ? " selected" : "") + ">№" + l.num + ". " + esc(l.title) + "</option>"; }).join("");
    $("trBody").innerHTML = '<div class="tr-grid"><article class="panel tr-setup"><h3>🃏 Колода</h3>' +
      '<div class="tr-field"><div class="chips" data-k="deck">' + decks.map(function (d) { return '<button class="chip" data-v="' + d[0] + '" aria-selected="' + (ccfg.deck === d[0]) + '">' + d[1] + "</button>"; }).join("") + "</div>" +
      '<select class="tr-select" id="crLec" aria-label="Колода окремої лекції"><option value="">…або окрема лекція</option>' + lecOpts + "</select></div>" +
      '<label class="switch-row"><span class="switch"><input type="checkbox" id="crQuiz"' + (ccfg.quiz ? " checked" : "") + '><i></i></span><span>Додати питання самоперевірки як картки</span></label>' +
      '<div class="tr-stats"><div><b>' + st.due.length + "</b><span>до повторення</span></div><div><b>" + st.fresh.length + "</b><span>нових</span></div><div><b>" + st.learned + "</b><span>вивчено</span></div></div>" +
      '<button class="btn primary big" id="crStart"' + (st.due.length + st.fresh.length ? "" : " disabled") + ">" + api.icon("play") + (function () { var n = st.due.length + Math.min(ccfg.limit, st.fresh.length); return "Почати сесію: " + n + " " + plural(n, "картка", "картки", "карток"); })() + "</button>" +
      '<p class="tr-hint">За сесію — до ' + ccfg.limit + " нових карток і всі, що настав час повторити. Що краще ви знаєте картку, то пізніше вона повернеться: через 1, 3, 7, 16… днів.</p></article>" +
      '<article class="panel"><h3>' + api.icon("chart") + "Як це працює</h3><ol class=\"tr-how\"><li>Прочитайте питання чи поняття й пригадайте відповідь.</li><li>Переверніть картку (<kbd>Пробіл</kbd>) і чесно оцініть себе.</li><li><kbd>1</kbd> Ще раз · <kbd>2</kbd> Важко · <kbd>3</kbd> Добре · <kbd>4</kbd> Легко.</li><li>Повертайтеся щодня на кілька хвилин — це найефективніший спосіб запам'ятати курс.</li></ol></article></div>";
    $("trBody").querySelector('.chips[data-k="deck"]').addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) { ccfg.deck = b.dataset.v; put("tzi.cardsCfg", ccfg); cardsSetup(); } });
    $("crLec").addEventListener("change", function (e) { if (e.target.value) { ccfg.deck = e.target.value; put("tzi.cardsCfg", ccfg); cardsSetup(); } });
    $("crQuiz").addEventListener("change", function (e) { ccfg.quiz = e.target.checked; put("tzi.cardsCfg", ccfg); cardsSetup(); });
    $("crStart").addEventListener("click", function () { startCards(st); });
  }
  function startCards(st) {
    var queue = st.due.concat(st.fresh.slice(0, ccfg.limit));
    run = { cards: queue, i: 0, flipped: false, done: 0, again: 0 };
    keyH = function (e) {
      if (!run || e.target.closest("input, textarea, select")) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!run.flipped) flip(); }
      else if (run.flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(+e.key); }
    };
    document.addEventListener("keydown", keyH);
    showCard();
  }
  function showCard() {
    if (!run) return;
    if (run.i >= run.cards.length) return finishCards();
    var c = run.cards[run.i], srs = get("tzi.srs", {}), r = srs[c.id];
    var left = run.cards.length - run.i;
    $("trBody").innerHTML = '<div class="cr-wrap"><div class="tr-top"><span class="tzl">' + esc(lecName(c.n)) + '</span><span class="tr-count">залишилось ' + left + '</span><button class="btn small ghost" id="crQuit">Завершити</button></div>' +
      '<div class="cr-card" id="crCard" tabindex="0" role="button" aria-label="Перевернути картку"><div class="cr-inner"><div class="cr-face cr-front"><span class="cr-kind">' + (c.kind === "quiz" ? "питання" : c.kind === "plain" ? "простою мовою" : "поняття") + (r ? "" : " · нова") + '</span><div class="cr-ico">' + esc(c.icon || "💡") + "</div><h2>" + esc(c.front) + '</h2><small>Пробіл або клік — перевернути</small></div>' +
      '<div class="cr-face cr-back"><span class="cr-kind">відповідь</span><small class="cr-term">' + esc(c.front) + "</small><p>" + esc(c.back).replace(/\n\n/g, "</p><p class='cr-exp'>") + '</p><a href="' + api.lectureUrl(c.n, c.kind === "quiz" ? "sec-quiz" : "") + '">Відкрити лекцію №' + c.n + " →</a></div></div></div>" +
      '<div class="cr-rate" id="crRate" hidden><button class="btn" data-r="1"><kbd>1</kbd>Ще раз<small>&lt; 10 хв</small></button><button class="btn" data-r="2"><kbd>2</kbd>Важко<small>' + next(r, 2) + '</small></button><button class="btn" data-r="3"><kbd>3</kbd>Добре<small>' + next(r, 3) + '</small></button><button class="btn" data-r="4"><kbd>4</kbd>Легко<small>' + next(r, 4) + "</small></button></div>" +
      '<button class="btn primary big" id="crFlip">Показати відповідь</button></div>';
    run.flipped = false;
    $("crCard").addEventListener("click", function (e) { if (!e.target.closest("a")) flip(); });
    $("crFlip").addEventListener("click", flip);
    $("crRate").addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (b) rate(+b.dataset.r); });
    $("crQuit").addEventListener("click", finishCards);
  }
  function sched(r, g) {
    r = r ? { n: r.n, i: r.i, e: r.e } : { n: 0, i: 0, e: 2.5 };
    if (g === 1) { r.n = 0; r.i = 0; r.e = Math.max(1.3, r.e - 0.2); return { r: r, d: Date.now() + 10 * 60 * 1000 }; }
    if (g === 2) { r.i = Math.max(1, Math.round((r.i || 1) * 1.2)); r.e = Math.max(1.3, r.e - 0.15); }
    else if (g === 3) r.i = r.n === 0 ? 1 : r.n === 1 ? 3 : Math.round(r.i * r.e);
    else { r.i = r.n === 0 ? 3 : Math.round(Math.max(r.i, 1) * r.e * 1.3); r.e += 0.15; }
    r.n++;
    return { r: r, d: Date.now() + r.i * DAY };
  }
  function next(r, g) { var s = sched(r, g), d = Math.round((s.d - Date.now()) / DAY); return d <= 0 ? "сьогодні" : d + " " + plural(d, "день", "дні", "днів"); }
  function flip() {
    if (!run || run.flipped) return;
    run.flipped = true;
    $("crCard").classList.add("flipped");
    $("crFlip").hidden = true; $("crRate").hidden = false;
  }
  function rate(g) {
    var c = run.cards[run.i], srs = get("tzi.srs", {}), s = sched(srs[c.id], g);
    srs[c.id] = { n: s.r.n, i: s.r.i, e: Math.round(s.r.e * 100) / 100, d: s.d };
    put("tzi.srs", srs);
    var rv = get("tzi.srsReviews", 0) + 1; put("tzi.srsReviews", rv);
    api.emit("card", { g: g, n: c.n, m: c.m, id: c.id });
    if (g === 1) { run.again++; run.cards.push(c); } else run.done++;
    run.i++;
    showCard();
    if (rv % 25 === 0) api.checkAchievements();
  }
  function finishCards() {
    var r = run; stopRun();
    var st = status(deck());
    $("trBody").innerHTML = '<article class="panel tr-result"><div class="tr-score g-A"><b>' + (r ? r.done : 0) + "</b><small>карток</small></div><div><h3>Сесію завершено</h3><p class=\"lead\">" + (r && r.again ? "Повернуто на повтор: " + r.again + ". " : "") + "До повторення зараз: " + st.due.length + " · нових: " + st.fresh.length + " · вивчено: " + st.learned + '.</p><div class="tr-actions"><button class="btn primary" id="crMore">Ще сесія</button><a class="btn ghost" href="#/trainer/test">📝 До тесту</a></div></div></article>';
    $("crMore").addEventListener("click", cardsSetup);
    api.emit("cardsDone", { done: r ? r.done : 0 });
    api.checkAchievements();
  }

  /* ---------- Реєстрація ---------- */
  api.addView("trainer", { hash: "#/trainer", title: "Тренажер", render: render });
  api.addCommands(function () {
    return [
      { g: "Тренажер", ic: "quiz", t: "Підсумковий тест курсу", s: "Питання з усіх лекцій", run: function () { location.hash = "#/trainer/test"; } },
      { g: "Тренажер", ic: "sparkle", t: "Картки для повторення", s: "Інтервальне повторення понять", run: function () { location.hash = "#/trainer/cards"; } }
    ];
  });
  api.addAchievement({ id: "exam90", em: "🎓", t: "Іспит на 90+", d: "Тест від 20 питань на 90 балів і більше", ok: function () { return get("tzi.exams", []).some(function (x) { return x.t >= 20 && x.c / x.t >= 0.9; }); } });
  api.addAchievement({ id: "exam100", em: "💯", t: "Без жодної помилки", d: "Тест від 20 питань на 100 балів", ok: function () { return get("tzi.exams", []).some(function (x) { return x.t >= 20 && x.c === x.t; }); } });
  api.addAchievement({ id: "cards100", em: "🃏", t: "Сто повторень", d: "100 оцінених карток", ok: function () { return get("tzi.srsReviews", 0) >= 100; } });
  api.onStats(function (host) {
    var hist = get("tzi.exams", []), srs = get("tzi.srs", {}), now = Date.now(), ids = Object.keys(srs);
    var due = ids.filter(function (k) { return srs[k].d <= now; }).length, learned = ids.length - due;
    var best = hist.reduce(function (m, x) { return Math.max(m, Math.round(x.c / x.t * 100)); }, 0);
    var el = document.createElement("article");
    el.className = "panel wide reveal";
    el.innerHTML = '<div class="panel-head"><h3>' + api.icon("trophy") + 'Тренажер</h3><a class="btn small" href="#/trainer/test">Відкрити тренажер</a></div>' +
      '<div class="tr-stats"><div><b>' + hist.length + "</b><span>спроб тесту</span></div><div><b>" + (hist.length ? best : "—") + "</b><span>найкращий бал</span></div><div><b>" + Object.keys(get("tzi.mistakes", {})).length + "</b><span>помилок на повтор</span></div><div><b>" + learned + "</b><span>карток вивчено</span></div><div><b>" + due + "</b><span>карток до повторення</span></div></div>" +
      (hist.length > 1 ? '<div class="tr-spark">' + hist.slice(-20).map(function (x) { var p = Math.round(x.c / x.t * 100); return '<i style="height:' + Math.max(6, p) + '%" title="' + esc(x.label) + ": " + p + ' балів" class="' + (p >= 90 ? "a" : p >= 60 ? "b" : "c") + '"></i>'; }).join("") + "</div>" : "");
    host.appendChild(el);
  });
});
