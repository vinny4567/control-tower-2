// COPY of angelis-app angelis-backend/tools/popup-check.mjs (vinny4567/angelis-app). Keep the two in step:
// a fix to the scanner there belongs here too. Used by tools/check-popup-await.mjs.
// NO `await` BEFORE `window.open` IN THE SAME FUNCTION — on every page.
//
// 12/08/26 Vinny: "the control tower printing catering orders isnt working on the host ipad"
// → "make sure that doesnt happen again". iPad Safari lets a page open a window only straight
// out of a tap. Once the click handler has awaited ANYTHING, the tap is spent and window.open
// returns null — "Popup blocked", nothing prints. On a Mac it usually still works, so it
// passes every desk test and only breaks on the iPad. The fix pattern: open the window FIRST
// (a placeholder), await after, then write into it (see catering-internal.html's Print).
//
// This reads each page's script, tracks which function every token sits in, and fails when a
// function reaches `window.open(` after an `await` in that same function (an await inside a
// nested callback doesn't count — that callback is its own function). Comments and strings are
// skipped, so a comment ABOUT the rule can't trip it or satisfy it.
//
//   node angelis-backend/tools/popup-check.mjs                 # every page in angelis-backend/public
//   PAGES_DIR=/some/dir node angelis-backend/tools/popup-check.mjs
//   node angelis-backend/tools/popup-check.mjs a.html b.js     # just these
// An intentional exception (rare: a window that is NOT opened from a tap) can be marked on the
// line itself with  // popup-ok: <why>
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// ── the scanner ──────────────────────────────────────────────────────────────────────────
// Returns [{line, text}] for every window.open reached after an await in the same function.
export function findAwaitBeforeOpen(code) {
  const out = [];
  out.seen = 0;                   // every window.open( the scanner reached in CODE (not comments/strings)
  const n = code.length;
  // frames: {fn:true, awaited:false} for a function body, {fn:false} for any other { } block
  const stack = [{ fn: true, awaited: false }];   // top level counts as one function (module TLA)
  const fnFrame = () => { for (let k = stack.length - 1; k >= 0; k--) if (stack[k].fn) return stack[k]; return stack[0]; };
  let pendingFn = false;          // saw `function …(` or `=>` — the next `{` opens a function body
  let parenDepthAtArrow = -1;
  let i = 0, line = 1, lastSig = '', lastWord = '';
  const REGEX_AFTER = new Set(['return', 'typeof', 'case', 'in', 'of', 'void', 'delete', 'throw', 'new', 'else', 'do', 'yield', 'await', 'instanceof']);   // lastSig: last significant (non-space) char, for regex detection
  const templ = [];               // stack of brace depths at which a template literal resumes
  const lineAt = (k) => { let l = 1; for (let j = 0; j < k; j++) if (code[j] === '\n') l++; return l; };
  while (i < n) {
    const c = code[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    // comments
    if (c === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && code[i + 1] === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    // strings
    if (c === '"' || c === "'") { i++; while (i < n && code[i] !== c) { if (code[i] === '\\') i++; i++; } i++; lastSig = 'a'; lastWord = ''; continue; }
    if (c === '`') { i = skipTemplate(i + 1); lastSig = 'a'; lastWord = ''; continue; }
    // regex literal (after an operator / opening punctuation / keyword-ish position)
    // after an operator, opening punctuation, or a keyword like `return` a `/` starts a regex
    // (`return /x{1}/.test(s)` — read as division, the scanner ran into the `}` and lost its place)
    if (c === '/' && (lastSig === '' || '(,=:[!&|?{};+-*%<>~^'.includes(lastSig) || (lastSig === 'a' && REGEX_AFTER.has(lastWord)))) {
      i++; let cls = false;
      while (i < n) { const d = code[i]; if (d === '\\') { i += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; else if (d === '\n') break; i++; }
      i++; while (i < n && /[a-z]/i.test(code[i])) i++; lastSig = 'a'; lastWord = ''; continue;
    }
    if (c === '}' && templ.length && templ[templ.length - 1] === stack.length) { templ.pop(); stack.pop(); i = skipTemplate(i + 1); lastSig = 'a'; lastWord = ''; continue; }
    if (c === '{') { stack.push({ fn: pendingFn, awaited: false }); pendingFn = false; i++; lastSig = '{'; continue; }
    if (c === '}') { if (stack.length > 1) stack.pop(); i++; lastSig = '}'; continue; }
    if (c === '=' && code[i + 1] === '>') {
      i += 2; let j = i; while (j < n && /\s/.test(code[j])) j++;
      if (code[j] === '{') pendingFn = true;
      else { // expression-bodied arrow: `async () => await x` — treat as a fresh function with no await yet
        // (an expression body can't contain window.open after its own await in a way we'd miss here)
      }
      lastSig = '>'; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < n && /[\w$]/.test(code[j])) j++;
      const w = code.slice(i, j);
      // `.await` / `.open` = a property. Judged by the last CODE token, never by raw characters:
      // looking back through text hit the period at the end of a COMMENT line and read the
      // `await` under it as a property — the real 12/07 bug passed (found by planting it, 12/08).
      const prevDot = lastSig === '.';
      if (!prevDot && w === 'function') pendingFn = true;
      else if (!prevDot && w === 'await') fnFrame().awaited = true;
      else if (w === 'window' && code.startsWith('.open(', j)) {
        out.seen++;
        const lineStart = code.lastIndexOf('\n', i) + 1, lineEnd = code.indexOf('\n', i);
        const text = code.slice(lineStart, lineEnd < 0 ? n : lineEnd);
        if (fnFrame().awaited && !/popup-ok:/.test(text)) out.push({ line: lineAt(i), text: text.trim().slice(0, 140) });
      }
      // method shorthand `foo(…) {` / `async foo(…) {` inside an object/class is also a function;
      // handled loosely: a `)` followed by `{` after an identifier-call at statement start would be
      // an if/for/while block otherwise — those keywords keep it a plain block.
      i = j; lastSig = 'a'; lastWord = w; continue;
    }
    if (c === ')') {
      // `) {` right after a function's parameter list was already flagged by `function`; for
      // method shorthand (`name(args) {`) look back for the identifier before the matching `(`.
      i++; lastSig = ')';
      let j = i; while (j < n && /\s/.test(code[j])) j++;
      if (code[j] === '{' && !pendingFn) {
        const kw = keywordBeforeParen(i - 1);
        if (kw === 'method') pendingFn = true;
      }
      continue;
    }
    lastSig = c; lastWord = ''; i++;
  }
  out.depth = stack.length;       // 1 when every { found its } — anything else means the scanner lost its place
  return out;

  function skipTemplate(k) {
    while (k < n) {
      const d = code[k];
      if (d === '\\') { k += 2; continue; }
      if (d === '`') return k + 1;
      if (d === '$' && code[k + 1] === '{') { templ.push(stack.length + 1); stack.push({ fn: false }); return k + 2; }
      k++;
    }
    return n;
  }
  // Find the identifier before the `(` matching the `)` at index p. if/for/while/switch/catch →
  // a plain block; any other identifier (not a call like foo(x) followed by `{`, which is not
  // valid JS anyway) → method shorthand.
  function keywordBeforeParen(p) {
    let depth = 0, k = p;
    for (; k >= 0; k--) { if (code[k] === ')') depth++; else if (code[k] === '(') { depth--; if (depth === 0) break; } }
    let e = k - 1; while (e >= 0 && /\s/.test(code[e])) e--;
    let s = e; while (s >= 0 && /[\w$]/.test(code[s])) s--;
    const word = code.slice(s + 1, e + 1);
    if (!word) return 'block';
    if (['if', 'for', 'while', 'switch', 'catch', 'with', 'function'].includes(word)) return 'block';
    return 'method';
  }
}

// The scripts of an HTML page (inline only) or a whole .js / .mjs file.
export function scriptsOf(file, text) {
  if (/\.(m?js)$/.test(file)) return [{ code: text, offset: 0 }];
  const out = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(text))) {
    const offset = text.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length - 1;
    out.push({ code: m[1], offset });
  }
  return out;
}

export function checkFile(file) {
  const text = readFileSync(file, 'utf8');
  const hits = [];
  for (const s of scriptsOf(file, text)) for (const h of findAwaitBeforeOpen(s.code)) hits.push({ file, line: h.line + s.offset, text: h.text });
  return hits;
}

// ── CLI ──────────────────────────────────────────────────────────────────────────────────
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  let files = process.argv.slice(2);
  if (!files.length) {
    const dir = process.env.PAGES_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
    const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(html|m?js)$/.test(f) ? [p] : []; });
    files = walk(dir);
  }
  let bad = 0;
  for (const f of files) for (const h of checkFile(f)) {
    bad++;
    console.log(`  FAIL  ${h.file}:${h.line}  window.open after an await in the same function (iPad Safari blocks it)\n          ${h.text}`);
  }
  console.log(bad ? `\n${bad} FAILED — open the window FIRST, then await (see catering-internal.html Print)` : `  ok    no window.open after an await (${files.length} files)`);
  process.exit(bad ? 1 : 0);
}
