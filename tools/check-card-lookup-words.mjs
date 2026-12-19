// CRM → "Look up a gift card": every answer in plain words, never a raw status code (Vinny 12/19 saw "too_short").
//     node tools/check-card-lookup-words.mjs
// RUNS posLookupWords + posResultHTML out of index.html against the CRM's real answer shapes (crm/giftcards.js findByTail).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('function posLookupWords(r,kind){'), b = src.indexOf('\n}\n', src.indexOf('function posResultHTML(r,kind){')) + 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const { posLookupWords, posResultHTML } = new Function('esc', 'posMoney', src.slice(a, b) + '\nreturn {posLookupWords,posResultHTML};')(esc, (c) => '$' + (c / 100).toFixed(2));
const W = (r) => posLookupWords(r, 'card');
ok('4 digits (too_short, min 5) → says to type at least 5, and why', W({ status: 'too_short', tail: '3215', min: 5 }) === 'Type at least 5 digits (the last 4 match too many cards).');
ok('the minimum comes from the CRM’s answer', /at least 6 digits/.test(W({ status: 'too_short', min: 6 })));
ok('no match → "No card ends in those digits."', W({ status: 'none', tail: '99999' }) === 'No card ends in those digits.');
ok('two match, 2 more needed → "Two cards match — type 2 more digits."', W({ status: 'ambiguous', count: 2, need_more_digits: 2 }) === 'Two cards match — type 2 more digits.');
ok('one more needed → "digit", not "digits"', W({ status: 'ambiguous', count: 2, need_more_digits: 1 }) === 'Two cards match — type 1 more digit.');
ok('three match → says three', /^3 cards match — type 1 more digit\.$/.test(W({ status: 'ambiguous', count: 3, need_more_digits: 1 })));
ok('an answer it doesn’t know → a plain sentence', W({ status: 'weird_new_code' }) === 'Couldn’t look that up — try again.');
const raw = ['too_short', 'ambiguous', 'none', 'weird_new_code', 'not_found'];
const shown = raw.map((st) => posResultHTML({ status: st, min: 5, count: 2, need_more_digits: 1, message: st }, 'card'));
ok('⛔ the box never shows a raw status code (too_short, ambiguous, none, not_found, an unknown one)', shown.every((h, i) => !h.includes(raw[i]) && !/_/.test(h.replace(/style="[^"]*"/g, ''))), shown);
ok('a found card still shows its balance', /\$12\.50/.test(posResultHTML({ status: 'found', card: { balance_cents: 1250, code: '••3215' } }, 'card')));
ok('the help line says 7, that 5 works and 4 is too few — and no longer "Fewer works"',
  src.includes('Type the last 7 digits (5 works; 4 is too few).') && !/Fewer works/.test(src));
console.log(bad ? `\n${bad} FAILED` : '\nall card-lookup-words checks passed');
process.exit(bad ? 1 : 0);
