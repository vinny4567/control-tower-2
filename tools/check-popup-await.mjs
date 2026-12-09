// No window.open after an await in the same function, on the Tower's pages.
// 12/08/26: an await before window.open broke EVERY catering print on the host iPad (iPad Safari
// only opens a window straight out of a tap). Vinny: "make sure that doesnt happen again".
// The Tower opens print windows too (liquor orders, truck packing, …), so the same rule holds here.
// The scanner is a copy of angelis-app's (tools/popup-scan.mjs), which has its own self-test there.
import { readFileSync } from 'node:fs';
import { findAwaitBeforeOpen, scriptsOf } from './popup-scan.mjs';

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };

ok('the scanner still catches the 12/07 shape (await under a comment, then window.open)',
  findAwaitBeforeOpen("b.addEventListener('click', async () => {\n  // explains it.\n  await y();\n  const w = window.open('');\n});").length === 1);
ok('…and passes the fix shape (open first, then await)',
  findAwaitBeforeOpen("b.addEventListener('click', async () => {\n  const w = window.open('');\n  await y();\n});").length === 0);

for (const page of ['index.html', 'screens.html']) {
  const text = readFileSync(new URL('../' + page, import.meta.url), 'utf8');
  let seen = 0, depthOk = true; const hits = [];
  for (const s of scriptsOf(page, text)) {
    const r = findAwaitBeforeOpen(s.code); seen += r.seen; if (r.depth !== 1) depthOk = false;
    for (const h of r) hits.push(`${page}:${h.line + s.offset}  ${h.text}`);
  }
  ok(`${page}: the scanner read every script to the end (every { closed)`, depthOk);
  // window.open( in code lines, less those inside template strings the scanner rightly skips
  if (page === 'index.html') ok('index.html: it reached the window.open calls (at least 10)', seen >= 10);
  ok(`${page}: no window.open after an await in the same function` + (hits.length ? '\n          ' + hits.join('\n          ') : ''), hits.length === 0);
}

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
