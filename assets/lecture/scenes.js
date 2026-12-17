/* ============================================================
   TZS — рушій «Анімованих розборів» у лекціях
   Сцена: TZS.define(номер, { intro, height, setup(S), steps: [{ t, d, run(S, c) }] })
   • ▶ / ⏸, крок уперед/назад, «спочатку», швидкість, шкала кроків;
   • автозапуск, коли сцена з'являється на екрані; пауза, коли зникає;
   • будь-який крок можна відкрити миттєво (стан відтворюється);
   • клавіші, коли плеєр у фокусі: Пробіл, ←, →, Home.
   ============================================================ */
(function (G) {
  "use strict";
  if (G.TZS) return;

  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/scenes(\.min)?\.js(\?.*)?$/, "") : "";
  var SUF = me && /scenes\.min\.js/.test(me.src) ? ".min" : "";
  var reduced = !!(G.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var DEFS = {};
  var CANCEL = { cancelled: true };

  var ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    replay: '<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2.4"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    first: '<svg viewBox="0 0 24 24"><path d="M18 6l-6 6 6 6M7 6v12"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
  };

  function h(html) { var t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ============================================================
     ПЛЕЄР
     ============================================================ */
  function Player(host, def) {
    var self = this;
    this.def = def;
    this.n = def.steps.length;
    this.done = 0;          // скільки кроків завершено
    this.running = -1;      // індекс кроку, що відтворюється
    this.playing = false;
    this.speed = 1;
    this.token = null;

    var el = h(
      '<div class="tzs-player" tabindex="0" role="region" aria-label="Анімований розбір">' +
        '<div class="tzs-stage"><svg class="tzs-layer links" aria-hidden="true"></svg><div class="tzs-content"></div><div class="tzs-layer fly" aria-hidden="true"></div></div>' +
        '<div class="tzs-caption" aria-live="polite"><div class="tzs-step"></div><div class="tzs-cap-t"></div><div class="tzs-cap-d"></div></div>' +
        '<div class="tzs-controls">' +
          '<button type="button" class="tzs-btn" data-a="first" title="Спочатку (Home)">' + ICON.first + "</button>" +
          '<button type="button" class="tzs-btn" data-a="prev" title="Попередній крок (←)">' + ICON.prev + "</button>" +
          '<button type="button" class="tzs-btn main" data-a="play" title="Відтворити / пауза (Пробіл)"></button>' +
          '<button type="button" class="tzs-btn" data-a="next" title="Наступний крок (→)">' + ICON.next + "</button>" +
          '<div class="tzs-dots"></div>' +
          '<select class="tzs-speed" aria-label="Швидкість"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>' +
          '<button type="button" class="tzs-btn" data-a="full" title="На весь екран">' + ICON.full + "</button>" +
        "</div>" +
        (def.note ? '<p class="tzs-note">' + def.note + "</p>" : "") +
      "</div>"
    );
    host.innerHTML = "";
    host.appendChild(el);
    this.el = el;
    this.stage = el.querySelector(".tzs-stage");
    this.content = el.querySelector(".tzs-content");
    this.links = el.querySelector(".tzs-layer.links");
    this.flyLayer = el.querySelector(".tzs-layer.fly");
    this.cap = el.querySelector(".tzs-caption");
    this.playBtn = el.querySelector('[data-a="play"]');
    this.dots = el.querySelector(".tzs-dots");
    if (def.height) this.stage.style.setProperty("--tzs-h", def.height);
    if (def.heightMobile) this.stage.style.setProperty("--tzs-hm", def.heightMobile);

    for (var i = 0; i < this.n; i++) {
      var d = document.createElement("button");
      d.type = "button"; d.className = "tzs-dot"; d.dataset.i = i;
      d.title = (i + 1) + ". " + def.steps[i].t;
      d.setAttribute("aria-label", "Крок " + (i + 1) + ": " + def.steps[i].t);
      this.dots.appendChild(d);
    }

    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"), dot = e.target.closest(".tzs-dot");
      if (dot) { self.pause(); self.goTo(+dot.dataset.i + 1); return; }
      if (!b) return;
      var a = b.dataset.a;
      if (a === "play") self.toggle();
      else if (a === "next") { self.pause(); self.next(); }
      else if (a === "prev") { self.pause(); self.goTo(Math.max(0, self.running >= 0 ? self.running : self.done - 1)); }
      else if (a === "first") { self.pause(); self.goTo(0); }
      else if (a === "full") self.fullscreen();
    });
    el.querySelector(".tzs-speed").addEventListener("change", function (e) { self.speed = +e.target.value; if (self.token) self.token.speed = self.speed; });
    el.addEventListener("keydown", function (e) {
      if (e.target.closest("select, input, textarea")) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); self.toggle(); }
      else if (e.key === "ArrowRight" && !e.altKey) { e.preventDefault(); self.pause(); self.next(); }
      else if (e.key === "ArrowLeft" && !e.altKey) { e.preventDefault(); self.pause(); self.goTo(Math.max(0, self.running >= 0 ? self.running : self.done - 1)); }
      else if (e.key === "Home") { e.preventDefault(); self.pause(); self.goTo(0); }
    });

    var rt = 0, lastW = this.stage.clientWidth;
    G.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (Math.abs(self.stage.clientWidth - lastW) < 8) return;
        lastW = self.stage.clientWidth;
        self.goTo(self.running >= 0 ? self.running + 1 : self.done, true);
      }, 250);
    });
    document.addEventListener("fullscreenchange", function () { setTimeout(function () { self.goTo(self.running >= 0 ? self.running + 1 : self.done, true); }, 120); });

    this.goTo(0);
    if ("IntersectionObserver" in G) {
      var auto = false;
      new IntersectionObserver(function (en) {
        var v = en[0].isIntersecting;
        if (v && !auto && !reduced) { auto = true; setTimeout(function () { if (self.done === 0 && !self.playing) self.play(); }, 500); }
        else if (!v && self.playing) { self.pause(); self.scrollPaused = true; }
        else if (v && self.scrollPaused) { self.scrollPaused = false; self.play(); }
      }, { threshold: 0.45 }).observe(el);
    }
  }

  Player.prototype.ui = function () {
    var shown = this.running >= 0 ? this.running : this.done - 1;
    var st = this.def.steps[shown], intro = this.def.intro || { t: "Натисніть ▶, щоб запустити розбір", d: "" };
    var stepEl = this.cap.querySelector(".tzs-step");
    stepEl.innerHTML = shown >= 0 ? "<small>крок</small>" + (shown + 1) + "/" + this.n : "<small>старт</small>▶";
    var t = st ? st.t : intro.t, d = st ? (typeof st.d === "function" ? st.d(this.S, this.S.c) : st.d) : intro.d;
    if (this.cap.dataset.k !== String(shown)) {
      this.cap.dataset.k = String(shown);
      this.cap.querySelector(".tzs-cap-t").textContent = t;
      this.cap.querySelector(".tzs-cap-d").innerHTML = d || "";
      this.cap.classList.remove("swap"); void this.cap.offsetWidth; this.cap.classList.add("swap");
    } else if (st && typeof st.d === "function") this.cap.querySelector(".tzs-cap-d").innerHTML = d || "";
    var dots = this.dots.children;
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle("done", i < this.done && i !== this.running);
      dots[i].classList.toggle("cur", i === this.running);
      dots[i].classList.toggle("still", i === this.running && !this.playing);
    }
    var end = this.done >= this.n && this.running < 0;
    this.playBtn.innerHTML = (this.playing ? ICON.pause : end ? ICON.replay : ICON.play) + '<span class="lbl">' + (this.playing ? "Пауза" : end ? "Ще раз" : this.done ? "Далі" : "Відтворити") + "</span>";
    this.el.querySelector('[data-a="prev"]').disabled = this.done === 0 && this.running < 0;
    this.el.querySelector('[data-a="next"]').disabled = end;
  };

  /* Відтворити стан «після k кроків» миттєво */
  Player.prototype.goTo = function (k, keepPlaying) {
    var self = this;
    if (this.token) this.token.dead = true;
    if (!keepPlaying) this.playing = false;
    k = Math.max(0, Math.min(this.n, k));
    var tok = this.token = { dead: false, speed: Infinity, instant: true };
    this.content.innerHTML = ""; this.links.innerHTML = ""; this.flyLayer.innerHTML = "";
    var S = this.S = makeS(this, tok);
    S.c = this.def.setup(S) || {};
    this.running = -1;
    var chain = Promise.resolve();
    for (var i = 0; i < k; i++) (function (i) { chain = chain.then(function () { return self.def.steps[i].run(S, S.c); }); })(i);
    return chain.then(function () {
      if (tok.dead) return;
      self.done = k;
      tok.instant = false; tok.speed = self.speed;
      self.ui();
      if (self.playing) self.loop();
    }, function (e) { if (e !== CANCEL) console.error(e); });
  };

  Player.prototype.runStep = function () {
    var self = this, i = this.done, tok = this.token;
    if (i >= this.n) return Promise.resolve(false);
    this.running = i;
    var st = this.def.steps[i];
    this.dots.children[i].style.setProperty("--tzs-dur", (st.ms || 3200) / this.speed + "ms");
    this.ui();
    return Promise.resolve().then(function () { return st.run(self.S, self.S.c); }).then(function () {
      if (tok.dead) throw CANCEL;
      self.running = -1; self.done = i + 1; self.ui();
      return true;
    });
  };

  Player.prototype.loop = function () {
    var self = this, tok = this.token;
    if (!this.playing || this.loopTok === tok) return;
    this.loopTok = tok;
    function stop() { if (self.loopTok === tok) self.loopTok = null; }
    (function go() {
      if (!self.playing || tok !== self.token || tok.dead) { stop(); return; }
      if (self.running >= 0) { self.S.wait(120).then(go, stop); return; }
      if (self.done >= self.n) { self.playing = false; stop(); self.ui(); return; }
      self.runStep().then(function () {
        var st = self.def.steps[self.done - 1];
        var hold = st.hold != null ? st.hold : Math.min(4600, 1100 + String(typeof st.d === "function" ? "" : st.d || "").replace(/<[^>]+>/g, "").length * 16);
        return self.S.wait(hold);
      }).then(go, function (e) { stop(); if (e !== CANCEL) { console.error(e); self.running = -1; self.playing = false; self.ui(); } });
    })();
  };

  Player.prototype.play = function () {
    if (this.done >= this.n && this.running < 0) { this.playing = true; this.goTo(0, true); return; }
    this.playing = true; this.ui();
    this.loop();
  };
  Player.prototype.pause = function () { this.playing = false; this.scrollPaused = false; this.ui(); };
  Player.prototype.toggle = function () { this.playing ? this.pause() : this.play(); };
  Player.prototype.next = function () {
    if (this.running >= 0) { this.goTo(this.running + 1); return; }
    var self = this;
    this.runStep().catch(function (e) { if (e !== CANCEL) console.error(e); }).then(function () { self.ui(); });
  };
  Player.prototype.fullscreen = function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (this.el.requestFullscreen) this.el.requestFullscreen().catch(function () {});
  };

  /* ============================================================
     ПОМІЧНИКИ СЦЕНИ (S)
     ============================================================ */
  function makeS(P, tok) {
    var S = {
      root: P.content, stage: P.stage, P: P, tok: tok,
      get instant() { return tok.instant || reduced; },
      h: h, esc: esc,
      $: function (sel) { return P.content.querySelector(sel); },
      $$: function (sel) { return Array.prototype.slice.call(P.content.querySelectorAll(sel)); },
      add: function (html, parent) { var e = typeof html === "string" ? h(html) : html; (parent || P.content).appendChild(e); return e; },
      ms: function (ms) { return S.instant ? 0 : ms / (tok.speed || 1); },
      check: function () { if (tok.dead) throw CANCEL; },
      wait: function (ms) {
        if (S.instant) return tok.dead ? Promise.reject(CANCEL) : Promise.resolve();
        return new Promise(function (res, rej) { setTimeout(function () { tok.dead ? rej(CANCEL) : res(); }, ms / (tok.speed || 1)); });
      },
      /* WAAPI з фіксацією кінцевого стану */
      anim: function (el, kf, ms, opt) {
        if (!el) return Promise.resolve();
        var last = Array.isArray(kf) ? kf[kf.length - 1] : null;
        if (S.instant || !el.animate) {
          if (last && !(opt && opt.noCommit)) Object.keys(last).forEach(function (k) { if (k !== "offset" && k !== "easing") el.style[k] = last[k]; });
          return tok.dead ? Promise.reject(CANCEL) : Promise.resolve();
        }
        opt = opt || {};
        var a = el.animate(kf, { duration: ms / (tok.speed || 1), delay: (opt.delay || 0) / (tok.speed || 1), easing: opt.easing || "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
        var total = (ms + (opt.delay || 0)) / (tok.speed || 1) + 400;
        var guard = new Promise(function (res) { setTimeout(res, total); });
        return Promise.race([a.finished, guard]).then(function () {
          if (a.playState !== "finished") { try { a.finish(); } catch (e) {} }
          try { if (!opt.noCommit) a.commitStyles(); } catch (e) {}
          a.cancel();
          if (tok.dead) throw CANCEL;
        }, function () { throw CANCEL; });
      },
      show: function (el, ms, from) {
        el = typeof el === "string" ? S.$(el) : el;
        if (!el) return Promise.resolve();
        el.style.visibility = "visible";
        return S.anim(el, [{ opacity: 0, transform: from || "translateY(12px) scale(.96)" }, { opacity: 1, transform: "none" }], ms || 500);
      },
      hide: function (el, ms) { return S.anim(el, [{ opacity: 1 }, { opacity: 0 }], ms || 300); },
      pop: function (el, ms) { return S.anim(el, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.08)", offset: .7 }, { opacity: 1, transform: "none" }], ms || 520, { easing: "ease-out" }); },
      pulse: function (el, cls) {
        if (!el || S.instant) return Promise.resolve();
        var r = el.getBoundingClientRect(), sr = P.stage.getBoundingClientRect();
        var b = document.createElement("span");
        b.className = "tzs-burst " + (cls || "");
        b.style.left = (r.left - sr.left + r.width / 2) + "px"; b.style.top = (r.top - sr.top + r.height / 2) + "px";
        P.flyLayer.appendChild(b);
        setTimeout(function () { b.remove(); }, 900);
        return S.anim(el, [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], 420, { noCommit: true });
      },
      shake: function (el) { if (S.instant || !el) return Promise.resolve(); el.classList.remove("tzs-shake"); void el.offsetWidth; el.classList.add("tzs-shake"); return S.wait(500); },
      cls: function (el, c, on) { if (el) el.classList.toggle(c, on !== false); },
      only: function (els, c, keep) { els.forEach(function (e) { e.classList.toggle(c, keep.indexOf(e) >= 0); }); },
      text: function (el, txt, flash) {
        el = typeof el === "string" ? S.$(el) : el;
        if (!el) return Promise.resolve();
        el.textContent = txt;
        if (flash === false || S.instant) return Promise.resolve();
        return S.anim(el, [{ transform: "translateY(-6px)", opacity: 0.2, filter: "blur(2px)" }, { transform: "none", opacity: 1, filter: "none" }], 380, { noCommit: true });
      },
      html: function (el, html) { el = typeof el === "string" ? S.$(el) : el; if (el) el.innerHTML = html; return Promise.resolve(); },
      /* «Друкарська машинка» */
      type: function (el, str, cps) {
        el = typeof el === "string" ? S.$(el) : el;
        if (S.instant) { el.textContent = str; return Promise.resolve(); }
        var i = 0, step = 1000 / (cps || 28);
        return new Promise(function (res, rej) {
          (function t() {
            if (tok.dead) return rej(CANCEL);
            el.textContent = str.slice(0, ++i);
            if (i < str.length) setTimeout(t, step / (tok.speed || 1)); else res();
          })();
        });
      },
      /* Лічильник */
      count: function (el, from, to, ms, fmt) {
        el = typeof el === "string" ? S.$(el) : el;
        fmt = fmt || function (v) { return String(Math.round(v)); };
        if (S.instant) { el.textContent = fmt(to); return Promise.resolve(); }
        var t0 = performance.now(), dur = (ms || 900) / (tok.speed || 1);
        return new Promise(function (res, rej) {
          (function f(now) {
            if (tok.dead) return rej(CANCEL);
            var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
            el.textContent = fmt(from + (to - from) * e, p);
            if (p < 1) requestAnimationFrame(f); else res();
          })(t0);
        });
      },
      /* Координати центру елемента в системі сцени */
      pos: function (el, side) {
        var r = el.getBoundingClientRect(), sr = P.stage.getBoundingClientRect();
        var x = r.left - sr.left + r.width / 2, y = r.top - sr.top + r.height / 2;
        if (side === "l") x = r.left - sr.left; else if (side === "r") x = r.right - sr.left;
        else if (side === "t") y = r.top - sr.top; else if (side === "b") y = r.bottom - sr.top;
        return { x: x, y: y, w: r.width, h: r.height };
      },
      /* Політ «пакета» між елементами */
      fly: function (from, to, html, o) {
        o = o || {};
        if (S.instant) return tok.dead ? Promise.reject(CANCEL) : Promise.resolve(null);
        var a = S.pos(from), b = S.pos(to);
        var t = h('<span class="tzs-token ' + (o.cls || "") + '">' + html + "</span>");
        P.flyLayer.appendChild(t);
        var w = t.offsetWidth, hh = t.offsetHeight;
        var ax = a.x - w / 2 + (o.dx0 || 0), ay = a.y - hh / 2 + (o.dy0 || 0), bx = b.x - w / 2 + (o.dx || 0), by = b.y - hh / 2 + (o.dy || 0);
        var arc = o.arc == null ? -Math.min(70, Math.abs(bx - ax) * 0.18 + 10) : o.arc;
        var mx = (ax + bx) / 2, my = (ay + by) / 2 + arc;
        var kf = [];
        for (var i = 0; i <= 12; i++) {
          var p = i / 12, q = 1 - p;
          kf.push({ transform: "translate(" + (q * q * ax + 2 * q * p * mx + p * p * bx).toFixed(1) + "px," + (q * q * ay + 2 * q * p * my + p * p * by).toFixed(1) + "px) scale(" + (i === 0 ? 0.6 : i === 12 ? 0.9 : 1) + ")", opacity: i === 0 ? 0 : 1 });
        }
        return S.anim(t, kf, o.ms || 900, { easing: "cubic-bezier(.45,0,.25,1)" }).then(function () {
          if (o.keep) return t;
          return S.anim(t, [{ opacity: 1 }, { opacity: 0, transform: t.style.transform + " scale(.5)" }], 220).then(function () { t.remove(); return null; });
        }, function (e) { t.remove(); throw e; });
      },
      /* Лінія-зв'язок між елементами (малюється) */
      link: function (a, b, o) {
        o = o || {};
        var p1 = S.pos(a, o.from || "r"), p2 = S.pos(b, o.to || "l");
        var svg = P.links, ns = "http://www.w3.org/2000/svg";
        svg.setAttribute("viewBox", "0 0 " + P.stage.clientWidth + " " + P.stage.clientHeight);
        var path = document.createElementNS(ns, "path");
        var dx = (p2.x - p1.x) * 0.5, d;
        if (o.straight) d = "M" + p1.x + "," + p1.y + " L" + p2.x + "," + p2.y;
        else if (o.vertical) { var dy = (p2.y - p1.y) * 0.5; d = "M" + p1.x + "," + p1.y + " C" + p1.x + "," + (p1.y + dy) + " " + p2.x + "," + (p2.y - dy) + " " + p2.x + "," + p2.y; }
        else d = "M" + p1.x + "," + p1.y + " C" + (p1.x + dx) + "," + p1.y + " " + (p2.x - dx) + "," + p2.y + " " + p2.x + "," + p2.y;
        path.setAttribute("d", d);
        path.setAttribute("class", "tzs-link " + (o.cls || ""));
        svg.appendChild(path);
        var lbl = null;
        if (o.label) {
          lbl = document.createElementNS(ns, "text");
          lbl.setAttribute("x", (p1.x + p2.x) / 2); lbl.setAttribute("y", (p1.y + p2.y) / 2 - 8); lbl.setAttribute("text-anchor", "middle");
          lbl.setAttribute("class", "tzs-link-lbl"); lbl.textContent = o.label;
          svg.appendChild(lbl);
        }
        if (S.instant || /dash/.test(o.cls || "")) return Promise.resolve(path);
        var L = path.getTotalLength();
        path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
        return S.anim(path, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], o.ms || 600, { noCommit: true }).then(function () { path.style.strokeDasharray = ""; path.style.strokeDashoffset = ""; return path; });
      },
      clearLinks: function () { P.links.innerHTML = ""; },
      /* По черзі з інтервалом */
      stagger: function (items, fn, gap) {
        var ps = [];
        items.forEach(function (it, i) { ps.push(S.wait((gap || 80) * i).then(function () { return fn(it, i); })); });
        return Promise.all(ps);
      },
      all: function (ps) { return Promise.all(ps); },
      bar: function (el, pct, ms) { el = typeof el === "string" ? S.$(el) : el; return S.anim(el, [{ width: (el.style.width || "0%") }, { width: pct + "%" }], ms || 700); }
    };
    return S;
  }

  /* ============================================================
     ПІДКЛЮЧЕННЯ
     ============================================================ */
  var hosts = {};
  function define(num, def) {
    DEFS[num] = def;
    (hosts[num] || []).forEach(function (host) { mountNow(host, num); });
  }
  function mountNow(host, num) {
    if (host._tzs) return;
    host._tzs = new Player(host, DEFS[num]);
  }
  function mount(host) {
    var num = +host.getAttribute("data-tzs");
    if (DEFS[num]) return mountNow(host, num);
    (hosts[num] = hosts[num] || []).push(host);
    if (hosts[num].length > 1) return;
    var s = document.createElement("script");
    s.src = BASE + "scenes/lecture-" + String(num).padStart(2, "0") + SUF + ".js";
    s.onerror = function () { host.innerHTML = '<p class="tzs-lead">Не вдалося завантажити анімацію. Перевірте з\'єднання.</p>'; };
    document.head.appendChild(s);
  }
  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-tzs]"), function (host) {
      if (!("IntersectionObserver" in G)) return mount(host);
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); mount(host); } }, { rootMargin: "800px 0px" });
      io.observe(host);
    });
  }

  G.TZS = { define: define, boot: boot, h: h, esc: esc };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})(window);
