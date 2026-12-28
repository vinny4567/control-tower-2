// SHIFTS OVER 16 H — POS-UI #15 (Jarvis 12/23): a time card whose clock-out came more than 16 h after its clock-in
// is FLAGGED by the mini instead of counting hundreds of hours. The Watch Tower shows that flag where it shows an
// unpunched shift today: the Tips tab's "Pull hours from POS", POS → Reports → Labor (and the Net sales labor tile),
// and the time-sheet checks, beside their own 14 h check. Display only: no hours, pay or rate is changed by it.
//
//     node tools/check-long-shifts.mjs
//
// RUN, not read: the real functions are lifted out of index.html and fed the shape the mini will send (Jarvis's
// contract, 12/23): totals.longShifts, people[].long_shifts, and shifts[] rows with long:true + span_hours. A mini
// without #15 sends none of them, and then nothing shows. Made-up names — this repo is public.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const has = (name) => src.indexOf('function ' + name + '(') !== -1;
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', src.indexOf(')', i));
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1) + '\n';
};
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); let depth = 0, k = src.indexOf('{', i);
  for (; k < src.length; k++) { if (src[k] === '{') depth++; else if (src[k] === '}') { depth--; if (depth === 0) break; } }
  return src.slice(i, src.indexOf(';', k) + 1); };
const strip = (h) => h.replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').split('|').map((x) => x.trim()).filter(Boolean);

// On a page from before this change there is no posLongShifts. A stand-in that finds nothing keeps every block
// below RUNNING, so that page fails by assertion, never by a crash.
ok('posLongShifts is on the page', has('posLongShifts'));
const LONG_SRC = has('posLongShifts') ? grab('posLongShifts') : 'function posLongShifts(){return {count:0,items:[],text:""};}\n';
const P = new Function(LONG_SRC + 'return posLongShifts;')();
// The report and the pull also name the clock-outs the mini filed itself (check-auto-clockout.mjs): the real functions, lifted beside it.
const AUTO_SRC = has('posAutoShifts') ? grabConst('POS_AUTO_SAY') + '\n' + grab('posFlagged') + grab('posAutoRule') + grab('posAutoShifts') : '';
const LOOK = 'over 16 h need a look: fix the clock-out at the register before payroll';
const SUB = 'Those hours are counted as punched in the table below, so the totals include them until the clock-out is fixed.';
// POS-UI 12/23: what ships now only FLAGS a long shift; its hours still count as punched. No surface may say otherwise.
const NOZERO = /not counted|\b0 h\b|\b0 hours/i;
const at = (y, m, d, h, mi) => new Date(y, m - 1, d, h, mi).getTime();

// The mini's body: two shifts flagged (one carries its business day, one only its clock-in time), one ordinary shift.
const BODY = {
  people: [
    { emp_id: 41, name: 'Alex Example', long_shifts: 1, open_shifts: 0, regular: 30, ot: 0, pay_cents: 45000, jobs: [{ job: 'Server', rate_cents: 1500, regular: 30, ot: 0, pay_cents: 45000 }] },
    { emp_id: 42, name: 'Blair Example', long_shifts: 1, open_shifts: 0, regular: 20, ot: 0, pay_cents: null, jobs: [{ job: 'Line', rate_cents: null, regular: 20, ot: 0, pay_cents: null }] },
    { emp_id: 43, name: 'Casey Example', open_shifts: 0, regular: 10, ot: 0, pay_cents: 14000, jobs: [{ job: 'Host', rate_cents: 1400, regular: 10, ot: 0, pay_cents: 14000 }] },
  ],
  shifts: [
    { emp_id: 41, date: '2026-12-03', in: at(2026, 12, 3, 17, 0), out: at(2026, 12, 14, 17, 0), job: 'Server', hours: 264, edited: false, open: false, long: true, span_hours: 264 },
    { emp_id: 42, in: at(2026, 12, 9, 8, 0), out: at(2026, 12, 10, 1, 30), job: 'Line', hours: 17.5, edited: false, open: false, long: true, span_hours: 17.5 },
    { emp_id: 43, date: '2026-12-04', in: at(2026, 12, 4, 11, 0), out: at(2026, 12, 4, 21, 0), job: 'Host', hours: 10, edited: false, open: false },
  ],
  totals: { hours: 60, regular: 60, ot: 0, pay: 59000, payComplete: false, people: 3, openShifts: 0, longShifts: 2 },
};
// The same body from a mini without #15: no flag, no span, no counts.
const plain = (b) => JSON.parse(JSON.stringify(b, (k, v) => (k === 'long' || k === 'span_hours' || k === 'long_shifts' || k === 'longShifts') ? undefined : v));
const first = (r) => (r && r.items && r.items[0]) || {};

// ── A. what the flag says, named ─────────────────────────────────────────────────────────────────────────────────────
{
  const r = P(BODY);
  ok('⛔ two flagged shifts: "2 shifts over 16 h need a look: fix the clock-out at the register before payroll", naming the person, the day and the span',
    r.count === 2 && r.text === '2 ' + 'shifts ' + LOOK + ' — Alex Example 12/3 (264 h); Blair Example 12/9 (17.5 h)');
  ok('…a shift row with no name takes the report\'s own name for that emp_id, and a row with no date takes its clock-in\'s day', /Blair Example 12\/9/.test(r.text));
  const one = P({ ...BODY, people: BODY.people.slice(0, 1), shifts: BODY.shifts.slice(0, 1), totals: { longShifts: 1 } });
  ok('one shift: "1 shift … needs a look" (not "shifts … need")', one.count === 1 && one.text.startsWith('1 shift over 16 h needs a look: fix the clock-out at the register before payroll — Alex Example 12/3 (264 h)'));
  ok('⛔ a mini without #15 (no flag, no span, no counts): nothing — count 0, no words', P(plain(BODY)).count === 0 && P(plain(BODY)).text === '');
  ok('…nor from no body, null, a string or a number', [undefined, null, 'x', 5, {}].every((b) => P(b).count === 0 && P(b).text === ''));
  const loose = P({ people: [{ emp_id: 1, name: 'Dana Example' }], shifts: [{ emp_id: 1, long: 'true', span_hours: 30 }, { emp_id: 1, long: 1, span_hours: 30 }], totals: {} });
  ok('⛔ only long:true flags a row — "true" or 1 is not the mini\'s flag', loose.count === 0);
  const counts = P({ people: [{ emp_id: 5, name: 'Dana Example', long_shifts: 2, jobs: [] }], shifts: [], totals: { longShifts: 2 } });
  ok('a mini that sends only the per-person count: the person is named with how many', counts.count === 2 && counts.text === '2 shifts ' + LOOK + ' — Dana Example (2 shifts)');
  const more = P({ people: [{ emp_id: 41, name: 'Alex Example', long_shifts: 3 }], shifts: [BODY.shifts[0]], totals: { longShifts: 3 } });
  ok('…and a count above the flagged rows names the rest, so the number on top matches the names under it', more.count === 3 && more.text.endsWith('— Alex Example 12/3 (264 h); Alex Example (2 shifts)'));
  const tot = P({ ...BODY, totals: { longShifts: 5 } });
  ok('⛔ totals.longShifts above what is listed: the count is the mini\'s total, never fewer', tot.count === 5 && tot.text.startsWith('5 shifts ' + LOOK + ' — Alex Example 12/3 (264 h)'));
  const span = (v) => first(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, date: '2026-12-03', long: true, span_hours: v }] }));
  ok('⛔ a span that is missing, not a number, 0 or negative prints no "( h)" at all — never "(NaN h)"', [undefined, null, 'abc', 0, -3, NaN].every((v) => span(v).span === null) && !/NaN|\( h\)/.test(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, date: '2026-12-03', long: true, span_hours: 'abc' }] }).text));
  ok('⛔ …and a real one is shown as the mini sends it, to 0.01, so it reads the same as the register (264.04, 17.46; 17.456 → 17.46)', span(264.04).span === 264.04 && span(17.46).span === 17.46 && span(17.456).span === 17.46);
  const nodate = first(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, long: true, span_hours: 20 }] }));
  ok('no business day and no clock times: no date, still named', nodate.name === 'Alex Example' && nodate.date === '');
  const outOnly = first(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, out: at(2026, 12, 7, 2, 0), long: true, span_hours: 20 }] }));
  ok('…only a clock-out time: the day comes from it', outOnly.date === '12/7');
  const many = P({ people: [1, 2, 3, 4, 5, 6].map((i) => ({ emp_id: i, name: 'Person ' + i })), shifts: [1, 2, 3, 4, 5, 6].map((i) => ({ emp_id: i, date: '2026-12-0' + i, long: true, span_hours: 20 })) });
  ok('six flagged shifts: all six counted, four named, then "…"', many.count === 6 && many.text.endsWith('Person 4 12/4 (20 h) …') && !/Person 5/.test(many.text));
  const named = P(BODY, (eid, n) => 'Staff ' + eid);
  ok('⛔ a caller\'s own names win (the Tips pull names people the way its grid does)', named.text.endsWith('— Staff 41 12/3 (264 h); Staff 42 12/9 (17.5 h)'));
  let threw = null, num = null;
  try { num = P({ people: [{ emp_id: 9, name: 7, long_shifts: 1 }], shifts: [] }); } catch (e) { threw = e; }
  ok('a number where a name is expected does not crash, and comes back as text', threw === null && first(num).name === '7');
}

// ── B. POS → Reports → Labor ─────────────────────────────────────────────────────────────────────────────────────────
const moneyLine = src.match(/const posRepMoney=.*;/)[0];
const R = new Function(`
  function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  ${moneyLine}
  const posCardCss='card';
  const posRepEmpty=(m)=>'EMPTY:'+m;
  const posRepMissing=(w,t)=>'MISSING:'+w;
  const posRange=()=>({to:'2026-12-14'}),posBizToday=()=>'2026-12-20';
  const posStat=(label,value,sub)=>'STAT|'+label+'|'+value+'|'+sub;
  ${grab('posLabHrs')}${grab('posLabOt')}${grab('posLabPay')}${grab('posLabPct')}${grab('posLabNet')}${grab('posLabPctColor')}${LONG_SRC}${AUTO_SRC}
  ${grab('posRepLabor')}${grab('posNsLaborHTML')}
  return {posRepLabor,posNsLaborHTML};`)();
{
  const html = R.posRepLabor({ labor: BODY, sales: { net_sales_cents: 500000 } });
  const c = strip(html);
  ok('⛔ the report says it, beside the unpunched-shift banner: "⚠ 2 shifts over 16 h need a look … — Alex Example 12/3 (264 h); Blair Example 12/9 (17.5 h)"',
    c.includes('⚠ 2 shifts ' + LOOK + ' — Alex Example 12/3 (264 h); Blair Example 12/9 (17.5 h)'));
  ok('⛔ …and that those hours ARE in the table and its totals until the clock-out is fixed (POS-UI 12/23: what ships now counts a long shift as punched)', c.includes(SUB));
  const banner = c.filter((x) => x.includes(LOOK) || x === SUB).join(' ');
  ok('⛔ …never "not counted" or "0 h": the hours rule is Vinny\'s pick, and until then the mini counts them', banner.length > 0 && !NOZERO.test(banner));
  const a = c.indexOf('Alex Example', c.indexOf('WHO')), b = c.indexOf('Blair Example', c.indexOf('WHO')), k = c.indexOf('Casey Example', c.indexOf('WHO'));
  ok('⛔ the person\'s own line carries "16h+" right after the name — Alex and Blair, not Casey', c[a + 1] === '16h+' && c[b + 1] === '16h+' && c[k + 1] !== '16h+');
  const plainHtml = R.posRepLabor({ labor: plain(BODY), sales: { net_sales_cents: 500000 } });
  const drop = (cells) => cells.filter((x) => x !== '16h+' && !x.includes(LOOK) && x !== SUB);
  ok('⛔ the hours, rates and pay in the table are exactly the mini\'s, flag or no flag (only the banner and the marks differ)', JSON.stringify(drop(c)) === JSON.stringify(strip(plainHtml)));
  ok('…a mini without #15: no banner and no mark', !plainHtml.includes('over 16 h') && !plainHtml.includes('16h+'));
  const evil = R.posRepLabor({ labor: { people: [{ emp_id: 1, name: '<b>Evil</b>', long_shifts: 1, jobs: [] }], shifts: [{ emp_id: 1, date: '2026-12-03', long: true, span_hours: 20 }], totals: { longShifts: 1 } } });
  ok('names in the banner are escaped', evil.includes('&lt;b&gt;Evil&lt;/b&gt; 12/3 (20 h)') && !evil.includes('<b>Evil</b>'));
  const tile = R.posNsLaborHTML({ labor: BODY, sales: { net_sales_cents: 500000 } });
  ok('⛔ the Net sales labor tile says it too: "2 shifts over 16 h — fix the clock-out at the register before payroll"', tile.includes('2 shifts over 16 h — fix the clock-out at the register before payroll'));
  ok('…one shift: "1 shift over 16 h"', R.posNsLaborHTML({ labor: { ...BODY, totals: { ...BODY.totals, longShifts: 1 }, shifts: BODY.shifts.slice(0, 1), people: [{ ...BODY.people[0] }, { ...BODY.people[1], long_shifts: 0 }, BODY.people[2]] } }).includes('>1 shift over 16 h — fix'));
  ok('…and nothing from a mini without #15', !R.posNsLaborHTML({ labor: plain(BODY) }).includes('over 16 h'));
}

// ── C. the Tips tab's "Pull hours from POS" ──────────────────────────────────────────────────────────────────────────
const STAFF = {
  'chris lee': { key: 'chris lee', pid: 'c1', name: 'Chris Lee', register: { emp_id: 5 } },
  'ana busser': { key: 'ana busser', pid: 'a1', name: 'Ana Busser', register: { emp_id: 31 } },
};
function world({ labor, state = {} }) {
  const ctx = { status: [] };
  new Function('ctx', `
    let staffS={people:${JSON.stringify(STAFF)},aliases:{}};
    let tipsState=Object.assign({start:new Date(2026,10,16),end:new Date(2026,10,29),hours:{},busserSplit:{},busserSplitByDay:{},punches:[]},${JSON.stringify(state)});
    tipsState.start=new Date(2026,10,16);tipsState.end=new Date(2026,10,29);
    let tipsGen=1;
    const posS={srv:'http://mini'};
    const TIPS_LOG_URL='https://log',TIPS_LOG_KEY=()=>'k';const schedFetch=(...a)=>fetch(...a);
    async function posSrv(){return {ok:true,status:200,body:${JSON.stringify(labor)}};}
    async function fetch(){return {ok:true,json:async()=>({log:[]})};}
    function tipsSetStatus(s,c){ctx.status.push({s,c});}
    function tipsSaveHoursSoon(){} function tipsActive(){return false;} function tipsRedraw(){} function tipsScanTimesheets(){}
    function esc(s){return String(s);} function tipMoney(v){return '$'+v;}
    const TIP_NAME_ALIASES={},TIP_ROSTER_CANON={};
    function tipNormKey(n){return String(n||'').toLowerCase().trim();}
    ${grab('tipCanon')}
    ${grab('tipEnsureRange')}${grab('tipDays')}${grab('tipISO')}${grab('tipDayLabel')}
    ${grab('staffKeyOf')}${grab('staffResolveForTips')}
    ${grab('tipsStaffByEmpId')}${grab('tipsPosPersonName')}${grab('tipsComputeBusserSplit')}${grab('tipsApplyPosSplit')}
    ${grab('tipsMergeMicros')}${LONG_SRC}${AUTO_SRC}${grab('tipsPullFromPos')}
    ${grabConst('TS_RULES')}
    ${grab('tsDec')}${grab('tsLen')}${grab('tsFmt')}${grab('tsCheckRow')}${grab('tsCheckAll')}
    ctx.pull=tipsPullFromPos;ctx.check=tsCheckRow;ctx.checkAll=tsCheckAll;ctx.st=()=>tipsState;ctx.rules=TS_RULES;ctx.len=tsLen;
  `)(ctx);
  return ctx;
}
// A shift clocked in at 5pm on 11/18 and out at 6pm on 11/29: the punch keeps 17:00 → 18:00, which reads as 1 h.
const LABOR = {
  people: [
    { emp_id: 5, name: 'C. Lee on the register', long_shifts: 1, open_shifts: 0, jobs: [{ job: 'Server', regular: 30, ot: 2, rate_cents: 1500 }] },
    { emp_id: 31, name: 'Ana Busser', open_shifts: 0, jobs: [{ job: 'Busser', regular: 12, ot: 0, rate_cents: null }] },
  ],
  shifts: [
    { emp_id: 5, date: '2026-11-18', in: at(2026, 11, 18, 17, 0), out: at(2026, 11, 29, 18, 0), job: 'Server', hours: 265, edited: false, open: false, long: true, span_hours: 265 },
    { emp_id: 31, date: '2026-11-19', in: at(2026, 11, 19, 16, 0), out: at(2026, 11, 19, 22, 0), job: 'Busser', hours: 6, edited: false, open: false },
  ],
  totals: { longShifts: 1, openShifts: 0 }, tip_name_collisions: [],
};
const pull = async (labor) => { const w = world({ labor, state: { busserSplit: { x: 1 } } }); await w.pull(); return w; };
{
  const w = await pull(LABOR), last = w.status[w.status.length - 1] || {};
  ok('⛔ the pull says it, by the name the Hours grid uses (Staff\'s, by emp_id — not the register\'s): "⚠ 1 shift over 16 h needs a look: fix the clock-out at the register before payroll — Chris Lee 11/18 (265 h)"',
    String(last.s).includes('⚠ 1 shift over 16 h needs a look: fix the clock-out at the register before payroll — Chris Lee 11/18 (265 h)'));
  const p = await pull(plain(LABOR)), plast = p.status[p.status.length - 1] || {};
  ok('⛔ …in amber, where the same pull without the flag is green (so the amber is the long shift\'s doing)', last.c === '#fbbf24' && plast.c === '#34d399');
  ok('…a mini without #15: no word of it', !String(plast.s).includes('over 16 h'));
  ok('⛔ the hours filled in are the mini\'s, flag or no flag (Chris Lee Server 30 + 2 OT either way)', JSON.stringify(w.st().hours) === JSON.stringify(p.st().hours) && JSON.stringify(w.st().hours).includes('30'));
  const pc = w.st().punches.find((x) => x.name === 'Chris Lee'), pa = w.st().punches.find((x) => x.name === 'Ana Busser');
  ok('⛔ the flagged shift\'s punch keeps the flag and its span (17:00 → 18:00, long, 265 h), saved with the punches', !!pc && pc.inTime === '17:00' && pc.outTime === '18:00' && pc.long === true && pc.spanH === 265);
  ok('…an ordinary punch gets neither key, and nor does any punch from a mini without #15', !!pa && !('long' in pa) && !('spanH' in pa) && p.st().punches.every((x) => !('long' in x) && !('spanH' in x)));
  const str = await pull({ ...LABOR, people: [{ ...LABOR.people[0], long_shifts: 0 }, LABOR.people[1]], shifts: [{ ...LABOR.shifts[0], long: 'true' }, LABOR.shifts[1]], totals: {} });
  ok('⛔ only long:true flags a punch — "true" from the mini is not the flag', str.st().punches.every((x) => !('long' in x) && !('spanH' in x)) && !String((str.status[str.status.length - 1] || {}).s).includes('over 16 h'));
  const open = await pull({ ...LABOR, people: [LABOR.people[0], { ...LABOR.people[1], open_shifts: 1 }] }), olast = open.status[open.status.length - 1] || {};
  ok('with an unpunched shift as well, the status names both', /unfinished shift/.test(olast.s) && String(olast.s).includes('1 shift over 16 h needs a look'));
  // POS-UI 12/23: a shift still clocked in is flagged too once it passes 16 h; its span runs from the clock-in to now.
  const openLong = { ...LABOR, people: [{ ...LABOR.people[0], open_shifts: 1 }, LABOR.people[1]], shifts: [{ ...LABOR.shifts[0], out: null, open: true, hours: 18.25, span_hours: 18.25 }, LABOR.shifts[1]] };
  const ol = await pull(openLong), olst = ol.status[ol.status.length - 1] || {};
  const opc = ol.st().punches.find((x) => x.name === 'Chris Lee');
  ok('⛔ a shift still clocked in past 16 h: its punch keeps the flag and the span with no clock-out, and the status names it beside the unfinished shift',
    !!opc && opc.long === true && opc.spanH === 18.25 && opc.outTime === '' && /unfinished shift/.test(olst.s)
    && String(olst.s).includes('1 shift over 16 h needs a look: fix the clock-out at the register before payroll — Chris Lee 11/18 (18.25 h)'));
  const olc = ol.checkAll([], ol.st().punches).find((x) => x.rule === 'posLong') || {};
  ok('⛔ …and the time-sheet checks say it is still clocked in, never "to clock-out —": "18.25 h since clock-in 5:00pm, still clocked in"', olc.detail === '18.25 h since clock-in 5:00pm, still clocked in');
  ok('…no surface of the pull says "not counted" or "0 h"', !NOZERO.test(String(last.s)) && !NOZERO.test(String(olst.s)));
  const found = w.checkAll([], w.st().punches).filter((x) => x.rule === 'posLong');
  ok('⛔ the time-sheet checks then name it for Chris Lee: "265 h from clock-in 5:00pm to clock-out 6:00pm"', found.length === 1 && found[0].name === 'Chris Lee' && found[0].detail === '265 h from clock-in 5:00pm to clock-out 6:00pm');
}

// ── D. the time-sheet checks: the register's flag beside the 14 h check, which stays as it is ──────────────────────
{
  const w = world({ labor: LABOR });
  const rules = (row) => w.check({ name: 'Chris Lee', date: '11/18', job: 'Server', src: 'pos', ...row }, 'Restaurant', null).map((x) => x.rule);
  const lp = w.check({ name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '18:00', long: true, spanH: 265 }, 'Restaurant', null).find((x) => x.rule === 'posLong') || {};
  ok('⛔ a flagged punch is a HIGH check (it changes pay), with the mini\'s span and the times', lp.sev === 'high' && lp.detail === '265 h from clock-in 5:00pm to clock-out 6:00pm');
  ok('…saying what to do: fix the clock-out at the register before payroll', /fix the clock-out at the register before payroll/.test(lp.why || ''));
  ok('⛔ 17:00 → 18:00 flagged: posLong, and no 14 h warning (that check reads 1 h — the reason the flag is needed)', JSON.stringify(rules({ inTime: '17:00', outTime: '18:00', long: true, spanH: 265 })) === '["posLong"]');
  ok('…the same punch without the flag: nothing at all (as before)', JSON.stringify(rules({ inTime: '17:00', outTime: '18:00' })) === '[]');
  ok('⛔ 6:00am → 10:30pm flagged: the 14 h check still fires as it always did, and the flag beside it', JSON.stringify(rules({ inTime: '06:00', outTime: '22:30', long: true, spanH: 16.5 }).filter((r) => r === 'tooLong' || r === 'posLong')) === '["tooLong","posLong"]');
  ok('⛔ only long:true: "true" or 1 on a punch is not the flag', rules({ inTime: '17:00', outTime: '18:00', long: 'true' }).indexOf('posLong') === -1 && rules({ inTime: '17:00', outTime: '18:00', long: 1 }).indexOf('posLong') === -1);
  const still = w.check({ name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '', long: true, spanH: 16.5 }, 'Restaurant', null);
  ok('⛔ flagged and still clocked in: "16.5 h since clock-in 5:00pm, still clocked in", with the missing clock-out check as before',
    (still.find((x) => x.rule === 'posLong') || {}).detail === '16.5 h since clock-in 5:00pm, still clocked in' && still.some((x) => x.rule === 'missingHalf'));
  ok('…a clock-out at midnight is a clock-out ("to clock-out 12:00am"), not "still clocked in"',
    (w.check({ name: 'Chris Lee', date: '11/18', inTime: '07:00', outTime: '00:00', long: true, spanH: 17 }, 'Restaurant', null).find((x) => x.rule === 'posLong') || {}).detail === '17 h from clock-in 7:00am to clock-out 12:00am');
  ok('…and the check\'s words never say "not counted" or "0 h"', !!w.rules.posLong && !NOZERO.test(w.rules.posLong.why) && !!lp.detail && !NOZERO.test(lp.detail));
  ok('a flagged punch with no span: "over 16 h from clock-in …"', (w.check({ name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '18:00', long: true }, 'Restaurant', null).find((x) => x.rule === 'posLong') || {}).detail === 'over 16 h from clock-in 5:00pm to clock-out 6:00pm');
  ok('the 14 h check is as it was: 14 h warns, 13.98 h does not, same words, same severity', rules({ inTime: '08:00', outTime: '22:00' }).includes('tooLong') && !rules({ inTime: '08:00', outTime: '21:59' }).includes('tooLong')
    && w.rules.tooLong.sev === 'warn' && w.rules.tooLong.why === 'a very long shift — worth a look');
  ok('MONEY BUG 1 left exactly as Vinny decided 10/21 (in === out still reads 0 h): this change does not touch the hours maths', w.len('17:00', '17:00') === 0 && w.len('17:00', '18:00') === 1);
  const sorted = w.checkAll([], [{ name: 'Ana Busser', date: '11/17', inTime: '08:00', outTime: '22:30', src: 'pos' }, { name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '18:00', long: true, spanH: 265, src: 'pos' }]);
  ok('a flagged shift sorts with the checks that change pay, ahead of the warnings', sorted.length >= 2 && sorted[0].rule === 'posLong');
}

// ── E. the checks panel counts it as one that changes someone's pay ────────────────────────────────────────────────
{
  const w = world({ labor: LABOR });
  const checks = w.checkAll([], [{ name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '18:00', long: true, spanH: 265, src: 'pos' }]);
  const H = new Function('list', `
    const tipsState={checks:list};
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    const staffDisplayName=(n)=>({name:n,matched:true}),staffDisplayMark=()=>'';
    ${grab('tsChecksHTML')}
    return tsChecksHTML();`);
  const html = H(checks);
  ok('⛔ the Hours view\'s checks panel lists it, with the register\'s words, as "1 that change someone\'s pay"', html.includes('265 h from clock-in 5:00pm to clock-out 6:00pm') && html.includes('the register says this shift ran over 16 hours') && /1 that change someone/.test(html));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
