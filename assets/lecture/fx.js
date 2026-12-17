/* ============================================================
   Лекції ТЗІ — універсальний шар анімацій
   Підключається з lecture-kit.js. Нічого не ламає в лекції:
   лише додає рух і повертає елементи до початкового стану.
   • каскадна поява карток і рядків таблиць;
   • заголовки розділів «піднімаються» по словах;
   • SVG-схеми «малюються», пунктирні зв'язки «біжать»;
   • змінені значення в прикладах підсвічуються, числа «перетікають»;
   • прожектор і 3D-нахил карток, ефект натискання кнопок;
   • збільшення схем на весь екран (масштаб, перетягування);
   • шкала розділів праворуч, частинки в шапці, кругова зміна теми.
   ============================================================ */
(function () {
  "use strict";
  if (window.__tzfx) return;
  window.__tzfx = true;

  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var main = document.querySelector("main") || document.body;
  var hasIO = "IntersectionObserver" in window;
  var bootAt = performance.now();
  var vh = function () { return window.innerHeight || 800; };
  var below = function (el) { var r = el.getBoundingClientRect(); return r.top > vh() * 1.02; };
  var cardTok = /(^|-)(card|inset)$/;
  function isCard(el) {
    if (!el.classList || !el.classList.length) return false;
    for (var i = 0; i < el.classList.length; i++) if (cardTok.test(el.classList[i]) && el.classList[i] !== "card") return true;
    return el.classList.contains("card");
  }
  function isOuterCard(el) {
    if (!el.classList) return false;
    for (var i = 0; i < el.classList.length; i++) if (/-card$/.test(el.classList[i])) return true;
    return false;
  }
  function onceVisible(el, cb, opts) {
    if (!hasIO) { cb(); return; }
    var io = new IntersectionObserver(function (en) {
      if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); cb(); }
    }, opts || { threshold: 0.12 });
    io.observe(el);
  }
  function ensurePositioned(el) { if (getComputedStyle(el).position === "static") el.style.position = "relative"; }

  /* ---------- Акцент лекції ---------- */
  (function accent() {
    try {
      for (var s = 0; s < document.styleSheets.length; s++) {
        var rules; try { rules = document.styleSheets[s].cssRules; } catch (e) { continue; }
        for (var r = 0; r < rules.length; r++) {
          var rule = rules[r];
          if (!rule.selectorText || !/:root/.test(rule.selectorText) || !rule.style) continue;
          var names = [];
          for (var k = 0; k < rule.style.length; k++) names.push(rule.style[k]);
          var i = names.indexOf("--text-muted");
          if (i >= 0 && names[i + 1]) {
            var nm = names[i + 1];
            var bright = names.indexOf(nm + "-bright") >= 0 ? nm + "-bright" : names.indexOf(nm + "-soft") >= 0 ? nm + "-soft" : nm;
            root.style.setProperty("--tzfx-accent", "var(" + bright + ")");
            return;
          }
        }
      }
    } catch (e) {}
  })();

  var sections = Array.prototype.filter.call(main.querySelectorAll("section[id]"), function (s) { return s.id !== "hero"; });
  var prepCards, prepHeading, prepSvgs, prepTables, prepCounters;

  {
    /* ---------- 1. Каскадна поява карток ---------- */
    var cardIO = hasIO && new IntersectionObserver(function (en) {
      var batch = en.filter(function (x) { return x.isIntersecting; }).map(function (x) { return x.target; });
      batch.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
      batch.forEach(function (el, i) {
        cardIO.unobserve(el);
        el.style.setProperty("--tzfx-d", Math.min(i, 10) * 0.07 + "s");
        el.classList.remove("tzfx-pre");
        el.classList.add("tzfx-in");
        el.addEventListener("animationend", function done(e) {
          if (e.target !== el) return;
          el.classList.remove("tzfx-in"); el.style.removeProperty("--tzfx-d");
          el.removeEventListener("animationend", done);
        });
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
    prepCards = function (sec) {
      var cards = Array.prototype.filter.call(sec.querySelectorAll("[class*='card'], [class*='inset']"), isCard);
      cards = cards.filter(function (c) { var p = c.parentElement && c.parentElement.closest("[class*='card'], [class*='inset']"); return !p || !sec.contains(p) || !isCard(p); });
      cards.slice(0, 80).forEach(function (c) {
        if (!cardIO || !below(c)) return;
        c.classList.add("tzfx-pre");
        cardIO.observe(c);
      });
    }

    /* ---------- 2. Заголовки розділів ---------- */
    prepHeading = function (sec) {
      var h = sec.querySelector("h2");
      if (!h || h.classList.contains("tzfx-h")) return;
      var after = getComputedStyle(h, "::after").content;
      var ownAfter = after && after !== "none" && after !== "normal";
      var idx = 0;
      (function split(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 1) {
            var cs = getComputedStyle(n);
            if (/text/.test(cs.webkitBackgroundClip || cs.backgroundClip || "")) { n.classList.add("tzfx-w"); n.style.setProperty("--i", idx++); return; }
            split(n); return;
          }
          if (n.nodeType !== 3 || !n.data.trim()) return;
          var frag = document.createDocumentFragment();
          n.data.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            var sp = document.createElement("span");
            sp.className = "tzfx-w"; sp.style.setProperty("--i", idx++); sp.textContent = w;
            frag.appendChild(sp);
          });
          n.parentNode.replaceChild(frag, n);
        });
      })(h);
      h.classList.add("tzfx-h");
      if (!ownAfter) h.classList.add("tzfx-hl");
      if (below(h)) h.classList.add("tzfx-wait");
      onceVisible(h, function () { h.classList.remove("tzfx-wait"); h.classList.add("tzfx-go"); }, { threshold: 0.4 });

      /* скан-лінія розділу */
      ensurePositioned(sec);
      var scan = document.createElement("div");
      scan.className = "tzfx-scan"; scan.setAttribute("aria-hidden", "true");
      sec.insertBefore(scan, sec.firstChild);
      onceVisible(sec, function () { scan.classList.add("go"); }, { threshold: 0.05 });
    }

    /* ---------- 3. SVG: малювання та потоки ---------- */
    prepSvgs = function (scope) {
    var svgs = Array.prototype.filter.call(scope.querySelectorAll("svg"), function (s) {
      if (s.closest("button, a, .tzs-root")) return false;
      var r = s.getBoundingClientRect();
      return r.width >= 160 && r.height >= 90;
    });
    svgs.forEach(function (svg) {
      var shapes = Array.prototype.slice.call(svg.querySelectorAll("path, line, polyline, polygon, rect, circle, ellipse, text")).slice(0, 320);
      var draw = [], pop = [];
      var big = svg.getBoundingClientRect(), area = Math.max(1, big.width * big.height);
      shapes.forEach(function (el) {
        var cs = getComputedStyle(el);
        if (cs.animationName && cs.animationName !== "none") return;
        if (el.closest("defs, clipPath, mask, pattern, marker, symbol")) return;
        var hasStroke = cs.stroke && cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 0;
        var tag = el.tagName.toLowerCase();
        if (hasStroke && cs.strokeDasharray && cs.strokeDasharray !== "none") {
          if (tag === "line" || tag === "path" || tag === "polyline") {
            var sum = cs.strokeDasharray.split(/[ ,]+/).reduce(function (a, b) { return a + (parseFloat(b) || 0); }, 0);
            if (sum > 0 && sum < 80) { el.style.setProperty("--tzfx-dash", -sum * 2); el.classList.add("tzfx-flow"); }
          }
          return;
        }
        if (tag === "text") { pop.push(el); return; }
        if (hasStroke && typeof el.getTotalLength === "function") {
          var len = 0; try { len = el.getTotalLength(); } catch (e) {}
          if (len > 4 && len < 5000) { draw.push({ el: el, len: len }); return; }
        }
        if (cs.fill && cs.fill !== "none") {
          var b = el.getBoundingClientRect();
          if (b.width * b.height < area * 0.4) pop.push(el);
        }
      });
      if (!below(svg) || (!draw.length && !pop.length)) return;
      draw.forEach(function (d) { d.el.style.strokeDasharray = d.len; d.el.style.strokeDashoffset = d.len; });
      pop.forEach(function (el) { el.style.opacity = "0"; });
      onceVisible(svg, function () {
        draw.forEach(function (d, i) {
          var a = d.el.animate([{ strokeDashoffset: d.len }, { strokeDashoffset: 0 }], { duration: 900 + Math.min(d.len, 900) * 0.6, delay: Math.min(i * 18, 900), easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
          a.onfinish = function () { d.el.style.strokeDasharray = ""; d.el.style.strokeDashoffset = ""; a.cancel(); };
        });
        pop.forEach(function (el, i) {
          var a = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 250 + Math.min(i * 14, 900), easing: "ease-out", fill: "forwards" });
          a.onfinish = function () { el.style.opacity = ""; a.cancel(); };
        });
      }, { threshold: 0.2 });
    });
    }

    /* ---------- 4. Таблиці ---------- */
    prepTables = function (scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("table"), function (t) {
      if (!below(t)) return;
      var rows = Array.prototype.slice.call(t.querySelectorAll("tbody tr")).slice(0, 24);
      if (!rows.length) return;
      rows.forEach(function (r) { r.style.opacity = "0"; });
      onceVisible(t, function () {
        rows.forEach(function (r, i) {
          r.style.opacity = "";
          r.style.setProperty("--tzfx-d", i * 0.045 + "s");
          r.classList.add("tzfx-row");
          r.addEventListener("animationend", function () { r.classList.remove("tzfx-row"); }, { once: true });
        });
      });
    });
    }

    /* ---------- 5. Великі числа: лічильник ---------- */
    var numRe = /^(\d{1,6})(\s?[%+×]?)$/;
    prepCounters = function (scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("div, span, b, strong, p"), function (el) {
      if (el.childElementCount || !below(el)) return;
      var m = (el.textContent || "").trim().match(numRe);
      if (!m || parseFloat(getComputedStyle(el).fontSize) < 26) return;
      var to = +m[1], suf = m[2];
      if (to < 2) return;
      onceVisible(el, function () { tween(el, 0, to, 0, suf, 1100); }, { threshold: 0.6 });
    });
    }
  }

  /* ---------- Плавна зміна чисел ---------- */
  var tweening = new WeakMap(), written = new WeakMap();
  function tween(el, from, to, dec, suf, ms, comma) {
    var t0 = performance.now(), prev = tweening.get(el);
    if (prev) cancelAnimationFrame(prev.raf);
    var st = { raf: 0, comma: !!comma };
    tweening.set(el, st);
    (function step(now) {
      var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      var v = from + (to - from) * e;
      var out = (p < 1 ? v.toFixed(dec) : to.toFixed(dec)).replace(".", st.comma ? "," : ".") + suf;
      written.set(el, out);
      el.textContent = out;
      if (p < 1) st.raf = requestAnimationFrame(step); else { tweening.delete(el); }
    })(t0);
    return st;
  }

  /* ---------- 6. Зміни значень у живих прикладах ---------- */
  if (!reduced && window.MutationObserver) {
    var lastFlash = new WeakMap();
    var numFull = /^(-?\d+(?:[.,]\d+)?)(\s?%?)$/;
    var mo = new MutationObserver(function (recs) {
      if (performance.now() - bootAt < 1500) return;
      var seen = new Set();
      recs.forEach(function (r) {
        var el = r.type === "characterData" ? r.target.parentElement : r.target;
        if (!el || el.nodeType !== 1 || seen.has(el)) return;
        if (el.closest(".tzs-root, .tzfx-lightbox, .tzi-pill, .tzi-dock, script, style")) return;
        if (r.type === "childList" && el.childElementCount) return;
        var txt = (el.textContent || "").trim();
        if (written.get(el) === el.textContent) return;
        if (!txt || txt.length > 60) return;
        seen.add(el);
        var old = r.type === "characterData" ? r.oldValue : Array.prototype.map.call(r.removedNodes, function (n) { return n.textContent; }).join("");
        old = (old || "").trim();
        if (old === txt) return;
        var mo2 = old.match(numFull), mn = txt.match(numFull);
        if (mo2 && mn) {
          var a = parseFloat(mo2[1].replace(",", ".")), b = parseFloat(mn[1].replace(",", "."));
          var dec = (mn[1].split(/[.,]/)[1] || "").length;
          if (isFinite(a) && isFinite(b) && Math.abs(b) < 1e9 && a !== b) {
            tween(el, a, b, dec, mn[2], 450, mn[1].indexOf(",") >= 0);
          }
        }
        var now = performance.now();
        if (now - (lastFlash.get(el) || 0) < 260) return;
        lastFlash.set(el, now);
        var r2 = el.getBoundingClientRect();
        if (r2.width > 640 || r2.height > 160 || r2.width === 0) return;
        var cls = getComputedStyle(el).display === "inline" ? "tzfx-tick" : "tzfx-flash";
        el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
        setTimeout(function () { el.classList.remove(cls); }, 950);
      });
    });
    mo.observe(main, { subtree: true, characterData: true, characterDataOldValue: true, childList: true });
  }

  /* ---------- 7. Картки: прожектор і нахил; кнопки ---------- */
  if (fine && !reduced) {
    var curCard = null;
    main.addEventListener("pointermove", function (e) {
      var c = e.target.closest && e.target.closest("[class*='-card']");
      while (c && !isOuterCard(c)) c = c.parentElement && c.parentElement.closest("[class*='-card']");
      if (c !== curCard) { leave(curCard); curCard = c; }
      if (!c || c.closest(".tzs-root")) return;
      if (!c.classList.contains("tzfx-card")) {
        c.classList.add("tzfx-card");
        ensurePositioned(c);
        c.style.isolation = "isolate";
        var sp = document.createElement("i");
        sp.className = "tzfx-spot"; sp.setAttribute("aria-hidden", "true"); sp.style.zIndex = "-1";
        c.insertBefore(sp, c.firstChild);
        c._tzTilt = getComputedStyle(c).transform === "none";
      }
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      if (c._tzTilt && r.width < 560 && r.height < 520) {
        c.classList.add("tzfx-tilting");
        c.style.transform = "perspective(1000px) rotateX(" + ((0.5 - y) * 5).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * 6).toFixed(2) + "deg) translateY(-2px)";
      }
    });
    main.addEventListener("pointerleave", function () { leave(curCard); curCard = null; });
    function leave(c) {
      if (!c || !c._tzTilt) return;
      c.classList.remove("tzfx-tilting");
      c.style.transform = "";
    }
  }
  if (!reduced) {
    main.addEventListener("pointerdown", function (e) {
      var b = e.target.closest && e.target.closest("button, [role='button']");
      if (!b || b.disabled || b.closest(".tzs-root")) return;
      b.classList.remove("tzfx-press"); void b.offsetWidth; b.classList.add("tzfx-press");
      setTimeout(function () { b.classList.remove("tzfx-press"); }, 520);
    });
  }

  /* ---------- 8. Збільшення схем ---------- */
  var ZOOM_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  function prepZoom(scope) {
  Array.prototype.forEach.call(scope.querySelectorAll("svg[viewBox]"), function (svg) {
    if (svg.closest("button, a, .tzs-root, #hero")) return;
    var r = svg.getBoundingClientRect();
    if (r.width < 260 || r.height < 140) return;
    var host = svg.parentElement;
    if (!host || host.querySelector(":scope > .tzfx-zbtn")) return;
    ensurePositioned(host);
    host.classList.add("tzfx-zoomable");
    var b = document.createElement("button");
    b.type = "button"; b.className = "tzfx-zbtn"; b.title = "Збільшити схему"; b.setAttribute("aria-label", "Збільшити схему");
    b.innerHTML = ZOOM_ICON;
    b.addEventListener("click", function (e) { e.stopPropagation(); lightbox(svg); });
    host.appendChild(b);
  });
  }
  function lightbox(svg) {
    var box = document.createElement("div");
    box.className = "tzfx-lightbox";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Схема у збільшеному вигляді");
    var inner = document.createElement("div");
    inner.className = "tzfx-lb-inner";
    var clone = svg.cloneNode(true);
    clone.removeAttribute("width"); clone.removeAttribute("height");
    if (!clone.getAttribute("viewBox")) { var bb = svg.getBoundingClientRect(); clone.setAttribute("viewBox", "0 0 " + bb.width + " " + bb.height); }
    inner.appendChild(clone);
    var bar = document.createElement("div");
    bar.className = "tzfx-lb-bar";
    bar.innerHTML = '<button data-z="-1" aria-label="Зменшити">−</button><button data-z="0">100%</button><button data-z="1" aria-label="Збільшити">+</button><button data-z="x" aria-label="Закрити">✕ Закрити</button>';
    box.appendChild(inner); box.appendChild(bar);
    document.body.appendChild(box);
    var s = 1, tx = 0, ty = 0, drag = null;
    function apply() { inner.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")"; bar.querySelector('[data-z="0"]').textContent = Math.round(s * 100) + "%"; }
    function close() { box.remove(); document.removeEventListener("keydown", key, true); }
    function key(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
    document.addEventListener("keydown", key, true);
    bar.addEventListener("click", function (e) {
      var z = e.target.getAttribute("data-z");
      if (z === "x") return close();
      if (z === "0") { s = 1; tx = ty = 0; } else if (z) s = Math.min(6, Math.max(0.5, s * (z === "1" ? 1.25 : 0.8)));
      inner.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)"; apply();
    });
    box.addEventListener("wheel", function (e) { e.preventDefault(); inner.style.transition = "none"; s = Math.min(6, Math.max(0.5, s * (e.deltaY < 0 ? 1.1 : 0.9))); apply(); }, { passive: false });
    box.addEventListener("pointerdown", function (e) { if (e.target.closest(".tzfx-lb-bar")) return; drag = { x: e.clientX - tx, y: e.clientY - ty, moved: false }; box.classList.add("dragging"); });
    box.addEventListener("pointermove", function (e) { if (!drag) return; drag.moved = true; inner.style.transition = "none"; tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); });
    box.addEventListener("pointerup", function (e) { var d = drag; drag = null; box.classList.remove("dragging"); if (d && !d.moved && e.target === box) close(); });
    bar.querySelector('[data-z="x"]').focus();
  }

  /* ---------- Ліниве налаштування розділів ----------
     Кожен розділ готується лише при наближенні до екрана (за ~900 px):
     так сторінка не вимірює весь вміст на старті, а content-visibility
     справді пропускає відмальовування далеких розділів. */
  function prep(sec) {
    if (sec._tzfx) return;
    sec._tzfx = true;
    if (!reduced) { prepCards(sec); prepHeading(sec); prepSvgs(sec); prepTables(sec); prepCounters(sec); }
    prepZoom(sec);
  }
  if (hasIO) {
    var secIO = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { secIO.unobserve(x.target); prep(x.target); } });
    }, { rootMargin: "900px 0px 900px 0px" });
    sections.forEach(function (s) { secIO.observe(s); });
  } else sections.forEach(prep);

  /* ---------- 9. Шкала розділів праворуч ---------- */
  (function rail() {
    var items = sections.map(function (s) { var h = s.querySelector("h2"); return h ? { s: s, t: h.textContent.replace(/\s+/g, " ").trim() } : null; }).filter(Boolean);
    if (items.length < 3) return;
    var nav = document.createElement("nav");
    nav.className = "tzfx-rail"; nav.setAttribute("aria-label", "Розділи лекції");
    items.forEach(function (it, i) {
      var a = document.createElement("a");
      a.href = "#" + it.s.id;
      var lbl = document.createElement("span");
      lbl.textContent = (i + 1) + ". " + (it.t.length > 60 ? it.t.slice(0, 58) + "…" : it.t);
      a.appendChild(lbl);
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var go = function () { window.scrollTo({ top: it.s.getBoundingClientRect().top + window.scrollY - hdrOff(), behavior: reduced ? "auto" : "smooth" }); };
        go(); setTimeout(go, 500);
      });
      it.a = a; nav.appendChild(a);
    });
    document.body.appendChild(nav);
    var raf = 0;
    function upd() {
      raf = 0;
      var probe = vh() * 0.35, cur = -1;
      items.forEach(function (it, i) { if (it.s.getBoundingClientRect().top <= probe) cur = i; });
      items.forEach(function (it, i) { it.a.classList.toggle("on", i === cur); it.a.classList.toggle("passed", i < cur); });
    }
    window.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    upd();
  })();

  /* ---------- 10. Шапка: частинки та паралакс ---------- */
  (function hero() {
    var h = document.getElementById("hero");
    if (!h || reduced) return;
    ensurePositioned(h);
    h.style.isolation = "isolate";
    var cv = document.createElement("canvas");
    cv.className = "tzfx-hero-canvas"; cv.setAttribute("aria-hidden", "true"); cv.style.zIndex = "-1";
    h.insertBefore(cv, h.firstChild);
    var ctx = cv.getContext("2d"), W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), parts = [], on = false, raf = 0, last = 0;
    var GL = ["0x3F", "⊕", "1011", "AES", "S-box", "mod p", "0xA7", "XOR", "∑", "0110", "K₁", "GF(2⁸)", "RSA", "0xE1"];
    function col() { var c = getComputedStyle(root).getPropertyValue("--tzfx-accent").trim(); var t = document.createElement("i"); t.style.color = c || "#22d3ee"; document.body.appendChild(t); var v = getComputedStyle(t).color; t.remove(); return v; }
    var color = col();
    function size() {
      var r = h.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.min(46, Math.round(W * H / 26000));
      parts = [];
      for (var i = 0; i < n; i++) parts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, g: Math.random() < 0.28 ? GL[(Math.random() * GL.length) | 0] : null, a: 0.25 + Math.random() * 0.5 });
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return; last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20;
        for (var j = i + 1; j < parts.length; j++) {
          var q = parts[j], dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
          if (d2 < 120 * 120) { ctx.globalAlpha = 0.18 * (1 - d2 / 14400); ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.globalAlpha = p.a;
        ctx.fillStyle = color;
        if (p.g) ctx.fillText(p.g, p.x, p.y); else { ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 6.283); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    size();
    window.addEventListener("resize", size);
    if (hasIO) new IntersectionObserver(function (en) {
      var v = en[0].isIntersecting;
      if (v && !on) { on = true; raf = requestAnimationFrame(frame); } else if (!v && on) { on = false; cancelAnimationFrame(raf); }
    }).observe(h);
    new MutationObserver(function () { setTimeout(function () { color = col(); }, 60); }).observe(root, { attributes: true, attributeFilter: ["class", "data-theme"] });

    /* паралакс найбільшої ілюстрації */
    if (!fine) return;
    var art = null, best = 0;
    Array.prototype.forEach.call(h.querySelectorAll("svg"), function (s) { var r = s.getBoundingClientRect(); if (r.width * r.height > best && r.width > 200) { best = r.width * r.height; art = s; } });
    if (!art) return;
    var wrap = art.parentElement;
    if (getComputedStyle(wrap).transform !== "none" || getComputedStyle(wrap).animationName !== "none") return;
    wrap.classList.add("tzfx-parallax");
    h.addEventListener("pointermove", function (e) {
      var r = h.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      wrap.style.transform = "perspective(1200px) rotateY(" + (x * 6).toFixed(2) + "deg) rotateX(" + (-y * 6).toFixed(2) + "deg) translate(" + (x * 10).toFixed(1) + "px," + (y * 10).toFixed(1) + "px)";
    });
    h.addEventListener("pointerleave", function () { wrap.style.transform = ""; });
  })();

  /* ---------- 11. Кругова зміна теми ---------- */
  (function themeVT() {
    var btn = document.getElementById("themeToggle");
    if (!btn || reduced || typeof document.startViewTransition !== "function") return;
    var pass = false;
    btn.addEventListener("click", function (e) {
      if (pass || window.__tzfxNoVT) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var x = e.clientX || (btn.getBoundingClientRect().left + 20), y = e.clientY || (btn.getBoundingClientRect().top + 20);
      var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add("tzfx-vt");
      var t = document.startViewTransition(function () { pass = true; btn.click(); pass = false; });
      t.ready.then(function () {
        root.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + rad + "px at " + x + "px " + y + "px)"] },
          { duration: 600, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(function () {});
      t.finished.then(function () { root.classList.remove("tzfx-vt"); }, function () { root.classList.remove("tzfx-vt"); });
    }, true);
  })();

  /* ---------- Точні переходи за якорями при content-visibility ---------- */
  function stickyTop() {
    var best = 0, els = document.querySelectorAll("body > header, header, body > nav, .sticky-header, [class*='sticky']");
    for (var i = 0; i < els.length && i < 30; i++) {
      var cs = getComputedStyle(els[i]);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      var r = els[i].getBoundingClientRect();
      if (r.top < 40 && r.height > 0 && r.height < 220 && r.width > window.innerWidth * 0.4) best = Math.max(best, r.bottom);
    }
    return best;
  }
  function hdrOff() { return Math.min(180, stickyTop() + 16) || 24; }
  function landOn(t, smooth) {
    var go = function (beh) { window.scrollTo({ top: Math.max(0, t.getBoundingClientRect().top + window.scrollY - hdrOff()), behavior: beh }); };
    go(smooth && !reduced ? "smooth" : "auto");
    /* розділи між стартом і ціллю відмальовуються під час руху й змінюють висоту — уточнюємо */
    [smooth ? 700 : 120, smooth ? 1200 : 450, smooth ? 1700 : 900].forEach(function (ms) {
      setTimeout(function () { if (Math.abs(t.getBoundingClientRect().top - hdrOff()) > 6) go("auto"); }, ms);
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    var id = decodeURIComponent(a.getAttribute("href").slice(1)), t = id && document.getElementById(id);
    if (!t || !main.contains(t)) return;
    e.preventDefault();
    landOn(t, true);
    try { history.replaceState(null, "", "#" + id); } catch (er) {}
  }, true);
  if (location.hash.length > 1) {
    var ht = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (ht) setTimeout(function () { landOn(ht, false); }, 60);
  }

  window.addEventListener("beforeprint", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".tzfx-pre, .tzfx-wait"), function (el) { el.classList.remove("tzfx-pre", "tzfx-wait"); });
  });
})();
