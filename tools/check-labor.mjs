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
const L = new Function(`
  function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  ${moneyLine}
  const posCardCss='card';
  const posRepEmpty=(m)=>'EMPTY:'+m;
  const posRepMissing=(w,t)=>'MISSING:'+w;
  ${grab('posLabHrs')}${grab('posLabOt')}${grab('posLabPay')}${grab('posRepLabor')}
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
const html = L.posRepLabor({ labor: LB, sales: { gross_cents: 400000 } });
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
  ok('⛔ a person whose pay is unknown → "—", never $0.00', cells.slice(b + 2, b + 4).join('|') === '20.00|—');
  const ln = cells.indexOf('Line');
  ok('⛔ an unknown rate and its pay → "—", never $0.00', cells.slice(ln, ln + 4).join('|') === 'Line|—|20.00|—');
  ok('…and nowhere in the report does an unknown print $0.00', !html.includes('$0.00'));
}
{
  // an older mini: no person-level regular/ot/pay at all
  const old = L.posRepLabor({ labor: { people: [{ name: 'Casey Old', emp_id: 13, jobs: [{ job: 'Server', rate_cents: 1500, regular: 5 }, { job: 'Bar', rate_cents: 1600 }] }], totals: { hours: 5 } }, sales: null });
  const c = strip(old), i = c.indexOf('Casey Old');
  ok('⛔ a missing person HRS → "—" (the bold 0 Vinny saw is gone)', c.slice(i + 1, i + 3).join('|') === '2 jobs|—' && !/>0</.test(old));
  ok('⛔ a job the mini sent no hours for → HRS "—", not blank', (() => { const j = c.indexOf('Bar', i); return c.slice(j, j + 4).join('|') === 'Bar|$16.00|—|—'; })());
  ok('a job with no pay_cents → "—"', (() => { const j = c.indexOf('Server', i); return c.slice(j, j + 4).join('|') === 'Server|$15.00|5.00|—'; })());
}
// ── header ─────────────────────────────────────────────────────────────────────────────────
ok('totals: 60.75 hrs · 2.25 OT', /60\.75 hrs · 2\.25 OT/.test(html));
ok('totals: pay with the * floor marker when payComplete is false', /\$612\.63<span[^>]*>\*<\/span>/.test(html));
ok('totals: labor % of sales (61263 / 400000 = 15.3%)', /15\.3% of sales/.test(html));
ok('open-shifts banner', /1 shift never punched out/.test(html));
// ── cell helpers ──────────────────────────────────────────────────────────────────────────
ok('hrs: 0 is a real 0.00, null/undefined/"" → —', L.posLabHrs(0) === '0.00' && [null, undefined, ''].every((v) => /—/.test(L.posLabHrs(v))));
ok('ot: >0 shows, 0 / null blank', L.posLabOt(1.5) === '1.50' && L.posLabOt(0) === '' && L.posLabOt(null) === '');
ok('⛔ pay: 0 cents is $0.00 (a real zero), null / string → —', L.posLabPay(0) === '$0.00' && /—/.test(L.posLabPay(null)) && /—/.test(L.posLabPay('1500')));
{
  let threw = null;
  try { L.posRepLabor({ labor: { people: [{ name: 7, emp_id: 1, jobs: [{ job: 5, rate_cents: 1, regular: 1 }] }], totals: {} } }); } catch (e) { threw = e; }
  ok('⛔ a number where a name is expected does not crash the report (esc() throws on a number)', threw === null);
}
ok('names escaped', !L.posRepLabor({ labor: { people: [{ name: '<b>x</b>', jobs: [] }], totals: {} } }).includes('<b>x</b>'));
ok('no people → empty', /^EMPTY:/.test(L.posRepLabor({ labor: { people: [], totals: {} } })));
ok('no endpoint → missing', /^MISSING:/.test(L.posRepLabor({ labor: null })));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
