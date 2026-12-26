// 💸 OWED BACK TO GUESTS (POS → Reports). Jarvis's contract 12/25 (mini records rounds 5–9) and his fixtures 12/26:
// GET /api/reports/closeouts?limit=N → {closeouts:[Z…]}, newest night first. A Z's closed_owed_back is every closed check
// still owing a guest money back at that night's 3 AM close (an array), or {error} when that night's read failed.
//
//     node tools/check-owed-back.mjs
//
// RUN, not read: the page's own loader, renderer and report page against a fake mini, on a fake clock in Central time,
// with Jarvis's five fixtures (tools/fixture-closeouts-*.json: the real 12/24 and 12/25 Zs with every id, table, name and
// amount replaced; A's three entries are made up, because the real 12/25 list was empty). It fails if:
//   · the route is asked through the dated loader (?from=…), more than once, or with anything but ?limit=14
//   · a close dated after today's Central date leads, or isn't flagged as a wrong clock
//   · a close saved before 9:15 PM 12/25 (no owed_back_from) is shown as what is owed now
//   · an entry that couldn't be read shows as $0, or lands in the total
//   · "may be incomplete" shows anywhere but on the shown close carrying owed_back_partial
//   · an error night hides the last good list, or that list doesn't say which close it is
// Made-up data only.
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Chicago';   // the restaurant's own zone, so a saved time reads as it does there
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const FX = (n) => JSON.parse(readFileSync(new URL('./fixture-closeouts-' + n + '.json', import.meta.url), 'utf8'));
const A = FX('A-new-shape'), B = FX('B-error-night'), C1 = FX('C1-pre-915-no-list'), C2 = FX('C2-pre-915-round5-list'), D = FX('D-partial');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 700))); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const braceOf = (s, from) => { const i = s.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (!d) return s.slice(i, k + 1); } } return ''; };
const lineOf = (s, from) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, s.indexOf('\n', i)); };
const a0 = src.indexOf('function posRangeDefault()'), b0 = src.indexOf('function posReportsHTML()', a0);
const PAGE = [lineOf(src, 'function ordersReadHeaders(){'), braceOf(src, 'function esc(s){'), lineOf(src, 'const posMoney='), braceOf(src, 'function posBtn(c){'), lineOf(src, "const posCardCss='"), braceOf(src, 'function posStat(label,value,sub,click,on){'),
  src.slice(a0, b0), braceOf(src, 'function posReportsHTML(){')].join('\n');
ok('(the page’s report block found, with the Owed back report in it)', a0 > 0 && b0 > a0 && PAGE.includes('function posRepOwedBack(r){') && PAGE.includes('function posOwedModel(body,today){'));

// a clock stopped at a Central time (y, month 1–12, day, hour, minute)
const clockAt = (y, mo, d, h = 4, mi = 30) => { const NOW = new Date(y, mo - 1, d, h, mi, 0).getTime();
  return class extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const DEC26 = clockAt(2026, 12, 26), DEC27 = clockAt(2026, 12, 27), DEC25_11PM = clockAt(2026, 12, 25, 23, 0);
const J = (body, status = 200) => ({ ok: status < 300, status, body: clone(body) });
const VOIDS = { count: 0, total_cents: 0, voids: [] };
const tick = () => new Promise((r) => setTimeout(r, 5));
// a time as the page writes it (the device's own way of writing a date), its narrow spaces made plain
const T = (ms) => new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/[\u202f\u00a0]/g, ' ');
const textOf = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<button[\s\S]*?<\/button>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
// the list read back as a person reads it: a row per check with an amount (its seven cells), and the unreadable ones' lines
const rowsOf = (html) => [...html.matchAll(/<div style="display:flex;gap:10px;align-items:baseline;padding:5px 0;[^"]*">([\s\S]*?)<\/div>/g)].map((m) => [...m[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((s) => textOf(s[1])));
const unreadOf = (html) => [...html.matchAll(/<div style="padding:5px 0;[^"]*">([^<]*)<\/div>/g)].map((m) => textOf(m[1]));
function splitCsv(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i];
  if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
  else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }

function make({ answer = (u) => (u.startsWith('/api/reports/closeouts?') ? J(A) : J(VOIDS)), clock = DEC26, range = { from: '2026-12-01', to: '2026-12-26', days: null, label: '' } } = {}) {
  const asked = [], fetched = [], opened = [], files = [], printed = [];
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() { printed.push(1); } };
  const env = {
    posSrv: async (u) => { asked.push(u); const r = answer(u); if (r instanceof Error) throw r; return r; },
    fetch: async (u) => { fetched.push(String(u)); throw new Error('nothing is fetched for this report'); },
    localStorage: { getItem: () => null, setItem() {} }, Date: clock,
    window: { open: (...x) => { opened.push(x); return win; } }, alert: () => {}, setTimeout: (f) => f(),
    URL: { createObjectURL: (b) => { files.push(b); return 'blob:test'; }, revokeObjectURL() {} },
    Blob: class { constructor(p, o) { this.text = p.join(''); this.type = o && o.type; } },
    document: { createElement: () => ({ style: {}, click() { files[files.length - 1].name = this.download; }, remove() {} }), body: { appendChild() {} } },
  };
  const w = new Function(...Object.keys(env), 'R', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ this device has no back-office key', posToggleConn=()=>{};
    ${PAGE}
    return {posS,POS_REPORTS,POS_REPORT_NEEDS,POS_REPORT_PATHS,POS_REPORT_RENDER,open:posRepOpen,load:posLoadReports,head:posReportsHTML,
      pdf:posRepPDF,csv:posRepCSV,today:posCentralToday};`)(...Object.values(env), range);
  return { w, asked, fetched, opened, files, printed, win };
}
// open the report and read it back: its body, and the whole page around it (a throw is drawn as the throw)
async function show(opts) { const P = make(opts); P.w.open('owedback'); await tick();
  let html = ''; try { html = P.w.posS.rep ? P.w.POS_REPORT_RENDER.owedback(P.w.posS.rep) : ''; } catch (e) { html = '<b>the report threw: ' + e.message + '</b>'; }
  let page = ''; try { page = P.w.head(); } catch (e) { page = 'THREW: ' + e.message; }
  return { ...P, html, text: textOf(html), page, ptext: textOf(page), top: textOf(page.replace(html, ' ')) }; }

// ── 0. the fixtures ────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\n0. Jarvis’s fixtures, as he sent them (one cut down to part of the real shape would pass through the wrong branch)');
const KEYS_A = ['service_day', 'closed_at', 'closed_by', 'auto', 'preview', 'snapshot', 'open_at_close', 'late_closeouts', 'review', 'closed_owed_back', 'owed_back_from', 'forced', 'settled_count',
  'discarded_count', 'outstanding_auths', 'outstanding_refunds', 'outstanding_keyed', 'catering_pickup', 'auto_clockouts', 'refusals', 'refund_recheck', 'gift_tie'];
const diff = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).sort();
const a = A.closeouts[0], c1 = C1.closeouts[0];
ok('A: one close, with the real 12/25 Z’s 22 keys in order (closed_owed_back and owed_back_from: round 6 on)', A.closeouts.length === 1 && JSON.stringify(Object.keys(a)) === JSON.stringify(KEYS_A), Object.keys(a));
ok('A: two entries with amounts and one that couldn’t be read ({id, since, error}); every closed check read (owed_back_from 0); no partial mark',
  a.closed_owed_back.length === 3 && a.closed_owed_back.filter((e) => Number.isFinite(e.owed_back_cents)).length === 2 && JSON.stringify(Object.keys(a.closed_owed_back[2])) === '["id","since","error"]'
  && a.owed_back_from === 0 && !('owed_back_partial' in a), a.closed_owed_back);
ok('B: an error night (12/26: {error}, owed_back_from null) on top of A’s close, nothing else changed', B.closeouts.length === 2 && JSON.stringify(B.closeouts[1]) === JSON.stringify(a)
  && JSON.stringify(diff(B.closeouts[0], a)) === '["closed_at","closed_owed_back","owed_back_from","service_day"]' && B.closeouts[0].service_day === '2026-12-26'
  && B.closeouts[0].owed_back_from === null && typeof B.closeouts[0].closed_owed_back.error === 'string', diff(B.closeouts[0], a));
ok('C1: the real 12/24 Z: no closed_owed_back, no owed_back_from, no gift_tie, and nothing else missing', C1.closeouts.length === 1 && c1.service_day === '2026-12-24'
  && JSON.stringify(KEYS_A.filter((k) => !(k in c1))) === '["closed_owed_back","owed_back_from","gift_tie"]' && Object.keys(c1).every((k) => KEYS_A.includes(k)), Object.keys(c1));
ok('C2: C1 with round 5’s list (entries with no since), and still no owed_back_from', C2.closeouts.length === 1 && JSON.stringify(diff(C2.closeouts[0], c1)) === '["closed_at","closed_by","closed_owed_back"]'
  && !('owed_back_from' in C2.closeouts[0]) && C2.closeouts[0].closed_owed_back.length === 1 && !('since' in C2.closeouts[0].closed_owed_back[0]), diff(C2.closeouts[0], c1));
ok('D: A with owed_back_partial, a window start for owed_back_from (not 0), and only A’s first entry', D.closeouts.length === 1
  && JSON.stringify(diff(D.closeouts[0], a)) === '["closed_owed_back","owed_back_from","owed_back_partial"]' && D.closeouts[0].owed_back_from > 0
  && D.closeouts[0].closed_owed_back.length === 1 && D.closeouts[0].closed_owed_back[0].id === 9101 && typeof D.closeouts[0].owed_back_partial === 'string', diff(D.closeouts[0], a));

// ── 1. on the list, asked on its own ───────────────────────────────────────────────────────────────────────────────
console.log('\n1. on the list, and asked on its own: one question, no dates');
{ const P = make();
  ok('it is on the report list as "Owed back to guests", a report that takes no dates', P.w.POS_REPORTS.some((x) => x.k === 'owedback' && x.name === 'Owed back to guests' && x.noRange === true));
  ok('⛔ it isn’t a dated report: no path in POS_REPORT_PATHS (posRepQuery would add ?from=… to it) and nothing in POS_REPORT_NEEDS',
    !Object.values(P.w.POS_REPORT_PATHS).some((p) => /closeouts/.test(p)) && !('owedback' in P.w.POS_REPORT_NEEDS), P.w.POS_REPORT_PATHS); }
{ const r = await show();
  ok('running it asks the mini once: /api/reports/closeouts?limit=14 (no from, no to, no days)', JSON.stringify(r.asked) === '["/api/reports/closeouts?limit=14"]', r.asked);
  ok('…and asks nothing of anywhere else', r.fetched.length === 0, r.fetched);
  ok('the page has no date boxes and no date presets (they would claim a window it never ran)', !/type="date"|posRepPick\(/.test(r.page), r.page.match(/type="date"|posRepPick\([^)]*\)/g));
  ok('…and names the close it shows, "As of the Dec 25, 2026 close", with ⬇ PDF, ⬇ CSV and ↻ Run again', /Owed back to guests/.test(r.top) && /As of the Dec 25, 2026 close/.test(r.top)
    && /onclick="posRepPDF\(\)"/.test(r.page) && /onclick="posRepCSV\(\)"/.test(r.page) && /onclick="posLoadReports\(\)"/.test(r.page), r.top.slice(0, 200));
  await r.w.load();
  ok('↻ Run again asks again, the same way', JSON.stringify(r.asked) === '["/api/reports/closeouts?limit=14","/api/reports/closeouts?limit=14"]', r.asked); }
{ const r = await show({ range: { from: '2026-06-01', to: '2026-06-30', days: null, label: '' } });
  ok('⛔ with dates older than three months picked elsewhere: the same one question (it has no dates to refuse), and no three-month note',
    JSON.stringify(r.asked) === '["/api/reports/closeouts?limit=14"]' && !(r.w.posS.rep && r.w.posS.rep.tooOld) && !/Older than three months/.test(r.ptext) && /As of the Dec 25, 2026 close/.test(r.text), { asked: r.asked, text: r.ptext.slice(0, 160) }); }
{ const P = make(); const list = P.w.head(); P.w.open('voids'); await tick(); const voids = P.w.head();
  ok('the other reports keep their dates: the report list and Voids still have the date boxes and presets', /type="date"/.test(list) && /posRepPick\(/.test(list) && /type="date"/.test(voids) && /posRepPick\(/.test(voids)); }

// ── 2. answers that aren't a list ──────────────────────────────────────────────────────────────────────────────────
console.log('\n2. answers that are not a list');
{ const r = await show({ answer: () => J({ error: 'unauthorized' }, 401) });
  ok('401: the page’s own note about the back-office key, no report drawn, and no file offered', /no back-office key/.test(r.w.posS.repErr) && !r.w.posS.rep && !/posRepPDF|posRepCSV/.test(r.page), r.w.posS.repErr); }
{ const r = await show({ answer: () => J({ error: 'the records store is busy' }, 500) });
  ok('500: its reason, on the "can’t reach" card', r.w.posS.repErr === 'the records store is busy' && /Can't reach the POS server/.test(r.ptext), r.w.posS.repErr); }
{ const r = await show({ answer: () => new Error('connection refused') });
  ok('no answer at all: the "can’t reach" card, with the reason', r.w.posS.repErr === 'connection refused' && /didn't answer/.test(r.ptext), r.w.posS.repErr); }
{ const r = await show({ answer: () => J({ error: 'not found' }, 404) });
  ok('404 (a mini that hasn’t learned the route): says so, never an empty list', /This mini does not serve the closed checks that still owe a guest money back yet/.test(r.text) && !/No closed check owes/.test(r.text), r.text); }
{ const r = await show({ answer: () => J({}) });
  ok('an answer with no list of closes: says so, with no amount', /answered without its list of saved closes/.test(r.text) && !/\$/.test(r.text), r.text); }
{ const r = await show({ answer: () => J({ closeouts: [] }) });
  ok('no saved closes yet: says so', /The mini has no saved closes yet\./.test(r.text) && !/\$|Read from/.test(r.text), r.text); }
{ let release; const slow = new Promise((res) => { release = res; });
  const P = make({ answer: (u) => (u.startsWith('/api/reports/closeouts?') ? slow : J(VOIDS)) });
  P.w.open('owedback'); await tick(); P.w.open('voids'); await tick(); release(J(A)); await tick();
  ok('⛔ a slow answer that lands after another report was opened is dropped: the screen keeps the newer report', P.w.posS.repShow === 'voids' && !!P.w.posS.rep && !('owedback' in P.w.posS.rep) && !P.w.posS.repBusy, P.w.posS.rep); }

// ── 3. Jarvis's fixtures ───────────────────────────────────────────────────────────────────────────────────────────
console.log('\n3. Jarvis’s fixtures (on Dec 26 at 4:30 AM unless said)');
{ const r = await show();
  ok('A: "As of the Dec 25, 2026 close · saved ' + T(1798275600061) + '" (the 3 AM close that saved it)', r.text.includes('As of the Dec 25, 2026 close · saved ' + T(1798275600061)), r.text.slice(0, 200));
  ok('A: the total is the two entries with amounts, $12.50 + $8.15 = $20.65, and it says the third was left out', r.text.includes("$20.65 owed back on 2 checks · 1 couldn't be read, not in the total."), r.text);
  const rows = rowsOf(r.html);
  ok('A: a row per check with an amount: check · table · closed · paid · owes back · listed since · why (the mini’s own sentence, or nothing)',
    JSON.stringify(rows) === JSON.stringify([['9101', 'T21', T(1798249320000), '$56.00', '$12.50', 'Dec 25, 2026', 'owes back $12.50: card refund not gone back yet'], ['9102', 'T22', T(1798077900000), '$40.00', '$8.15', 'Dec 23, 2026', '']]), rows);
  ok('⛔ A: the check that couldn’t be read is a line of its own, "Chk 9103: couldn’t be read (listed since Dec 24, 2026)", with no amount', unreadOf(r.html).join('|') === "Chk 9103: couldn't be read (listed since Dec 24, 2026)", unreadOf(r.html));
  ok('⛔ A: $0.00 appears nowhere', !/\$0\.00/.test(r.html));
  ok('A: no "may be incomplete" (no owed_back_partial), no wrong-clock flag, no error', !/May be incomplete|wrong clock|couldn't read the closed checks/i.test(r.text), r.text); }
for (const [label, extra] of [['owed_back_cents null', { owed_back_cents: null }], ['owed_back_cents "1250" (a string)', { owed_back_cents: '1250' }], ['owed_back_cents ""', { owed_back_cents: '' }], ['a paid_cents and no owed_back_cents', { paid_cents: 999 }]]) {
  const x = clone(A); Object.assign(x.closeouts[0].closed_owed_back[2], extra);
  const r = await show({ answer: () => J(x) });
  ok(`⛔ an entry with ${label} is still "couldn't be read": out of the total ($20.65 on 2 checks), and never $0`, r.text.includes("$20.65 owed back on 2 checks · 1 couldn't be read") && !/\$0\.00|\$9\.99|\$32\.65/.test(r.text) && unreadOf(r.html).length === 1, r.text); }
{ const r = await show({ answer: () => J(B), clock: DEC27 }); r.w.csv();
  const iErr = r.text.indexOf("The Dec 26, 2026 close couldn't read the closed checks: (error words). Below is the last good list."), iList = r.text.indexOf('As of the Dec 25, 2026 close');
  ok('B on Dec 27: the error night first, in its own words, then the last good list, which names its own close', iErr >= 0 && iList > iErr, r.text.slice(0, 300));
  ok('…the last good list is A’s, whole ($20.65 on 2 checks · 1 couldn’t be read)', r.text.includes("$20.65 owed back on 2 checks · 1 couldn't be read, not in the total") && rowsOf(r.html).length === 2 && unreadOf(r.html).length === 1, r.text);
  ok('…the page header and the file name say the Dec 25 close, not the error night', /As of the Dec 25, 2026 close/.test(r.top) && r.files.at(-1)?.name === 'angelis-owed-back-to-guests-2026-12-25.csv', [r.top.slice(0, 120), r.files.at(-1)?.name]);
  ok('…and no wrong-clock flag: Dec 26 isn’t after Dec 27', !/wrong clock/.test(r.text)); }
{ const r = await show({ answer: () => J(B), clock: DEC25_11PM });
  const iList = r.text.indexOf('As of the Dec 25, 2026 close'), iFlag = r.text.indexOf("A saved close dated Dec 26, 2026, a day that hasn't happened (wrong clock), saved " + T(1798362000061) + ". It isn't used here.");
  ok('⛔ B seen at 11 PM on Dec 25: the close dated Dec 26 is from a wrong clock: flagged, apart, below the list, and never the one that leads', iList >= 0 && iFlag > iList, r.text);
  ok('⛔ …its error isn’t shown as the night’s answer, and A’s list shows with no warning above it', !/\(error words\)/.test(r.text) && !/couldn't read the closed checks/.test(r.text) && r.text.includes('$20.65 owed back on 2 checks'), r.text.slice(0, 300)); }
for (const [name, fx] of [['C1 (the real 12/24 Z, no list)', C1], ['C2 (round 5’s list: that night’s checks only, no owed_back_from)', C2]]) {
  const r = await show({ answer: () => J(fx) });
  ok(`${name}: says the Dec 24 close was saved before the mini kept a full list, and that there is no full list`, r.text.includes('The Dec 24, 2026 close was saved before the mini kept a full list of these.')
    && r.text.includes('The saved close the mini sent has no full list of the checks that owe a guest money back.'), r.text);
  ok(`⛔ ${name}: nothing shown as owed now: no amount, no check number, no "owed back on", no "As of" anywhere on the page`, !/\$|9102|owed back on|As of the/.test(r.text) && !/As of the/.test(r.top), r.text); }
{ const r = await show({ answer: () => J(D) });
  ok('D: "⚠ May be incomplete: a full read of closed checks was due, but a later night already has a Z", over its list ($12.50 on 1 check)',
    r.text.includes('⚠ May be incomplete: a full read of closed checks was due, but a later night already has a Z') && r.text.includes('$12.50 owed back on 1 check.') && rowsOf(r.html).length === 1, r.text); }
{ const seen = [];
  for (const [n, fx, clock] of [['A', A, DEC26], ['B on Dec 27', B, DEC27], ['B on Dec 25', B, DEC25_11PM], ['C1', C1, DEC26], ['C2', C2, DEC26]]) { const r = await show({ answer: () => J(fx), clock }); if (/may be incomplete/i.test(r.page)) seen.push(n); }
  ok('⛔ "may be incomplete" shows on D only: on none of A, B (either clock), C1 or C2', seen.length === 0, seen); }

// ── 4. the rules, on made-up variations of A ───────────────────────────────────────────────────────────────────────
console.log('\n4. the rules, on made-up variations of A');
const Z = (o) => Object.assign(clone(a), o);
const at = (mo, d, h, mi = 0) => new Date(2026, mo - 1, d, h, mi).getTime();
{ const x = { closeouts: [Z({ service_day: '2026-12-23', closed_at: at(12, 24, 3), closed_owed_back: [] }), clone(a), Z({ service_day: '2026-12-24', closed_at: at(12, 25, 3), closed_owed_back: [] })] };
  const r = await show({ answer: () => J(x) });
  ok('out of order from the mini: the newest close still leads (by its own date, not its place in the list)', /As of the Dec 25, 2026 close/.test(r.text) && r.text.includes('$20.65 owed back'), r.text.slice(0, 160)); }
{ const x = { closeouts: [Z({ service_day: '2026-12-26', closed_at: at(12, 26, 2), preview: true, closed_owed_back: [] }), clone(a)] };
  const r = await show({ answer: () => J(x), clock: DEC27 });
  ok('⛔ a preview (preview:true) never leads, even when newer: saved closes only', /As of the Dec 25, 2026 close/.test(r.text) && r.text.includes('$20.65 owed back') && !/Dec 26, 2026/.test(r.text), r.text.slice(0, 200)); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ closed_owed_back: [] })] }) });
  ok('an empty list (the real 12/25 night): "No closed check owes a guest money back.", as of that close, with no amount', /As of the Dec 25, 2026 close/.test(r.text) && r.text.includes('No closed check owes a guest money back.') && !/\$|couldn't be read/.test(r.text), r.text); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ closed_owed_back: [{ id: 9103, since: '2026-12-24', error: "this check couldn't be read" }, { id: 9104, since: '2026-12-25', error: "this check couldn't be read" }] })] }) });
  ok('⛔ only entries that couldn’t be read: no total at all ("Nothing to add up · 2 couldn’t be read, not in the total"), never $0.00', r.text.includes("Nothing to add up · 2 couldn't be read, not in the total.") && !/\$/.test(r.text) && unreadOf(r.html).length === 2, r.text); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ closed_owed_back: { error: "more than 20 closed checks couldn't be read" }, owed_back_from: null })] }) });
  ok('a failed read with no good list before it: the error in its own words, then no list and no amount', r.text.includes("The Dec 25, 2026 close couldn't read the closed checks: more than 20 closed checks couldn't be read.")
    && r.text.includes('The saved close the mini sent has no full list') && !/\$/.test(r.text), r.text); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ closed_owed_back: { nope: 1 }, owed_back_from: null })] }) });
  ok('an error with no words: "no reason given"', r.text.includes("couldn't read the closed checks: no reason given."), r.text); }
{ const x = { closeouts: [Z({ service_day: '2026-12-29', closed_at: at(12, 30, 3), owed_back_partial: 'a full read of closed checks was due, but a later night already has a Z',
    closed_owed_back: [{ id: 9150, table: 'T9', closed_at: at(12, 29, 20), paid_cents: 100, due_cents: -100, owed_back_cents: 100, why: null, since: '2026-12-29' }] }), clone(a)] };
  const r = await show({ answer: () => J(x) });
  ok('⛔ a wrong-clock close with a partial mark and a list of its own: flagged, and neither its mark nor its entries reach the page', /dated Dec 29, 2026, a day that hasn't happened \(wrong clock\)/.test(r.text)
    && !/May be incomplete|9150|\$1\.00/.test(r.text) && r.text.includes('$20.65 owed back'), r.text); }
{ const x = { closeouts: [Z({ service_day: '2026-12-26', closed_at: at(12, 27, 3), closed_owed_back: { error: 'x' }, owed_back_from: null, owed_back_partial: 'a full read of closed checks was due, but a later night already has a Z' }), clone(a)] };
  const r = await show({ answer: () => J(x), clock: DEC27 });
  ok('⛔ a partial mark on an error night isn’t carried to the last good list below it', /couldn't read the closed checks: x\./.test(r.text) && !/May be incomplete/.test(r.text) && r.text.includes('$20.65 owed back'), r.text); }
{ const x = { closeouts: [Z({ service_day: '2026-12-26', closed_at: at(12, 26, 22, 45), closed_owed_back: [] }), clone(a)] };
  const r = await show({ answer: () => J(x), clock: clockAt(2026, 12, 26, 23, 0) });
  ok('a close dated today (an early close at 10:45 PM) isn’t a wrong clock: it leads', r.text.includes('As of the Dec 26, 2026 close · saved ' + T(at(12, 26, 22, 45))) && !/wrong clock/.test(r.text), r.text.slice(0, 200)); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ service_day: '2026-12-28' })] }) });
  ok('every close from a wrong clock: "No saved close is dated today or earlier.", and the flag', r.text.includes('No saved close is dated today or earlier.') && /dated Dec 28, 2026, a day that hasn't happened \(wrong clock\)/.test(r.text) && !/\$/.test(r.text), r.text); }
{ const r = await show({ answer: () => J({ closeouts: [Z({ service_day: undefined }), clone(a)] }) });
  ok('a close with no readable date: left out, and said so', r.text.includes("1 saved close has no readable date and isn't used here.") && r.text.includes('$20.65 owed back'), r.text); }
{ const evil = '<img src=x onerror=alert(1)>';
  const x = { closeouts: [Z({ closed_owed_back: { error: evil }, owed_back_from: null }),
    Z({ service_day: '2026-12-24', closed_at: at(12, 25, 3), closed_owed_back: [{ id: evil, table: evil, closed_at: at(12, 24, 19), paid_cents: 100, due_cents: -100, owed_back_cents: 100, why: evil, since: '2026-12-24' }, { id: evil, since: evil, error: evil }] })] };
  const r = await show({ answer: () => J(x) });
  ok('⛔ the mini’s words are text, never markup: an error, a check id, a table or a why holding a tag shows escaped', !/<img/i.test(r.html) && (r.html.match(/&lt;img src=x onerror=alert\(1\)&gt;/g) || []).length >= 5, r.html.match(/<img[^>]*>/gi)); }
{ const r = await show();
  ok('it says how much it read: "Read from the mini’s 1 most recent saved close."', r.text.includes("Read from the mini's 1 most recent saved close."), r.text.slice(-120)); }

// ── 5. today ───────────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\n5. "today" is the Central date, read when the report runs');
{ const t = make().w.today;
  ok('11:59:59.999 PM Central on Dec 25 is still Dec 25, midnight is Dec 26, and A’s 3 AM close is Dec 26', t(1798264799999) === '2026-12-25' && t(1798264800000) === '2026-12-26' && t(1798275600061) === '2026-12-26', [t(1798264799999), t(1798264800000)]);
  process.env.TZ = 'Asia/Tokyo'; const tk = [t(1798264799999), t(1798264800000)]; process.env.TZ = 'America/Chicago';
  ok('…whatever zone the device itself is set to (the same answers on one set to Tokyo)', tk[0] === '2026-12-25' && tk[1] === '2026-12-26', tk); }
for (const [clock, want, why] of [[clockAt(2026, 12, 26, 0, 30), '2026-12-26', '12:30 AM Dec 26'], [clockAt(2026, 12, 25, 23, 59), '2026-12-25', '11:59 PM Dec 25'], [DEC26, '2026-12-26', '4:30 AM Dec 26']]) {
  const r = await show({ clock });
  ok(`the report reads today from the device clock when it runs: ${why} → ${want}`, r.w.posS.rep && r.w.posS.rep.today === want, r.w.posS.rep && r.w.posS.rep.today); }

// ── 6. the files ───────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\n6. the files are named for the close shown, not a range');
{ const r = await show(); r.w.pdf(); r.w.csv();
  const doc = r.win.document.html, f = r.files.at(-1) || {}, lines = (f.text || '').replace(/^\ufeff/, '').split('\r\n'), cells = lines.map(splitCsv);
  ok('PDF: "Angeli’s — Owed back to guests — 2026-12-25", headed with the close it shows', doc.includes("<title>Angeli's — Owed back to guests — 2026-12-25</title>") && textOf(doc).includes('As of the Dec 25, 2026 close · 2026-12-25 · made'), doc.slice(0, 200));
  ok('CSV: angelis-owed-back-to-guests-2026-12-25.csv, its second line the close (label, day, day)', f.name === 'angelis-owed-back-to-guests-2026-12-25.csv' && lines[1] === '"As of the Dec 25, 2026 close",2026-12-25,2026-12-25', [f.name, lines.slice(0, 3)]);
  ok('CSV: the column heads, a row per check with an amount, and the unreadable one as a line of its own', cells.some((c) => c.join('|') === 'CHECK|TABLE|CLOSED|PAID|OWES BACK|LISTED SINCE|WHY')
    && cells.some((c) => c.join('|') === ['9101', 'T21', T(1798249320000), '$56.00', '$12.50', 'Dec 25, 2026', 'owes back $12.50: card refund not gone back yet'].join('|'))
    && cells.some((c) => c.join('|') === "Chk 9103: couldn't be read (listed since Dec 24, 2026)"), lines); }
{ const r = await show({ answer: () => J(C1) }); r.w.csv(); const f = r.files.at(-1) || {}, lines = (f.text || '').replace(/^\ufeff/, '').split('\r\n');
  ok('with no full list: the file says so, named for the newest close (Dec 24)', f.name === 'angelis-owed-back-to-guests-2026-12-24.csv' && lines[1] === 'No full list yet,2026-12-24,2026-12-24', [f.name, lines[1]]); }

console.log(bad ? `\n${bad} FAILED` : '\nall owed-back checks passed');
process.exit(bad ? 1 : 0);
