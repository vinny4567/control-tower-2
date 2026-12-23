// 📊 NET SALES, BROKEN OUT (POS → Reports → Net sales). Vinny 12/22: "i want everything broken down in this report…
// catering sales, to go sales (we need to get otter onlines in here) private parties, the amount of them and how much
// each one made" · "same kind of sales report… we send to our accountant" · the MICROS-only lines: drop them ("yes").
// Mini (angelis-pos f621a39): GET /api/reports/sales-detail?from&to — accountant.build() with view 'sales-detail'.
// tools/fixture-sales-detail.json = the accountant fixture (the mini's real v2 shape, made-up numbers) with f621a39's
// four new sections and its drop list applied (built by the WT session's scratch build-fixture.cjs). Made-up names only.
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
function make(reply, range = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, winOpen = true, page = PAGE) {
  const asked = [], opened = [], files = [], alerts = [], printed = [];
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() { printed.push(1); } };
  const env = {
    posSrv: async (u) => { asked.push(u); return reply(u); },
    window: { open: (...x) => { opened.push(x); return winOpen ? win : null; } },
    alert: (m) => alerts.push(m), setTimeout: (f) => f(),
    URL: { createObjectURL: (blob) => { files.push(blob); return 'blob:test'; }, revokeObjectURL: () => {} },
    Blob: class { constructor(parts, o) { this.text = parts.join(''); this.type = o && o.type; } },
    document: { createElement: () => ({ style: {}, click() { files[files.length - 1].name = this.download; }, remove() {} }), body: { appendChild() {} } },
  };
  const w = new Function(...Object.keys(env), 'R', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ This computer has no Back office key', posToggleConn=()=>{};
    ${page}
    const has=(f)=>{try{return eval(f)}catch(e){return null}};
    return {posS,POS_REPORTS,POS_REPORT_RENDER,open:posRepOpen,load:posLoadReports,head:posReportsHTML,pdf:has('posRepPDF'),csv:has('posRepCSV'),rows:has('posHtmlRows'),acct:posAcctHTML,repAcct:posRepAccountant,acctPrint:posAcctPrint};`)(...Object.values(env), range);
  return { w, asked, opened, files, alerts, printed, win };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });
const SALES = { gross_cents: 1250000, checks: 528, guests: 300, by_server: [{ server: 'Test Server A', checks: 300, gross_cents: 800000 }, { server: 'Test Server B', checks: 228, gross_cents: 450000 }] };
const replyWith = (sd, sales = SALES) => (u) => u.startsWith('/api/reports/sales-detail') ? (typeof sd === 'function' ? sd(u) : J(sd)) : u.startsWith('/api/reports/sales?') ? J(sales) : J({ error: 'not found' }, 404);
const textOf = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
async function run(sd, opts = {}) {
  const P = make(replyWith(sd, opts.sales === undefined ? SALES : opts.sales), opts.range, opts.winOpen !== false);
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

// ── 1. what it asks for ─────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(FIX);
  ok('Net sales asks the mini for sales-detail and the register’s sales report, with the picked dates — nothing else',
    JSON.stringify(r.asked.slice().sort()) === JSON.stringify(['/api/reports/sales-detail?from=2026-11-01&to=2026-11-30', '/api/reports/sales?from=2026-11-01&to=2026-11-30']), r.asked); }
{ const r = await run(FIX, { range: { from: '2026-01-01', to: '2026-12-31', days: null, label: '2026' } });
  ok('⛔ more than 92 nights: asks the mini NOTHING and says so plainly (not "can’t reach the server")', r.asked.length === 0 && /at most 92 nights/.test(r.text) && !r.w.posS.repErr, { asked: r.asked, text: r.text.slice(0, 200) });
  ok('…and offers no Download of that message', !/posRepPDF|posRepCSV/.test(r.w.head()) && /Run again/.test(r.w.head()));
  const e = await run(FIX, { range: { from: '2026-08-31', to: '2026-11-30', days: null, label: '92' } });
  ok('…92 nights exactly (Aug 31 – Nov 30) is asked for', e.asked.length === 2, e.asked);
  const f = await run(FIX, { range: { from: '2026-08-30', to: '2026-11-30', days: null, label: '93' } });
  ok('…93 (Aug 30 – Nov 30) is not', f.asked.length === 0 && /at most 92 nights/.test(f.text), f.asked);
  const g = await run(FIX, { range: { from: '2026-11-01', to: '2026-11-01', days: 1, label: 'one' } });
  ok('…one night is', g.asked.length === 2, g.asked); }
{ const r = await run(() => J({ error: 'not found' }, 404));
  ok('a mini without sales-detail (404): the old Net sales, said to be that — never an empty or broken screen', /appears here once the mini is updated/.test(r.text) && /Gross/.test(r.text) && /\$12500\.00/.test(r.text) && !r.w.posS.repErr, r.text.slice(0, 300)); }
{ const r = await run(() => J({ error: 'key' }, 401));
  ok('no key (401): the report says so, as every report does', /no Back office key/.test(r.w.posS.repErr), r.w.posS.repErr); }

// ── 2. the screen ──────────────────────────────────────────────────────────────────────────────────────────────────
const R = await run(FIX);
const T = R.text, D = FIX.order_types_detail, TT = FIX.order_types_detail_total;
// the "By order type" table, read row by row
const tableRows = (h, title) => { const i = h.indexOf('<div class="acct-bt">' + title); if (i < 0) return []; const t = h.slice(i, h.indexOf('</table>', i));
  return [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((x) => [...x[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => textOf(c[1]).trim())); };
const BT = tableRows(R.html, 'By order type');
ok('titled as Net sales, with the period', /Angeli's — Net sales/.test(T) && /Period from 2026-11-01 to 2026-11-30/.test(T));
ok('“Broken out” comes first, before the accountant’s System Sales Detail', T.indexOf('Broken out') > 0 && T.indexOf('Broken out') < T.indexOf('System Sales Detail'));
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
  ok('⛔ NOTHING is added up in the browser: the register total is the mini’s ($0.01 here, not the types summed), the party count is the mini’s (7, with 3 rows)',
    bt[8]?.[1] === '0.01' && bt[1]?.[1] === '0.02' && /Private parties — 7/.test(r.text) && bt[6]?.[0] === 'Private parties 7 parties', [bt[8], bt[1], bt[6]]); }
// parties
const PR = tableRows(R.html, 'Private parties');
ok('Private parties: one row per bill — night, party, net, tax, service charge, MADE, “…of it, a deposit”, tips',
  JSON.stringify((PR[0]||[])) === JSON.stringify(['Night', 'Party', 'Net Sales', 'Tax', 'Service Charge', 'Made', '…of it, a deposit', 'Tips']) && PR.length === 4, PR);
ok('the first party: Sat, Nov 7 · Test Party A · made $1,244.60, of which a $200.00 deposit, tips $120.00',
  JSON.stringify((PR[1]||[])) === JSON.stringify(['Sat, Nov 7', 'Test Party A', '980.00', '88.20', '176.40', '1,244.60', '200.00', '120.00']), (PR[1]||[]));
ok('⛔ the deposit is never added on top: made is the bill’s own total ($1,244.60), not $1,444.60', !T.includes('1,444.60'));
ok('a party with no name: “—” with the reason, never a blank or an invented name', /^— ?no deposit with a label was redeemed on this bill, and the bill has no label$/.test((PR[2]||[])[1]), (PR[2]||[]));
ok('a written-off party bill says so', /Test Shower B written off \(owner-closed, unpaid\)/.test((PR[3]||[])[1]), (PR[3]||[]));
ok('the party rule and why online deposits / bookings aren’t on it yet are said', T.includes(FIX.parties.rule) && T.includes('Deposits paid online: ' + FIX.parties.online_deposit));
{ const f = clone(FIX); f.parties.rows[0].name = 'Test <b>Party</b> & "Co"'; const r = await run(f);
  ok('a party name is escaped', !r.html.includes('<b>Party</b>') && r.html.includes('Test &lt;b&gt;Party&lt;/b&gt; &amp; &quot;Co&quot;')); }
{ const f = clone(FIX); f.parties.rows = []; f.parties.count = 0; const r = await run(f);
  ok('no private parties in the range says so', /No private parties in this range/.test(r.text)); }
// the dropped lines
const droppedLabels = ['Item Discount', 'Credit Total', 'Change Grand Ttl', 'Rounding Total', 'Grand Total', 'Training Total', 'Mgr Voids', 'Cancel', '+ Cash Tips Decl', '+ Indirect Tips Decl', 'Tips Due', '+ Transferred IN', '− Transferred OUT', 'Card brands'];
const rowOf = (l) => new RegExp('<tr class="[^"]*"><td>' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</td>');
ok('(the row test finds a line that IS there: Net Sales, Carried Over)', rowOf('Net Sales').test(R.html) && rowOf('Carried Over').test(R.html));
ok('⛔ the MICROS lines Vinny dropped never appear as lines (not even as “not available”)', droppedLabels.every((l) => !rowOf(l).test(R.html)), droppedLabels.filter((l) => rowOf(l).test(R.html)));
ok('…the four counts kept show their count and no $ (and no “not available”)', ['Carried Over', '+ Checks Begun', '− Checks Paid', '= Outstanding'].every((l) => new RegExp(l.replace(/[+=−]/g, (x) => '\\' + x) + ' \\d+ ').test(T)) && !/not available/.test(T), T.slice(T.indexOf('Carried Over') - 5, T.indexOf('Carried Over') + 120));
ok('block A reads down to Total Revenue: Net Sales, + Service Charge, + Charged Tips (shown apart), + Tax Collected',
  T.includes('Net Sales ' + m(FIX.sales.net_sales_cents)) && T.includes('+ Service Charge ' + m(FIX.sales.service_charge_cents)) && T.includes('+ Charged Tips ' + m(FIX.sales.charged_tips_cents)) && T.indexOf('+ Charged Tips') < T.indexOf('+ Tax Collected'));
ok('what was left off is said, in the mini’s words', T.includes('Left off this report (MICROS-only lines): ' + FIX.micros_lines_dropped));
ok('the rest of the accountant’s layout is all there: Order types (the accountant’s three), Tax Totals, Labor, Checks — with the new ties in Checks',
  /Order types — the accountant’s three \(Dining = Dine-in \+ Private parties\)/.test(T) && T.includes('Tax Totals') && T.includes('Labor Category') && T.includes('Dine-in + Private parties = Dining') && T.includes('party rows = Private parties'));
ok('By server (gross, from the register’s sales report) is kept from the old Net sales', T.includes('By server — gross, from the register’s sales report') && T.includes('Test Server A 300 8,000.00'), T.slice(T.indexOf('By server'), T.indexOf('By server') + 120));
{ const r = await run(FIX, { sales: null });
  ok('…and simply left out when that report isn’t there', !/By server/.test(r.text) && /Broken out/.test(r.text)); }

// ── 3. ⛔ the accountant report is untouched ───────────────────────────────────────────────────────────────────────
{ let old = '';
  try { old = execFileSync('git', ['show', 'origin/main:index.html'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { old = ''; }
  ok('(origin/main’s page read from git, for the before)', old.length > 100000);
  if (old && old !== src) {
    const OP = make(() => null, undefined, true, pageOf(old)), NP = make(() => null);
    const O = OP.w, N = NP.w;
    const salesShaped = clone(FIX); delete salesShaped.micros_lines_dropped;   // the accountant view carries the new sections too (never named)
    ok('⛔ the accountant report renders byte for byte as before — its HTML and the whole report (stylesheet included)',
      N.acct(clone(ACCT)) === O.acct(clone(ACCT)) && N.repAcct({ accountant: clone(ACCT) }) === O.repAcct({ accountant: clone(ACCT) }));
    ok('⛔ …even given an answer carrying the new sections: no “Broken out”, no party list — identical to before', N.acct(clone(salesShaped)) === O.acct(clone(salesShaped)) && !/Broken out|Private parties —/.test(N.acct(clone(salesShaped))));
    O.posS.rep = { accountant: clone(ACCT) }; N.posS.rep = { accountant: clone(ACCT) }; O.acctPrint(); N.acctPrint();
    ok('⛔ …and its own Print / Save PDF copy is the same document as before (its print rules now shared, not changed)', NP.win.document.html.length > 1000 && NP.win.document.html === OP.win.document.html);
  } else ok('(origin/main has this change already — the before/after comparison is for the branch)', true); }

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
    && /^<body><div class="rep-dl-made">November · 2026-11-01 to 2026-11-30 · made [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}/.test(body) && /Angeli's — Net sales/.test(textOf(body)) && /Period from 2026-11-01 to 2026-11-30/.test(textOf(body)), body.slice(0, 400));
  ok('…the SAME report the screen shows (its own renderer), in the accountant’s print layout (landscape, its print rules)', doc.includes(R.html) && /size:letter landscape/.test(doc) && doc.includes('.acct-cols{grid-template-columns:repeat(3,1fr);gap:8px}'));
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
  ok('…each party a row', lines.includes('"Sat, Nov 7",Test Party A,980.00,88.20,176.40,"1,244.60",200.00,120.00'), lines.filter((l) => /Party A/.test(l)));
  const money = [...new Set((R.text.match(/\d{1,3}(?:,\d{3})*\.\d{2}/g) || []))];
  const missing = money.filter((x) => !text.includes(x));
  ok('⛔ every amount on the screen is in the CSV (' + money.length + ' of them)', money.length > 40 && !missing.length, missing.slice(0, 10));
  ok('⛔ a line a spreadsheet would run as a formula (“= Total Revenue”, “+ Tax Collected”) is made text', lines.some((l) => l.startsWith("'= Total Revenue,")) && lines.some((l) => l.startsWith("'+ Tax Collected,")) && !lines.some((l) => /^[=+@]/.test(l)));
  ok('…no markup leaks into it', !/<\/?[a-z]+[ >]|&amp;|&lt;|&quot;/.test(text)); }
{ const f = clone(FIX); f.parties.rows[0].name = 'Test, "Party"\nA'; const r = await run(f); r.w.csv(); const text = r.files.at(-1)?.text || '';
  ok('CSV quoting: a comma, a quote and a line break inside a cell stay in that cell', text.includes('"Test, ""Party"" A"'), text.split('\r\n').filter((l) => /Test, /.test(l))); }

console.log(bad ? `\n${bad} FAILED` : '\nall net-sales checks passed');
process.exit(bad ? 1 : 0);
