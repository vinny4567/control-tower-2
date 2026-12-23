// 🧾 ACCOUNTANT (MONTHLY): POS → Reports. Vinny 12/20: "these are sales reports we send to our accountant
// every month. I need our own version of this here in the back office" — the MICROS "Consolidated RVC System
// Sales Detail" + "Consolidated SYS Tax Totals" sheets.
// Mini (angelis-pos 096a2f3): GET /api/reports/accountant?from&to. The fixture tools/fixture-accountant.json
// is the REAL v2 shape (every key and nesting of the mini's example) with MADE-UP numbers (public repo).
//
//     node tools/check-accountant.mjs
//
// RUN, not read: the real report loader + renderer against a fake mini.
import { readFileSync, existsSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const FIX = JSON.parse(readFileSync(new URL('./fixture-accountant.json', import.meta.url), 'utf8'));
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const a = src.indexOf('function posRangeDefault()'), b = src.indexOf('function posReportsHTML()', a);
if (a < 0 || b < 0) throw new Error('missing the POS reports block');
const block = src.slice(a, b);
const clone = (o) => JSON.parse(JSON.stringify(o));

// THE CLOCK: the page's reports only reach back three months (from the 1st, three months back — check-three-months.mjs),
// so this check runs on a fixed day, Dec 22 2026, 3 PM: its November dates are inside that window for good.
const NOW = new Date(2026, 11, 22, 15, 0, 0).getTime();
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
async function run(reply, range = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, open = 'accountant') {
  const asked = [], opened = [];
  const posSrv = async (u) => { asked.push(u); return reply(u); };
  const win = { document: { html: '', write(h) { this.html += h; }, close() {} }, print() {} };
  const w = new Function('posSrv', 'R', 'win', 'opened', 'Date', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ key';
    const posCardCss='', posBtn=()=>'';
    const window={open:(...x)=>{opened.push(x);return win}};const alert=()=>{};const setTimeout=(f)=>f();
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${block}
    return {posS,POS_REPORTS,POS_REPORT_RENDER,open:posRepOpen,load:posLoadReports,print:posAcctPrint,range:()=>posS.repRange,month:posRangeMonth,honored:posRangeHonored};`)(posSrv, range, win, opened, FakeDate);
  w.open(open); await new Promise((res) => setTimeout(res, 10));
  const html = w.posS.rep ? w.POS_REPORT_RENDER.accountant(w.posS.rep) : '';
  return { w, asked, html, win, opened, text: html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });

// ---- the fixture IS the real shape ----
const TOP = 'ok report version window coverage units sales order_types order_types_total order_type_rule major_groups major_group_map major_groups_unmapped major_groups_note taxes written_off tax_sheet service_charges charged_tips deposits gift_cards discounts discounts_total_cents comps payments card_brands total_payments_cents cash cash_rule labor definitions ties ties_ok nulls'.split(' ');
ok('the fixture carries exactly the 34 top-level keys of the mini\'s v2 answer', JSON.stringify(Object.keys(FIX)) === JSON.stringify(TOP));
const paths = (o, p = '') => o && typeof o === 'object' ? Object.entries(Array.isArray(o) ? (o.length ? { 0: o[0] } : {}) : o).flatMap(([k, v]) => [p + k, ...paths(v, p + k + '.')]) : [];
const REAL = '/private/tmp/claude-501/s/126315092161/scratchpad/acct/accountant-example-v2.json';
if (existsSync(REAL)) { const r = JSON.parse(readFileSync(REAL, 'utf8')); const want = paths(r).filter((k) => !/^(major_group_map|labor\.job_map|nulls|definitions)\./.test(k)), got = new Set(paths(FIX));
  const miss = want.filter((k) => !got.has(k)); ok('every nested key of the mini\'s real example is in the fixture' + (miss.length ? ' — missing ' + miss.join(', ') : ''), !miss.length); }
else console.log('  --  the mini\'s real example is not on this machine; the top-level key pin above still holds');

{ const r = await run(() => J(FIX));
  ok('it is on the report list as "Accountant (monthly)"', r.w.POS_REPORTS.some((x) => x.k === 'accountant' && x.name === 'Accountant (monthly)'));
  ok('running it asks the mini for /api/reports/accountant with the picked dates, and nothing else', r.asked.length === 1 && r.asked[0] === '/api/reports/accountant?from=2026-11-01&to=2026-11-30');
  ok('the window it ran is echoed back, so no "wrong range" warning', r.w.honored() === true);
  ok('both MICROS sheets, in their order: System Sales Detail, then Tax Totals', r.text.indexOf('System Sales Detail') > 0 && r.text.indexOf('System Sales Detail') < r.text.indexOf('Tax Totals'));
  const order = ['Net Sales', '+ Service Charge', '+ Tax Collected', '= Total Revenue', 'Item Discount', '+ Subtotal Discount', '= Total Discounts', 'Carried Over', '+ Checks Begun', '− Checks Paid', '= Outstanding',
    'Returns', 'Voids', 'Credit Total', 'Change Grand Ttl', 'Rounding Total', 'Grand Total', 'Training Total', 'Mgr Voids', 'Error Corrects', 'Cancel',
    'Gross Receipts', 'Charged Receipts', 'Service Charges', '+ Charged Tips', '+ Cash Tips Decl', '+ Indirect Tips Decl', '= Total Tips', 'Tips Paid', 'Tips Due', '+ Transferred IN', '− Transferred OUT',
    'Order Type', 'Food Sales', 'Charge Tips', 'Deposit Received', 'Gift Cards Sold', '$10 Reward', 'Cash', '− Tips Paid', '− Paid Out', '+ Paid In', '= Cash Due', 'Gift Card Redeem', 'Deposit Redeem', '= Total Payments', 'Labor Category'];
  let at = 0, lost = '';
  for (const l of order) { const i = r.text.indexOf(' ' + l + ' ', at); if (i < 0) { lost = l; break; } at = i; }
  ok('every MICROS line label, in MICROS order (blocks A–H)' + (lost ? ' — lost at "' + lost + '"' : ''), !lost);
  const S = FIX.sales, m = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok('Net Sales shows the mini\'s figure with commas, the MICROS way', r.text.includes('Net Sales ' + m(S.net_sales_cents)));
  ok('"+ Service Charge" is the MICROS one (service charge + charged tips), not the bare service charge', r.text.includes('+ Service Charge ' + m(S.micros_service_charge_cents)));
  ok('discounts and voids carry MICROS\'s minus sign (the mini sends them positive)', r.text.includes('+ Subtotal Discount −' + m(S.subtotal_discount_cents)) && r.text.includes('Voids ' + S.voids.count + ' −' + m(S.voids.cents)));
  ok('⛔ a null figure is "—" with the mini\'s reason, never $0.00', r.text.includes('Grand Total —' + ' MICROS-only counter') && r.text.includes('Training Total — the register has no training mode') && r.text.includes('Item Discount — the register discounts the check, not an item'));
  ok('…a null amount next to a real count keeps the count (Checks Begun: count, — and why)', r.text.includes('+ Checks Begun ' + S.checks_begun.count + ' — the mini prices a check when it closes'));
  ok('card brands null → "—" + "the card brand is not stored with a payment"', r.text.includes('Card brands — the card brand is not stored with a payment'));
  ok('the coverage note sits at the top, before the first sheet', r.text.indexOf('Only checks rung on the new register reach the mini') >= 0 && r.text.indexOf('Only checks rung on the new register') < r.text.indexOf('System Sales Detail'));
  ok('the order-types table: one row per type plus Total', FIX.order_types.every((o) => r.text.includes(' ' + o.type + ' ' + m(o.net_sales_cents))) && /Total \d/.test(r.text));
  ok('a null average (no tables) is "—", not $0.00', r.text.includes(' Takeout ') && /Takeout [^T]*— <|Takeout( [\d.,%]+)+ —/.test(r.text));
  ok('⚠ unmapped menu categories are SHOWN (named, with their dollars), not dropped', FIX.major_groups_unmapped.every((u) => r.text.includes('Unmapped: ' + u.category + ' ' + u.count + ' ' + m(u.cents))) && /Not mapped to a MICROS group yet/.test(r.text));
  ok('tax lines are a LIST from the mini (today one; four after the tax change)', FIX.tax_sheet.taxes.every((t) => r.text.includes(t.name + ' ' + t.type)));
  ok('the tax sheet says why MICROS\'s four lines can\'t be produced, and names them', /cannot be produced/.test(r.text) && r.text.includes('Naperville Liq Add 1%'));
  ok('labor: categories + Total, with % labor/sales', FIX.labor.categories.every((c) => r.text.includes(' ' + c.category + ' ')) && /Labor Category/.test(r.text));
  ok('green summary when every check ties', /✓ All \d+ checks tie/.test(r.text) && !/don’t tie/.test(r.text));
  ok('each exact check reads "✓ ties"', (r.text.match(/✓ ties/g) || []).length === FIX.ties.filter((t) => t.kind === 'exact').length);
  ok('known gaps / MICROS-also-differs are NOT counted as failures, and carry their note', /A check never nets below \$0/.test(r.text) && /MICROS shows this difference too/.test(r.text));
  ok('a Print / Save PDF button', /posAcctPrint\(\)/.test(r.html) && /Print \/ Save PDF/.test(r.html)); }

// ---- a check that does NOT tie ----
{ const f = clone(FIX); const t = f.ties.find((x) => x.name === 'tenders = total payments'); t.right_cents = t.left_cents - 1234; t.diff_cents = 1234; t.ties = false; f.ties_ok = false;
  const r = await run(() => J(f));
  ok('⛔ a check that doesn\'t tie is RED with its difference', /acct-tie-bad[^>]*><td>tenders = total payments/.test(r.html) && r.text.includes('tenders = total payments ✗ off by 12.34'));
  ok('…and the summary at the top turns red ("1 of N checks don\'t tie")', new RegExp('✗ 1 of ' + f.ties.length + ' checks don’t tie').test(r.text) && /acct-tiesum bad/.test(r.html)); }
{ const f = clone(FIX); const t = f.ties.find((x) => x.name === 'order types = net sales'); t.right_cents = t.left_cents + 500; // mini said ties:true, its sides disagree
  const r = await run(() => J(f));
  ok('⛔ a tie the mini marks true but whose sides differ past tolerance is NOT shown green', /acct-tie-bad[^>]*><td>order types = net sales/.test(r.html)); }
{ const f = clone(FIX); const t = f.ties.find((x) => x.name.startsWith('labor %')); t.recomputed_pct = t.shown_pct + 1; t.ties = false;
  const r = await run(() => J(f));
  ok('⛔ a percentage check the mini marks false is RED (no cents sides to compare)', /class="acct-tie-bad"><td>labor %/.test(r.html)); }
{ const f = clone(FIX); f.ties.find((x) => x.name.startsWith('per tax')).right_cents += 40;   // inside its 53¢ tolerance
  const r = await run(() => J(f));
  ok('…but a per-tax rounding gap inside its stated tolerance stays green', !/class="acct-tie-bad"/.test(r.html) && /class="acct-tie-ok"><td>per tax/.test(r.html)); }
{ const f = clone(FIX); f.labor.unmapped_jobs = ['Dishwasher']; f.labor.unrated_hours = 12.5; f.labor.unrated_jobs = 1; f.labor.pay_complete = false;
  const r = await run(() => J(f));
  ok('⚠ an unmapped JOB is named too', /job “Dishwasher”/.test(r.text));
  ok('⚠ unrated hours and an incomplete payroll are said out loud', /12\.50 hrs on 1 job\(s\) with no pay rate/.test(r.text) && /dollars are a floor/.test(r.text)); }
{ const f = clone(FIX); f.tax_sheet.taxes = [{ name: 'Food Tax', type: 'Percent', rate_pct: 8, collected_cents: 100, taxable_cents: 1250, exempt_cents: 0, non_taxable_cents: 0 }, { name: 'Liq Add Tax', type: 'Percent', rate_pct: 8, collected_cents: 50, taxable_cents: 625, exempt_cents: 0, non_taxable_cents: 0 },
  { name: 'Naperville Food', type: 'Percent', rate_pct: 1, collected_cents: 12, taxable_cents: 1250, exempt_cents: 0, non_taxable_cents: 0 }, { name: 'Naperville Liq Add', type: 'Percent', rate_pct: 1, collected_cents: 6, taxable_cents: 625, exempt_cents: 0, non_taxable_cents: 0 }];
  f.taxes = f.tax_sheet.taxes.map(({ type, ...t }) => t);
  const r = await run(() => J(f));
  ok('four tax lines (after the tax change) all render, each with rate and collected', ['Food Tax Percent 8.00 1.00', 'Liq Add Tax Percent 8.00 0.50', 'Naperville Food Percent 1.00 0.12', 'Naperville Liq Add Percent 1.00 0.06'].every((x) => r.text.includes(x)))
  ok('…and block E lists each of them too (tax lines between the groups and Charge Tips)', ['Food Tax 1.00', 'Liq Add Tax 0.50', 'Naperville Food 0.12', 'Naperville Liq Add 0.06'].every((x) => r.text.includes(x))); }

// ---- the range ----
{ const r = await run(() => J(FIX), { from: '2026-12-20', to: '2026-12-20', days: 1, label: 'Tonight' });
  const lm = r.w.month(1);
  ok('opened on the untouched default (Tonight) it runs for LAST MONTH', r.w.range().from === lm.from && r.w.range().to === lm.to && r.asked[0] === '/api/reports/accountant?from=' + lm.from + '&to=' + lm.to); }
{ const r = await run(() => J(FIX), { from: '2026-10-01', to: '2026-10-31', days: null, label: 'October' });
  ok('a month picked first is kept', r.asked[0] === '/api/reports/accountant?from=2026-10-01&to=2026-10-31'); }
{ const r = await run(() => J(FIX), { from: '2026-12-20', to: '2026-12-20', days: 1, label: 'Tonight' }, 'sales');
  ok('other reports keep Tonight (only the accountant switches)', r.w.range().label === 'Tonight'); }

// ---- print ----
{ const r = await run(() => J(FIX)); r.w.print();
  ok('Print opens ONE window straight away and writes the same sheets into it', r.opened.length === 1 && /System Sales Detail/.test(r.win.document.html) && /Tax Totals/.test(r.win.document.html));
  ok('the print copy is letter landscape, black on white, the tax sheet on its own page', /size:letter landscape/.test(r.win.document.html) && /\.acct-page\{break-before:page\}/.test(r.win.document.html) && /--text:#000/.test(r.win.document.html));
  ok('the print title names the period (it becomes the PDF\'s file name)', /<title>Angeli's accountant report 2026-11-01 to 2026-11-30<\/title>/.test(r.win.document.html.replace(/&#39;/g, "'"))); }
{ const src2 = src.slice(src.indexOf('function posAcctPrint()'), src.indexOf('\n}', src.indexOf('function posAcctPrint()')));
  ok('nothing is awaited in posAcctPrint (iPad Safari opens windows only straight out of a tap)', !/\bawait\b/.test(src2) && /window\.open\(/.test(src2)); }

// ---- errors and odd input ----
{ const r = await run(() => J({ error: 'not found' }, 404));
  ok('an older mini (404) says it does not serve the accountant report yet, never an empty report', /does not serve the accountant report yet/.test(r.text)); }
{ const r = await run(() => J({ error: 'from and to are both required' }, 400));
  ok('a refusal shows the mini\'s reason', r.w.posS.rep === null && /both required/.test(r.w.posS.repErr)); }
{ const r = await run(() => J({ error: 'x' }, 401));
  ok('no key: the key message, not an empty report', r.w.posS.rep === null && /key/.test(r.w.posS.repErr)); }
{ const f = clone(FIX); f.discounts = [{ name: '<img src=x onerror=1>', count: 1, cents: 100 }]; f.major_groups_unmapped = [{ category: '<b>x', count: 1, cents: 1 }]; f.ties[0].name = '<i>t'; f.nulls['sales.grand_total_cents'] = '<script>';
  const r = await run(() => J(f));
  ok('odd values from the mini are escaped', !/<img src=x|<b>x|<i>t|<script>/.test(r.html)); }
{ const f = clone(FIX); delete f.nulls['sales.cancel'];
  const r = await run(() => J(f));
  ok('a null with no reason given still reads "—", with "not available"', r.text.includes('Cancel — not available')); }
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
