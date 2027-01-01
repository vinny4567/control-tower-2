// 📊 NET SALES — THE NIGHTLY VIEW (POS → Reports → Net sales). Vinny 12/22 night, through Jarvis: "Net sales back to the
// nightly view, plus sales by order type and a running labor total" (the year / month-by-month view goes on the
// Accountant report). From earlier that day — "i want everything broken down… catering sales, to go sales… private
// parties, the amount of them and how much each one made" — the By order type table stays, its Private parties row with
// the count. The one-row-per-party list is OFF (Jarvis's review of cc4e2e2; Vinny: "the rest it looks like i can get from
// my accountant report"); its code stays for the Accountant report job and is tested by drawing it directly.
// Mini: GET /api/reports/sales (the register's own summary), /api/reports/sales-detail?from&to (angelis-pos f621a39: the
// order types and the parties; up to 366 nights since fd7273b) and /api/reports/labor (a shift still open is counted up
// to now, so tonight's figure runs). tools/fixture-sales-detail.json = the accountant fixture (the mini's real v2 shape,
// made-up numbers) with f621a39's four new sections and its drop list applied. Made-up names only.
// tools/fixture-sales-detail-real.json = ONE REAL answer from the live mini code (POS-UI 12/22), its two invented party names
// renamed "Test …" — section 5 holds the screen to the mini's own null reasons and shape.
//
//     node tools/check-net-sales.mjs
//
// RUN, not read: the real loader, renderer, report header and Download against a fake mini. Also proves the accountant
// report's output is byte for byte what it was before (origin/main's page, read from git).
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const FIX = JSON.parse(readFileSync(new URL('./fixture-sales-detail.json', import.meta.url), 'utf8'));
const ACCT = JSON.parse(readFileSync(new URL('./fixture-accountant.json', import.meta.url), 'utf8'));
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 700))); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const braceOf = (s, from) => { const i = s.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (!d) return s.slice(i, k + 1); } } return ''; };
const lineOf = (s, from) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, s.indexOf('\n', i)); };
// One page: the real helpers + the whole reports block + the report screen, against stand-ins for the browser.
function pageOf(s) {
  const a = s.indexOf('function posRangeDefault()'), b = s.indexOf('function posReportsHTML()', a);
  if (a < 0 || b < 0) throw new Error('missing the POS reports block');
  return [braceOf(s, 'function esc(s){'), lineOf(s, 'const posMoney='), braceOf(s, 'function posBtn(c){'), lineOf(s, "const posCardCss='"), braceOf(s, 'function posStat(label,value,sub,click,on){'),
    s.slice(a, b), braceOf(s, 'function posReportsHTML(){')].join('\n');
}
const PAGE = pageOf(src);
// THE CLOCK: the page's reports only reach back three months (from the 1st, three months back — check-three-months.mjs),
// so this check runs on a fixed day, Dec 22 2026, 3 PM: its November dates are inside that window for good.
const NOW = new Date(2026, 11, 22, 15, 0, 0).getTime();
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
function make(reply, range = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, winOpen = true, page = PAGE) {
  const asked = [], opened = [], files = [], alerts = [], printed = [];
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() { printed.push(1); } };
  const env = {
    posSrv: async (u) => { asked.push(u); return reply(u); },
    window: { open: (...x) => { opened.push(x); return winOpen ? win : null; } },
    alert: (m) => alerts.push(m), setTimeout: (f) => f(), Date: FakeDate,
    URL: { createObjectURL: (blob) => { files.push(blob); return 'blob:test'; }, revokeObjectURL: () => {} },
    Blob: class { constructor(parts, o) { this.text = parts.join(''); this.type = o && o.type; } },
    document: { createElement: () => ({ style: {}, click() { files[files.length - 1].name = this.download; }, remove() {} }), body: { appendChild() {} } },
  };
  const w = new Function(...Object.keys(env), 'R', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ This computer has no Back office key', posToggleConn=()=>{};
    ${page}
    const has=(f)=>{try{return eval(f)}catch(e){return null}};
    return {posS,POS_REPORTS,POS_REPORT_RENDER,open:posRepOpen,load:posLoadReports,head:posReportsHTML,pdf:has('posRepPDF'),csv:has('posRepCSV'),rows:has('posHtmlRows'),parties:has('posNetPartiesHTML'),acct:posAcctHTML,repAcct:posRepAccountant,acctPrint:posAcctPrint};`)(...Object.values(env), range);
  return { w, asked, opened, files, alerts, printed, win };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });
// the register's sales report as the mini sends it: gross AND net_sales_cents (angelis-pos reports.js) — labor % is of NET
const SALES = { gross_cents: 1250000, net_sales_cents: 1180000, tax_cents: 112500, tips_cents: 187500, checks: 528, guests: 300, avg_check_cents: 2367, avg_guest_cents: 4167,
  by_method: [{ method: 'card', amount_cents: 1100000, tip_cents: 180000 }, { method: 'cash', amount_cents: 262500, tip_cents: 7500 }],
  by_server: [{ server: 'Test Server A', checks: 300, gross_cents: 800000 }, { server: 'Test Server B', checks: 228, gross_cents: 450000 }] };
// the mini's /api/reports/labor (labor.laborBetween): totals{hours, regular, ot, pay, payComplete, people, openShifts}, people[]
const LABOR = { from: '2026-11-01', to: '2026-11-30', totals: { hours: 310.5, regular: 300, ot: 10.5, pay: 465000, payComplete: true, people: 2, openShifts: 0 },
  people: [{ emp_id: 1, name: 'Test Server A', hours: 160, regular: 155, ot: 5, pay_cents: 240000, open_shifts: 0, jobs: [] },
           { emp_id: 2, name: 'Test Cook B', hours: 150.5, regular: 145, ot: 5.5, pay_cents: 225000, open_shifts: 0, jobs: [] }] };
// tonight's business night, worked out the way the page does it (4 AM cutoff)
const bizToday = () => { const t = new FakeDate(); t.setHours(t.getHours() - 4); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const replyWith = (sd, sales = SALES, labor = LABOR) => (u) => u.startsWith('/api/reports/sales-detail') ? (typeof sd === 'function' ? sd(u) : J(sd))
  : u.startsWith('/api/reports/sales?') ? (typeof sales === 'function' ? sales(u) : J(sales))
  : u.startsWith('/api/reports/labor?') ? (typeof labor === 'function' ? labor(u) : J(labor))
  : J({ error: 'not found' }, 404);
const textOf = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
async function run(sd, opts = {}) {
  const P = make(replyWith(sd, opts.sales === undefined ? SALES : opts.sales, opts.labor === undefined ? LABOR : opts.labor), opts.range, opts.winOpen !== false, opts.page);
  P.w.open('sales'); await new Promise((r) => setTimeout(r, 10));
  const html = P.w.posS.rep ? P.w.POS_REPORT_RENDER.sales(P.w.posS.rep) : '';
  return { ...P, html, text: textOf(html) };
}
const m = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── 0. the fixture is the f621a39 shape ─────────────────────────────────────────────────────────────────────────────
{ const want = [...Object.keys(ACCT).filter((k) => k !== 'card_brands'), 'order_types_detail', 'order_types_detail_total', 'order_type_detail_rule', 'parties', 'micros_lines_dropped'].sort();
  ok('the fixture: the accountant answer’s keys, card_brands dropped, the four new sections and micros_lines_dropped added — nothing else', JSON.stringify(Object.keys(FIX).sort()) === JSON.stringify(want), Object.keys(FIX));
  ok('…report "sales-detail"; the five types in the mini’s order; Catering with register + website (unavailable); Online unavailable',
    FIX.report === 'sales-detail' && JSON.stringify(FIX.order_types_detail.map((t) => t.type)) === JSON.stringify(['Dine-in', 'To-go', 'Catering', 'Private parties', 'Online'])
      && FIX.order_types_detail[2].website?.available === false && FIX.order_types_detail[4].available === false && FIX.order_types_detail[2].net_sales_cents === null);
  const dropped = ['grand_total_cents', 'change_grand_total_cents', 'training_total_cents', 'credit_total_cents', 'cancel', 'transferred_in', 'transferred_out', 'item_discount_cents', 'mgr_voids',
    'cash_tips_declared_cents', 'indirect_tips_declared_cents', 'tips_due_cents', 'rounding_total_cents', 'micros_service_charge_cents'];
  ok('…the MICROS lines gone from sales, the four counts kept without their $', dropped.every((k) => !(k in FIX.sales)) && ['carried_over', 'checks_begun', 'checks_paid', 'outstanding'].every((k) => JSON.stringify(Object.keys(FIX.sales[k])) === '["count"]')); }

// ── 1. what it asks for ────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(FIX);
  ok('Net sales asks the mini for the register’s sales report, sales-detail and labor, with the picked dates — nothing else',
    JSON.stringify(r.asked.slice().sort()) === JSON.stringify(['/api/reports/labor?from=2026-11-01&to=2026-11-30', '/api/reports/sales-detail?from=2026-11-01&to=2026-11-30', '/api/reports/sales?from=2026-11-01&to=2026-11-30']), r.asked); }
// THE THREE-MONTH WINDOW (Vinny 12/22, the records plan): "the watch tower will be for current reports, last three months or
// so. Then anything older than that goes to a organized folder on the minis desktop". Net sales' own 366-night limit stays
// behind it for the day the window is ever widened: WIDE is this same page with the window at 36 months.
const WIDE = PAGE.split('const POS_REP_MONTHS_BACK=3;').join('const POS_REP_MONTHS_BACK=36;');
ok('(the page sets its window in one place — three months — so it can be widened here)', PAGE.split('const POS_REP_MONTHS_BACK=3;').length === 2 && WIDE !== PAGE);
{ const r = await run(FIX, { range: { from: '2025-12-30', to: '2026-12-31', days: null, label: '367' }, page: WIDE });
  ok('⛔ more than a year (367 nights): asks the mini NOTHING and says so plainly (not "can’t reach the server")', r.asked.length === 0 && /at most a year \(366 nights\)/.test(r.text) && !r.w.posS.repErr, { asked: r.asked, text: r.text.slice(0, 200) });
  ok('…and offers no Download of that message', !/posRepPDF|posRepCSV/.test(r.w.head()) && /Run again/.test(r.w.head()));
  const y = await run(FIX, { range: { from: '2026-01-01', to: '2026-12-31', days: null, label: '2026' }, page: WIDE });
  ok('…a whole year (Jan 1 – Dec 31, 365 nights) is asked for, once the window reaches back that far', y.asked.length === 3 && !/at most/.test(y.text), y.asked);
  const e = await run(FIX, { range: { from: '2025-12-31', to: '2026-12-31', days: null, label: '366' }, page: WIDE });
  ok('…366 nights exactly (Dec 31 – Dec 31, a leap year’s worth) is asked for', e.asked.length === 3, e.asked);
  const g = await run(FIX, { range: { from: '2026-11-01', to: '2026-11-01', days: 1, label: 'one' } });
  ok('…one night is', g.asked.length === 3, g.asked);
  const o = await run(FIX, { range: { from: '2026-01-01', to: '2026-12-31', days: null, label: '2026' } });
  ok('⭐ the real page: a whole year asks the mini NOTHING and says to open Angeli’s Records on the mini’s Desktop — the records plan (Vinny 12/22): "anything older than that goes to a organized folder on the minis desktop"',
    o.asked.length === 0 && !!o.w.posS.rep && o.w.posS.rep.tooOld === true && /Angeli's Records<\/b> on the mini's Desktop/.test(o.w.head()) && !o.w.posS.repErr, { asked: o.asked, rep: o.w.posS.rep }); }
{ const r = await run(() => J({ error: 'not found' }, 404));
  ok('a mini without sales-detail (404): the nightly view still shows, and By order type says it appears once the mini is updated — never an empty or broken screen',
    /Gross \$12500\.00/.test(r.text) && /By order type Appears here once the mini is updated\./.test(r.text) && !r.w.posS.repErr, r.text.slice(0, 300)); }
{ const r = await run(() => J({ error: 'at most 92 days at a time' }, 400), { range: { from: '2026-09-01', to: '2026-12-22', days: null, label: 'Sep 1 – Dec 22' } });   // 113 nights: the whole window
  ok('⛔ an older mini refusing the range for sales-detail (400): By order type says why, in its words, and the rest still shows — no error screen, no "update the mini" note',
    /By order type Unavailable — at most 92 days at a time/.test(r.text) && /Gross \$12500\.00/.test(r.text) && /How they paid/.test(r.text) && !r.w.posS.repErr && !/once the mini is updated/.test(r.text), r.text.slice(0, 300)); }
{ const r = await run(() => J({ ok: false, error: 'the mini is rebuilding its sales' }));
  ok('…a sales-detail answer that says it failed (ok:false): By order type gives its reason; the rest still shows', /By order type Unavailable — the mini is rebuilding its sales/.test(r.text) && /Gross \$12500\.00/.test(r.text) && !r.w.posS.repErr, r.text.slice(0, 300)); }
{ const r = await run(FIX, { sales: () => J({ error: 'key' }, 401) });
  ok('no key (401): the report says so, as every report does', /no Back office key/.test(r.w.posS.repErr), r.w.posS.repErr); }

// ── 2. the screen ──────────────────────────────────────────────────────────────────────────────────────────────────
const R = await run(FIX);
const T = R.text, D = FIX.order_types_detail, TT = FIX.order_types_detail_total;
// the "By order type" table, read row by row
const tableRows = (h, title) => { const i = h.indexOf('<div class="acct-bt">' + title); if (i < 0) return []; const t = h.slice(i, h.indexOf('</table>', i));
  return [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((x) => [...x[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => textOf(c[1]).trim())); };
const BT = tableRows(R.html, 'By order type');
ok('the nightly view: the register’s own summary — Gross (checks · guests), Tax, Tips, Average check (per guest), as before the broken-out version',
  /Gross \$12500\.00 528 checks · 300 guests/.test(T) && /Tax \$1125\.00/.test(T) && /Tips \$1875\.00/.test(T) && /Average check \$23\.67 \$41\.67 per guest/.test(T), T.slice(0, 300));
ok('…How they paid and By server, from the same report', /How they paid card \$11000\.00 \$1800\.00 tip cash \$2625\.00 \$75\.00 tip/.test(T) && /By server Test Server A 300 checks \$8000\.00 Test Server B 228 checks \$4500\.00/.test(T), T.slice(T.indexOf('How they paid'), T.indexOf('How they paid') + 200));
ok('⛔ the accountant’s layout is no longer on Net sales — no “Broken out”, no System Sales Detail, no MICROS sheet (it belongs to the Accountant report)',
  !/Broken out|System Sales Detail|Angeli's — Net sales|Tax Totals|Labor Category/.test(T), T.match(/Broken out|System Sales Detail|Angeli's — Net sales|Tax Totals|Labor Category/g));
ok('the order: the summary tiles, then By order type, then How they paid / By server',
  T.indexOf('Gross') > -1 && T.indexOf('Gross') < T.indexOf('By order type') && T.indexOf('By order type') < T.indexOf('How they paid') && T.indexOf('How they paid') < T.indexOf('By server'));
// labor — the Labor report's own figure; "so far" while tonight is in the range
const LAB = (r) => { const i = r.text.indexOf(' Labor'); return i < 0 ? '' : r.text.slice(i + 1, i + 160); };
ok('Labor: the mini’s labor total for the range, its share of NET sales and the hours (a past range: “Labor”, not “so far”)',
  /^Labor \$4650\.00 39\.4% of net sales · 310\.50 hrs/.test(LAB(R)) && !/Labor so far/.test(T), LAB(R));
ok('⭐ the labor % is of NET sales — 465000 ÷ 1180000 = 39.4%, not of gross (37.2%): the mini’s rule, the same as the accountant report and the register (board wt-labor-pct-net)',
  /39\.4% of net sales/.test(LAB(R)) && !/37\.2/.test(T), LAB(R));
{ const lr = textOf(R.w.POS_REPORT_RENDER.labor({ labor: clone(LABOR), sales: clone(SALES) })), pct = (lr.match(/([\d.]+)% of net sales/) || [])[1];
  ok('⭐ …the same % the Labor report shows for the same answer (one helper works out both — the two screens can’t disagree)', pct === '39.4' && /Labor \$4650\.00 39\.4% of net sales/.test(T), { labor: pct, net: LAB(R) }); }
{ const r = await run(FIX, { sales: (({ net_sales_cents, ...rest }) => rest)(clone(SALES)) });
  ok('⛔ a sales answer with no net_sales_cents (an older mini): the labor tile shows the labor and hours but no % — never the gross % in its place',
    /^Labor \$4650\.00 310\.50 hrs/.test(LAB(r)) && !/%/.test(LAB(r)), LAB(r)); }
{ const t = bizToday(), r = await run(FIX, { range: { from: t, to: t, days: 1, label: 'Tonight' }, labor: { ...clone(LABOR), totals: { ...LABOR.totals, openShifts: 3 } } });
  ok('⭐ tonight: “Labor so far” — it runs as the night goes on — and the shifts still open are said (counted up to now)', /Labor so far \$4650\.00 39\.4% of net sales · 310\.50 hrs · 3 shifts still open — counted up to now/.test(r.text), LAB(r)); }
{ const r = await run(FIX, { labor: { ...clone(LABOR), totals: { ...LABOR.totals, payComplete: false, openShifts: 1 } } });
  ok('a pay rate missing: the figure carries a * and says it is a floor; one open shift reads in the singular',
    /Labor \$4650\.00 ?\* 39\.4% of net sales · 310\.50 hrs · 1 shift still open — counted up to now · \* some pay rates aren’t on the register, so this is a floor/.test(r.text), LAB(r)); }
{ const r = await run(FIX, { labor: { from: '2026-11-01', to: '2026-11-30', totals: { hours: 0, regular: 0, ot: 0, pay: 0, payComplete: false, people: 0, openShifts: 0 }, people: [] } });
  ok('nobody punched in: $0.00 and says so — no “floor” * (the mini calls an empty night incomplete; that is not a missing rate)', /Labor \$0\.00 nobody punched in/.test(r.text) && !/Labor \$0\.00 ?\*/.test(r.text) && !/a floor/.test(r.text), LAB(r)); }
{ const r = await run(FIX, { labor: () => J({ error: 'not found' }, 404) });
  ok('⛔ no labor answer (404): “—”, unavailable and why — never $0.00; the rest of the night still shows', /Labor — unavailable — the mini sent no labor report/.test(r.text) && !/Labor \$0\.00/.test(r.text) && /Gross \$12500\.00/.test(r.text) && !r.w.posS.repErr, LAB(r)); }
{ const r = await run(FIX, { labor: () => J({ error: 'labor is managers only' }, 403) });
  ok('…refused (403): “—” with the mini’s own reason', /Labor — unavailable — labor is managers only/.test(r.text) && !r.w.posS.repErr, LAB(r)); }
{ const r = await run(FIX, { sales: { checks: 0, collected_cents: 0, by_method: [], by_server: [] } });
  ok('⭐ nothing closed yet (the night just started): says so, and labor still shows — it runs from the first punch', /Nothing closed in this range/.test(r.text) && /Labor \$4650\.00/.test(r.text) && !/By order type/.test(r.text), r.text.slice(0, 260)); }
{ const r = await run(FIX, { sales: { ...clone(SALES), deposits_taken_cents: 20000, gift_cards_sold_cents: 5000 } });
  ok('deposits taken and gift cards sold show as money in, not sales (as before)', /Deposits taken \$200\.00 held against a party bill — not a sale yet/.test(r.text) && /Gift cards sold \$50\.00 money in; it becomes a sale when it is spent/.test(r.text), r.text.slice(0, 400)); }
{ const f = clone(SALES); f.by_server[0].server = 'Test <b>Server</b>'; const r = await run(FIX, { sales: f });
  ok('a server name is escaped', !r.html.includes('<b>Server</b>') && r.html.includes('Test &lt;b&gt;Server&lt;/b&gt;')); }
ok('By order type: Dine-in, To-go, Catering (on the register · website orders), Private parties, Online (Otter), then the two totals — in that order',
  JSON.stringify(BT.map((x) => x[0])) === JSON.stringify(['Order Type', 'Dine-in', 'To-go', 'Catering', '· on the register', '· website orders', 'Private parties 3 parties', 'Online (Otter)', 'Total — what the register rang', 'Total — everything sold']), BT.map((x) => x[0]));
const fig = (o) => [m(o.net_sales_cents), m(o.tax_cents), m(o.tips_cents), m(o.service_charge_cents), String(o.checks), String(o.guests), String(o.tables)];
ok('Dine-in, To-go and Private parties: the mini’s seven figures each', JSON.stringify((BT[1]||[]).slice(1)) === JSON.stringify(fig(D[0])) && JSON.stringify((BT[2]||[]).slice(1)) === JSON.stringify(fig(D[1])) && JSON.stringify((BT[6]||[]).slice(1)) === JSON.stringify(fig(D[3])), [(BT[1]||[]), (BT[2]||[]), (BT[6]||[])]);
ok('Catering on the register: the register part’s figures', JSON.stringify((BT[4]||[]).slice(1)) === JSON.stringify(fig(D[2].register)), (BT[4]||[]));
ok('⛔ blank is not zero: Catering’s own line, its website orders and Online are “unavailable — the reason the mini gave”, never $0.00',
  (BT[3]||[])[1] === 'unavailable — the register part is under register; website catering orders are not on the mini yet (they come with the catering feed)'
  && (BT[5]||[])[1] === 'unavailable — website catering orders are not on the mini yet (they come with the catering feed)' && (BT[7]||[])[1] === 'unavailable — no source for online (Otter) orders has been chosen yet'
  && ![(BT[3]||[]), (BT[5]||[]), (BT[7]||[])].some((x) => x.some((c) => /\$|0\.00/.test(c))), [(BT[3]||[]), (BT[5]||[]), (BT[7]||[])]);
ok('Total — what the register rang: the mini’s register totals (net, tax, tips, service charge, checks)', JSON.stringify((BT[8]||[]).slice(1, 6)) === JSON.stringify([m(TT.register.net_sales_cents), m(TT.register.tax_cents), m(TT.register.tips_cents), m(TT.register.service_charge_cents), String(TT.register.checks)]), (BT[8]||[]));
ok('⛔ Total — everything sold is “—” with WHY (website catering and Otter aren’t on the mini yet), never the register total passed off as all of it',
  /^— ?not every part is on the mini yet: Catering \(website orders\), Online \(Otter\)$/.test((BT[9]||[])[1]) && (BT[9]||[])[1] !== (BT[8]||[])[1], (BT[9]||[]));
ok('the tips that aren’t on one of these sales are said, with what they are', T.includes('Tips not on one of these sales: ' + m(TT.tips_not_on_a_counted_check_cents)));
// ⛔ nothing is added up here
{ const f = clone(FIX); f.order_types_detail_total.register.net_sales_cents = 1; f.parties.count = 7; f.order_types_detail[0].net_sales_cents = 2;
  const r = await run(f), bt = tableRows(r.html, 'By order type');
  ok('⛔ NOTHING is added up in the browser: the register total is the mini’s ($0.01 here, not the types summed), the party count is the mini’s (7, with 3 rows) — on the order-type row and in the kept party list',
    bt[8]?.[1] === '0.01' && bt[1]?.[1] === '0.02' && /Private parties — 7/.test(textOf(r.w.parties(f))) && bt[6]?.[0] === 'Private parties 7 parties', [bt[8], bt[1], bt[6]]); }
// ⛔ the per-party list is OFF the night (Jarvis's review: "take the per-party rows OFF Net sales… The Private parties ROW in
// the order-type table (with its count) stays")
ok('⛔ the one-row-per-party list is off Net sales — no party table, no party rows, no party notes (“the rest… i can get from my accountant report”)',
  tableRows(R.html, 'Private parties').length === 0 && !/Private parties —|Test Party A|Test Shower B|No private parties in this range|Deposits paid online:/.test(T) && !T.includes(FIX.parties.rule),
  T.match(/Private parties —|Test Party A|Test Shower B|No private parties in this range|Deposits paid online:/g));
ok('…while By order type keeps its Private parties row: the mini’s count and its seven figures', (BT[6]||[])[0] === 'Private parties 3 parties' && JSON.stringify((BT[6]||[]).slice(1)) === JSON.stringify(fig(D[3])), (BT[6]||[]));
{ const f = clone(FIX); f.parties.rows = []; f.parties.count = 0; const r = await run(f);
  ok('…and a range with no parties draws no “No private parties” line on the night either', !/No private parties in this range/.test(r.text) && /By order type/.test(r.text), r.text.slice(0, 200)); }
// the per-party list stays in the code for the Accountant report job: its rules still hold when it is drawn
const PH = R.w.parties(clone(FIX)), PT = textOf(PH), PR = tableRows(PH, 'Private parties');
ok('(kept party list) one row per bill — night, party, net, tax, service charge, MADE, “…of it, a deposit”, tips',
  JSON.stringify((PR[0]||[])) === JSON.stringify(['Night', 'Party', 'Net Sales', 'Tax', 'Service Charge', 'Made', '…of it, a deposit', 'Tips']) && PR.length === 4, PR);
ok('(kept party list) the first party: Sat, Nov 7 · Test Party A · made $1,244.60, of which a $200.00 deposit, tips $120.00',
  JSON.stringify((PR[1]||[])) === JSON.stringify(['Sat, Nov 7', 'Test Party A', '980.00', '88.20', '176.40', '1,244.60', '200.00', '120.00']), (PR[1]||[]));
ok('⛔ (kept party list) the deposit is never added on top: made is the bill’s own total ($1,244.60), not $1,444.60', PT.includes('1,244.60') && !PT.includes('1,444.60'));
ok('(kept party list) a party with no name: “—” with the reason, never a blank or an invented name', /^— ?no deposit with a label was redeemed on this bill, and the bill has no label$/.test((PR[2]||[])[1]), (PR[2]||[]));
ok('(kept party list) a written-off party bill says so', /Test Shower B written off \(owner-closed, unpaid\)/.test((PR[3]||[])[1]), (PR[3]||[]));
ok('(kept party list) the party rule and why online deposits / bookings aren’t on it yet are said', PT.includes(FIX.parties.rule) && PT.includes('Deposits paid online: ' + FIX.parties.online_deposit));
{ const f = clone(FIX); f.parties.rows[0].name = 'Test <b>Party</b> & "Co"'; const h = R.w.parties(f);
  ok('(kept party list) a party name is escaped', !h.includes('<b>Party</b>') && h.includes('Test &lt;b&gt;Party&lt;/b&gt; &amp; &quot;Co&quot;')); }
{ const f = clone(FIX); f.parties.rows = []; f.parties.count = 0;
  ok('(kept party list) no private parties in the range says so', /No private parties in this range/.test(textOf(R.w.parties(f)))); }
// the broken-out accountant layout (on Net sales until tonight) stays in the code for the Accountant report’s year view:
// its rules still hold when it is drawn
const AH = R.w.acct(clone(FIX), { netSales: true }), AT = textOf(AH);
// the dropped lines
const droppedLabels = ['Item Discount', 'Credit Total', 'Change Grand Ttl', 'Rounding Total', 'Grand Total', 'Training Total', 'Mgr Voids', 'Cancel', '+ Cash Tips Decl', '+ Indirect Tips Decl', 'Tips Due', '+ Transferred IN', '− Transferred OUT', 'Card brands'];
const rowOf = (l) => new RegExp('<tr class="[^"]*"><td>' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</td>');
ok('(kept layout) (the row test finds a line that IS there: Net Sales, Carried Over)', rowOf('Net Sales').test(AH) && rowOf('Carried Over').test(AH));
ok('⛔ (kept layout) the MICROS lines Vinny dropped never appear as lines (not even as “not available”)', droppedLabels.every((l) => !rowOf(l).test(AH)), droppedLabels.filter((l) => rowOf(l).test(AH)));
ok('(kept layout) …the four counts kept show their count and no $ (and no “not available”)', ['Carried Over', '+ Checks Begun', '− Checks Paid', '= Outstanding'].every((l) => new RegExp(l.replace(/[+=−]/g, (x) => '\\' + x) + ' \\d+ ').test(AT)) && !/not available/.test(AT), AT.slice(AT.indexOf('Carried Over') - 5, AT.indexOf('Carried Over') + 120));
ok('(kept layout) block A reads down to Total Revenue: Net Sales, + Service Charge, + Charged Tips (shown apart), + Tax Collected',
  AT.includes('Net Sales ' + m(FIX.sales.net_sales_cents)) && AT.includes('+ Service Charge ' + m(FIX.sales.service_charge_cents)) && AT.includes('+ Charged Tips ' + m(FIX.sales.charged_tips_cents)) && AT.indexOf('+ Charged Tips') < AT.indexOf('+ Tax Collected'));
ok('(kept layout) what was left off is said, in the mini’s words', AT.includes('Left off this report (MICROS-only lines): ' + FIX.micros_lines_dropped));
ok('(kept layout) the rest of the accountant’s layout is all there: Order types (the accountant’s three), Tax Totals, Labor, Checks — with the new ties in Checks',
  /Order types — the accountant’s three \(Dining = Dine-in \+ Private parties\)/.test(AT) && AT.includes('Tax Totals') && AT.includes('Labor Category') && AT.includes('Dine-in + Private parties = Dining') && AT.includes('party rows = Private parties'));

// ── 3. ⛔ the accountant report is untouched ───────────────────────────────────────────────────────────────────────
{ const cwd = new URL('..', import.meta.url).pathname;
  // A clone with no origin/main at all (shallow, or no remote) can't make the comparison: it says so (an announced skip,
  // which check-all tallies) instead of failing. A clone that HAS origin/main and can't read the page still fails.
  let hasMain = true;
  try { execFileSync('git', ['rev-parse', '--verify', '--quiet', 'origin/main'], { cwd, stdio: 'ignore' }); } catch (e) { hasMain = false; }
  let old = '';
  if (hasMain) { try { old = execFileSync('git', ['show', 'origin/main:index.html'], { cwd, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { old = ''; } }
  if (!hasMain) console.log('  --  the accountant before/after needs origin/main, and this clone has none (shallow, or no remote): not compared here');
  else ok('(origin/main’s page read from git, for the before)', old.length > 100000);
  if (old && old !== src) {
    const OP = make(() => null, undefined, true, pageOf(old)), NP = make(() => null);
    const O = OP.w, N = NP.w;
    // These two answers are an older mini's (no exact time and pay), and the Labor block says so since 12/31: one sentence at
    // the end of its amber line (check-labor-exact.mjs). That sentence may come and go; nothing else may.
    const AMBER = ' The mini is on an older version: hours and pay here are rounded shift by shift, so they can be a little off.</div>', but = (h) => h.split(AMBER).join('</div>'), now = N.acct(clone(ACCT));
    ok('(the one sentence that is new: an older mini is said so, once, under Labor)', now.split(AMBER).length === 2 && now.indexOf(AMBER) > now.indexOf('Labor Category') && /class="acct-warn">⚠ [^<]*$/.test(now.slice(0, now.indexOf(AMBER))));
    const salesShaped = clone(FIX); delete salesShaped.micros_lines_dropped;   // the accountant view carries the new sections too (never named)
    ok('⛔ the accountant report renders byte for byte as before — its HTML and the whole report (stylesheet included)',
      but(N.acct(clone(ACCT))) === but(O.acct(clone(ACCT))) && but(N.repAcct({ accountant: clone(ACCT) })) === but(O.repAcct({ accountant: clone(ACCT) })));
    ok('⛔ …even given an answer carrying the new sections: no “Broken out”, no party list — identical to before', but(N.acct(clone(salesShaped))) === but(O.acct(clone(salesShaped))) && !/Broken out|Private parties —/.test(N.acct(clone(salesShaped))));
    O.posS.rep = { accountant: clone(ACCT) }; N.posS.rep = { accountant: clone(ACCT) }; O.acctPrint(); N.acctPrint();
    ok('⛔ …and its own Print / Save PDF copy is the same document as before (its print rules now shared, not changed)', NP.win.document.html.length > 1000 && but(NP.win.document.html) === but(OP.win.document.html));
  } else if (hasMain) ok('(origin/main has this change already — the before/after comparison is for the branch)', true); }

// ── 4. Download on this report ─────────────────────────────────────────────────────────────────────────────────────
{ const h = R.w.head();
  ok('the report’s header carries ⬇ PDF and ⬇ CSV once it has run', /onclick="posRepPDF\(\)"[^>]*>⬇ PDF</.test(h) && /onclick="posRepCSV\(\)"[^>]*>⬇ CSV</.test(h));
  R.w.posS.repBusy = true; const busy = R.w.head(); R.w.posS.repBusy = false;
  R.w.posS.repErr = 'x'; const err = R.w.head(); R.w.posS.repErr = '';
  const list = (() => { const s = R.w.posS.repShow; R.w.posS.repShow = null; const x = R.w.head(); R.w.posS.repShow = s; return x; })();
  ok('…but not while it runs, not on an error, not on the list of reports', ![busy, err, list].some((x) => /posRepPDF|posRepCSV/.test(x))); }
{ R.w.pdf();
  const doc = R.win.document.html;
  ok('PDF: the print window opens (first thing in the tap) and is printed', R.opened.length === 1 && R.printed.length === 1);
  const body = doc.slice(doc.indexOf('<body>'));
  ok('…headed: the restaurant and the report (its own title), its dates, and when it was made', /<title>Angeli's — Net sales — 2026-11-01 to 2026-11-30<\/title>/.test(doc)
    && /^<body><div class="rep-dl-head"><b>Angeli's — Net sales<\/b><div>November · 2026-11-01 to 2026-11-30 · made [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}/.test(body), body.slice(0, 400));
  ok('…the SAME report the screen shows (its own renderer), printed as a report — portrait, every colour to black — not as the accountant’s sheet', body.includes('<div class="rep-dl-body">' + R.html + '</div>') && /size:letter portrait/.test(doc) && !doc.includes('.acct-cols{grid-template-columns:repeat(3,1fr);gap:8px}'));
  ok('…buttons never print', /button,input,select\{display:none!important\}/.test(doc)); }
{ const r = await run(FIX, { winOpen: false }); r.w.pdf();
  ok('PDF with pop-ups blocked: says how to allow them, nothing else happens', r.alerts.length === 1 && /allow pop-ups/.test(r.alerts[0]) && r.printed.length === 0); }
{ R.w.csv();
  const f = R.files[R.files.length - 1] || {}, text = f.text || '';
  const lines = text.replace(/^\ufeff/, '').split('\r\n');
  ok('CSV: one file, named for the report and its dates, as text/csv (with the byte-order mark spreadsheets need)', f.name === 'angelis-net-sales-2026-11-01-to-2026-11-30.csv' && /^text\/csv/.test(f.type) && text.startsWith('\ufeff'), [f.name, f.type]);
  ok('…headed the same way: the report, its dates, when it was made', lines[0] === "Angeli's — Net sales" && lines[1] === 'November,2026-11-01,2026-11-30' && /^made,"[A-Z][a-z]{2} \d{1,2}, \d{4}, /.test(lines[2]), lines.slice(0, 3));
  ok('…the By order type table as rows, the mini’s figures in them', lines.includes('Order Type,Net Sales,Tax,Tips,Service Charge,Checks,Guests,Tables') && lines.includes(['Dine-in', ...fig(D[0])].map((c) => (/,/.test(c) ? '"' + c + '"' : c)).join(',')), lines.filter((l) => /^(Order Type|Dine-in)/.test(l)));
  ok('⛔ …“unavailable” and “—” arrive as they read, never as 0', lines.includes('Online (Otter),unavailable — no source for online (Otter) orders has been chosen yet') && lines.includes('Total — everything sold,"— not every part is on the mini yet: Catering (website orders), Online (Otter)"'), lines.filter((l) => /Otter/.test(l)));
  ok('⛔ …and no party rows (the per-party list is the Accountant report’s, not the night’s)', !lines.some((l) => /Test Party A|Test Shower B|^Night,Party,/.test(l)) && lines.some((l) => /^Private parties 3 parties,/.test(l)), lines.filter((l) => /Party A|Shower B|^Night,Party|^Private parties/.test(l)));
  const money = [...new Set((R.text.match(/\d{1,3}(?:,\d{3})*\.\d{2}/g) || []))];
  const missing = money.filter((x) => !text.includes(x));
  ok('⛔ every amount on the screen is in the CSV (' + money.length + ' of them)', money.length >= 25 && !missing.length, missing.slice(0, 10));
  ok('…no markup leaks into it', !/<\/?[a-z]+[ >]|&amp;|&lt;|&quot;/.test(text)); }
{ const f = clone(SALES); f.by_server[0].server = '=HYPERLINK("http://x","Test Server A")'; const r = await run(FIX, { sales: f }); r.w.csv(); const ls = (r.files.at(-1)?.text || '').split('\r\n');
  ok('⛔ a cell a spreadsheet would run as a formula (a server named “=HYPERLINK(…)”) is made text', ls.some((l) => l.startsWith(`"'=HYPERLINK(""http://x"",""Test Server A"")"`)), ls.filter((l) => /HYPERLINK/.test(l))); }
{ const f = clone(SALES); f.by_server[0].server = 'Test, "Server"\nA'; const r = await run(FIX, { sales: f }); r.w.csv(); const text = r.files.at(-1)?.text || '';
  ok('CSV quoting: a comma, a quote and a line break inside a cell stay in that cell (a server’s name)', text.includes('"Test, ""Server"" A"'), text.split('\r\n').filter((l) => /Test, /.test(l))); }

// ── 5. the mini's OWN answer ───────────────────────────────────────────────────────────────────────────────────────
// tools/fixture-sales-detail-real.json is one real GET /api/reports/sales-detail answer, made by the live mini code (POS-UI
// 12/22: a05e989 serving over HTTP, on sales-detail-check's made-up two nights, 11/17–11/18/2026; sha256 52a2ed73… as sent),
// byte for byte except its two invented party names, renamed "Test …" for this public repo. It carries the mini's REAL null
// reasons and the real arrangement of its nulls, so the screen is held to what the mini actually sends, not only to the
// fixture above (whose numbers the detailed pins use).
const REAL = JSON.parse(readFileSync(new URL('./fixture-sales-detail-real.json', import.meta.url), 'utf8'));
{ const J = JSON.stringify, RD = REAL.order_types_detail, RT = REAL.order_types_detail_total, N = REAL.nulls;
  const r = await run(clone(REAL), { range: { from: '2026-11-17', to: '2026-11-18', days: null, label: 'Nov 17–18' } }), bt = tableRows(r.html, 'By order type');
  ok('(real answer) the mini’s own: report "sales-detail", its five types, and the 25 null reasons it wrote', REAL.report === 'sales-detail' && J(RD.map((t) => t.type)) === J(['Dine-in', 'To-go', 'Catering', 'Private parties', 'Online']) && Object.keys(N).length === 25, Object.keys(N).length);
  ok('(real answer) the nightly view draws it: By order type, every row and both totals, no error', !r.w.posS.repErr
    && J(bt.map((x) => x[0])) === J(['Order Type', 'Dine-in', 'To-go', 'Catering', '· on the register', '· website orders', 'Private parties 4 parties', 'Online (Otter)', 'Total — what the register rang', 'Total — everything sold']), bt.map((x) => x[0]));
  ok('(real answer) Dine-in, To-go and Private parties carry the mini’s seven figures; Catering on the register, the register part’s',
    J((bt[1] || []).slice(1)) === J(fig(RD[0])) && J((bt[2] || []).slice(1)) === J(fig(RD[1])) && J((bt[6] || []).slice(1)) === J(fig(RD[3])) && J((bt[4] || []).slice(1)) === J(fig(RD[2].register)), [bt[1], bt[2], bt[4], bt[6]]);
  ok('⛔ (real answer) where the mini has no figure the screen gives the mini’s own reason, word for word — never $0.00',
    (bt[3] || [])[1] === 'unavailable — ' + N['order_types_detail.2.net_sales_cents'] && (bt[5] || [])[1] === 'unavailable — ' + RD[2].website.reason
    && (bt[7] || [])[1] === 'unavailable — ' + N['order_types_detail.4.net_sales_cents'] && String((bt[9] || [])[1]).replace(/^— ?/, '') === N['order_types_detail_total.all.net_sales_cents']
    && ![bt[3], bt[5], bt[7], bt[9]].some((x) => (x || []).some((c) => /\$|^0\.00$/.test(c))), [bt[3], bt[5], bt[7], bt[9]]);
  ok('(real answer) the register’s total is the mini’s, and the tips not on one of these sales are said',
    J((bt[8] || []).slice(1, 6)) === J([m(RT.register.net_sales_cents), m(RT.register.tax_cents), m(RT.register.tips_cents), m(RT.register.service_charge_cents), String(RT.register.checks)])
    && RT.tips_not_on_a_counted_check_cents > 0 && r.text.includes('Tips not on one of these sales: ' + m(RT.tips_not_on_a_counted_check_cents)), bt[8]);
  ok('(real answer) no “undefined” or “NaN” anywhere on the screen', !/undefined|NaN/.test(r.text), (r.text.match(/.{0,40}(undefined|NaN).{0,40}/) || [])[0]);
  r.w.csv(); const text = r.files.at(-1)?.text || '', money = [...new Set(r.text.match(/\d{1,3}(?:,\d{3})*\.\d{2}/g) || [])], miss = money.filter((x) => !text.includes(x));
  ok('(real answer) every amount on the screen is in the CSV (' + money.length + '), and “unavailable” arrives as the mini’s words', money.length >= 20 && !miss.length && text.includes('Online (Otter),unavailable — ' + N['order_types_detail.4.net_sales_cents']), { n: money.length, miss });
  // the per-party list (kept for the Accountant report) and the accountant's layout, on the same real answer
  const ph = r.w.parties(clone(REAL)), pr = tableRows(ph, 'Private parties'), pt = textOf(ph);
  ok('(real answer, kept party list) its four bills: a nameless one “—” with the mini’s reason; a nameless, written-off one says both',
    /Private parties — 4/.test(pt) && pr.length === 5 && String((pr[1] || [])[1]).replace(/^— ?/, '') === N['parties.rows.0.name']
    && String((pr[4] || [])[1]).includes(N['parties.rows.3.name']) && /written off \(owner-closed, unpaid\)$/.test((pr[4] || [])[1]), pr.map((x) => x[1]));
  ok('⛔ (real answer, kept party list) made is each bill’s own total, its deposit shown inside it, never added on — $383.25 with $100.00 of it a deposit; $43.10 paid wholly by deposit',
    (pr[2] || [])[1] === 'Test Party R' && (pr[2] || [])[5] === '383.25' && (pr[2] || [])[6] === '100.00' && (pr[3] || [])[1] === 'Test Shower S' && (pr[3] || [])[5] === '43.10' && (pr[3] || [])[6] === '43.10'
    && !pt.includes('483.25') && !pt.includes('86.20'), [pr[2], pr[3]]);
  ok('(real answer, kept party list) the mini’s rule and its two “not tied to a register bill yet” notes are said as sent',
    pt.includes(REAL.parties.rule) && pt.includes('Deposits paid online: ' + REAL.parties.online_deposit) && pt.includes('Bookings: ' + REAL.parties.booking_ref), pt.slice(-400));
  const at = textOf(r.w.acct(clone(REAL))), an = textOf(r.w.acct(clone(REAL), { netSales: true }));
  ok('(real answer) the accountant’s layout draws it too — no “undefined” or “NaN”, its Net Sales the mini’s', !/undefined|NaN/.test(at + an) && an.includes('Net Sales ' + m(REAL.sales.net_sales_cents)) && at.length > 500,
    (at + an).match(/.{0,40}(undefined|NaN).{0,40}/)?.[0]); }

console.log(bad ? `\n${bad} FAILED` : '\nall net-sales checks passed');
process.exit(bad ? 1 : 0);
