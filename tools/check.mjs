/* ============================================================
   Перевірка лекцій курсу: npm run check
   ✗ помилка (код виходу 1)   ⚠ попередження
   ============================================================ */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";
import { loadData } from "./extract.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function check({ quiet = false } = {}) {
  const { MODULES, LECTURES } = loadData();
  const errors = [], warns = [];
  const E = (n, m) => errors.push(`лекція ${n}: ${m}`), W = (n, m) => warns.push(`лекція ${n}: ${m}`);
  const nums = new Set();
  let content = null;
  try { const ctx = { window: {} }; new Function("window", readFileSync(join(ROOT, "assets/content/quiz.js"), "utf8"))(ctx.window); content = ctx.window.TZI_QUIZ; } catch { /* ще не зібрано */ }

  for (const L of LECTURES) {
    if (nums.has(L.num)) E(L.num, "номер повторюється в data.js"); nums.add(L.num);
    if (!MODULES.some((m) => m.id === L.module)) E(L.num, `модуль ${L.module} не існує`);
    for (const k of ["title", "desc", "file"]) if (!L[k]) E(L.num, `немає поля ${k} у data.js`);
    if (!Array.isArray(L.tags) || !L.tags.length) W(L.num, "немає тегів (tags) — гірше працює фільтр");
    const f = join(ROOT, L.file || "");
    if (!L.file || !existsSync(f)) { E(L.num, `файл ${L.file} не знайдено`); continue; }
    const html = readFileSync(f, "utf8");
    const root = parse(html, { comment: false });
    if (!/assets\/js\/lecture-kit(\.min)?\.js/.test(html)) E(L.num, "не підключено lecture-kit (прогрес, зміст, тест, інструменти)");
    if (!html.includes("assets/fonts/fonts.css")) W(L.num, "не підключено assets/fonts/fonts.css");
    if (/cdn\.tailwindcss\.com|fonts\.googleapis\.com|unpkg\.com|cdnjs\./.test(html)) W(L.num, "є зовнішній CDN — лекція не працюватиме офлайн");
    const tw = html.match(/assets\/lecture\/tw\/lecture-(\d+)\.css/);
    if (tw && !existsSync(join(ROOT, `tools/tailwind/lecture-${tw[1]}.config.cjs`))) E(L.num, `підключено Tailwind CSS, але немає tools/tailwind/lecture-${tw[1]}.config.cjs`);
    if (!root.querySelector("title")) E(L.num, "немає <title>");
    if (!root.querySelector("main")) W(L.num, "немає <main> — розділи не знайдуться інструментами");
    if (!root.querySelector("#themeToggle")) W(L.num, "немає кнопки #themeToggle — тема не синхронізується з оболонкою");
    const ids = new Map();
    root.querySelectorAll("[id]").forEach((el) => { const id = el.getAttribute("id"); ids.set(id, (ids.get(id) || 0) + 1); });
    for (const [id, c] of ids) if (c > 1) E(L.num, `id="${id}" повторюється ${c} рази`);
    const secs = root.querySelectorAll("main section[id]");
    if (secs.length < 2) W(L.num, "менше двох розділів section[id]");
    secs.forEach((s) => { if (s.getAttribute("id") !== "hero" && !s.querySelector("h2")) W(L.num, `розділ #${s.getAttribute("id")} без <h2> — не потрапить у зміст і пошук`); });
    root.querySelectorAll('a[href^="#"]').forEach((a) => { const h = a.getAttribute("href").slice(1); if (h && !ids.has(h)) E(L.num, `посилання на #${h}, але такого id немає`); });
    if (html.includes("data-tzs=") && !existsSync(join(ROOT, `assets/lecture/scenes/lecture-${String(L.num).padStart(2, "0")}.js`))) E(L.num, "є блок анімованого розбору, але немає файла сцени");
    if (content) {
      const q = content.filter((x) => x.n === L.num);
      if (!q.length) W(L.num, "не знайдено тест (масив quizData з полями q, opts, ok, exp)");
    }
  }
  /* файли лекцій поза data.js */
  for (const d of readdirSync(join(ROOT, "lectures"), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of readdirSync(join(ROOT, "lectures", d.name))) {
      const rel = `lectures/${d.name}/${f}`;
      if (f.endsWith(".html") && !LECTURES.some((l) => l.file === rel)) warns.push(`${rel}: файл є, але його немає в data.js — у курсі не показується`);
    }
  }
  if (!quiet) {
    errors.forEach((x) => console.log("  ✗ " + x));
    warns.forEach((x) => console.log("  ⚠ " + x));
    const n = LECTURES.length, w = n % 10 === 1 && n % 100 !== 11 ? "лекцію" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "лекції" : "лекцій";
    console.log(errors.length || warns.length ? `\nПеревірено ${n} ${w}: помилок ${errors.length}, попереджень ${warns.length}.` : `✓ Перевірено ${n} ${w} — проблем не знайдено.`);
  }
  return { errors, warns };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = check();
  process.exit(r.errors.length ? 1 : 0);
}
