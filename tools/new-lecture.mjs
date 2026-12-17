/* ============================================================
   Нова лекція за шаблоном
   npm run new-lecture -- --num 24 --module 4 --title "Назва" \
        [--desc "Короткий опис"] [--tags "тег1, тег2"] [--pair 52] [--dry]
   Створює lectures/module-M/lecture-NN.html з tools/templates/lecture.html
   і додає запис у assets/js/data.js. Далі: npm run build.
   ============================================================ */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "./extract.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) { const k = a.slice(2), v = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true; args[k] = v; }
}
const fail = (m) => { console.error("✗ " + m); process.exit(1); };
const num = parseInt(args.num, 10), mod = parseInt(args.module, 10), title = typeof args.title === "string" ? args.title.trim() : "";
if (!num || !mod || !title) fail('Потрібні --num, --module і --title. Приклад: npm run new-lecture -- --num 24 --module 4 --title "Стандарт «Купина»"');

const { COURSE, MODULES, LECTURES } = loadData();
const M = MODULES.find((m) => m.id === mod);
if (!M) fail(`Модуль ${mod} не знайдено в assets/js/data.js (є: ${MODULES.map((m) => m.id).join(", ")})`);
if (LECTURES.some((l) => l.num === num)) fail(`Лекція №${num} уже є в data.js`);
const nn = String(num).padStart(2, "0");
const rel = `lectures/module-${mod}/lecture-${nn}.html`;
const file = join(ROOT, rel);
if (existsSync(file)) fail(`Файл ${rel} уже існує`);
const desc = typeof args.desc === "string" ? args.desc.trim() : "Короткий опис лекції — замініть у assets/js/data.js і в самій лекції.";
const tags = typeof args.tags === "string" ? args.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];
const pair = args.pair ? parseInt(args.pair, 10) : null;
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const html = readFileSync(join(ROOT, "tools/templates/lecture.html"), "utf8")
  .replaceAll("{{NUM}}", String(num)).replaceAll("{{NUM2}}", nn)
  .replaceAll("{{TITLE}}", escHtml(title)).replaceAll("{{DESC}}", escHtml(desc))
  .replaceAll("{{MODULE}}", String(mod)).replaceAll("{{MODULE_TITLE}}", escHtml(M.title))
  .replaceAll("{{PAIR_LABEL}}", pair ? " · пара №" + pair : "")
  .replaceAll("{{TEACHER}}", escHtml(COURSE.teacher)).replaceAll("{{COURSE}}", escHtml(COURSE.title));

const js = (s) => JSON.stringify(s);
const entry = `  { num: ${num}, ${pair ? `pair: ${pair}, ` : ""}module: ${mod}, title: ${js(title)},\n    desc: ${js(desc)},\n    tags: ${js(tags)}, file: ${js(rel)} }`;
const dataPath = join(ROOT, "assets/js/data.js");
const data = readFileSync(dataPath, "utf8");
const start = data.indexOf("window.LECTURES = [");
const end = data.indexOf("];", start);
if (start < 0 || end < 0) fail("Не знайдено масив window.LECTURES у data.js");
const before = data.slice(0, end).replace(/\s*$/, "");
const updated = before + ",\n" + entry + "\n" + data.slice(end);

if (args.dry) { console.log("Пробний запуск — нічого не записано.\n\n" + entry); process.exit(0); }
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, html);
writeFileSync(dataPath, updated);
console.log(`✓ Створено ${rel}`);
console.log(`✓ Додано лекцію №${num} у assets/js/data.js (модуль ${mod})`);
console.log(`\nДалі:\n  1. Відредагуйте ${rel}: розділи, картки plainCards, тест quizData.\n  2. Запустіть npm run build — лекція з'явиться в оболонці, пошуку, тренажері й конспектах.\n  3. npm run check — перевірка всіх лекцій.`);
