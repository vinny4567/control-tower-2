// LABOR report — POS → Reports → Labor. Vinny 12/01: "then i want laid out like this , job, rate,
// hrs, ot hrs pay" / "left to right".
//
//     node tools/check-labor.mjs
//
// RUN, not read: the real posRepLabor and its cell helpers are lifted out of index.html and fed
// the shape Jarvis's mini serves: people[{name, emp_id, open_shifts, regular, ot, pay_cents,
// jobs[{job, rate_cents, regular, ot, pay_cents}]}], totals{hours, regular, ot, pay, payComplete,
// people, openShifts}. Made-up names — this repo is public.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', src.indexOf(')', i));
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1) + '\n'; }
  }
  throw new Error('unbalanced ' + name);
};
const moneyLine = src.match(/const posRepMoney=.*;/)[0];
const longSay = src.slice(src.indexOf('const POS_LONG_SAY='), src.indexOf('};', src.indexOf('const POS_LONG_SAY=')) + 2);   // …and says how a shift over 16 h counts (check-long-shifts.mjs)
const autoSay = src.slice(src.indexOf('const POS_AUTO_SAY='), src.indexOf('}};', src.indexOf('const POS_AUTO_SAY=')) + 3);   // the report also names the clock-outs the mini filed (check-auto-clockout.mjs)
const EXACT = src.includes('function posLabExact(') ? grab('tipHrs2') + src.match(/const POS_LAB_OLD=.*\n/)[0] + grab('posLabExact') : '';   // the report reads the mini's exact time and pay (check-labor-exact.mjs)
const L = new Function(`
  function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  ${moneyLine}
  const posCardCss='card';
  const posRepEmpty=(m)=>'EMPTY:'+m;
  const posRepMissing=(w,t)=>'MISSING:'+w;
  ${grab('posLabHrs')}${grab('posLabOt')}${grab('posLabPay')}${grab('posLabPct')}${grab('posLabNet')}${grab('posLabPctColor')}${longSay}${grab('posLongHow')}${grab('posLongShifts')}${grab('posLongMark')}
  ${autoSay}${grab('posFlagged')}${grab('posAutoRule')}${grab('posAutoShifts')}${EXACT}${grab('posRepLabor')}
  return {posLabHrs,posLabOt,posLabPay,posRepLabor};`)();

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const strip = (h) => h.replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').split('|').map((x) => x.trim()).filter(Boolean);

const LB = { people: [
  { name: 'Alex Server', emp_id: 11, open_shifts: 0, regular: 38.5, ot: 2.5, pay_cents: 61263,
    jobs: [{ job: 'Server', rate_cents: 1500, regular: 30, ot: 2.5, pay_cents: 50063 },
           { job: 'Host', rate_cents: 1400, regular: 8.5, ot: 0, pay_cents: 11900 }] },
  { name: 'Blair Cook', emp_id: 12, open_shifts: 1, regular: 20, ot: 0, pay_cents: null,
    jobs: [{ job: 'Line', rate_cents: null, regular: 20, ot: 0, pay_cents: null }] },
], totals: { hours: 60.75, regular: 58.5, ot: 2.25, pay: 61263, payComplete: false, people: 2, openShifts: 1 } };
// the register's sales report as the mini sends it: gross AND net_sales_cents (angelis-pos reports.js) — the % is of NET
const html = L.posRepLabor({ labor: LB, sales: { gross_cents: 400000, net_sales_cents: 372000 } });
const cells = strip(html);

// ── the order, left to right ───────────────────────────────────────────────────────────────
{
  const h = cells.indexOf('WHO');
  ok('⛔ header reads WHO | JOB | RATE | HRS | OT HRS | PAY', cells.slice(h, h + 6).join('|') === 'WHO|JOB|RATE|HRS|OT HRS|PAY');
  const s = cells.indexOf('Server');
  ok('⛔ a job row reads job | rate | hrs | ot hrs | pay', cells.slice(s, s + 5).join('|') === 'Server|$15.00|30.00|2.50|$500.63');
  const ho = cells.indexOf('Host');
  ok('a job with no OT leaves OT HRS blank (not 0.00)', cells.slice(ho, ho + 4).join('|') === 'Host|$14.00|8.50|$119.00');
  const a = cells.indexOf('Alex Server');
  ok('⛔ the person line reads name | n jobs | hrs | ot hrs | pay (rate blank)', cells.slice(a, a + 5).join('|') === 'Alex Server|2 jobs|38.50|2.50|$612.63');
}
// ── unknown is "—", never 0 ────────────────────────────────────────────────────────────────
{
  const b = cells.indexOf('Blair Cook');
  ok('⛔ an open shift gets its ⚠ on the person line', cells[b + 1] === '⚠');
  ok('⛔ ONE job → ONE line: name ⚠ | job | rate | hrs | pay, unknown rate and pay "—" (never $0.00)', cells.slice(b, b + 6).join('|') === 'Blair Cook|⚠|Line|—|20.00|—');
  ok('⛔ …and no ↳ job line repeats it (Vinny 12/01: "why are these numbers listed twice")', cells.filter((x) => x === 'Line').length === 1 && cells.slice(b).indexOf('↳') === -1);
  ok('…and nowhere in the report does an unknown print $0.00', !html.includes('$0.00'));
}
{
  // an older mini: no person-level regular/ot/pay at all
  const old = L.posRepLabor({ labor: { people: [{ name: 'Casey Old', emp_id: 13, jobs: [{ job: 'Server', rate_cents: 1500, regular: 5 }, { job: 'Bar', rate_cents: null }] }], totals: { hours: 5 } }, sales: null });
  const c = strip(old), i = c.indexOf('Casey Old');
  ok('⛔ a missing person HRS → "—" (the bold 0 Vinny saw is gone)', c.slice(i + 1, i + 3).join('|') === '2 jobs|—' && !/>0</.test(old));
  ok('⛔ on a ↳ line, an unknown rate is "—" (never $0.00) and missing hours are "—", not blank', (() => { const j = c.indexOf('Bar', i); return c.slice(j, j + 4).join('|') === 'Bar|—|—|—'; })());
  ok('a job with no pay_cents → "—"', (() => { const j = c.indexOf('Server', i); return c.slice(j, j + 4).join('|') === 'Server|$15.00|5.00|—'; })());
}
// ── one job = one line (Vinny's own screenshot, 12/01) ─────────────────────────────────────
{
  const h = L.posRepLabor({ labor: { people: [{ name: 'Dana Bar', emp_id: 21, regular: 40.65, ot: 18.83, pay_cents: 62006,
    jobs: [{ job: 'Bartender', rate_cents: 900, regular: 40.65, ot: 18.83, pay_cents: 62006 }] }], totals: { hours: 59.48, ot: 18.83, pay: 62006 } } });
  const c = strip(h), d = c.indexOf('Dana Bar');
  ok('⛔ 40.65 / 18.83 / $620.06 appear ONCE in the rows, on the name line', c.slice(d, d + 6).join('|') === 'Dana Bar|Bartender|$9.00|40.65|18.83|$620.06' && c.slice(d).filter((x) => x === '40.65').length === 1 && c.slice(d).filter((x) => x === '$620.06').length === 1);
  ok('no ↳ line for a one-job person', !h.includes('↳'));
}
{
  // an older mini with no person-level figures: the single job's own figures fill the line
  const h = L.posRepLabor({ labor: { people: [{ name: 'Eli Old', emp_id: 22, jobs: [{ job: 'Host', rate_cents: 1400, regular: 6, ot: 1, pay_cents: 10500 }] }], totals: {} } });
  const c = strip(h), e = c.indexOf('Eli Old');
  const p = strip(L.posRepLabor({ labor: { people: [{ name: 'Fay Mix', emp_id: 23, regular: 7, ot: 0, pay_cents: 9800, jobs: [{ job: 'Host', rate_cents: 1400, regular: 6, pay_cents: 8400 }] }], totals: {} } }));
  ok('the mini\'s own person total wins over the job row when both are sent', p.slice(p.indexOf('Fay Mix'), p.indexOf('Fay Mix') + 5).join('|') === 'Fay Mix|Host|$14.00|7.00|$98.00');
  ok('one job, no person totals → the job\'s own hrs / ot / pay, not "—"', c.slice(e, e + 6).join('|') === 'Eli Old|Host|$14.00|6.00|1.00|$105.00');
}
{
  const a = cells.indexOf('Alex Server'), b = cells.indexOf('Blair Cook');
  ok('⛔ 2+ jobs still get a total line plus one ↳ line per job', cells.slice(a, b).filter((x) => x === '↳').length === 2);
}
// ── header ─────────────────────────────────────────────────────────────────────────────────
ok('totals: 60.75 hrs · 2.25 OT', /60\.75 hrs · 2\.25 OT/.test(html));
ok('totals: pay with the * floor marker when payComplete is false', /\$612\.63<span[^>]*>\*<\/span>/.test(html));
ok('⭐ totals: labor % of NET sales (61263 / 372000 = 16.5%), not of gross (15.3%) — the mini’s rule: the accountant report and the register divide by net', /16\.5% of net sales/.test(html) && !/15\.3%/.test(html));
{ const pctOf = (sales) => { const h = L.posRepLabor({ labor: LB, sales }); return /% of/.test(h) ? ((h.match(/([\d.]+)% of net sales/) || [])[1] || 'some other %') : null; };
  ok('⛔ a sales answer with no net_sales_cents (an older mini): no % at all — never the gross % in its place', pctOf({ gross_cents: 400000 }) === null);
  ok('⛔ …net sales of 0 or less (a night of refunds), or not a number: no %', [0, -500, '372000', null, NaN].every((n) => pctOf({ gross_cents: 400000, net_sales_cents: n }) === null));
  ok('…no sales answer at all: no %', pctOf(undefined) === null && pctOf(null) === null);
  ok('…no pay yet: no %', /% of/.test(L.posRepLabor({ labor: { ...LB, totals: { ...LB.totals, pay: 0 } }, sales: { net_sales_cents: 372000 } })) === false); }
ok('open-shifts banner', /1 shift never punched out/.test(html));
// ── cell helpers ──────────────────────────────────────────────────────────────────────────
ok('hrs: 0 is a real 0.00, null/undefined/"" → —', L.posLabHrs(0) === '0.00' && [null, undefined, ''].every((v) => /—/.test(L.posLabHrs(v))));
ok('ot: >0 shows, 0 / null blank', L.posLabOt(1.5) === '1.50' && L.posLabOt(0) === '' && L.posLabOt(null) === '');
ok('⛔ pay: 0 cents is $0.00 (a real zero), null / string → —', L.posLabPay(0) === '$0.00' && /—/.test(L.posLabPay(null)) && /—/.test(L.posLabPay('1500')));
{
  let threw = null;
  try { L.posRepLabor({ labor: { people: [{ name: 7, emp_id: 1, jobs: [{ job: 5, rate_cents: 1, regular: 1 }, { job: 6, rate_cents: 1, regular: 1 }] }], totals: {} } }); } catch (e) { threw = e; }
  ok('⛔ a number where a name is expected does not crash the report (esc() throws on a number)', threw === null);
}
ok('names escaped', !L.posRepLabor({ labor: { people: [{ name: '<b>x</b>', jobs: [] }], totals: {} } }).includes('<b>x</b>'));
ok('no people → empty', /^EMPTY:/.test(L.posRepLabor({ labor: { people: [], totals: {} } })));
ok('no endpoint → missing', /^MISSING:/.test(L.posRepLabor({ labor: null })));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
