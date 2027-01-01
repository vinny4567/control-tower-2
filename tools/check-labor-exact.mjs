// ⏱ THE EXACT TIME ON THE REPORTS: POS → Reports → Labor, the labor tile on Net sales, and the Labor block of the Accountant
// report. Vinny 12/26: "dont round the hours at all". The mini's answers carry whole milliseconds, and pay priced from them, beside its older figures, which
// round each shift first: six shifts of 7 h 20 m at $15 are 44.00 h and $690.00, not 43.98 and $689.55. The page goes by the
// exact ones, all or nothing; an older mini's answer shows as it came, and the page says so.
// fixture-labor-exact.json and fixture-labor-real.json are real answers of the mini's own code (live-labnext 9d3ee13b, made-up
// people): the first is punches that rounding gets wrong, the second has long shifts and clock-outs the mini filed.
// fixture-accountant-exact.json is its accountant report for the first one's nights, and both answers for one person's six
// shifts of 7 h 20 m ("six"), so the three screens can be held side by side.
//
//     node tools/check-labor-exact.mjs
//
// RUN, not read: the real loader, the screens and the Download against a fake mini. Every figure here is worked out by hand.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fix = (f) => JSON.parse(readFileSync(new URL('./' + f, import.meta.url), 'utf8'));
const MINI = fix('fixture-labor-exact.json'), LONG = fix('fixture-labor-real.json'), { six: SIX, fortnight: { accountant: BOOK } } = fix('fixture-accountant-exact.json');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 700))); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const braceOf = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const lineOf = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const a = src.indexOf('function posRangeDefault()'), b = src.indexOf('function posReportsHTML()', a);
if (a < 0 || b < 0) throw new Error('missing the POS reports block');
const PAGE = [braceOf('function esc(s){'), lineOf('const posMoney='), braceOf('function posBtn(c){'), lineOf("const posCardCss='"), braceOf('function posStat(label,value,sub,click,on){'), lineOf('function tipHrs2(ms)'), src.slice(a, b)].join('\n');
const NOW = new Date(2026, 11, 22, 15, 0, 0).getTime();   // the reports reach back three months: a fixed day, so December stays inside
class FakeDate extends Date { constructor(...x) { if (x.length) super(...x); else super(NOW); } static now() { return NOW; } }
const J = (body, status = 200) => ({ ok: status < 300, status, body });
const SALES = { gross_cents: 1100000, net_sales_cents: 1000000, tax_cents: 0, tips_cents: 0, checks: 1, guests: 40, by_method: [], by_server: [] };

// One report off the list, run the way he runs it. → { html, text, csv }
async function report(which, answers) {
  const files = [], env = {
    posSrv: async (u) => { const k = Object.keys(answers).find((p) => u.startsWith('/api/reports/' + p + '?')); return k ? J(clone(answers[k])) : J({ error: 'not found' }, 404); },
    window: {}, alert() {}, setTimeout: (f) => f(), Date: FakeDate, URL: { createObjectURL: (x) => { files.push(x); return 'blob:x'; }, revokeObjectURL() {} },
    Blob: class { constructor(parts) { this.text = parts.join(''); } }, document: { createElement: () => ({ style: {}, click() {}, remove() {} }), body: { appendChild() {} } } };
  const w = new Function(...Object.keys(env), `const posS={srv:'http://mini',repShow:null,repRange:{from:'2026-12-07',to:'2026-12-20',days:null,label:'Pay period'}};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ no key';
    ${PAGE}
    return {posS,draw:POS_REPORT_RENDER,open:posRepOpen,csv:posRepCSV};`)(...Object.values(env));
  w.open(which); await new Promise((r) => setTimeout(r, 5));
  if (!w.posS.rep) throw new Error('the report did not load: ' + w.posS.repErr);
  const html = w.draw[which](w.posS.rep); w.csv();
  return { html, text: cells(html).join(' | '), csv: files[0].text };
}
const cells = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\u0001').split('\u0001').map((x) => x.replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()).filter(Boolean);
// the Labor report: who → their lines, as drawn
const PERSON = '<div style="border-top:1px solid var(--border);padding:4px 0">';
const people = (r) => Object.fromEntries(r.html.split(PERSON).slice(1).map((h) => cells(h.split('<div style="margin-top:10px')[0])).map(([name, ...rest]) => [name.split(' ')[0], rest.join(' | ')]));
const head = (r) => cells(r.html.split('WHO')[0]).join(' | ');
// Net sales: the labor tile, as drawn
const tile = (r) => { const i = r.html.indexOf('>Labor<'), j = r.html.indexOf('</div></div>', i); return cells('<' + r.html.slice(i, j)).slice(1).join(' | ').replace(/^> /, ''); };
const both = async (labor, sales = SALES) => { const L = await report('labor', { labor, sales }), N = await report('sales', { labor, sales }); return { L, N, people: people(L), head: head(L), tile: tile(N) }; };
// a mini without the exact fields: the same answer, those taken out
const EXACT = ['ms', 'regular_ms', 'ot_ms', 'exact_pay_cents', 'regular_pay_cents', 'ot_pay_cents'];
const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => EXACT.includes(k) ? undefined : v));
const OLD = /The mini is on an older version: hours and pay here are rounded shift by shift, so they can be a little off\./;
const NOTE = /Pay here is figured on the exact time\. The Paychex file goes by hundredths of an hour, so the two can be a few cents apart\./;

console.log('\nA. the Labor report');
const X = await both(MINI);
ok('⛔ six shifts of 7 h 20 m at $15 in one week: 40.00 + 4.00 overtime, $690.00', X.people.Amy === 'Server | $15.00 | 40.00 | 4.00 | $690.00', X.people.Amy);
ok('⛔ 7 h 20 m 40 s: 7.34, $110.17', X.people.Ben === 'Cook | $15.00 | 7.34 | $110.17', X.people.Ben);
ok('⛔ two jobs of 7 h 20 m 40 s: 7.34 and 7.34 under 14.69 (14 h 41 m 20 s, rounded once), $220.34', X.people.Cal === '2 jobs | 14.69 | $220.34 | ↳ | Server | $15.00 | 7.34 | $110.17 | ↳ | Bartender | $15.00 | 7.34 | $110.17', X.people.Cal);
ok('…one job name on two of the mini\'s rows, the same', X.people.Dot === '2 jobs | 14.69 | $220.34 | ↳ | Server | $15.00 | 7.34 | $110.17 | ↳ | Server | $15.00 | 7.34 | $110.17', X.people.Dot);
ok('⛔ two rates: each job its own time and pay, 5.12 at $15 and 6.19 at $12.25, $152.64', X.people.Eli === '2 jobs | 11.31 | $152.64 | ↳ | Server | $15.00 | 5.12 | $76.80 | ↳ | Host | $12.25 | 6.19 | $75.84', X.people.Eli);
ok('in and out again in 12 seconds: 0.00, and its 5 cents', X.people.Fox === 'Cook | $15.00 | 0.00 | $0.05', X.people.Fox);
ok('⛔ 7 h 20 m 42 s is 7.345 h: 7.35', X.people.Gil === 'Server | $15.00 | 7.35 | $110.18', X.people.Gil);
ok('⛔ a shift that crosses 40 h: 40.00 + 5.17 overtime, $716.31', X.people.Hue === '2 jobs | 40.00 | 5.17 | $716.31 | ↳ | Server | $15.00 | 39.17 | $587.50 | ↳ | Cook | $15.00 | 0.83 | 5.17 | $128.81', X.people.Hue);
ok('⛔ the total: 144.55 hrs, 9.17 of them overtime, $2220.03', X.head === '144.55 hrs · 9.17 OT | $2220.03 | 22.2% of net sales', X.head);
ok('…which is everybody\'s pay added up', Object.values(X.people).reduce((t, p) => t + Math.round(+/\$([\d.]+)(?: \| ↳|$)/.exec(p)[1] * 100), 0) === 222003);
ok('it says its pay goes by the exact time, and the Paychex file by hundredths', NOTE.test(X.L.text) && !OLD.test(X.L.text) && !/#fbbf24">⚠/.test(X.L.html));
ok('the Download has the same figures', X.L.csv.includes('\r\nAmy Testserver,Server,$15.00,40.00,4.00,$690.00\r\n') && X.L.csv.includes('144.55 hrs · 9.17 OT,$2220.03'), X.L.csv.slice(0, 500));

console.log('\nB. the labor tile on Net sales');
ok('⛔ the same pay, hours and share of net sales as the Labor report', X.tile === '$2220.03 | 22.2% of net sales | · 144.55 hrs', X.tile);
ok('…and no word of an older mini', !OLD.test(X.N.text));

console.log('\nC. a mini without the exact fields');
const O = await both(plain(MINI));
ok('⛔ its own figures, as they came: Amy 40.00 + 3.98, $689.55', O.people.Amy === 'Server | $15.00 | 40.00 | 3.98 | $689.55' && O.people.Cal.startsWith('2 jobs | 14.68 | $220.20 | '), [O.people.Amy, O.people.Cal]);
ok('⛔ …in the total too', O.head.startsWith('144.49 hrs · 9.13 OT | $2218.81 | 22.2% of net sales'), O.head);
ok('⛔ the report says so, in amber', OLD.test(O.L.text) && /color:#fbbf24[^>]*>⚠ The mini is on an older version/.test(O.L.html) && !NOTE.test(O.L.text));
ok('⛔ the tile shows them and says so, in amber', O.tile.startsWith('$2218.81 | 22.2% of net sales | · 144.49 hrs · | ⚠ The mini is on an older version') && /color:#fbbf24">⚠ The mini is on an older version/.test(O.N.html), O.tile);
ok('…and so does the Download', OLD.test(O.L.csv) && OLD.test(O.N.csv));

console.log('\nD. all or nothing');
{ const spots = []; const at = (get, keys) => keys.forEach((k) => spots.push([get, k]));
  at((m) => m.totals, ['ms', 'regular_ms', 'ot_ms', 'exact_pay_cents']);
  MINI.people.forEach((p, i) => { at((m) => m.people[i], ['ms', 'regular_ms', 'ot_ms', 'exact_pay_cents']); p.jobs.forEach((_, k) => at((m) => m.people[i].jobs[k], ['regular_ms', 'ot_ms', 'regular_pay_cents', 'ot_pay_cents'])); });
  const off = []; for (const [get, k] of spots) { const m = clone(MINI); if (!(k in get(m))) { off.push('not there: ' + k); continue; } delete get(m)[k]; const r = await both(m); if (r.L.html !== O.L.html || r.N.html !== O.N.html) off.push(k); }
  ok(`⛔ any one exact field missing (each of ${spots.length}): both screens are the older mini's, never a mix`, spots.length === 84 && off.length === 0, [spots.length, off]);
  const odd = clone(MINI); odd.people[1].jobs[0].regular_ms = null; const r = await both(odd);
  ok('…a time sent as null is a missing one', r.L.html === O.L.html && r.N.html === O.N.html, r.people.Ben); }
ok('nobody punched in: nothing about an older mini', !OLD.test((await report('labor', { labor: { totals: {}, people: [] }, sales: SALES })).text) && !OLD.test((await report('sales', { labor: { totals: {}, people: [] }, sales: SALES })).text));

console.log('\nE. a job with no pay rate');
{ const m = clone(MINI), ben = m.people[1], j = ben.jobs[0];
  for (const k of ['rate_cents', 'pay_cents', 'regular_pay_cents', 'ot_pay_cents']) j[k] = null;
  ben.pay_cents = ben.exact_pay_cents = null; m.totals.pay -= 11010; m.totals.exact_pay_cents -= 11017; m.totals.payComplete = false;
  const r = await both(m);
  ok('⛔ its time is exact, its pay "—", never $0.00', r.people.Ben === 'Cook | — | 7.34 | —' && r.people.Amy === X.people.Amy && !/\$0\.00/.test(r.L.html), [r.people.Ben, r.people.Amy]);
  ok('⛔ the total is the pay that is known, marked as a floor, on both', r.head === '144.55 hrs · 9.17 OT | $2109.86 | * | 21.1% of net sales' && r.tile.startsWith('$2109.86 | * | 21.1% of net sales | · 144.55 hrs · '), [r.head, r.tile]);
  ok('…and it is not an older mini', !OLD.test(r.L.text) && !OLD.test(r.N.text)); }

console.log('\nF. rounding');
{ const m = clone(MINI), amy = m.people[0], j = amy.jobs[0];   // 8 h 4 m 30 s: 8.075 h, a hair under in a computer
  Object.assign(j, { regular_ms: 29070000, ot_ms: 0, regular_pay_cents: 12113, ot_pay_cents: 0 }); Object.assign(amy, { ms: 29070000, regular_ms: 29070000, ot_ms: 0, exact_pay_cents: 12113 }); m.people = [amy];
  Object.assign(m.totals, { ms: 29070000, regular_ms: 29070000, ot_ms: 0, exact_pay_cents: 12113 });
  const r = await both(m);
  ok('⛔ 8 h 4 m 30 s: 8.08 on the line, in the total and on the tile', r.people.Amy === 'Server | $15.00 | 8.08 | $121.13' && r.head.startsWith('8.08 hrs | $121.13') && / · 8\.08 hrs/.test(r.tile), [r.people.Amy, r.head, r.tile]); }
{ const m = clone(MINI), ben = m.people[1]; m.people = ['Ben', 'Bob', 'Bud'].map((n, i) => ({ ...clone(ben), emp_id: 20 + i, name: n + ' Testcook' }));
  Object.assign(m.totals, { ms: 79320000, regular_ms: 79320000, ot_ms: 0, exact_pay_cents: 33051 });
  const r = await both(m);
  ok('⛔ three people of 7 h 20 m 40 s: 7.34 each, and 22.03 in all (22 h 2 m, rounded once; the three lines add up to 22.02)', Object.values(r.people).every((x) => x === 'Cook | $15.00 | 7.34 | $110.17') && r.head.startsWith('22.03 hrs | $330.51') && / · 22\.03 hrs/.test(r.tile), [r.head, r.tile]); }

console.log('\nG. a real fortnight with long shifts and clock-outs the mini filed');
{ const r = await both(LONG), o = await both(plain(LONG));
  ok('⛔ exact: Eve 5.02, $50.17 and Fay 6.83, $68.33 (the older figures say $50.20 and $68.30)', / \| 5\.02 \| \$50\.17$/.test(r.people.Eve) && / \| 6\.83 \| \$68\.33$/.test(r.people.Fay) && / \| \$50\.20$/.test(o.people.Eve) && / \| \$68\.30$/.test(o.people.Fay), [r.people.Eve, r.people.Fay, o.people.Eve, o.people.Fay]);
  const flags = (t) => (t.match(/16h\+ ✓|16h\+|auto|clock-out[s]?|over 16 h|approved/g) || []).join();
  ok('the marks for long shifts and filed clock-outs are all still there', flags(r.L.text) === flags(o.L.text) && flags(r.L.text).length > 40 && flags(r.N.text) === flags(o.N.text), flags(r.L.text)); }

console.log('\nH. the Labor block of the Accountant report');
// its rows as drawn: category | regular h | overtime h | total h | regular $ | overtime $ | total $ | % of sales
const block = (html) => { const i = html.indexOf('>Labor Category<'), t = html.slice(i, html.indexOf('</table>', i)); return t.split('<tr').slice(1).map((r) => [...r.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]).join(' | ')); };
const acct = async (accountant) => { const r = await report('accountant', { accountant }); return { ...r, rows: block(r.html) }; };
const ACCT_EXACT = ['regular_ms', 'overtime_ms', 'total_ms', 'unrated_ms', 'regular_exact_cents', 'overtime_exact_cents', 'total_exact_cents', 'exact_pct_of_sales'];
const plainBook = (o) => JSON.parse(JSON.stringify(o, (k, v) => ACCT_EXACT.includes(k) ? undefined : v));
const cents = (x) => Math.round(+x.replace(/,/g, '') * 100), B = await acct(BOOK), BO = await acct(plainBook(BOOK));
ok('⛔ every category and the total by the exact time and cents', same(B.rows, ['Kitchen | 8.18 | 5.17 | 13.35 | 122.72 | 116.31 | 239.03 | 2.39%', 'Restaurant | 127.20 | 4.00 | 131.20 | 1,891.00 | 90.00 | 1,981.00 | 19.81%', 'Total | 135.38 | 9.17 | 144.55 | 2,013.72 | 206.31 | 2,220.03 | 22.20%']), B.rows);
ok('⛔ the categories add up to the total, to the cent, in all three money columns', [4, 5, 6].every((c) => { const v = B.rows.map((r) => cents(r.split(' | ')[c])); return v[0] + v[1] === v[2]; }), B.rows);
ok('⛔ an older mini: its own figures, and the amber line, here too', same(BO.rows, ['Kitchen | 8.19 | 5.15 | 13.34 | 122.85 | 115.88 | 238.73 | 2.39%', 'Restaurant | 127.17 | 3.98 | 131.15 | 1,890.53 | 89.55 | 1,980.08 | 19.80%', 'Total | 135.36 | 9.13 | 144.49 | 2,013.38 | 205.43 | 2,218.81 | 22.19%']) && /class="acct-warn">⚠ The mini is on an older version: hours and pay here/.test(BO.html) && !OLD.test(B.text), BO.rows);
{ const spots = [[(x) => x.labor, 'unrated_ms']]; for (const get of [(x) => x.labor.total, ...BOOK.labor.categories.map((_, i) => (x) => x.labor.categories[i])]) for (const k of ACCT_EXACT) if (k !== 'unrated_ms') spots.push([get, k]);
  const off = []; for (const [get, k] of spots) { const m = clone(BOOK); if (!(k in get(m))) { off.push('not there: ' + k); continue; } delete get(m)[k]; if ((await acct(m)).html !== BO.html) off.push(k); }
  ok(`⛔ any one exact field missing (each of ${spots.length}): the older figures, never a mix`, spots.length === 22 && off.length === 0, [spots.length, off]); }
ok('⛔ nothing else on the report moves: it is the older mini\'s sheet but for the Labor block', (() => { const cut = (h) => { const i = h.indexOf('<div class="acct-bt">Labor</div>'), j = h.indexOf('<div class="acct-sh">Tax Totals</div>'); return i > 0 && j > i ? h.slice(0, i) + h.slice(j) : null; }; return cut(B.html) !== null && cut(B.html) === cut(BO.html) && B.html !== BO.html; })());
ok('…and the Download has the same figures', B.csv.includes('\r\nTotal,135.38,9.17,144.55,"2,013.72",206.31,"2,220.03",22.20%\r\n') && OLD.test(BO.csv), B.csv.slice(B.csv.indexOf('Labor Category'), B.csv.indexOf('Labor Category') + 400));
{ const m = clone(BOOK); Object.assign(m.labor, { unrated_hours: 7.34, unrated_ms: 26460000, unrated_jobs: 1, pay_complete: false }); const r = await acct(m);   // 7 h 21 m
  ok('hours with no pay rate are the exact ones too: 7.35, and the dollars a floor', /7\.35 hrs on 1 job\(s\) with no pay rate are in the hours, not the dollars\. Some pay rates are unknown: the dollars are a floor\./.test(r.text) && !OLD.test(r.text)); }
{ const m = clone(BOOK); for (const x of [m.labor.total, ...m.labor.categories]) x.pct_of_sales = x.exact_pct_of_sales = null; const r = await acct(m);   // nothing sold: no share of sales
  ok('no sales in the range: no percentage, and not an older mini for that', r.rows[2] === 'Total | 135.38 | 9.17 | 144.55 | 2,013.72 | 206.31 | 2,220.03 | ' && !OLD.test(r.text), r.rows); }

{ const rows = async (ms) => { const m = clone(BOOK), [k, r] = m.labor.categories, put = (x, a, b) => Object.assign(x, { regular_ms: a, overtime_ms: b, total_ms: a + b });
    put(k, 26440000, 26440000); put(r, ms, 0); put(m.labor.total, 26440000 + ms, 26440000); return (await acct(m)).rows.map((q) => q.split(' | ').slice(1, 4).join(' | ')); };
  const x = await rows(29070000), y = await rows(26440000);
  ok('⛔ each figure is rounded once, from its own milliseconds: 7.34 + 7.34 over 14.69, and 8 h 4 m 30 s is 8.08', same(x, ['7.34 | 7.34 | 14.69', '8.08 | 0.00 | 8.08', '15.42 | 7.34 | 22.76']), x);
  ok('⛔ …the total too, never the lines added up: 14.69 + 7.34 over 22.03', same(y, ['7.34 | 7.34 | 14.69', '7.34 | 0.00 | 7.34', '14.69 | 7.34 | 22.03']), y); }
{ const m = clone(BOOK); m.labor = {}; const n = clone(BOOK); delete n.labor;
  ok('no labor in the answer: an empty block, and nothing about an older mini', !OLD.test((await acct(m)).text) && !OLD.test((await acct(n)).text)); }

console.log('\nI. the three screens, for the same nights');
{ const sums = async (labor, accountant) => { const s = { ...SALES, net_sales_cents: accountant.sales.net_sales_cents }, x = await both(labor, s), t = (await acct(accountant)).rows.at(-1).split(' | ');
    return { report: /\$([\d.]+)/.exec(x.head)[1], tile: /^\$([\d.]+)/.exec(x.tile)[1], accountant: t[6].replace(/,/g, ''), hours: [/^([\d.]+) hrs/.exec(x.head)[1], /· ([\d.]+) hrs/.exec(x.tile)[1], t[3]].join(), pct: [/([\d.]+)% of net/.exec(x.head)[1], t[7]].join() }; };
  const six = await sums(SIX.labor, SIX.accountant), old = await sums(plain(SIX.labor), plainBook(SIX.accountant)), all = await sums(MINI, BOOK);
  ok('⛔ six shifts of 7 h 20 m at $15: $690.00 and 44.00 h on all three', same(six, { report: '690.00', tile: '690.00', accountant: '690.00', hours: '44.00,44.00,44.00', pct: '27.6,27.60%' }), six);
  ok('⛔ …an older mini: $689.55 and 43.98 h on all three, as today', same(old, { report: '689.55', tile: '689.55', accountant: '689.55', hours: '43.98,43.98,43.98', pct: '27.6,27.58%' }), old);
  ok('⛔ the whole fortnight: $2,220.03 and 144.55 h on all three', same(all, { report: '2220.03', tile: '2220.03', accountant: '2220.03', hours: '144.55,144.55,144.55', pct: '22.2,22.20%' }), all); }

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
