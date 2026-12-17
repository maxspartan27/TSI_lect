/* ============================================================
   Екстрактор вмісту лекцій → assets/content/*.js
   Запускається з tools/build.mjs (або окремо: node tools/extract.mjs).
   Нічого з лекцій не виконує: читає статичний HTML і JS-масиви даних.
   • outline.js — розділи, слова, хвилини читання, кількість питань/карток
   • search.js  — фрагменти тексту для пошуку: [лекція, id розділу, текст, 1 = заголовок]
   • quiz.js    — усі питання самоперевірки (нормалізовано)
   • cards.js   — картки понять для інтервального повторення
   ============================================================ */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { parse } from "node-html-parser";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(ROOT, "assets/js/data.js"), "utf8"), ctx, { timeout: 1000 });
  return { COURSE: ctx.window.COURSE, MODULES: ctx.window.MODULES, LECTURES: ctx.window.LECTURES.slice().sort((a, b) => a.num - b.num) };
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", laquo: "«", raquo: "»", mdash: "—", ndash: "–", hellip: "…", rarr: "→", larr: "←", times: "×" };
export function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m))
    .replace(/\s+/g, " ").trim();
}
const words = (s) => (s.match(/[\wА-Яа-яЇїІіЄєҐґ'’ʼ-]+/g) || []).length;

/* Знаходить літерал масиву після оголошення змінної і безпечно обчислює його в ізольованому контексті */
function arrayAfter(js, index) {
  let i = js.indexOf("[", index), d = 0, s = i, q = null;
  for (; i < js.length; i++) {
    const c = js[i];
    if (q) { if (c === "\\") { i++; continue; } if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") { q = c; continue; }
    if (c === "[" || c === "{") d++;
    else if (c === "]" || c === "}") { d--; if (d === 0) return js.slice(s, i + 1); }
  }
  return null;
}
function arrays(js) {
  const out = [];
  for (const m of js.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*\[/g)) {
    const lit = arrayAfter(js, m.index + m[0].length - 1);
    if (!lit || lit.length > 200000) continue;
    try { const v = vm.runInNewContext("(" + lit + ")", {}, { timeout: 300 }); if (Array.isArray(v)) out.push({ name: m[1], value: v }); } catch { /* не літерал — пропускаємо */ }
  }
  return out;
}

/* Розбиття розділу на фрагменти: суцільний «рядковий» вміст усередині будь-якого блоку
   (div, p, li, td…) стає окремим фрагментом; вкладені блоки обробляються рекурсивно. */
const INLINE = new Set(["span", "b", "strong", "em", "i", "u", "code", "kbd", "sub", "sup", "small", "mark", "a", "abbr", "q", "s", "var", "samp", "time", "label", "br", "wbr"]);
const SKIP = new Set(["script", "style", "svg", "noscript", "button", "select", "textarea", "input", "canvas", "template"]);
function sectionChunks(sec) {
  const chunks = [];
  const push = (t) => {
    t = clean(t);
    if (t.length < 20) return;
    if (t.length <= 600) chunks.push(t);
    else for (let k = 0; k < t.length; k += 520) chunks.push(t.slice(k, k + 600));
  };
  const skipEl = (el) => SKIP.has(el.rawTagName && el.rawTagName.toLowerCase()) || /\btzs-(root|controls)\b/.test(el.getAttribute && el.getAttribute("class") || "");
  (function walk(el) {
    let run = "";
    for (const ch of el.childNodes) {
      if (ch.nodeType === 3) { run += ch.rawText; continue; }
      if (ch.nodeType !== 1 || skipEl(ch)) continue;
      const tag = ch.rawTagName.toLowerCase();
      if (INLINE.has(tag) && !ch.querySelector("div, p, li, ul, ol, table, h1, h2, h3, h4, section, button")) run += " " + ch.text + " ";
      else { push(run); run = ""; walk(ch); }
    }
    push(run);
  })(sec);
  return chunks;
}

export function extract() {
  const { COURSE, MODULES, LECTURES } = loadData();
  const outline = {}, search = [], quiz = [], cards = [];
  const report = [];
  for (const L of LECTURES) {
    const file = join(ROOT, L.file);
    if (!existsSync(file)) { report.push(`лекція ${L.num}: файл ${L.file} не знайдено`); continue; }
    const html = readFileSync(file, "utf8");
    const root = parse(html, { comment: false, blockTextElements: { script: true, style: true, noscript: true, pre: true } });
    const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
    const data = arrays(js);

    /* --- тести --- */
    const qArr = data.find((a) => a.value.length && a.value[0] && typeof a.value[0] === "object" && "q" in a.value[0] && ("opts" in a.value[0] || "options" in a.value[0]));
    const qs = (qArr ? qArr.value : []).map((x, i) => {
      const opts = (x.opts || x.options || []).map(clean);
      const ok = x.ok != null ? x.ok : x.correct != null ? x.correct : x.answer;
      return { id: `${L.num}-${i}`, n: L.num, q: clean(x.q).replace(/^\d+\.\s*/, ""), opts, ok: +ok, exp: clean(x.exp || x.explain || x.explanation || "") };
    }).filter((x) => x.q && x.opts.length > 1 && x.ok >= 0 && x.ok < x.opts.length);
    quiz.push(...qs);

    /* --- картки понять: JS-масиви --- */
    let ci = 0;
    const seen = new Set();
    const addCard = (front, back, icon, kind) => {
      front = clean(front).replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").trim(); back = clean(back);
      if (front.length < 2 || back.length < 10 || seen.has(front.toLowerCase())) return;
      seen.add(front.toLowerCase());
      cards.push({ id: `c${L.num}-${ci++}`, n: L.num, icon: icon || "", front, back, kind });
    };
    for (const a of data) {
      if (!/gloss|term|plain|concept|card|dict|vocab/i.test(a.name)) continue;
      if (a === qArr || !a.value.length || typeof a.value[0] !== "object" || a.value[0] === null) continue;
      const o = a.value[0];
      const fk = ["term", "title", "name"].find((k) => typeof o[k] === "string");
      const bk = ["official", "def", "text", "desc", "definition", "plain"].find((k) => typeof o[k] === "string");
      if (!fk || !bk) continue;
      for (const x of a.value) {
        let back = x[bk] || "";
        if (typeof x.analogy === "string" && x.analogy) back += " Аналогія: " + x.analogy;
        addCard(x[fk], back, typeof x.icon === "string" ? x.icon : "", /plain/i.test(a.name) ? "plain" : "term");
      }
    }
    /* --- картки понять: статичні акордеони («Простою мовою», словник) --- */
    for (const btn of root.querySelectorAll(".acc-btn")) {
      const panel = btn.nextElementSibling;
      if (panel && /acc-panel/.test(panel.getAttribute("class") || "")) addCard(btn.querySelector("span") ? btn.querySelector("span").text : btn.text, panel.text, "", "plain");
    }
    for (const pc of root.querySelectorAll(".plain-content")) {
      const host = pc.parentNode, title = host && host.querySelector("span");
      if (title) addCard(title.text.replace(/^.*?:\s*/, "").replace(/[«»?]/g, "").trim() || title.text, pc.text, "💡", "plain");
    }

    /* --- розділи, пошук --- */
    const secs = [];
    let total = 0;
    for (const sec of root.querySelectorAll("main section[id]")) {
      const id = sec.getAttribute("id");
      const h = sec.querySelector("h2") || sec.querySelector("h1");
      const title = id === "hero" ? "Вступ" : clean(h ? h.text : id);
      const chunks = sectionChunks(sec);
      const w = chunks.reduce((n, t) => n + words(t), 0);
      total += w;
      if (id !== "hero" && !h) continue;
      secs.push({ id, t: title, w });
      search.push([L.num, id, title, 1]);
      chunks.forEach((t) => search.push([L.num, id, t]));
    }
    const quizSec = secs.find((s) => s.id === "sec-quiz");
    qs.forEach((x) => search.push([L.num, quizSec ? "sec-quiz" : "", x.q + " — " + x.opts[x.ok]]));
    const cardSec = secs.find((s) => /sec-(plain|glossary)/.test(s.id));
    cards.filter((c) => c.n === L.num).forEach((c) => search.push([L.num, cardSec ? cardSec.id : "", c.front + ": " + c.back]));

    outline[L.num] = { s: secs, w: total, min: Math.max(1, Math.round(total / 170)), q: qs.length, c: cards.filter((c) => c.n === L.num).length };
    if (!qs.length) report.push(`лекція ${L.num}: тест не знайдено`);
  }

  /* --- карта знань: поняття (словники + теги), що зустрічаються в кількох лекціях --- */
  const textOf = {};
  search.forEach((e) => { textOf[e[0]] = (textOf[e[0]] || "") + " " + e[2].toLowerCase(); });
  const cand = new Map();
  const addCand = (label, home) => {
    let t = clean(label).replace(/\s*\([^)]*\)\s*/g, " ").split(/\s+[\/—–]\s+|:\s/)[0].replace(/^\d+\.\s*/, "").trim();
    if (t.length < 3 || t.length > 32 || /^\d+$/.test(t)) return;
    const k = t.toLowerCase();
    if (!cand.has(k)) cand.set(k, { t, h: home || 0 });
    else if (home && !cand.get(k).h) cand.get(k).h = home;
  };
  cards.forEach((c) => addCand(c.front, c.n));
  LECTURES.forEach((L) => (L.tags || []).forEach((t) => addCand(t, 0)));
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const concepts = [];
  for (const [k, c] of cand) {
    const re = new RegExp("(^|[^\\p{L}\\p{N}])" + esc(k) + (k.length <= 5 ? "(?![\\p{L}\\p{N}])" : ""), "u");
    const l = LECTURES.map((L) => L.num).filter((n) => textOf[n] && re.test(textOf[n]));
    if (c.h && !l.includes(c.h)) l.push(c.h);
    if (l.length >= 2 && l.length <= Math.max(6, Math.round(LECTURES.length * 0.45))) concepts.push({ t: c.t, h: c.h, l: l.sort((a, b) => a - b) });
  }
  concepts.sort((a, b) => b.l.length - a.l.length || a.t.localeCompare(b.t, "uk"));
  const graph = { c: concepts.slice(0, 80) };

  const out = join(ROOT, "assets/content");
  mkdirSync(out, { recursive: true });
  const head = "/* Згенеровано tools/extract.mjs — не редагуйте вручну. */\n";
  const write = (name, global, val) => { const p = join(out, name); writeFileSync(p, head + "window." + global + "=" + JSON.stringify(val) + ";\n"); return (readFileSync(p).length / 1024).toFixed(1) + " КБ"; };
  const sizes = {
    outline: write("outline.js", "TZI_OUTLINE", outline),
    search: write("search.js", "TZI_SEARCH", search),
    quiz: write("quiz.js", "TZI_QUIZ", quiz),
    cards: write("cards.js", "TZI_CARDS", cards),
    graph: write("graph.js", "TZI_GRAPH", graph)
  };
  return { counts: { lectures: Object.keys(outline).length, chunks: search.length, quiz: quiz.length, cards: cards.length, concepts: graph.c.length }, sizes, report, outline, LECTURES, MODULES, COURSE };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = extract();
  console.log(r.counts, r.sizes);
  r.report.forEach((x) => console.log("  ! " + x));
}
