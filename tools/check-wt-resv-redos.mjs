// ⛔ A crafted email must not stall the host stand (12/26). The reply address (extractCustomerEmail: every reservation in the
// host list, and a reply's default To) is bounded as the server's resv-mail.js ADDR is ({1,64}@{1,255}.{2,24}), and every
// tag pattern on an email body stops at '<', as the server's have since 12/19. Before: 50 KB took 2.9 s (unclosed tags) and
// 4.1 s (letters with no @); 200 KB about a minute, frozen.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const code = (name) => grab(name).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');   // code lines only: a comment can't pass
const X = new Function(['resvRunOnSplit', 'resvTrimRunOn', 'extractCustomerEmail'].map(grab).join('\n') + '\nreturn extractCustomerEmail;')();
const FROM = 'Website <site@example.com>';
const reads = [
  ['<p>Email: robin.madeup@example.com</p>', 'robin.madeup@example.com'],
  ['<p><strong>Email:</strong>robin.madeup@example.com<strong>Phone:</strong>(630) 555-0142</p>', 'robin.madeup@example.com'],
  ['<table><tr><td>Customer Email:</td><td>pat@example.org</td></tr></table>', 'pat@example.org'],
  ['site@example.com wrote: reach me at pat@example.org', 'pat@example.org'],
  ['<p>noreply@example.com</p><p>Reply-To: pat@example.org</p>', 'pat@example.org'],
  ['<p>Email:    pat@example.org</p>', 'pat@example.org'],
];
const got = reads.map(([h]) => X(h, FROM));
ok('the reply address still reads as before (labelled, run on, in cells, the sender and no-reply skipped)', reads.every(([, want], i) => got[i] === want), got);
// What can't run here (it needs the page): the code itself. A tag pattern that does not stop at '<', or an unbounded address.
for (const name of ['extractCustomerEmail', 'sendCompose', 'renderSentBody', 'mailReplyDefaultTo']) {
  const c = code(name);
  ok(`${name}: no tag pattern that runs past '<' and no unbounded address`, !c.includes('<[^>]+>') && !c.includes(']+@['), name);
}
const big = { 'unclosed <a x': '<a x'.repeat(75000), 'letters, no @': 'a'.repeat(300000), 'many @': 'a@'.repeat(150000),
  'dotted domain': 'x@' + 'a.'.repeat(150000), 'Email: then letters': 'Email: ' + 'a'.repeat(300000), '<wbr> storm': 'a<wbr>'.repeat(50000) };
let worst = 0, worstName = '';
for (const [name, s] of Object.entries(big)) { const t = Date.now(); X(s, FROM); const d = Date.now() - t; if (d > worst) { worst = d; worstName = name; } }
ok('⛔ the reply address on 300 KB of crafted HTML: under 1 s', worst < 1000, { worst, worstName });
console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
