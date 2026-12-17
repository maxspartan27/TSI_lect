/* ============================================================
   Лекції ТЗІ — «Студія»: інтерактив для студентів і викладачів
   • Підказки термінів: поняття з глосарію курсу підкреслюються в тексті,
     наведення / дотик — пояснення, перехід у глосарій, картки, іншу лекцію.
   • Чекпоінти розділів: прочитаний розділ (час + прокрутка) → позначка,
     досвід у квестах і «Згадаєте?» — випадкова картка лекції.
   • Для викладача в режимі презентації (Shift+P):
     Q — опитування аудиторії з тесту лекції (таймер, показ відповіді),
     S — прожектор, W — дошка, B — затемнення, T — таймер перерви.
   ============================================================ */
(function () {
  "use strict";
  if (window.TZS) return;
  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/assets\/lecture\/studio(\.min)?\.js.*$/, "") : "../../";
  var root = document.documentElement, main = document.querySelector("main") || document.body;
  var NUM = +((location.pathname.match(/lecture-(\d+)\.html/) || [])[1] || 0);
  var PATH = location.pathname.replace(/^.*?(lectures\/)/, "$1");
  var inFrame = false; try { inFrame = window.parent !== window; } catch (e) { inFrame = true; }
  var ORIGIN = location.origin && location.origin !== "null" ? location.origin : "*";
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function jget(k, d) { try { return JSON.parse(ls(k)) || d; } catch (e) { return d; } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plural(n, a, b, c) { var x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; }
  function post(msg) { if (!inFrame) return; msg.tzi = 1; try { window.parent.postMessage(msg, ORIGIN); } catch (e) {} }
  function evt(name, data) { post({ type: "evt", name: name, data: data || {} }); }
  function nav(hash) { if (inFrame) post({ type: "nav", hash: hash }); else location.href = BASE + "index.html" + hash; }
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  var dataP = {};
  function data(name) { return dataP[name] = dataP[name] || loadScript(BASE + "assets/content/" + name + ".js"); }

  var sections = Array.prototype.filter.call(main.querySelectorAll("section[id]"), function (s) { return s.id !== "hero" && s.querySelector("h2"); });
  var titleOf = function (s) { var h = s.querySelector("h2"); return h ? h.textContent.replace(/\s+/g, " ").trim() : s.id; };
  var prefs = jget("tzi.studio", { hints: true });
  function savePrefs() { ls("tzi.studio", JSON.stringify(prefs)); }

  /* ============================================================
     ПІДКАЗКИ ТЕРМІНІВ
     ============================================================ */
  var TERMS = [], hintsOn = false, pop = null, popFor = null, popT = 0, popAt = 0, peeked = {};
  var SKIP = "h1,h2,h3,h4,h5,h6,a,button,code,pre,kbd,script,style,svg,mark,input,textarea,select,label,nav,header,footer,summary,.tzg,[class*='tzr-'],[class*='tzs-'],[class*='tzst-'],.tzfx-rail,[class*='tzi-'],[data-tzs],.q-opt,.plain-content,.acc-btn";
  function termOf(front) {
    var t = String(front).replace(/^\d+\.\s*/, "").replace(/\s*\([^)]*\)\s*/g, " ").split(/\s+[\/—–]\s+|:\s/)[0].trim();
    if (t.length < 3 || t.length > 36 || /[?!]/.test(t) || /^\d/.test(t)) return null;
    return t;
  }
  function buildTerms() {
    var seen = {};
    (window.TZI_CARDS || []).forEach(function (c) {
      var t = termOf(c.front); if (!t) return;
      var k = t.toLowerCase(); if (seen[k]) { if (c.n === NUM) seen[k].c = c; return; }
      seen[k] = { t: t, k: k, c: c }; TERMS.push(seen[k]);
    });
    // Наскрізні поняття з карти знань (короткі: AES, S-блоки, ЕЦП…)
    ((window.TZI_GRAPH || {}).c || []).forEach(function (g) {
      var k = g.t.toLowerCase(); if (k.length < 3) return;
      if (seen[k]) { seen[k].l = g.l; return; }
      seen[k] = { t: g.t, k: k, c: null, l: g.l, h: g.h }; TERMS.push(seen[k]);
    });
    TERMS.sort(function (a, b) { return b.k.length - a.k.length; });
  }
  // Пропуск лише за предками всередині main: на <html> висять службові класи (tzfx-…, tzr-…)
  function skipped(node) { var a = node.closest(SKIP); return !!a && a !== root && a !== document.body && (main === document.body || main.contains(a)); }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function annotate() {
    if (!TERMS.length) return 0;
    var byKey = {}; TERMS.forEach(function (x) { byKey[x.k] = x; });
    var re;
    try { re = new RegExp("(^|[^\\p{L}\\p{N}])(" + TERMS.map(function (x) { return reEsc(x.k); }).join("|") + ")(?![\\p{L}\\p{N}])", "giu"); }
    catch (e) { return 0; }
    var used = {}, count = 0, LIMIT = 45;
    // Усі текстові вузли розділів (у лекціях текст часто лежить у div, а не в p)
    var w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      var pe = n.parentElement;
      if (!pe || n.data.length < 3 || !/\S/.test(n.data)) return NodeFilter.FILTER_REJECT;
      if (skipped(pe) || pe.closest("#hero, #sec-quiz, [id*='plain'], [id*='gloss'], .acc-panel, [aria-hidden='true']")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    } });
    var nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    for (var i = 0; i < nodes.length && count < LIMIT; i++) {
      var node = nodes[i], m; re.lastIndex = 0;
      while ((m = re.exec(node.data))) {
        var k = m[2].toLowerCase(), T = byKey[k];
        if (!T || used[k]) continue;
        used[k] = 1; count++;
        var start = m.index + m[1].length, mid = node.splitText(start); mid.splitText(m[2].length);
        var span = el("span", "tzg" + (T.c && T.c.n === NUM ? " own" : ""));
        span.tabIndex = 0; span.setAttribute("role", "button"); span.setAttribute("aria-label", "Пояснення: " + T.t); span._t = T;
        mid.parentNode.replaceChild(span, mid); span.appendChild(mid);
        break; // один збіг на текстовий вузол
      }
    }
    return count;
  }
  function removeHints() { Array.prototype.forEach.call(main.querySelectorAll(".tzg"), function (s) { var p = s.parentNode; while (s.firstChild) p.insertBefore(s.firstChild, s); p.removeChild(s); p.normalize(); }); hidePop(); }
  function showPop(span) {
    var T = span._t; if (!T) return;
    clearTimeout(popT);
    if (!pop) {
      pop = el("div", "tzst-pop"); pop.setAttribute("role", "dialog"); document.body.appendChild(pop);
      pop.addEventListener("pointerenter", function () { clearTimeout(popT); });
      pop.addEventListener("pointerleave", function () { popT = setTimeout(hidePop, 260); });
      pop.addEventListener("click", function (e) { var a = e.target.closest("[data-nav]"); if (a) { e.preventDefault(); nav(a.dataset.nav); hidePop(); } });
    }
    var c = T.c, q = encodeURIComponent(T.t), also = (T.l || []).filter(function (n) { return n !== NUM; });
    var lecLinks = also.length ? "<div class='tzst-pop-l'><small>Також у лекціях:</small>" + also.slice(0, 8).map(function (n) { return "<a href='#' data-nav='#/lecture/" + n + "?q=" + q + "'>№" + n + "</a>"; }).join("") + "</div>" : "";
    if (c) pop.innerHTML = "<div class='tzst-pop-h'><span>" + esc(c.icon || "📘") + "</span><b>" + esc(String(c.front).replace(/^\d+\.\s*/, "")) + "</b></div><p>" + esc(c.back) + "</p>" + lecLinks +
      "<div class='tzst-pop-a'>" + (c.n !== NUM ? "<a href='#' data-nav='#/lecture/" + c.n + "?q=" + q + "'>📖 Лекція №" + c.n + "</a>" : "") +
      "<a href='#' data-nav='#/glossary?t=" + q + "'>📚 Глосарій</a><a href='#' data-nav='#/trainer/cards?deck=l" + c.n + "&start=1'>🃏 Картки</a></div>";
    else pop.innerHTML = "<div class='tzst-pop-h'><span>🔗</span><b>" + esc(T.t) + "</b></div><p>Наскрізне поняття курсу — зустрічається в " + (T.l || []).length + " " + plural((T.l || []).length, "лекції", "лекціях", "лекціях") + ". Простежте, як воно розвивається від теми до теми.</p>" + lecLinks +
      "<div class='tzst-pop-a'><a href='#' data-nav='#/map?t=" + q + "'>🕸️ На карті знань</a><a href='#' data-nav='#/search?q=" + q + "'>🔎 Усі згадки</a></div>";
    popFor = span; popAt = Date.now();
    var r = span.getBoundingClientRect(), pw = Math.min(340, innerWidth - 20);
    pop.style.width = pw + "px";
    pop.classList.add("on");
    var ph = pop.offsetHeight, top = r.bottom + 8 + ph < innerHeight ? r.bottom + 8 : r.top - ph - 8;
    pop.style.left = Math.max(10, Math.min(innerWidth - pw - 10, r.left + r.width / 2 - pw / 2)) + "px";
    pop.style.top = Math.max(8, top) + "px";
    if (!peeked[T.k]) { peeked[T.k] = 1; evt("term", { t: T.t }); }
  }
  function hidePop() { if (pop) pop.classList.remove("on"); popFor = null; }
  function bindHints() {
    main.addEventListener("pointerover", function (e) { var s = e.target.closest && e.target.closest(".tzg"); if (s && e.pointerType === "mouse") { clearTimeout(popT); popT = setTimeout(function () { showPop(s); }, 180); } });
    main.addEventListener("pointerout", function (e) { var s = e.target.closest && e.target.closest(".tzg"); if (s) { clearTimeout(popT); popT = setTimeout(hidePop, 260); } });
    main.addEventListener("click", function (e) { var s = e.target.closest && e.target.closest(".tzg"); if (s) { e.preventDefault(); if (popFor === s && pop.classList.contains("on")) { if (Date.now() - popAt > 400) hidePop(); } else showPop(s); } });
    main.addEventListener("focusin", function (e) { if (e.target.classList && e.target.classList.contains("tzg")) showPop(e.target); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hidePop(); });
    window.addEventListener("scroll", function () { if (popFor) hidePop(); }, { passive: true });
  }
  function setHints(on) {
    prefs.hints = on; savePrefs();
    if (on && !hintsOn) { hintsOn = true; Promise.all([data("cards"), data("graph").catch(function () {})]).then(function () { if (!TERMS.length) buildTerms(); var n = annotate(); root.classList.add("tzst-hints"); if (n === 0) hintsOn = true; }, function () {}); }
    else if (!on && hintsOn) { hintsOn = false; removeHints(); root.classList.remove("tzst-hints"); }
  }

  /* ============================================================
     ЧЕКПОІНТИ РОЗДІЛІВ
     ============================================================ */
  var SEC_KEY = "tzi.secread." + PATH, readSet = jget(SEC_KEY, []), secTime = {}, lastAct = Date.now(), chip = null, chipT = 0;
  ["scroll", "pointermove", "keydown", "touchstart", "wheel"].forEach(function (ev) { window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true }); });
  function need(s) { if (s._need) return s._need; var n = (s.textContent.match(/[\wА-Яа-яЇїІіЄєҐґ'’-]+/g) || []).length; return s._need = Math.max(10, Math.min(60, Math.round(n / 170 * 60 * 0.3))); }
  function curSection() { var probe = innerHeight * 0.4, c = null; for (var i = 0; i < sections.length; i++) if (sections[i].getBoundingClientRect().top <= probe) c = sections[i]; return c; }
  setInterval(function () {
    if (document.hidden || Date.now() - lastAct > 60000 || root.classList.contains("tzr-present")) return;
    var s = curSection(); if (!s) return;
    secTime[s.id] = (secTime[s.id] || 0) + 1;
    sections.forEach(function (x) {
      if (readSet.indexOf(x.id) >= 0) return;
      var t = secTime[x.id] || 0, r = x.getBoundingClientRect();
      if (t >= need(x) && r.bottom < innerHeight * 0.9) checkpoint(x);
    });
  }, 1000);
  function checkpoint(s) {
    readSet.push(s.id); ls(SEC_KEY, JSON.stringify(readSet));
    var idx = sections.indexOf(s), all = readSet.filter(function (id) { return sections.some(function (x) { return x.id === id; }); }).length, total = sections.length, full = all >= total;
    s.classList.add("tzst-read");
    evt("section", { id: s.id, idx: idx + 1, total: total, all: full });
    var cards = (window.TZI_CARDS || []).filter(function (c) { return c.n === NUM; });
    if (!chip) { chip = el("div", "tzst-chip"); chip.setAttribute("role", "status"); document.body.appendChild(chip); chip.addEventListener("click", onChip); }
    chip.className = "tzst-chip" + (full ? " full" : "");
    chip.innerHTML = "<span class='tzst-chip-ic'>" + (full ? "🏁" : "✓") + "</span><span class='tzst-chip-t'><b>" + (full ? "Усі розділи лекції прочитано!" : "Розділ " + (idx + 1) + " з " + total + " прочитано") + "</b><small>" + esc(full ? "Чудова робота · +25 XP у квестах" : titleOf(s)) + (full ? "" : " · +3 XP") + "</small>" +
      "<span class='tzst-dots'>" + sections.map(function (x) { return "<i class='" + (readSet.indexOf(x.id) >= 0 ? "on" : "") + (x === s ? " now" : "") + "'></i>"; }).join("") + "</span></span>" +
      (cards.length ? "<button class='tzst-chip-b' data-c='recall'>🃏 Згадаєте?</button>" : "") + "<button class='tzst-chip-x' data-c='x' aria-label='Закрити'>✕</button>";
    chip.classList.remove("on"); void chip.offsetWidth; chip.classList.add("on");
    clearTimeout(chipT); chipT = setTimeout(function () { if (!chip.querySelector(".tzst-recall")) chip.classList.remove("on"); }, full ? 9000 : 6500);
  }
  function onChip(e) {
    var b = e.target.closest("[data-c]"); if (!b) return;
    if (b.dataset.c === "x") { chip.classList.remove("on"); return; }
    if (b.dataset.c === "recall" || b.dataset.c === "more") {
      var cards = (window.TZI_CARDS || []).filter(function (c) { return c.n === NUM; }); if (!cards.length) return;
      var c = cards[Math.floor(Math.random() * cards.length)];
      clearTimeout(chipT);
      var old = chip.querySelector(".tzst-recall"); if (old) old.remove();
      var r = el("div", "tzst-recall", "<div class='tzst-flip'><div class='f'><small>Пригадайте</small><b>" + esc(c.icon || "") + " " + esc(c.front) + "</b><em>торкніться, щоб перевернути</em></div><div class='bk'><small>Відповідь</small><p>" + esc(c.back) + "</p></div></div><div class='tzst-recall-a'><button data-c='more'>Ще одну</button><button data-c='deck'>Усі картки лекції →</button></div>");
      chip.appendChild(r);
      r.querySelector(".tzst-flip").addEventListener("click", function () { this.classList.toggle("on"); });
      evt("recall", { id: c.id });
    }
    if (b.dataset.c === "deck") nav("#/trainer/cards?deck=l" + NUM + "&start=1");
  }

  /* ============================================================
     ДЛЯ ВИКЛАДАЧА: РОЗШИРЕННЯ РЕЖИМУ ПРЕЗЕНТАЦІЇ
     ============================================================ */
  var layer = { spot: null, board: null, black: null }, spotR = 170, spotXY = [innerWidth / 2, innerHeight / 2];
  function presenting() { return root.classList.contains("tzr-present"); }
  function toggleLayer(kind) {
    if (layer[kind]) { layer[kind].remove(); layer[kind] = null; markHud(); return; }
    if (kind === "board") { if (layer.black) toggleLayer("black"); layer.board = el("div", "tzst-board", "<span>Дошка · малюйте пером (D) · W — сховати</span>"); document.body.appendChild(layer.board); }
    if (kind === "black") { if (layer.board) toggleLayer("board"); layer.black = el("div", "tzst-black", "<span>B — повернутися</span>"); document.body.appendChild(layer.black); layer.black.addEventListener("click", function () { toggleLayer("black"); }); }
    if (kind === "spot") { layer.spot = el("div", "tzst-spot"); document.body.appendChild(layer.spot); paintSpot(); }
    markHud();
  }
  function paintSpot() { if (layer.spot) layer.spot.style.background = "radial-gradient(circle " + spotR + "px at " + spotXY[0] + "px " + spotXY[1] + "px, transparent 0, transparent " + (spotR - 2) + "px, rgba(2,6,18,.82) " + (spotR + 18) + "px)"; }
  document.addEventListener("pointermove", function (e) { if (layer.spot) { spotXY = [e.clientX, e.clientY]; paintSpot(); } }, { passive: true });
  window.addEventListener("wheel", function (e) { if (!layer.spot || !presenting()) return; e.preventDefault(); spotR = Math.max(70, Math.min(480, spotR - e.deltaY * 0.4)); paintSpot(); }, { passive: false, capture: true });

  /* ---------- Опитування аудиторії ---------- */
  var poll = null;
  function openPoll() {
    if (poll) { closePoll(); return; }
    data("quiz").then(function () {
      var Q = (window.TZI_QUIZ || []).filter(function (q) { return q.n === NUM; });
      poll = { list: Q.slice().sort(function () { return Math.random() - 0.5; }), i: 0, el: el("div", "tzst-poll"), t: 30, left: 30, timer: 0, shown: false };
      document.body.appendChild(poll.el);
      poll.el.addEventListener("click", onPollClick);
      if (!Q.length) { poll.el.innerHTML = "<div class='tzst-poll-in'><h3>У цій лекції немає тесту</h3><p>Опитування бере питання із самоперевірки лекції.</p><div class='tzst-poll-a'><button data-pp='close'>Закрити (Q)</button></div></div>"; return; }
      renderPoll();
      evt("poll", {});
    }, function () {});
  }
  function closePoll() { if (!poll) return; clearInterval(poll.timer); var p = poll.el; poll = null; p.classList.add("out"); setTimeout(function () { p.remove(); }, 300); }
  function renderPoll() {
    clearInterval(poll.timer); poll.shown = false; poll.left = poll.t;
    var q = poll.list[poll.i], L = "ABCDEFGH";
    poll.el.innerHTML = "<div class='tzst-poll-in'><div class='tzst-poll-top'><span class='tag'>🗳 Питання до аудиторії · " + (poll.i + 1) + " / " + poll.list.length + "</span>" +
      "<button class='tzst-ring' data-pp='time' title='Час на відповідь (клік — змінити)'><svg viewBox='0 0 44 44'><circle cx='22' cy='22' r='19' class='bg'/><circle cx='22' cy='22' r='19' class='fg' id='tzsRing'/></svg><b id='tzsLeft'>" + poll.t + "</b></button></div>" +
      "<h2>" + esc(q.q) + "</h2><div class='tzst-opts'>" + q.opts.map(function (o, k) { return "<div class='tzst-opt' data-k='" + k + "' style='--i:" + k + "'><kbd>" + L[k] + "</kbd><span>" + esc(o) + "</span></div>"; }).join("") + "</div>" +
      "<div class='tzst-exp' hidden></div><div class='tzst-poll-a'><span class='hint'>Студенти голосують руками чи вголос · Enter — відповідь · → — далі · Esc — закрити</span><button data-pp='show' class='main'>Показати відповідь</button><button data-pp='next'>Наступне →</button><button data-pp='close'>✕</button></div></div>";
    var ring = poll.el.querySelector("#tzsRing"), C = 2 * Math.PI * 19;
    ring.style.strokeDasharray = C;
    poll.timer = setInterval(function () {
      if (!poll) return;
      poll.left = Math.max(0, poll.left - 1);
      var lb = poll.el.querySelector("#tzsLeft"); if (lb) lb.textContent = poll.left;
      ring.style.strokeDashoffset = C * (1 - poll.left / poll.t);
      poll.el.classList.toggle("hurry", poll.left <= 5 && poll.left > 0);
      if (poll.left === 0) { clearInterval(poll.timer); beep(2); }
    }, 1000);
  }
  function revealPoll() {
    if (!poll || poll.shown) return; poll.shown = true; clearInterval(poll.timer);
    var q = poll.list[poll.i];
    poll.el.querySelectorAll(".tzst-opt").forEach(function (o) { o.classList.add(+o.dataset.k === q.ok ? "ok" : "dim"); });
    var ex = poll.el.querySelector(".tzst-exp"); if (q.exp) { ex.hidden = false; ex.textContent = q.exp; }
    poll.el.querySelector("[data-pp=show]").disabled = true;
    burst(poll.el.querySelector(".tzst-opt.ok"));
  }
  function onPollClick(e) {
    var b = e.target.closest("[data-pp]"); if (!b || !poll) return;
    var a = b.dataset.pp;
    if (a === "close") closePoll(); else if (a === "show") revealPoll();
    else if (a === "next") { poll.i = (poll.i + 1) % poll.list.length; renderPoll(); }
    else if (a === "time") { poll.t = poll.t === 30 ? 60 : poll.t === 60 ? 15 : 30; renderPoll(); }
  }
  function burst(target) {
    if (!target || reduced) return;
    var r = target.getBoundingClientRect();
    for (var i = 0; i < 22; i++) {
      var p = el("i", "tzst-spark"); p.style.left = (r.left + r.width * Math.random()) + "px"; p.style.top = (r.top + r.height / 2) + "px";
      p.style.setProperty("--dx", (Math.random() * 240 - 120) + "px"); p.style.setProperty("--dy", (-60 - Math.random() * 140) + "px"); p.style.background = ["#34d399", "#22d3ee", "#facc15", "#a78bfa"][i % 4];
      document.body.appendChild(p); setTimeout(function (x) { x.remove(); }.bind(null, p), 1100);
    }
  }
  var actx = null;
  function beep(n) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      for (var i = 0; i < n; i++) { var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.28; o.frequency.value = 880; o.connect(g); g.connect(actx.destination); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.start(t); o.stop(t + 0.24); }
    } catch (e) {}
  }

  /* ---------- Таймер перерви ---------- */
  var brk = null;
  function openBreak() {
    if (brk) { closeBreak(); return; }
    brk = { min: 5, left: 300, run: true, el: el("div", "tzst-break"), t: 0 };
    document.body.appendChild(brk.el);
    brk.el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bk]"); if (!b) return;
      var a = b.dataset.bk;
      if (a === "minus") { brk.left = Math.max(60, brk.left - 60); } else if (a === "plus") { brk.left = Math.min(3600, brk.left + 60); }
      else if (a === "pause") brk.run = !brk.run; else if (a === "close") { closeBreak(); return; }
      paintBreak();
    });
    brk.total = brk.left;
    paintBreak();
    brk.t = setInterval(function () { if (!brk || !brk.run) return; brk.left = Math.max(0, brk.left - 1); if (brk.left === 0) { brk.run = false; beep(3); brk.el.classList.add("done"); } paintBreak(); }, 1000);
  }
  function paintBreak() {
    if (!brk) return;
    brk.total = Math.max(brk.total, brk.left);
    var m = Math.floor(brk.left / 60), s = brk.left % 60, C = 2 * Math.PI * 140;
    brk.el.innerHTML = "<div class='tzst-break-in'><small>☕ Перерва</small><div class='tzst-break-ring'><svg viewBox='0 0 300 300'><circle cx='150' cy='150' r='140' class='bg'/><circle cx='150' cy='150' r='140' class='fg' style='stroke-dasharray:" + C + ";stroke-dashoffset:" + (C * (1 - brk.left / brk.total)) + "'/></svg><b>" + (brk.left ? m + ":" + String(s).padStart(2, "0") : "Продовжуємо!") + "</b></div>" +
      "<div class='tzst-break-a'><button data-bk='minus'>− 1 хв</button><button data-bk='pause'>" + (brk.run ? "⏸ Пауза" : "▶ Старт") + "</button><button data-bk='plus'>+ 1 хв</button><button data-bk='close'>✕ Закрити (T)</button></div></div>";
  }
  function closeBreak() { if (!brk) return; clearInterval(brk.t); var e = brk.el; brk = null; e.classList.add("out"); setTimeout(function () { e.remove(); }, 300); }

  /* ---------- Кнопки на панелі презентації ---------- */
  var TOOLS = [["poll", "🗳", "Опитування аудиторії (Q)"], ["spot", "🔦", "Прожектор (S, колесо — розмір)"], ["board", "⬜", "Дошка (W)"], ["black", "⬛", "Затемнити екран (B)"], ["break", "☕", "Таймер перерви (T)"]];
  function decorateHud(hud) {
    if (!hud || hud._tzs) return; hud._tzs = true;
    var exit = hud.querySelector("[data-p=exit]");
    TOOLS.forEach(function (t) { var b = el("button", "tzr-btn tzst-hb", t[1]); b.setAttribute("data-tzst", t[0]); b.title = t[2]; b.setAttribute("aria-label", t[2]); b.setAttribute("aria-pressed", "false"); hud.insertBefore(b, exit); });
    hud.addEventListener("click", function (e) { var b = e.target.closest("[data-tzst]"); if (!b) return; e.stopPropagation(); tool(b.getAttribute("data-tzst")); });
    evt("present", {});
  }
  function markHud() { var hud = document.querySelector(".tzr-hud"); if (!hud) return; ["spot", "board", "black"].forEach(function (k) { var b = hud.querySelector("[data-tzst=" + k + "]"); if (b) b.setAttribute("aria-pressed", String(!!layer[k])); }); }
  function tool(k) { if (k === "poll") openPoll(); else if (k === "break") openBreak(); else toggleLayer(k); }
  function cleanup() { ["spot", "board", "black"].forEach(function (k) { if (layer[k]) { layer[k].remove(); layer[k] = null; } }); closePoll(); closeBreak(); }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.classList && n.classList.contains("tzr-hud")) decorateHud(n); }); });
    if (!presenting()) cleanup();
  }).observe(document.body, { childList: true });

  // Клавіші — у фазі перехоплення на window, раніше за режим презентації
  window.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    var k = e.key, used = true;
    if (poll) {
      if (k === "Enter") revealPoll(); else if (k === "ArrowRight" || k === "n") { poll.i = (poll.i + 1) % poll.list.length; if (poll.list.length) renderPoll(); }
      else if (k === "Escape" || k === "q" || k === "Q" || k === "й") closePoll(); else if (k === " ") revealPoll(); else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); } return;
    }
    if (brk) { if (k === "Escape" || k === "t" || k === "T" || k === "е") closeBreak(); else if (k === " ") { brk.run = !brk.run; paintBreak(); } else used = false; if (used) { e.preventDefault(); e.stopPropagation(); } return; }
    if (!presenting()) { if ((k === "g" || k === "п") && !e.ctrlKey && !e.metaKey && !e.altKey && e.shiftKey) { setHints(!prefs.hints); toastHint(); e.preventDefault(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === "q" || k === "Q" || k === "й") openPoll();
    else if (k === "s" || k === "S" || k === "і" || k === "ы") toggleLayer("spot");
    else if (k === "w" || k === "W" || k === "ц") toggleLayer("board");
    else if (k === "b" || k === "B" || k === "и") toggleLayer("black");
    else if (k === "t" || k === "T" || k === "е") openBreak();
    else if (k === "Escape" && (layer.black || layer.board || layer.spot)) { cleanup(); markHud(); }
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function toastHint() { var t = document.querySelector(".tzr-toast"); if (!t) return; t.textContent = prefs.hints ? "Підказки термінів увімкнено" : "Підказки термінів вимкнено"; t.classList.add("on"); setTimeout(function () { t.classList.remove("on"); }, 1800); }

  /* ---------- Група в панелі «Аа» ---------- */
  window.TZS = {
    panelHtml: function () {
      return "<div class='tzr-grp'><b>Студія</b><div class='tzr-row'><button class='tzr-btn wide' data-a='tzst-hints' aria-pressed='" + !!prefs.hints + "'>💡 Підказки термінів</button></div>" +
        "<div class='tzr-note'>Поняття з глосарію курсу підкреслено пунктиром — наведіть чи торкніться (Shift+G). Прочитано розділів: " + readSet.length + " з " + sections.length + ".</div></div>";
    },
    action: function (a, b) { if (a === "tzst-hints") { setHints(!prefs.hints); b.setAttribute("aria-pressed", String(!!prefs.hints)); } },
    poll: openPoll, breakTimer: openBreak
  };

  /* ---------- Старт ---------- */
  bindHints();
  sections.forEach(function (s) { if (readSet.indexOf(s.id) >= 0) s.classList.add("tzst-read"); });
  var go = function () { if (prefs.hints) setHints(true); else data("cards"); };
  if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
})();
