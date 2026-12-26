// ⬇ DOWNLOAD ON EVERY REPORT (POS → Reports). Vinny 12/22: "a download button for all reports"; Jarvis: a PDF to send
// (restaurant, range, when it was made) + a CSV; browser download only, never emailed.
//
//     node tools/check-report-download.mjs
//
// RUN, not read: every report in POS_REPORTS (the page's own list — a new report is covered the day it ships, or this
// fails until it has an answer below), loaded through the real loader from a fake mini, then its ⬇ PDF and ⬇ CSV.
// Made-up names only. The Net sales layout itself is check-net-sales.mjs.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ACCT = JSON.parse(readFileSync(new URL('./fixture-accountant.json', import.meta.url), 'utf8'));
const SD = JSON.parse(readFileSync(new URL('./fixture-sales-detail.json', import.meta.url), 'utf8'));
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 700))); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const braceOf = (s, from) => { const i = s.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (!d) return s.slice(i, k + 1); } } return ''; };
const lineOf = (s, from) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, s.indexOf('\n', i)); };
const a0 = src.indexOf('function posRangeDefault()'), b0 = src.indexOf('function posReportsHTML()', a0);
const PAGE = [lineOf(src, 'function ordersReadHeaders(){'), braceOf(src, 'function esc(s){'), lineOf(src, 'const posMoney='), braceOf(src, 'function posBtn(c){'), lineOf(src, "const posCardCss='"), braceOf(src, 'function posStat(label,value,sub,click,on){'),
  src.slice(a0, b0), braceOf(src, 'function posReportsHTML(){')].join('\n');

// ── one made-up answer per thing a report asks the mini for ───────────────────────────────────────────────────────
const SHEET = { start_bar_cents: 73632, start_dine_cents: 403569, cash_cents: 76147, tips_paid_cents: 354956, pay_out_cents: 12030, end_bar_cents: 25152, end_dine_cents: 228583 };
const ANS = {
  salesdetail: SD, accountant: ACCT,
  sales: { gross_cents: 400000, net_sales_cents: 380000, tax_cents: 33000,   // net_sales_cents: the field the mini sends (reports.js); labor % is of it
    tips_cents: 52000, checks: 41, guests: 97, avg_check_cents: 9268,
    by_server: [{ server: 'Test <Server> & "A"', checks: 25, gross_cents: 250000 }, { server: 'Test Server B', checks: 16, gross_cents: 150000 }] },
  items: { items: [{ name: 'Test Pasta', category: 'Pasta', units: 12, revenue_cents: 21000 }, { name: 'Test, "Pizza"', category: 'Pizza', units: 5, revenue_cents: 9750 }, { name: '=HYPERLINK("http://x","Test Salad")', category: 'Salads', units: 3, revenue_cents: 3600 }] },
  labor: { people: [
    { name: 'Alex Server', emp_id: 11, open_shifts: 0, regular: 38.5, ot: 2.5, pay_cents: 61263,
      jobs: [{ job: 'Server', rate_cents: 1500, regular: 30, ot: 2.5, pay_cents: 50063 }, { job: 'Host', rate_cents: 1400, regular: 8.5, ot: 0, pay_cents: 11900 }] },
    { name: 'Blair Cook', emp_id: 12, open_shifts: 1, regular: 20, ot: 0, pay_cents: null, jobs: [{ job: 'Line', rate_cents: null, regular: 20, ot: 0, pay_cents: null }] }],
    totals: { hours: 60.75, regular: 58.5, ot: 2.25, pay: 61263, payComplete: false, people: 2, openShifts: 1 } },
  voids: { count: 2, total_cents: 3150, voids: [{ name: 'Test Calamari', amount_cents: 1650, reason: 'sent back', by: 'Test Manager' }, { name: 'Test Wine', amount_cents: 1500, reason: 'wrong bottle', by: 'Test Manager' }] },
  payouts: { moves: [{ at: 1793300000000, reason: 'ice', by: 'Test Manager', cents: 2499 }, { at: 1793303600000, reason: 'produce run', by: 'Test Host', cents: 6110 }] },
  nights: { nights: [{ date: '2026-11-06', sales: 76147, payOut: 12030, tipOut: 4000, expected: 186362,
    checks: [{ id: 101, where: 'Table 4', server: 'Test Server A', guests: 2, net: 5400, total: 5886, closed: true, how: 'card', tips: 1000 }, { id: 102, where: 'Bar', server: 'Test Server B', guests: 1, net: 1200, total: 1308, closed: false }] }] },
  discounts: { count: 1, total_cents: 1500, voided_count: 0, attribution_since: 0, by_source: [{ source: 'manual', cents: 1500 }],
    discounts: [{ at: 1793300000000, cents: 1500, name: 'Test Comp', pct: 10, source: 'manual', approved_by: 'Test Manager', table: 4, server: 'Test Server A', check_id: 101 }] },
  closed: { count: 1, written_off_cents: 2500, by_reason: { 'walked out': 1 }, checks: [{ check_id: 103, table: 7, server: 'Test Server B', at: 1793300000000, by: 'Test Manager', reason: 'walked out', written_off_cents: 2500 }] },
  balance: { nights: [{ date: '2026-11-06', saved: true, install: null, at: 1793300000000, saved_by: 'Host A', saves: 1, ...SHEET, bank_adds: [], pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17373 }, verdict: 'balanced', mismatch: [] }] },
  takeout: { v: 1, from: '2026-11-01', to: '2026-11-30', nights: [{ day: '2026-11-06', checks: 4, sales_cents: 15800, tips_cents: 1900 }, { day: '2026-11-07', checks: 2, sales_cents: 6100, tips_cents: 700 }], totals: { checks: 6, sales_cents: 21900, tips_cents: 2600 } },
};
// Owed back to guests takes no dates: its own route (Jarvis's contract 12/25), answered with a close dated inside this check's
// clock, and an entry that couldn't be read (never $0, never in the total: check-owed-back.mjs)
ANS.closeouts = { closeouts: [{ service_day: '2026-12-20', closed_at: new Date(2026, 11, 21, 3, 0, 0).getTime(), closed_by: 'auto', auto: true, preview: false,
  closed_owed_back: [{ id: 9201, table: 'T4', closed_at: new Date(2026, 11, 20, 19, 15).getTime(), paid_cents: 6400, due_cents: -1250, owed_back_cents: 1250, why: 'owes back $12.50: card refund not gone back yet', since: '2026-12-20' },
    { id: 9202, table: 'Bar', closed_at: new Date(2026, 11, 18, 20, 5).getTime(), paid_cents: 4000, due_cents: -815, owed_back_cents: 815, why: null, since: '2026-12-18' },
    { id: 9203, since: '2026-12-19', error: "this check couldn't be read" }], owed_back_from: 0 }] };
// Pickup tips' catering line comes from the catering server's feed (catering-feed.js v1), not the mini
const feedDay = (day, pOrders, pTips, dOrders = 1, dTips = 999) => ({ day, orders: pOrders + dOrders, tip_cents: pTips + dTips, pickup: { orders: pOrders, tip_cents: pTips }, delivery: { orders: dOrders, tip_cents: dTips } });
const CAT_FEED = { v: 1, from: '2026-11-01', to: '2026-11-30', capped: false, basis: 'day_out', generated_at: 1766000000000, orders: [], flags: [], left_out: { test: 0, party: 0 },
  days: [feedDay('2026-11-06', 1, 1500), feedDay('2026-11-07', 2, 2250)], totals: { orders: 5, tip_cents: 5748, pickup: { orders: 3, tip_cents: 3750 }, delivery: { orders: 2, tip_cents: 1998 } } };
// THE CLOCK: the page's reports only reach back three months (from the 1st, three months back — check-three-months.mjs),
// so this check runs on a fixed day, Dec 22 2026, 3 PM: its November dates are inside that window for good.
const NOW = new Date(2026, 11, 22, 15, 0, 0).getTime();
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
function make(range = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, winOpen = true, answers = ANS) {
  const asked = [], opened = [], files = [], alerts = [], printed = [], order = [];
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() { printed.push(1); } };
  const env = {
    posSrv: async (u) => { asked.push(u);
      // the report with no dates asks its own route, never a path from POS_REPORT_PATHS
      if (u.startsWith('/api/reports/closeouts?')) return answers.closeouts ? { ok: true, status: 200, body: clone(answers.closeouts) } : { ok: false, status: 404, body: { error: 'not found' } };
      const k = Object.keys(answers).find((k) => u.startsWith(PATHS[k] + '?'));
      return k ? { ok: true, status: 200, body: clone(answers[k]) } : { ok: false, status: 404, body: { error: 'not found' } }; },
    fetch: async (u) => { if (!/\/api\/reports\/catering-feed\?/.test(String(u))) throw new Error('nothing else is fetched'); const b = clone(CAT_FEED); return { ok: true, status: 200, json: async () => b }; },
    localStorage: { getItem: () => null, setItem() {} }, Date: FakeDate,
    window: { open: (...x) => { order.push('open'); opened.push(x); return winOpen ? win : null; } },
    alert: (m) => alerts.push(m), setTimeout: (f) => f(),
    URL: { createObjectURL: (blob) => { order.push('blob'); files.push(blob); return 'blob:test'; }, revokeObjectURL: () => order.push('revoke') },
    Blob: class { constructor(parts, o) { this.text = parts.join(''); this.type = o && o.type; } },
    document: { createElement: (t) => ({ tag: t, style: {}, click() { order.push('click'); files[files.length - 1].name = this.download; files[files.length - 1].href = this.href; }, remove() {} }), body: { appendChild() {} } },
  };
  const w = new Function(...Object.keys(env), 'R', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ no key', posToggleConn=()=>{};
    ${PAGE}
    return {posS,POS_REPORTS,POS_REPORT_NEEDS,POS_REPORT_PATHS,POS_REPORT_RENDER,open:posRepOpen,head:posReportsHTML,pdf:posRepPDF,csv:posRepCSV,rows:posHtmlRows,csvRow:posCsvRow};`)(...Object.values(env), range);
  return { w, asked, opened, files, alerts, printed, win, order };
}
const PATHS = make().w.POS_REPORT_PATHS;
const textOf = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<button[\s\S]*?<\/button>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const tick = () => new Promise((r) => setTimeout(r, 5));

// ── 1. every report ────────────────────────────────────────────────────────────────────────────────────────────────
const P0 = make(), REPORTS = P0.w.POS_REPORTS;
// a report with dates: an answer for each thing POS_REPORT_NEEDS says it asks for; the one with no dates (Owed back): its route's
const hasAnswer = (r) => (r.noRange ? r.k === 'owedback' && 'closeouts' in ANS : (P0.w.POS_REPORT_NEEDS[r.k] || []).every((k) => k in ANS));
ok('every report in the list (' + REPORTS.length + ') has a made-up answer here for what it asks the mini for',
  REPORTS.length >= 12 && REPORTS.every(hasAnswer), REPORTS.filter((r) => !hasAnswer(r)).map((r) => r.k));
const CSVS = {};
for (const rep of REPORTS) {
  const P = make(); P.w.open(rep.k); await tick();
  // the dates a file is named for: the picked range, or (a report with no dates) the close it shows, from = to = that night
  const DT = rep.noRange ? { title: '2026-12-20', from: '2026-12-20', to: '2026-12-20', file: '2026-12-20', line1: '"As of the Dec 20, 2026 close",2026-12-20,2026-12-20' }
    : { title: '2026-11-01 to 2026-11-30', from: '2026-11-01', to: '2026-11-30', file: '2026-11-01-to-2026-11-30', line1: 'November,2026-11-01,2026-11-30' };
  const old = !!(P.w.posS.rep && P.w.posS.rep.tooOld);   // the three-month note (check-three-months.mjs): never drawn as a report
  const html = P.w.posS.rep && !old ? P.w.POS_REPORT_RENDER[rep.k](P.w.posS.rep) : '', head = P.w.head(), vis = textOf(html);
  const shown = vis.length > 60 && !/^(EMPTY|MISSING)/.test(vis) && !P.w.posS.repErr;
  ok(`${rep.name}: (the report shows, from the fake mini — its dates inside the three months on this check's clock)`, shown && !old, { old, err: P.w.posS.repErr, text: vis.slice(0, 160) });
  ok(`${rep.name}: ⬇ PDF and ⬇ CSV in its header`, /onclick="posRepPDF\(\)"[^>]*>⬇ PDF</.test(head) && /onclick="posRepCSV\(\)"[^>]*>⬇ CSV</.test(head));
  P.w.pdf();
  const doc = P.win.document.html, body = doc.slice(doc.indexOf('<body>')), btext = textOf(body);
  ok(`${rep.name}: PDF — the print window, opened and printed once`, P.opened.length === 1 && P.printed.length === 1 && P.order[0] === 'open');
  ok(`${rep.name}: PDF — titled with the restaurant, the report and its dates (the saved file’s name)`, doc.includes(`<title>Angeli's — ${rep.name.replace(/&/g, '&amp;')} — ${DT.title}</title>`), doc.slice(0, 200));
  ok(`${rep.name}: PDF — says Angeli’s, the report, the range and when it was made`, btext.includes("Angeli's") && btext.includes(rep.k === 'sales' ? 'Net sales' : rep.k === 'accountant' ? 'Accountant report' : rep.name)
    && btext.includes(DT.from) && btext.includes(DT.to) && /made [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}/.test(btext), btext.slice(0, 260));
  ok(`${rep.name}: PDF — the same report the screen shows, buttons hidden`, body.includes(html) && /button,input,select\{display:none!important\}/.test(doc));
  ok(`${rep.name}: PDF — black on white: the accountant’s print layout for the Accountant report, every colour to black for the rest (Net sales too, now the nightly view)`, rep.k === 'accountant'
    ? doc.includes('.acct-cols{grid-template-columns:repeat(3,1fr);gap:8px}') && /size:letter landscape/.test(doc)
    : body.includes('<div class="rep-dl-body">' + html + '</div>') && doc.includes('.rep-dl-body *{color:#000!important;background:transparent!important') && /size:letter portrait/.test(doc));
  P.w.csv();
  const f = P.files.at(-1) || {}, text = f.text || '', lines = text.replace(/^\ufeff/, '').split('\r\n'), slug = rep.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  CSVS[rep.k] = lines;
  ok(`${rep.name}: CSV — one file, angelis-${slug}-${DT.file}.csv, text/csv with a byte-order mark`, f.name === `angelis-${slug}-${DT.file}.csv` && /^text\/csv/.test(f.type) && text.startsWith('\ufeff') && f.href === 'blob:test', [f.name, f.type]);
  ok(`${rep.name}: CSV — handed to the browser as a download: made, clicked, and only then let go`, P.order.join(' ') === 'open blob click revoke', P.order);
  ok(`${rep.name}: CSV — headed: the report, its dates, when it was made`, lines[0] === "Angeli's — " + rep.name || lines[0] === `"Angeli's — ${rep.name}"`, lines.slice(0, 3));
  ok(`${rep.name}: CSV — …dates and made`, lines[1] === DT.line1 && /^made,"[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}/.test(lines[2]) && lines[3] === '', lines.slice(1, 4));
  // ⛔ nothing on the screen is lost: every word and every amount is in the file
  const csvText = text.replace(/""/g, '"'), words = [...new Set(vis.split(' ').filter((x) => x && x !== '—' && x !== '·'))];
  const lostWords = words.filter((x) => !csvText.includes(x) && !csvText.includes(x.replace(/^−/, '-')));
  ok(`${rep.name}: CSV — ⛔ every word on the screen is in it (${words.length})`, words.length > 8 && !lostWords.length, lostWords.slice(0, 12));
  const money = [...new Set(vis.match(/\d[\d,]*\.\d{2}\b/g) || [])], lostMoney = money.filter((x) => !csvText.includes(x));
  ok(`${rep.name}: CSV — ⛔ every amount on the screen is in it (${money.length})`, money.length > 0 && !lostMoney.length, lostMoney);
  const leak = /<\/?(div|span|td|th|tr|table|b|small|style|script|button|br|strong|i|em)\b[^>]*>|&(amp|lt|gt|quot|#\d+|#x[0-9a-f]+|nbsp);/i;   // the page's own tags (a name may hold a "<")
  ok(`${rep.name}: CSV — no markup or entity leaks into it`, !leak.test(text), text.match(leak)?.[0]);
  ok(`${rep.name}: CSV — ⛔ no cell a spreadsheet would run (= + - @ first), unless it is a plain amount`, lines.every((l) => !splitCsv(l).some((c) => /^[=+\-@\t\r]/.test(c) && !/^-\$?[\d,]*\.?\d+%?$/.test(c))), lines.filter((l) => splitCsv(l).some((c) => /^[=+\-@]/.test(c) && !/^-\$?[\d,]*\.?\d+%?$/.test(c))).slice(0, 3));
}
function splitCsv(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i];
  if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
  else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }

// ── 2. the rows read as the screen does ────────────────────────────────────────────────────────────────────────────
const has = (k, cells) => (CSVS[k] || []).some((l) => JSON.stringify(splitCsv(l)) === JSON.stringify(cells));
ok('Labor: one row per person (who · job · rate · hours · OT · pay), each job of a two-job person its own ↳ row',
  has('labor', ['WHO', 'JOB', 'RATE', 'HRS', 'OT HRS', 'PAY']) && has('labor', ['Alex Server', '2 jobs', '', '38.50', '2.50', '$612.63']) && has('labor', ['↳', 'Server', '$15.00', '30.00', '2.50', '$500.63'])
  && has('labor', ['↳', 'Host', '$14.00', '8.50', '', '$119.00']) && has('labor', ['Blair Cook ⚠', 'Line', '—', '20.00', '', '—']), CSVS.labor);
ok('Menu item sales: the category on its own row, then qty · item · sales · avg · share', has('menu', ['Pasta']) && has('menu', ['12', 'Test Pasta', '$210.00', '$17.50', '61.1%']), CSVS.menu);
ok('…a comma and quotes inside an item name stay in its one cell', has('menu', ['5', 'Test, "Pizza"', '$97.50', '$19.50', '28.4%']), CSVS.menu);
ok('⛔ …an item named like a formula arrives as text (a \' in front), never as a formula', has('menu', ['3', `'=HYPERLINK("http://x","Test Salad")`, '$36.00', '$12.00', '10.5%']), CSVS.menu);
ok('Every check: chk · where · server · guests · net · total · paid · tip, an open one OPEN', has('checks', ['101', 'Table 4', 'Test Server A', '2', '$54.00', '$58.86', 'card', '$10.00']) && has('checks', ['102', 'Bar', 'Test Server B', '1', '$12.00', '$13.08', 'OPEN', '—']), CSVS.checks);
ok('Nightly cash count: a one-night range still reads as a header row and a night row', has('nights', ['NIGHT', 'CASH SALES', 'PAID OUT', 'TIP-OUT', 'IN THE DRAWER']) && has('nights', ['2026-11-06', '$761.47', '$120.30', '$40.00', '$1863.62']), CSVS.nights);
ok('Pickup tips: the stat tiles as label · figure · note, then a row a night (to-go · catering · total) and the total',
  has('takeout', ['To-go', '$26.00', 'nobody’s tips · stays in the drawer · 6 checks']) && has('takeout', ['NIGHT', 'TO-GO', 'CATERING', 'TOTAL'])
  && has('takeout', ['Fri, Nov 6', '$19.00', '$15.00', '$34.00']) && has('takeout', ['Total', '$26.00', '$37.50', '$63.50']), CSVS.takeout);
ok('Voids: amount · what (— why) · who', has('voids', ['$16.50', 'Test Calamari — sent back', 'Test Manager']), CSVS.voids);
ok('Balancing: the sheet’s lines as label · amount', has('balancing', ['Counted − should be', '$673.73']) && has('balancing', ['Tip-out owed', '$673.73']), CSVS.balancing);
ok('Accountant: its lines as label · count · amount, a negative one a number a spreadsheet adds (-, not the screen’s −)',
  has('accountant', ['Net Sales', '', '395.95']) && has('accountant', ['Returns', '340', '-1,662.99']) && !(CSVS.accountant || []).some((l) => splitCsv(l).some((c) => /^−\$?[\d,]*\.?\d+%?$/.test(c))), (CSVS.accountant || []).filter((l) => /Returns|Net Sales|−[\d$]/.test(l)).slice(0, 6));
ok('words in separate pieces never run together (“…2026-11-30 business day”), a mark right after a figure stays on it (“$612.63*”)',
  (CSVS.accountant || []).some((l) => splitCsv(l)[1]?.startsWith('Period from 2026-11-01 to 2026-11-30 business day:')) && has('labor', ['60.75 hrs · 2.25 OT', '$612.63* 16.1% of net sales']), [(CSVS.accountant || []).slice(0, 6), (CSVS.labor || [])[4]]);
ok('Owed back to guests: the column heads, a row per check with an amount (check · table · closed · paid · owes back · listed since · why), the one that couldn’t be read a line of its own, and no $0.00',
  has('owedback', ['CHECK', 'TABLE', 'CLOSED', 'PAID', 'OWES BACK', 'LISTED SINCE', 'WHY'])
  && (CSVS.owedback || []).some((l) => { const c = splitCsv(l); return c.length === 7 && c[0] === '9201' && c[1] === 'T4' && c[3] === '$64.00' && c[4] === '$12.50' && c[5] === 'Dec 20, 2026' && c[6] === 'owes back $12.50: card refund not gone back yet'; })
  && has('owedback', ["Chk 9203: couldn't be read (listed since Dec 19, 2026)"]) && !(CSVS.owedback || []).some((l) => /\$0\.00/.test(l)), CSVS.owedback);
ok('Net sales: a name with markup characters arrives as typed (decoded once, never as markup)', has('sales', ['Test <Server> & "A"', '25 checks', '$2500.00']), (CSVS.sales || []).filter((l) => /Server/.test(l)));

// ── 3. the edges ───────────────────────────────────────────────────────────────────────────────────────────────────
{ const P = make({ from: '2026-11-06', to: '2026-11-06', days: 1, label: 'Tonight' }); P.w.open('payouts'); await tick(); P.w.csv(); P.w.pdf();
  ok('one night: the file is named for that night alone, the PDF too', P.files.at(-1)?.name === 'angelis-pay-outs-2026-11-06.csv' && P.win.document.html.includes("<title>Angeli's — Pay outs — 2026-11-06</title>"), [P.files.at(-1)?.name]); }
{ const P = make(undefined, false); P.w.open('voids'); await tick(); P.w.pdf();
  ok('PDF with pop-ups blocked: says how to allow them, nothing else happens', P.alerts.length === 1 && /allow pop-ups/.test(P.alerts[0]) && P.printed.length === 0); }
{ const P = make(); P.w.pdf(); P.w.csv();
  ok('nothing on screen yet: neither button does anything', P.opened.length === 0 && P.files.length === 0);
  P.w.open('voids'); await tick();
  const shown = /posRepPDF/.test(P.w.head()); P.w.posS.repBusy = true; const busy = P.w.head(); P.w.posS.repBusy = false; P.w.posS.repErr = 'x'; const err = P.w.head();
  ok('…and once one is up, neither shows while it runs again or when that fails', shown && !/posRepPDF|posRepCSV/.test(busy) && !/posRepPDF|posRepCSV/.test(err)); }
{ const P = make(undefined, true, { ...ANS, voids: { count: 0, total_cents: 0, voids: [] } }); P.w.open('voids'); await tick(); P.w.csv();
  const lines = (P.files.at(-1)?.text || '').split('\r\n');
  ok('an empty report downloads as what it says (“nothing in this range”), not a blank file', lines.some((l) => /Nothing came off a check in this range/.test(l)), lines); }
// the pieces, alone
{ const R = make().w;
  const cases = [['=1+1', "'=1+1"], ['+x', "'+x"], ['-x', "'-x"], ['@x', "'@x"], ['\tx', "'\tx"], ['−871.09', '-871.09'], ['-12.50', '-12.50'], ['−$5.00', '-$5.00'], ['-3%', '-3%'],
    ['1,244.60', '"1,244.60"'], ['say "hi"', '"say ""hi"""'], ['a\nb', '"a\nb"'], ['−1,662.99', '"-1,662.99"'], ['-1+cmd', "'-1+cmd"], ['', ''], [null, ''], [12, '12']];
  const got = cases.map(([i]) => R.csvRow([i]));
  ok('a cell: plain amounts stay numbers (− → -), formulas get a \', quotes doubled, commas and line breaks quoted', cases.every(([, w], i) => got[i] === w), cases.map(([i, w], k) => [i, w, got[k]]).filter(([, w, g]) => w !== g));
  ok('a row: cells joined by commas, blanks kept in the middle', R.csvRow(['a', '', 'b']) === 'a,,b');
  const rows = R.rows(`<style>.x{color:red}</style><script>var s="<td>no</td>";</script><div title="a > b" data-x='c > d'>Night &amp; day &#39;x&#39; &#x2014; &lt;b&gt;&nbsp;y &amp;lt;once&amp;gt;</div>
    <div style="display:none">hidden</div><button>⬇ CSV</button><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td><b>2</b><small>two</small></td></tr></table>
    <div style="display:flex"><span>left</span><span>right<div>why</div></span></div><!-- <td>not a cell</td> -->
    <div style="display:flex"><span>a</span><script>document.write("</div><div>x")</script><style>.y{}</style><span>b</span></div>`);
  ok('reading the page back: entities decoded once, an attribute holding ">" no trouble, styles / scripts / hidden / buttons / comments left out',
    JSON.stringify(rows) === JSON.stringify([["Night & day 'x' — <b> y &lt;once&gt;"], ['A', 'B'], ['1', '2 two'], ['left', 'right — why'], ['a', 'b']]), rows); }

// ── 4. the rules, in the code ──────────────────────────────────────────────────────────────────────────────────────
{ const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/(^|[^:'"`])\/\/.*$/, '$1')).join('\n');
  const i = src.indexOf('// ---- Download, on every report'), j = src.indexOf('const POS_REPORT_RENDER=', i), block = strip(src.slice(i, j));
  const pdf = braceOf(block, 'function posRepPDF(){');
  ok('(the download code found)', i > 0 && j > i && pdf.length > 200);
  ok('⛔ PDF: nothing is awaited and the window opens before anything else is done (iPad Safari opens one only straight out of a tap)',
    !/\bawait\b|\.then\(/.test(pdf) && pdf.indexOf('window.open(') > 0 && pdf.indexOf('window.open(') < pdf.indexOf('posRepDlMeta(') && pdf.indexOf('window.open(') < pdf.indexOf('posRepDlHTML('));
  ok('⛔ browser download only: the download code asks nothing of any server and sends nothing anywhere (no fetch, no posSrv, no beacon, no mail)',
    !/\bfetch\s*\(|posSrv\s*\(|XMLHttpRequest|sendBeacon|mailto:|\/api\//i.test(block), (block.match(/\bfetch\s*\(|posSrv\s*\(|XMLHttpRequest|sendBeacon|mailto:|\/api\//i) || [])[0]);
  ok('the CSV and the PDF are made from the report’s own renderer (POS_REPORT_RENDER), never a second copy of its figures', /function posRepDlHTML\(\)\{[^}]*POS_REPORT_RENDER\[show\]/.test(block) && (block.match(/posRepDlHTML\(\)/g) || []).length >= 3); }

console.log(bad ? `\n${bad} FAILED` : '\nall report-download checks passed');
process.exit(bad ? 1 : 0);
