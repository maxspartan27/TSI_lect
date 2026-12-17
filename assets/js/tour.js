/* ==========================================================================
   Екскурсія сайтом для новачків + «Що нового» (модуль оболонки)
   Підсвічує головні елементи по черзі; ←/→, Enter, Esc. Запускається сама
   при першому відвідуванні, повторно — з палітри (Ctrl + K → «Екскурсія»).
   ========================================================================== */
(window.TZI_PLUGINS = window.TZI_PLUGINS || []).push(function (api) {
  "use strict";
  var $ = api.$, esc = api.esc, S = api.state;
  var VERSION = "5";
  var STEPS = [
    { sel: null, em: "👋", t: "Вітаємо на курсі «" + api.COURSE.title + "»", d: "За пів хвилини покажу, як тут усе влаштовано: лекції, пошук, тренажер, квести й карта знань." },
    { sel: "#cmdTrigger", em: "⌘", t: "Пошук і команди", d: "Ctrl + K — пошук по тексту всіх лекцій, поняттях глосарію та командах сайту. Знайдене підсвічується прямо в лекції." },
    { sel: "#xpChip", em: "⚡", t: "Рівень і досвід", d: "Кожна дія — лекція, тест, картка, нотатка — дає досвід. Рівень зростає, ранги змінюються: від новачка до магістра." },
    { sel: "#today", em: "☀️", t: "Квести дня", d: "Три невеликі завдання щодня. Виконайте всі — відкриється «Скриня дня» з бонусом." },
    { sel: "#moduleGrid .card", em: "📚", t: "Лекції за модулями", d: "Відкрийте будь-яку лекцію. Прогрес читання, тести й позначки зберігаються автоматично, навіть офлайн." },
    { sel: '.side-links [data-view="trainer"]', em: "📝", t: "Тренажер", d: "Підсумковий тест курсу чи модуля в режимі навчання або іспиту, а також картки з інтервальним повторенням." },
    { sel: '.side-links [data-view="map"]', em: "🕸️", t: "Карта знань", d: "Граф зв'язків: як DES, AES, S-блоки чи ЕЦП проходять крізь увесь курс." },
    { sel: "#themeBtn", em: "🎨", t: "Теми оформлення", d: "Темна, світла, «Хакер», «Океан» і «Захід». У самій лекції ще є «Аа» — розмір шрифту, виділення й читання вголос." },
    { sel: null, em: "🚀", t: "Готово!", d: "Почніть з першої лекції або гляньте квести дня. Повторити екскурсію можна з палітри: Ctrl + K → «Екскурсія».", end: true }
  ];
  var ov = null, i = 0, keyH = null, posT = 0;

  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden" && el.offsetParent !== null; }
  function steps() { return STEPS.filter(function (s) { return !s.sel || visible(document.querySelector(s.sel)); }); }

  function start() {
    if (ov) return;
    if (location.hash && location.hash !== "#/" && location.hash !== "#") location.hash = "#/";
    setTimeout(function () {
      var list = steps(); i = 0;
      ov = document.createElement("div"); ov.className = "tour"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Екскурсія сайтом");
      ov.innerHTML = '<div class="tour-hole" id="tourHole"></div><div class="tour-card" id="tourCard" tabindex="-1"></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", function (e) {
        var b = e.target.closest("[data-t]");
        if (b) { var a = b.dataset.t; if (a === "next") go(1, list); else if (a === "prev") go(-1, list); else if (a === "skip") end(); else if (a === "first") { end(); var l = api.LECTURES.filter(function (x) { return !S.read.has(x.num); })[0] || api.LECTURES[0]; location.hash = "#/lecture/" + l.num; } else if (a === "quests") { end(); location.hash = "#/quests"; } return; }
        if (e.target === ov) go(1, list);
      });
      keyH = function (e) {
        if (e.key === "Escape") { e.preventDefault(); end(); }
        else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); go(1, list); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1, list); }
      };
      document.addEventListener("keydown", keyH, true);
      window.addEventListener("resize", place); window.addEventListener("scroll", place, { passive: true });
      show(list);
    }, 350);
  }
  function go(d, list) { var n = i + d; if (n < 0) return; if (n >= list.length) { end(); return; } i = n; show(list); }
  function show(list) {
    var s = list[i], el = s.sel ? document.querySelector(s.sel) : null, card = $("tourCard");
    ov.classList.toggle("center", !el);
    card.innerHTML = '<div class="tour-em">' + s.em + "</div><small>" + (i + 1) + " / " + list.length + "</small><h3>" + esc(s.t) + "</h3><p>" + esc(s.d) + '</p><div class="tour-dots">' + list.map(function (_, k) { return "<i" + (k === i ? ' class="on"' : k < i ? ' class="done"' : "") + "></i>"; }).join("") + "</div>" +
      '<div class="tour-act">' + (s.end ? '<button class="btn ghost small" data-t="quests">⚡ Квести</button><button class="btn primary" data-t="first">' + api.icon("play") + "До першої лекції</button>" : (i ? '<button class="btn ghost small" data-t="prev">← Назад</button>' : '<button class="btn ghost small" data-t="skip">Пропустити</button>') + '<button class="btn primary" data-t="next">' + (i ? "Далі →" : "Почнімо →") + "</button>") + "</div>";
    card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    if (el) {
      var r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 40) el.scrollIntoView({ behavior: "auto", block: "center" });
    }
    place();
    setTimeout(function () { var b = card.querySelector(".btn.primary"); if (b) b.focus({ preventScroll: true }); }, 60);
  }
  function place() {
    clearTimeout(posT);
    posT = setTimeout(function () {
      if (!ov) return;
      var list = steps(), s = list[i] || {}, el = s.sel ? document.querySelector(s.sel) : null, hole = $("tourHole"), card = $("tourCard");
      if (!el) { hole.style.cssText = "left:50%;top:50%;width:0;height:0;"; card.style.left = ""; card.style.top = ""; return; }
      var r = el.getBoundingClientRect(), pad = 8;
      hole.style.cssText = "left:" + (r.left - pad) + "px;top:" + (r.top - pad) + "px;width:" + (r.width + pad * 2) + "px;height:" + (r.height + pad * 2) + "px;";
      var cw = Math.min(360, innerWidth - 24), ch = card.offsetHeight || 220;
      var top = r.bottom + 16 + ch < innerHeight ? r.bottom + 16 : Math.max(12, r.top - ch - 16);
      var left = Math.min(innerWidth - cw - 12, Math.max(12, r.left + r.width / 2 - cw / 2));
      if (r.height > innerHeight * 0.5) { top = Math.max(12, Math.min(innerHeight - ch - 12, r.top + 20)); left = r.right + 16 + cw < innerWidth ? r.right + 16 : Math.max(12, r.left - cw - 16); }
      card.style.left = left + "px"; card.style.top = top + "px";
    }, 30);
  }
  function end() {
    if (!ov) return;
    api.store.set("tzi.tour", VERSION);
    document.removeEventListener("keydown", keyH, true);
    window.removeEventListener("resize", place); window.removeEventListener("scroll", place);
    var o = ov; ov = null; o.classList.add("out"); setTimeout(function () { o.remove(); }, 350);
  }

  api.addCommands(function () { return [{ g: "Довідка", ic: "sparkle", t: "Екскурсія сайтом", s: "Коротко про головні можливості", run: function () { api.closePalette(); setTimeout(start, 200); } }]; });

  // Перший візит — екскурсія; давній користувач — тост «Що нового»
  setTimeout(function () {
    var seen = api.store.get("tzi.tour", "");
    if (seen === VERSION) return;
    var veteran = S.read.size > 0 || Object.keys(S.quiz).length > 0;
    if (!veteran && !seen && (location.hash === "" || location.hash === "#/" || location.hash === "#")) start();
    else {
      api.store.set("tzi.tour", VERSION);
      api.toast("Нове на сайті", "Квести, карта знань, глосарій і сертифікат", { emoji: "✨", duration: 9000, action: { label: "Показати", run: start } });
    }
  }, 1600);
});
