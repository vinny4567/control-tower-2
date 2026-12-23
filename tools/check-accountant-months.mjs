// 🧾 ACCOUNTANT: YEAR + MONTH BY MONTH (board wt-accountant-years; Jarvis: "Month/year now lives on the Accountant report …
// The mini side is LIVE: sales-years fd7273b, by=month up to 10 years"). Vinny's records rule: "i want to be able to go back
// years in records for everything if i need to".
//
// The fixtures are REAL answers from the mini's own code (angelis-pos live-labnext f81e0d6, which carries fd7273b):
// accountant.monthly() called exactly the way the sales-detail route's ?by=month branch calls it, over the made-up nights
// server/tools/sales-detail-check.mjs seeds (11/17–11/18/2026). No party names are in a by=month answer.
//   fixture-accountant-months.json           ?from=2026-10-20&to=2026-12-03&by=month (3 months, the first and last partial)
//   fixture-accountant-months-year.json      ?from=2026-01-01&to=2026-12-31&by=month (12 months)
//   fixture-accountant-months-refusals.json  the route's four 400s, word for word
//
// RUN, not read: the real loader, the screen and the PDF/CSV against a fake mini, on a fixed "today".
//     node tools/check-accountant-months.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const load = (f) => JSON.parse(readFileSync(new URL('./' + f, import.meta.url), 'utf8'));
const FIX = load('fixture-accountant-months.json'), YEAR = load('fixture-accountant-months-year.json'), REF = load('fixture-accountant-months-refusals.json');
const PLAIN = load('fixture-sales-detail-real.json'), SHEET = load('fixture-accountant.json');
let bad = 0;
const ok = (t, c, d) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || d === undefined ? '' : '  → ' + JSON.stringify(d).slice(0, 700))); };
const J = JSON.stringify, clone = (o) => JSON.parse(J(o));
const a = src.indexOf('function posRangeDefault()'), b = src.indexOf('function posReportsHTML()', a), e = src.indexOf('// ---- sample data', b);
if (a < 0 || b < 0 || e < 0) throw new Error('missing the POS reports block');
const block = src.slice(a, e);
const txt = (h) => String(h).replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// A fixed "today": new Date() with no arguments is that moment; every other use of Date is the real one.
const fakeDate = ([y, mo, d, h = 15]) => { const T = new Date(y, mo - 1, d, h, 0, 0).getTime();
  return class extends Date { constructor(...x) { if (x.length) super(...x); else super(T); } static now() { return T; } }; };
const reply = (body, status = 200) => ({ ok: status < 300, status, body });
const mini = (months = FIX, sheet = SHEET) => (u) => u.startsWith('/api/reports/accountant?') ? reply(sheet)
  : u.startsWith('/api/reports/sales-detail?') && u.endsWith('&by=month') ? (typeof months === 'function' ? months(u) : reply(months)) : reply({ ok: false, error: 'not here' }, 404);

function make({ today = [2026, 12, 22], range = null, answer = mini() } = {}) {
  const asked = [], opened = [], files = [];
  const posSrv = async (u) => { asked.push(u); const r = answer(u); if (r instanceof Error) throw r; return r; };
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() {} };
  const w = new Function('posSrv', 'R', 'win', 'opened', 'files', 'Date', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ key';
    const posCardCss='', posBtn=(c)=>'bg:'+c;
    const window={open:(...x)=>{opened.push(x);return win}};const alert=()=>{};const setTimeout=(f)=>f();
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${block}
    posDownloadText=(name,text,type)=>files.push({name,text,type});
    return {posS,R:POS_REPORT_RENDER,open:posRepOpen,load:posLoadReports,view:posAcctView,pick:posRepPick,sheetFor:posAcctSheetFor,
      screen:posReportsHTML,dl:posRepDlHTML,pdf:posRepPDF,csv:posRepCSV,meta:posRepDlMeta,honored:posRangeHonored,
      year:posRangeYear,years:posAcctYears,rows:posHtmlRows,last:posRangeLastDays};`)(posSrv, range, win, opened, files, fakeDate(today));
  return { w, asked, opened, files, win, tick: () => new Promise((r) => setTimeout(r, 5)) };
}
// Open the accountant report and switch to month by month on a range.
async function months(range, answer = mini(), today) {
  const m = make({ range, answer, today }); m.w.open('accountant'); await m.tick(); m.asked.length = 0; m.w.view('months'); await m.tick(); return m;
}
const OCT = { from: '2026-10-20', to: '2026-12-03', days: null, label: '' };
const rowsOf = (m) => m.w.rows(m.w.dl());
const yearBtn = (h, y) => { const x = new RegExp(`<button onclick='posRepPick\\(([^']*)\\)' style="bg:(#[0-9a-f]+);[^"]*">${y}</button>`).exec(h); return x ? { range: JSON.parse(x[1]), color: x[2] } : null; };
const ON = '#f59e0b';

console.log('\nA. the fixtures are the mini\'s own answers');
ok('top level: exactly the by=month answer\'s keys', J(Object.keys(FIX)) === J(['ok', 'report', 'version', 'by', 'window', 'months', 'total', 'months_rule', 'total_rule', 'nulls']), Object.keys(FIX));
ok('by=month, 3 months (Oct partial, Nov whole, Dec partial), 45 nights', FIX.by === 'month' && J(FIX.months.map((x) => [x.month, x.whole])) === J([['2026-10', false], ['2026-11', true], ['2026-12', false]]) && FIX.window.nights === 45);
const MK = ['month', 'from', 'to', 'whole', 'sales', 'order_types_detail', 'order_types_detail_total', 'parties', 'checks_in_window', 'ties_ok'];
ok('every month carries the same keys, and five order types in the mini\'s order', FIX.months.concat(YEAR.months).every((x) => J(Object.keys(x)) === J(MK) && J(x.order_types_detail.map((t) => t.type)) === J(['Dine-in', 'To-go', 'Catering', 'Private parties', 'Online'])));
ok('the total carries the month keys less month/whole', J(Object.keys(FIX.total)) === J(['from', 'to', 'sales', 'order_types_detail', 'order_types_detail_total', 'parties', 'checks_in_window', 'ties_ok']));
const nullsIn = (o, p) => o === null ? [p] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => nullsIn(v, p ? p + '.' + k : k)) : [];
const listed = FIX.months.flatMap((x, i) => nullsIn(x, 'months.' + i)).concat(nullsIn(FIX.total, 'total'));
ok('every null in the months and the total is listed in nulls with its reason (' + listed.length + ')', listed.length >= 40 && listed.every((p) => typeof FIX.nulls[p] === 'string' && FIX.nulls[p]), listed.filter((p) => !FIX.nulls[p]));
ok('the year answer: Jan–Dec 2026, every month whole', YEAR.months.length === 12 && YEAR.months.every((x, i) => x.month === '2026-' + String(i + 1).padStart(2, '0') && x.whole === true));
ok('the four refusals, word for word', J(Object.values(REF).map((r) => [r.status, r.body.error])) === J([[400, 'month by month runs at most 3653 nights (ten years) at a time'], [400, 'from must be on or before to'], [400, 'by can only be month'], [400, 'from and to must both be real YYYY-MM-DD dates']]));
ok('no party name anywhere (public repo: names are runtime only)', !/Rossi|Bianchi|Verdi|Moretti/.test(J([FIX, YEAR, REF])));

console.log('\nB. opening, switching, asking');
{ const m = make({ range: null }); m.w.open('accountant'); await m.tick();
  ok('opened on Tonight it is the SHEET for last month, as before', m.asked.length === 1 && m.asked[0] === '/api/reports/accountant?from=2026-11-01&to=2026-11-30' && m.w.posS.acctView === 'sheet' && /System Sales Detail/.test(txt(m.w.dl())), m.asked);
  m.asked.length = 0; m.w.view('months'); await m.tick();
  ok('⛔ "Month by month" on a single month opens its whole year: one ask, sales-detail with &by=month', J(m.asked) === J(['/api/reports/sales-detail?from=2026-01-01&to=2026-12-22&by=month']) && m.w.posS.repRange.label === '2026', m.asked);
  ok('…and it draws the months, not the sheet', m.w.posS.rep.acctMonths === FIX && /Accountant report, month by month/.test(txt(m.w.dl())) && !/System Sales Detail/.test(txt(m.w.dl())));
  m.asked.length = 0; m.w.view('months'); await m.tick();
  ok('the same view again asks nothing', m.asked.length === 0);
  m.w.view('sheet'); await m.tick();
  ok('back to the sheet: the same dates (a year fits in 400 nights)', J(m.asked) === J(['/api/reports/accountant?from=2026-01-01&to=2026-12-22']) && m.w.posS.rep.accountant === SHEET, m.asked);
  m.asked.length = 0; m.w.view('months'); await m.tick(); m.w.open('accountant'); await m.tick();
  ok('opening the report again starts on the sheet', m.w.posS.acctView === 'sheet' && m.asked[m.asked.length - 1].startsWith('/api/reports/accountant?'), m.asked); }
{ const m = await months(OCT);
  ok('a range across months is kept as it is', J(m.asked) === J(['/api/reports/sales-detail?from=2026-10-20&to=2026-12-03&by=month']), m.asked); }
{ const m = make({ range: null }); m.w.posS.repRange = m.w.last(30); m.w.open('accountant'); await m.tick(); m.asked.length = 0; m.w.view('months'); await m.tick();
  ok('a range with the days shim (30 days, across two months) still ends in exactly one &by=month', m.asked.length === 1 && m.asked[0] === '/api/reports/sales-detail?from=2026-11-23&to=2026-12-22&days=30&by=month', m.asked); }

console.log('\nC. the month table (the real answer, Oct 20 – Dec 3)');
const C = await months(OCT), CH = C.w.dl(), CT = txt(CH), CR = rowsOf(C);
ok('headed as the accountant report, month by month, with the period, the nights and the day rule', /Angeli's — Accountant report, month by month/.test(CT) && CT.includes('Period from 2026-10-20 to 2026-12-03 · 45 nights') && CT.includes(FIX.window.day_rule));
const HEAD = ['Month', 'Net sales', 'Dine-in', 'To-go', 'Catering', 'Catering · register', 'Private parties', 'Online (Otter)', 'Everything sold', 'Tax', 'Service charge', 'Charged tips', 'Total revenue', 'Checks', 'Ties'];
ok('the columns: month, net sales, each order type (Catering\'s register part beside it), everything sold, tax, service charge, tips, revenue, checks, ties', CR.some((r) => J(r) === J(HEAD)), CR.find((r) => r[0] === 'Month'));
const row = (l) => CR.find((r) => r[0] === l);
ok('⛔ November: the mini\'s figures, Catering / Online / Everything sold "—" with a note number, never 0.00',
  J(row('Nov 2026')) === J(['Nov 2026', '620.00', '60.00', '10.00', '— 1', '160.00', '390.00', '— 2', '— 3', '41.48', '60.00', '39.00', '760.48', '11', '✓']), row('Nov 2026'));
ok('a month only partly in the range says which nights: "Oct 2026 (Oct 20–31)", "Dec 2026 (Dec 1–3)"', !!row('Oct 2026 (Oct 20–31)') && !!row('Dec 2026 (Dec 1–3)'), CR.map((r) => r[0]));
ok('a quiet month is real zeros (0.00, 0 checks), and its nulls are still "—"', J(row('Oct 2026 (Oct 20–31)')) === J(['Oct 2026 (Oct 20–31)', '0.00', '0.00', '0.00', '— 1', '0.00', '0.00', '— 2', '— 3', '0.00', '0.00', '0.00', '0.00', '0', '✓']), row('Oct 2026 (Oct 20–31)'));
ok('the rows run in the mini\'s order, then Total', J(CR.filter((r) => /^(Oct|Nov|Dec) 2026|^Total$/.test(r[0])).map((r) => r[0])) === J(['Oct 2026 (Oct 20–31)', 'Nov 2026', 'Dec 2026 (Dec 1–3)', 'Total']));
ok('⛔ Total = the mini\'s total, figure for figure', J(row('Total')) === J(['Total', '620.00', '60.00', '10.00', '— 1', '160.00', '390.00', '— 2', '— 3', '41.48', '60.00', '39.00', '760.48', '11', '✓']), row('Total'));
const NOTES = ['1 Catering: ' + FIX.nulls['months.0.order_types_detail.2.net_sales_cents'], '2 Online (Otter): ' + FIX.nulls['months.0.order_types_detail.4.net_sales_cents'],
  '3 Everything sold: ' + FIX.nulls['months.0.order_types_detail_total.all.net_sales_cents']];
ok('⛔ each reason is ONE numbered note in the mini\'s words, however many cells share it (3 notes for 12 dashes)', NOTES.every((n) => CR.filter((r) => r.length === 1 && r[0] === n).length === 1) && CR.filter((r) => /^\d+ /.test(r[0]) && r.length === 1).length === 3
  && (CH.match(/class="acct-null"/g) || []).length === 12, CR.filter((r) => r.length === 1).map((r) => r[0]));
ok('the mini\'s two rules are said under the table', CT.includes(FIX.total_rule) && CT.includes(FIX.months_rule));
ok('one "Sheet ›" per month, none on the Total row', (CH.match(/>Sheet ›</g) || []).length === 3 && !/class="t"[^]*?Sheet ›/.test(CH));
const CT0 = CT.split(FIX.total_rule).join('').split(FIX.months_rule).join('');   // the mini's own rules say "null" in words
ok('nothing reads undefined, NaN or null', !/undefined|NaN|\bnull\b/.test(CT0), (CT0.match(/.{30}(undefined|NaN|\bnull\b).{30}/) || [])[0]);
ok('no ✗ warning when every month ties', !/don’t tie/.test(CT) && !/class="acct-(x|mx)"/.test(CH) && !CT.includes('✗'));
ok('no "wrong range" warning: the window came back as asked', C.w.honored() === true && !/days back from tonight/.test(C.w.screen()));

console.log('\nD. nothing is added here; a null is never a zero');
{ const F = clone(FIX); F.total.sales.net_sales_cents = 12345; F.total.order_types_detail[0].net_sales_cents = 99;
  const m = await months(OCT, mini(F)), t = rowsOf(m).find((r) => r[0] === 'Total');
  ok('⛔ a total that is NOT the sum of the months is shown as the mini sent it (123.45, 0.99) — never re-added', t && t[1] === '123.45' && t[2] === '0.99', t); }
{ const F = clone(FIX); F.months[1].order_types_detail[0].net_sales_cents = null; F.nulls['months.1.order_types_detail.0.net_sales_cents'] = 'test reason for dine-in';
  const m = await months(OCT, mini(F)), R = rowsOf(m), n = R.find((r) => r[0] === 'Nov 2026');
  ok('⛔ a null in a month is "—" with its own note, the mini\'s reason, never 0.00', n && n[2] === '— 4' && R.some((r) => r.length === 1 && r[0] === '4 Dine-in: test reason for dine-in') && !n.includes('0.00'), n); }
{ const F = clone(FIX); F.months[1].order_types_detail.splice(1, 1);
  const m = await months(OCT, mini(F)), R = rowsOf(m), n = R.find((r) => r[0] === 'Nov 2026');
  ok('a type missing from a month\'s answer is "—", noted, never 0.00 and never a shifted column', n && /^— \d$/.test(n[3]) && n[2] === '60.00' && n[5] === '160.00'
    && R.some((r) => r.length === 1 && /^\d To-go: not in the mini’s answer for this month$/.test(r[0])), n); }
{ const F = clone(FIX); F.months[0].ties_ok = false; F.total.ties_ok = false;
  const m = await months(OCT, mini(F)), R = rowsOf(m), h = m.w.dl();
  ok('a month that doesn\'t tie is ✗, the total too, and the warning says where to look', (R.find((r) => r[0] === 'Oct 2026 (Oct 20–31)') || [])[14] === '✗' && (R.find((r) => r[0] === 'Total') || [])[14] === '✗' && /Some checks in a month don’t tie/.test(txt(h))); }

console.log('\nE. refusals, old minis, failures');
for (const [k, r] of Object.entries(REF)) {
  const m = await months(OCT, mini(() => reply(r.body, r.status))), s = m.w.screen();
  ok(`400 (${k}): the mini's words on screen, no "can't reach", no PDF/CSV, the view switch still there`, txt(s).includes(r.body.error) && !/Can't reach/.test(s) && !/⬇ (PDF|CSV)/.test(s) && /posAcctView\('sheet'\)/.test(s), txt(s).slice(-300));
}
{ const m = await months(OCT, mini(() => reply({ ok: false }, 404))), s = m.w.screen();
  ok('404: "This mini does not serve month by month yet", no PDF/CSV', /This mini does not serve month by month yet/.test(txt(s)) && !/⬇ (PDF|CSV)/.test(s)); }
{ const m = await months(OCT, mini(PLAIN)), s = m.w.screen();
  ok('an older mini that answers ONE report for the range (no by=month) says so — never drawn as a month', /does not do month by month yet/.test(txt(s)) && !/⬇ (PDF|CSV)/.test(s) && !/Nov 2026/.test(txt(s))); }
{ const F = clone(FIX); delete F.by; const m = await months(OCT, mini(F)), s = m.w.screen();
  ok('⛔ by:"month" is what makes it month by month: the same answer without it is NOT drawn as months', /does not do month by month yet/.test(txt(s)) && !/Nov 2026/.test(txt(s)) && !/⬇ (PDF|CSV)/.test(s)); }
{ const m = await months(OCT, mini(() => reply({ ok: false }, 401)));
  ok('401: the sign-in note, as every report does', m.w.posS.repErr === 'key' && m.w.posS.rep === null); }
{ const m = await months(OCT, mini(() => reply({ error: 'boom' }, 500)));
  ok('500: a failure shown as one, with the mini\'s words', m.w.posS.repErr === 'boom' && /Can't reach/.test(m.w.screen()) && /posAcctView\('sheet'\)/.test(m.w.screen())); }
{ const m = await months(OCT, mini(() => new Error('connection refused')));
  ok('the mini unreachable: a failure, nothing drawn', m.w.posS.repErr === 'connection refused' && m.w.posS.rep === null); }
{ const m = make({ range: OCT }); m.w.open('accountant'); await m.tick(); m.w.posS.acctView = 'months'; m.w.posS.repBusy = true;
  ok('while it runs there is no view switch to press (no second run racing the first)', !/acct-bar/.test(m.w.screen())); }

console.log('\nF. how long each view runs');
{ const m = make({ range: { from: '2025-01-01', to: '2026-02-04', days: null, label: '' } }); m.w.open('accountant'); await m.tick();
  ok('the sheet: 400 nights is asked for', m.asked.length === 1 && m.asked[0] === '/api/reports/accountant?from=2025-01-01&to=2026-02-04', m.asked); }
{ const m = make({ range: { from: '2025-01-01', to: '2026-02-05', days: null, label: '' } }); m.w.open('accountant'); await m.tick(); const s = m.w.screen();
  ok('⛔ the sheet: 401 nights is NOT asked for — it says the limit and points to Month by month; no PDF/CSV', m.asked.length === 0 && m.w.posS.rep.acctTooLong === true
    && /at most 400 nights/.test(txt(s)) && /use Month by month — up to ten years/.test(txt(s)) && !/⬇ (PDF|CSV)/.test(s), m.asked); }
{ const m = make({ range: { from: '2017-01-01', to: '2026-12-22', days: null, label: '' } }); m.w.open('accountant'); await m.tick(); m.asked.length = 0; m.w.view('months'); await m.tick();
  ok('month by month: ten years is asked for (the mini sets its own limit, and says it)', J(m.asked) === J(['/api/reports/sales-detail?from=2017-01-01&to=2026-12-22&by=month']), m.asked); }

console.log('\nG. the Year buttons');
{ const m = make({ range: OCT }); m.w.open('accountant'); await m.tick(); const s = m.w.screen(), y = yearBtn(s, 2026);
  ok('today 12/22/2026: one Year button, 2026 = Jan 1 to TONIGHT (never a night that hasn\'t happened)', J(m.w.years()) === J([2026]) && y && J(y.range) === J({ from: '2026-01-01', to: '2026-12-22', days: null, label: '2026' }), y);
  ok('…not lit while another range is on', y && y.color !== ON);
  if (y) { m.w.pick(y.range); await m.tick(); }
  ok('pressing it runs that year, and it lights', !!y && m.asked[m.asked.length - 1] === '/api/reports/accountant?from=2026-01-01&to=2026-12-22' && (yearBtn(m.w.screen(), 2026) || {}).color === ON, m.asked); }
{ const m = make({ today: [2028, 3, 5], range: OCT });
  ok('in 2028: 2028, 2027, 2026 — newest first; a past year is the whole year', J(m.w.years()) === J([2028, 2027, 2026]) && J(m.w.year(2027)) === J({ from: '2027-01-01', to: '2027-12-31', days: null, label: '2027' }) && m.w.year(2028).to === '2028-03-05'); }
{ const m = make({ today: [2027, 1, 1, 2], range: OCT });
  ok('2am on New Year\'s Day is still the old year\'s last business night', J(m.w.years()) === J([2026]) && m.w.year(2026).to === '2026-12-31'); }
{ const m = make({ today: [2040, 6, 1], range: OCT });
  ok('at most ten years of buttons', J(m.w.years()) === J([2040, 2039, 2038, 2037, 2036, 2035, 2034, 2033, 2032, 2031])); }
{ const m = make({ today: [2025, 12, 31], range: OCT }); m.w.open('accountant'); await m.tick(); const s = m.w.screen();
  ok('a clock before the register\'s first year: no Year buttons and no empty "Year" label — and nothing breaks', J(m.w.years()) === J([]) && !/>Year</.test(s) && /posAcctView\('months'\)/.test(s)); }
{ const m = await months(OCT); m.w.pick(m.w.year(2026)); await m.tick();
  ok('a Year in month by month runs that year month by month', m.asked[m.asked.length - 1] === '/api/reports/sales-detail?from=2026-01-01&to=2026-12-22&by=month', m.asked); }
{ const m = await months(OCT), s = m.w.screen();
  ok('the switch shows which view is on', /onclick="posAcctView\('months'\)"[^>]*style="bg:#f59e0b/.test(s) && /onclick="posAcctView\('sheet'\)"[^>]*style="bg:#3f3f46/.test(s)); }

console.log('\nH. the screen\'s controls stay on the screen; PDF and CSV are the table');
{ const m = await months(OCT), s = m.w.screen(), d = m.w.dl();
  ok('⛔ the view switch and the Year buttons are on the screen, never in what is downloaded', /acct-bar/.test(s) && /posAcctView/.test(s) && !/acct-bar|posAcctView|posRepPick/.test(d));
  ok('on screen: ⬇ PDF and ⬇ CSV for the month table', /⬇ PDF/.test(s) && /⬇ CSV/.test(s));
  m.w.pdf(); const p = m.win.document.html;
  ok('PDF: landscape, named "Accountant (month by month)", the table with its Total, buttons hidden, printed black on white', m.opened.length === 1 && /size:letter landscape/.test(p)
    && p.includes('<title>Angeli&#39;s — Accountant (month by month) — 2026-10-20 to 2026-12-03</title>'.replace('&#39;', "'")) && /<td>Total<\/td>/.test(p) && /button,input,select\{display:none!important\}/.test(p) && /@media print\{\.acct-months table/.test(p), p.slice(0, 300));
  m.w.csv(); const f = m.files[0], L = f ? f.text.replace(/^\ufeff/, '').split('\r\n') : [];
  ok('CSV: its own file name, never the sheet\'s', f && f.name === 'angelis-accountant-month-by-month-2026-10-20-to-2026-12-03.csv', f && f.name);
  ok('CSV: headed "Angeli\'s — Accountant (month by month)", then the columns, the months and the Total as rows', L[0] === "Angeli's — Accountant (month by month)" && L.includes(HEAD.join(','))
    && L.includes('Nov 2026,620.00,60.00,10.00,— 1,160.00,390.00,— 2,— 3,41.48,60.00,39.00,760.48,11,✓') && L.includes('Total,620.00,60.00,10.00,— 1,160.00,390.00,— 2,— 3,41.48,60.00,39.00,760.48,11,✓'), L.slice(0, 12));
  ok('CSV: no button, no Year, no view switch in it', !L.some((l) => /Sheet ›|Month by month|The sheet|^Year/.test(l))); }
{ const m = make({ range: OCT }); m.w.open('accountant'); await m.tick();
  ok('the sheet keeps its name and file name ("Accountant (monthly)")', m.w.meta().name === 'Accountant (monthly)'); }

console.log('\nI. the window it ran');
{ const F = clone(FIX); F.window.from = '2026-10-21';
  const m = await months(OCT, mini(F));
  ok('a month-by-month answer for other dates than asked raises the "wrong range" warning', m.w.honored() === false && /days back from tonight/.test(m.w.screen())); }

console.log('\nJ. "Sheet ›": a month\'s own sheet');
{ const m = await months(OCT); m.asked.length = 0; m.w.sheetFor('2026-11-01', '2026-11-30'); await m.tick();
  ok('it opens the sheet for exactly that month, labelled with it', m.w.posS.acctView === 'sheet' && J(m.asked) === J(['/api/reports/accountant?from=2026-11-01&to=2026-11-30']) && m.w.posS.repRange.label === 'November 2026', m.asked);
  const h = (await months(OCT)).w.dl();
  ok('a partial month\'s button opens only its nights', h.includes(`posAcctSheetFor('2026-10-20','2026-10-31')`) && h.includes(`posAcctSheetFor('2026-12-01','2026-12-03')`)); }

console.log('\nK. a whole year');
{ const m = await months({ from: '2026-01-01', to: '2026-12-31', days: null, label: '2026' }, mini(YEAR)), R = rowsOf(m);
  const names = R.filter((r) => /^[A-Z][a-z]{2} 2026$/.test(r[0])).map((r) => r[0]);
  ok('twelve rows, Jan to Dec, whole months (no partial note), then the mini\'s Total', J(names) === J(['Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026', 'Dec 2026'])
    && (R.find((r) => r[0] === 'Total') || [])[1] === (YEAR.total.sales.net_sales_cents / 100).toFixed(2), names); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
