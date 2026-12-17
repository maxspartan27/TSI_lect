/* ============================================================
   FX — візуальні ефекти оболонки курсу
   Мережа частинок, друкарська машинка, «розшифрування» тексту,
   лічильники, нахил карток, хвилі на кнопках, магніт, конфеті.
   Усе вимикається перемикачем «Анімовані ефекти» та при
   prefers-reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;

  function enabled() { return !reduced && !root.classList.contains("fx-off"); }
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hexToRgb(c) {
    c = (c || "").trim();
    var m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) { var r = c.match(/\d+(\.\d+)?/g); return r ? r.slice(0, 3).map(Number) : [34, 211, 238]; }
    var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  /* ---------- Мережа частинок у героїчному блоці ---------- */
  function network(canvas) {
    if (!canvas || !canvas.getContext) return { refresh: function () {} };
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var nodes = [], glyphs = [], pointer = { x: -9999, y: -9999 };
    var col = [34, 211, 238], col2 = [139, 92, 246], running = false, visible = true, raf = 0, last = 0;
    var HEX = "0123456789ABCDEF";

    function colors() { col = hexToRgb(css("--accent")); col2 = hexToRgb(css("--accent-2")); }
    function size() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.min(80, Math.round(W * H / 11000));
      while (nodes.length < n) nodes.push({ x: rand(0, W), y: rand(0, H), vx: rand(-.25, .25), vy: rand(-.25, .25), r: rand(1, 2.4), c: Math.random() < .3 });
      nodes.length = n;
    }
    function spawnGlyph() {
      var s = "";
      var kind = Math.random();
      if (kind < .5) s = "0x" + HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];
      else if (kind < .8) for (var i = 0; i < 8; i++) s += Math.random() < .5 ? "0" : "1";
      else s = ["AES", "RSA", "DES", "SHA", "PKI", "XOR", "S-box", "GF(2⁸)", "⊕", "mod p"][(Math.random() * 10) | 0];
      glyphs.push({ s: s, x: rand(W * .45, W - 30), y: H + 10, v: rand(.15, .4), a: 0, life: 0 });
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 30) return; // ~33 fps — дешевше для слабких машин
      last = t;
      ctx.clearRect(0, 0, W, H);
      var maxD = 130, maxD2 = maxD * maxD;
      for (var i = 0; i < nodes.length; i++) {
        var a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > W) a.vx *= -1;
        if (a.y < 0 || a.y > H) a.vy *= -1;
        var pdx = pointer.x - a.x, pdy = pointer.y - a.y, pd2 = pdx * pdx + pdy * pdy;
        if (pd2 < 160 * 160) {
          a.x += pdx * .004; a.y += pdy * .004;
          ctx.strokeStyle = "rgba(" + col + "," + (0.5 * (1 - Math.sqrt(pd2) / 160)).toFixed(3) + ")";
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
        for (var j = i + 1; j < nodes.length; j++) {
          var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 < maxD2) {
            ctx.strokeStyle = "rgba(" + (a.c ? col2 : col) + "," + (0.22 * (1 - d2 / maxD2)).toFixed(3) + ")";
            ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(" + (a.c ? col2 : col) + ",.85)";
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283); ctx.fill();
      }
      if (Math.random() < .03 && glyphs.length < 14) spawnGlyph();
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      for (var g = glyphs.length - 1; g >= 0; g--) {
        var q = glyphs[g];
        q.y -= q.v; q.life++;
        q.a = Math.min(1, q.life / 60) * Math.max(0, Math.min(1, (q.y) / (H * .5)));
        if (q.y < -20) { glyphs.splice(g, 1); continue; }
        ctx.fillStyle = "rgba(" + col + "," + (q.a * .45).toFixed(3) + ")";
        ctx.fillText(q.s, q.x, q.y);
      }
    }
    function start() { if (!running && visible && enabled() && !document.hidden) { running = true; last = 0; raf = requestAnimationFrame(frame); } }
    function stop() { running = false; cancelAnimationFrame(raf); }

    colors(); size();
    window.addEventListener("resize", function () { size(); });
    canvas.parentElement.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    });
    canvas.parentElement.addEventListener("pointerleave", function () { pointer.x = pointer.y = -9999; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; visible ? start() : stop(); }).observe(canvas);
    }
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    start();
    return {
      refresh: function () { colors(); size(); if (enabled()) start(); else { stop(); ctx.clearRect(0, 0, W, H); } },
      resize: size
    };
  }

  /* ---------- Друкарська машинка, що змінює слова ---------- */
  function typer(el, words) {
    if (!el || !words.length) return;
    if (!enabled()) { el.textContent = words[0]; return; }
    var w = 0, i = 0, del = false;
    (function tick() {
      var word = words[w];
      el.textContent = word.slice(0, i);
      var delay = del ? 35 : 75;
      if (!del && i === word.length) { del = true; delay = 1600; }
      else if (del && i === 0) { del = false; w = (w + 1) % words.length; delay = 300; }
      i += del ? -1 : 1;
      if (i < 0) i = 0;
      setTimeout(tick, delay);
    })();
  }

  /* ---------- «Розшифрування» тексту ---------- */
  var GLYPHS = "ABCDEF0123456789#$%&@*+=<>/\\|{}[]⊕λΣΩ";
  function scramble(el, text, dur) {
    if (!el) return;
    text = text == null ? el.textContent : text;
    if (!enabled()) { el.textContent = text; return; }
    dur = dur || 900;
    var start = performance.now(), len = text.length;
    if (el._scr) cancelAnimationFrame(el._scr);
    (function step(now) {
      var p = Math.min(1, (now - start) / dur), out = "";
      for (var k = 0; k < len; k++) {
        var ch = text[k];
        if (ch === " " || k / len < p * 1.15 - .1) out += ch;
        else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) el._scr = requestAnimationFrame(step); else el.textContent = text;
    })(start);
  }

  /* ---------- Лічильник ---------- */
  function countUp(el, to, dur) {
    if (!el) return;
    var from = +el.getAttribute("data-count") || 0;
    el.setAttribute("data-count", to);
    if (!enabled() || from === to) { el.textContent = to; return; }
    dur = dur || 1100;
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- Нахил і прожектор на картках ---------- */
  function tilt(container, selector) {
    if (!container) return;
    container.addEventListener("pointermove", function (e) {
      var card = e.target.closest(selector);
      if (!card) return;
      var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      if (!enabled() || !finePointer) return;
      card.classList.add("tilting");
      card.style.setProperty("--rx", ((.5 - y) * 4).toFixed(2) + "deg");
      card.style.setProperty("--ry", ((x - .5) * 5).toFixed(2) + "deg");
    });
    container.addEventListener("pointerout", function (e) {
      var card = e.target.closest(selector);
      if (!card || card.contains(e.relatedTarget)) return;
      card.classList.remove("tilting");
      card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
    });
  }

  /* ---------- Хвиля при натисканні ---------- */
  function ripples() {
    document.addEventListener("pointerdown", function (e) {
      var b = e.target.closest(".btn, .chip");
      if (!b || !enabled()) return;
      var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2;
      var sp = document.createElement("span");
      sp.className = "ripple";
      sp.style.cssText = "width:" + s + "px;height:" + s + "px;left:" + (e.clientX - r.left - s / 2) + "px;top:" + (e.clientY - r.top - s / 2) + "px";
      b.appendChild(sp);
      setTimeout(function () { sp.remove(); }, 650);
    });
  }

  /* ---------- Магнітні кнопки ---------- */
  function magnetic(el) {
    if (!el || !finePointer) return;
    el.addEventListener("pointermove", function (e) {
      if (!enabled()) return;
      var r = el.getBoundingClientRect();
      var x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      el.style.transform = "translate(" + (x * .18).toFixed(1) + "px," + (y * .3).toFixed(1) + "px)";
    });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  }

  /* ---------- Світіння за курсором ---------- */
  function cursorGlow(el) {
    if (!el || !finePointer) return;
    var x = 0, y = 0, tx = 0, ty = 0, on = false;
    window.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!on) { on = true; document.body.classList.add("has-pointer"); x = tx; y = ty; loop(); }
    }, { passive: true });
    document.addEventListener("pointerleave", function () { document.body.classList.remove("has-pointer"); });
    function loop() {
      x += (tx - x) * .12; y += (ty - y) * .12;
      el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      if (Math.abs(tx - x) > .3 || Math.abs(ty - y) > .3) requestAnimationFrame(loop); else on = false;
    }
  }

  /* ---------- Поява при прокрутці ---------- */
  var io = null;
  function reveal(scope) {
    var els = (scope || document).querySelectorAll(".reveal:not(.in)");
    if (!("IntersectionObserver" in window) || !enabled()) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    if (!io) io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } });
    }, { rootMargin: "0px 0px -6% 0px", threshold: .05 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- Конфеті ---------- */
  var cv = null, cctx = null, parts = [], craf = 0;
  function confetti(opts) {
    if (!enabled()) return;
    opts = opts || {};
    cv = cv || document.getElementById("confetti");
    if (!cv) return;
    cctx = cctx || cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var palette = [css("--accent"), css("--accent-2"), css("--ok"), css("--warn"), "#ffffff"];
    var n = opts.count || 160, ox = opts.x != null ? opts.x : innerWidth / 2, oy = opts.y != null ? opts.y : innerHeight * .35;
    for (var i = 0; i < n; i++) {
      var ang = rand(0, Math.PI * 2), sp = rand(4, 13);
      parts.push({
        x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 5,
        w: rand(5, 10), h: rand(8, 15), rot: rand(0, 6), vr: rand(-.3, .3),
        c: palette[(Math.random() * palette.length) | 0], life: 0, max: rand(90, 160), circle: Math.random() < .25
      });
    }
    if (!craf) craf = requestAnimationFrame(tickConfetti);
  }
  function tickConfetti() {
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life++; p.vy += .28; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      var a = 1 - p.life / p.max;
      if (a <= 0 || p.y > innerHeight + 40) { parts.splice(i, 1); continue; }
      cctx.save(); cctx.globalAlpha = a; cctx.translate(p.x, p.y); cctx.rotate(p.rot); cctx.fillStyle = p.c;
      if (p.circle) { cctx.beginPath(); cctx.arc(0, 0, p.w / 2, 0, 6.283); cctx.fill(); }
      else cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life * .1)));
      cctx.restore();
    }
    craf = parts.length ? requestAnimationFrame(tickConfetti) : 0;
    if (!craf) cctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  window.FX = {
    enabled: enabled, reduced: reduced,
    network: network, typer: typer, scramble: scramble, countUp: countUp,
    tilt: tilt, ripples: ripples, magnetic: magnetic, cursorGlow: cursorGlow,
    reveal: reveal, confetti: confetti
  };
})();
