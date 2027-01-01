// SHIFTS OVER 16 H — POS-UI #15 (Jarvis 12/23): a time card whose clock-out came more than 16 h after its clock-in
// is FLAGGED by the mini instead of counting hundreds of hours. The Watch Tower shows that flag where it shows an
// unpunched shift today: the Tips tab's "Pull hours from POS", POS → Reports → Labor (and the Net sales labor tile),
// and the time-sheet checks, beside their own 14 h check. Display only: no hours, pay or rate is changed by it.
//
// HOW ONE COUNTS is Vinny's B, on the mini since 12/27: 16.00 (capped:true) until a manager fixes the clock-out or
// approves the full span on the register's time card; an approved one counts in full and carries who (approved_by).
// Until this change the page said a long shift was "counted as punched", which had become false. Sections F–J.
//
//     node tools/check-long-shifts.mjs
//
// RUN, not read: the real functions are lifted out of index.html and fed the shape the mini will send (Jarvis's
// contract, 12/23): totals.longShifts, people[].long_shifts, and shifts[] rows with long:true + span_hours. A mini
// without #15 sends none of them, and then nothing shows. Made-up names — this repo is public. F–J use
// tools/fixture-labor-real.json, a real answer from the mini's live code (see check-auto-clockout.mjs).
process.env.TZ = 'America/Chicago';   // the mini's clock: the fixture's punches are real moments
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const REAL = JSON.parse(readFileSync(new URL('./fixture-labor-real.json', import.meta.url), 'utf8'));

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
const LONG_SRC = has('posLongHow') ? grabConst('POS_LONG_SAY') + '\n' + grab('posFlagged') + grab('posLongHow') + grab('posLongShifts') + grab('posLongMark')
  : has('posLongShifts') ? grab('posLongShifts') : 'function posLongShifts(){return {count:0,items:[],text:""};}\n';
const LP = new Function(LONG_SRC + 'return posLongShifts;')();
// Re-pointed 12/27, every clause kept: each kind has its own words now, and a flagged shift with neither capped nor
// approved_by (every body in A–E: a mini from before B, or a shift still on the clock) is the "needs a look" these pin.
const P = (b, n) => { const r = LP(b, n); return { ...r, text: r.lookText === undefined ? r.text : r.lookText }; };
// The report and the pull also name the clock-outs the mini filed itself (check-auto-clockout.mjs): the real functions, lifted beside it.
const AUTO_SRC = has('posAutoShifts') ? grabConst('POS_AUTO_SAY') + '\n' + (has('posLongHow') ? '' : grab('posFlagged')) + grab('posAutoRule') + grab('posAutoShifts') : '';
const LOOK = 'over 16 h need a look: fix the clock-out at the register before payroll';
// 12/27: "Those hours are counted as punched in the table below" is gone. It was true on 12/23, when the mini only flagged
// a long shift; since Vinny's B it caps one at 16.00. For a shift the mini says nothing more about, no surface may say
// what it counts: not that it counts as punched, not that it counts 16.00, and (as before) not that it counts nothing.
const CLAIM = /as punched|16\.00/;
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
  const span = (v) => (/— Alex Example 12\/3(?: \((.*) h\))?$/.exec(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, date: '2026-12-03', long: true, span_hours: v }] }).text) || [0, 'not named'])[1];
  ok('⛔ a span that is missing, not a number, 0 or negative prints no "( h)" at all — never "(NaN h)"', [undefined, null, 'abc', 0, -3, NaN].every((v) => span(v) === undefined) && !/NaN|\( h\)/.test(P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, date: '2026-12-03', long: true, span_hours: 'abc' }] }).text));
  ok('⛔ …and a real one is shown as the mini sends it, to 0.01, so it reads the same as the register (264.04, 17.46; 17.456 → 17.46)', span(264.04) === '264.04' && span(17.46) === '17.46' && span(17.456) === '17.46');
  const nodate = P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, long: true, span_hours: 20 }] }).text;
  ok('no business day and no clock times: no date, still named', nodate.endsWith(' — Alex Example (20 h)'));
  const outOnly = P({ people: [{ emp_id: 41, name: 'Alex Example' }], shifts: [{ emp_id: 41, out: at(2026, 12, 7, 2, 0), long: true, span_hours: 20 }] }).text;
  ok('…only a clock-out time: the day comes from it', outOnly.endsWith(' — Alex Example 12/7 (20 h)'));
  const many = P({ people: [1, 2, 3, 4, 5, 6].map((i) => ({ emp_id: i, name: 'Person ' + i })), shifts: [1, 2, 3, 4, 5, 6].map((i) => ({ emp_id: i, date: '2026-12-0' + i, long: true, span_hours: 20 })) });
  ok('six flagged shifts: all six counted, four named, then "…"', many.count === 6 && many.text.endsWith('Person 4 12/4 (20 h) …') && !/Person 5/.test(many.text));
  const named = P(BODY, (eid, n) => 'Staff ' + eid);
  ok('⛔ a caller\'s own names win (the Tips pull names people the way its grid does)', named.text.endsWith('— Staff 41 12/3 (264 h); Staff 42 12/9 (17.5 h)'));
  let threw = null, num = null;
  try { num = P({ people: [{ emp_id: 9, name: 7, long_shifts: 1 }], shifts: [] }); } catch (e) { threw = e; }
  ok('a number where a name is expected does not crash, and comes back as text', threw === null && !!num && num.text.endsWith(' — 7 (1 shift)'));
}

// ── B. POS → Reports → Labor ─────────────────────────────────────────────────────────────────────────────────────────
const moneyLine = src.match(/const posRepMoney=.*;/)[0];
const EXACT = src.includes('function posLabExact(') ? grab('tipHrs2') + src.match(/const POS_LAB_OLD=.*\n/)[0] + grab('posLabExact') : '';   // the report reads the mini's exact time and pay (check-labor-exact.mjs)
const R = new Function(`
  function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  ${moneyLine}
  const posCardCss='card';
  const posRepEmpty=(m)=>'EMPTY:'+m;
  const posRepMissing=(w,t)=>'MISSING:'+w;
  const posRange=()=>({to:'2026-12-14'}),posBizToday=()=>'2026-12-20';
  const posStat=(label,value,sub)=>'STAT|'+label+'|'+value+'|'+sub;
  ${grab('posLabHrs')}${grab('posLabOt')}${grab('posLabPay')}${grab('posLabPct')}${grab('posLabNet')}${grab('posLabPctColor')}${LONG_SRC}${AUTO_SRC}
  ${EXACT}${grab('posRepLabor')}${grab('posNsLaborHTML')}
  return {posRepLabor,posNsLaborHTML};`)();
{
  const html = R.posRepLabor({ labor: BODY, sales: { net_sales_cents: 500000 } });
  const c = strip(html);
  ok('⛔ the report says it, beside the unpunched-shift banner: "⚠ 2 shifts over 16 h need a look … — Alex Example 12/3 (264 h); Blair Example 12/9 (17.5 h)"',
    c.includes('⚠ 2 shifts ' + LOOK + ' — Alex Example 12/3 (264 h); Blair Example 12/9 (17.5 h)'));
  ok('⛔ …and claims nothing about what they count: these carry neither capped nor approved_by (12/27: it said "counted as punched", false since Vinny\'s B)', !c.some((x) => CLAIM.test(x)));
  const banner = c.filter((x) => x.includes(LOOK)).join(' ');
  ok('⛔ …never "not counted" or "0 h" either: the mini counts them', banner.length > 0 && !NOZERO.test(banner));
  const a = c.indexOf('Alex Example', c.indexOf('WHO')), b = c.indexOf('Blair Example', c.indexOf('WHO')), k = c.indexOf('Casey Example', c.indexOf('WHO'));
  ok('⛔ the person\'s own line carries "16h+" right after the name — Alex and Blair, not Casey', c[a + 1] === '16h+' && c[b + 1] === '16h+' && c[k + 1] !== '16h+');
  const plainHtml = R.posRepLabor({ labor: plain(BODY), sales: { net_sales_cents: 500000 } });
  const drop = (cells) => cells.filter((x) => x !== '16h+' && !x.includes(LOOK));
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
function world({ labor, state = {}, from = [2026, 10, 16], to = [2026, 10, 29], staff = STAFF }) {
  const ctx = { status: [] };
  new Function('ctx', `
    let staffS={people:${JSON.stringify(staff)},aliases:{}};
    let tipsState=Object.assign({start:new Date(2026,10,16),end:new Date(2026,10,29),hours:{},busserSplit:{},busserSplitByDay:{},punches:[]},${JSON.stringify(state)});
    tipsState.start=new Date(${from});tipsState.end=new Date(${to});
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
    ${grab('tipsStaffByEmpId')}${grab('tipsPosPersonName')}${grab('tipPoolsTyped')}${grab('tipsComputeBusserSplit')}${grab('tipsApplyPosSplit')}
    let tipsPullAsking=false;const posAsk=async()=>true;   // what a pull asks first is check-pull-asks.mjs's; here the answer is yes
    ${grab('staffDisplayName')}${grab('tipPersonKey')}${grab('tipHrsMs')}${grab('tipHrs2')}${grab('tipsRestHours')}${grab('tipsPullTakes')}
    ${grab('tipsMergeMicros')}${LONG_SRC}${AUTO_SRC}${grab('tipsPullFromPos')}const document={getElementById:()=>null};${grab('tipsPullSay')}
    ${grabConst('TS_RULES')}
    ${grab('tsDec')}${grab('tsLen')}${grab('tsFmt')}${grab('tsCheckRow')}${grab('tsCheckAll')}
    ctx.pull=tipsPullFromPos;ctx.check=tsCheckRow;ctx.checkAll=tsCheckAll;ctx.st=()=>tipsState;ctx.rules=TS_RULES;ctx.len=tsLen;
  `)(ctx);
  return ctx;
}
// A shift clocked in at 5pm on 11/18 and out at 6pm on 11/29: the punch keeps 17:00 → 18:00, which reads as 1 h.
const LABOR = {
  people: [
    { emp_id: 5, name: 'C. Lee on the register', long_shifts: 1, open_shifts: 0, jobs: [{ job: 'Server', regular: 30, ot: 2, regular_ms: 108000000, ot_ms: 7200000, rate_cents: 1500 }] },
    { emp_id: 31, name: 'Ana Busser', open_shifts: 0, jobs: [{ job: 'Busser', regular: 12, ot: 0, regular_ms: 43200000, ot_ms: 0, rate_cents: null }] },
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
const H = new Function('list', `
    const tipsState={checks:list};
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    const staffDisplayName=(n)=>({name:n,matched:true}),staffDisplayMark=()=>'';
    ${grab('tsChecksHTML')}
    return tsChecksHTML();`);
{
  const w = world({ labor: LABOR });
  const checks = w.checkAll([], [{ name: 'Chris Lee', date: '11/18', inTime: '17:00', outTime: '18:00', long: true, spanH: 265, src: 'pos' }]);
  const html = H(checks);
  ok('⛔ the Hours view\'s checks panel lists it, with the register\'s words, as "1 that change someone\'s pay"', html.includes('265 h from clock-in 5:00pm to clock-out 6:00pm') && html.includes('the register says this shift ran over 16 hours') && /1 that change someone/.test(html));
}

// ══ HOW ONE COUNTS (Vinny's B) — the mini's real answer: Ida (16.5 h) and Kay (17.75 h) capped, Jon (18.5 h) approved ══
const CAPPED = '2 shifts over 16 h count 16.00 until a manager fixes the clock-out or approves the full span on the register’s time card — Ida Testcook 12/16 (16.5 h); Kay Testserver 12/18 (17.75 h)';
const APPROVED = '1 shift over 16 h approved in full by a manager — Jon Testserver 12/16 (18.5 h, approved by Pat Testmanager)';
const B = ['capped', 'approved_by', 'approved_at', 'capped_shifts', 'approved_shifts', 'cappedShifts', 'approvedShifts'];
const noB = (b) => JSON.parse(JSON.stringify(b, (k, v) => (B.includes(k) ? undefined : v)));   // the same answer from a mini from before it
const M1 = ['auto', 'auto_rule', 'needs_real_out', 'auto_shifts', 'stale_shifts', 'autoShifts', 'staleShifts'];
const REAL1 = JSON.parse(JSON.stringify(REAL, (k, v) => (M1.includes(k) ? undefined : v)));        // only the long shifts in it, not the mini's own clock-outs

// ── F. each kind, counted and named ──────────────────────────────────────────────────────────────────────────────────
{
  const r = LP(REAL);
  ok('the fixture is what it says: 3 shifts over 16 h, 2 counted 16.00 and 1 approved, their spans beside them', REAL.totals.longShifts === 3 && REAL.totals.cappedShifts === 2 && REAL.totals.approvedShifts === 1
    && REAL.shifts.filter((s) => s.capped).every((s) => s.hours === 16 && s.span_hours > 16) && REAL.shifts.find((s) => s.approved_by).hours === 18.5);
  ok('⛔ a capped one is said as the mini counts it: 16.00 until a manager fixes the clock-out or approves the full span', r.capped === 2 && r.cappedText === CAPPED);
  ok('⛔ one approved in full names who approved it, and needs nobody (count 2, not 3)', r.approved === 1 && r.approvedText === APPROVED && r.count === 2);
  ok('⛔ …and neither "needs a look"', r.look === 0 && r.lookText === '');
  const old = LP(noB(REAL));
  ok('⛔ a mini from before B: all three "need a look", with no word of 16.00', old.look === 3 && old.count === 3 && old.capped === 0 && old.approved === 0 && String(old.lookText).startsWith('3 shifts ' + LOOK + ' — Jon Testserver 12/16 (18.5 h)') && !CLAIM.test(old.lookText));
  const one = (sh, who = {}, totals = {}) => LP({ people: [{ emp_id: 1, name: 'Dana Example', ...who }], shifts: sh ? [{ emp_id: 1, date: '2026-12-15', ...sh }] : [], totals });
  ok('one: "1 shift over 16 h counts 16.00"', String(one({ long: true, span_hours: 20, capped: true }).cappedText).startsWith('1 shift over 16 h counts 16.00 until a manager'));
  ok('⛔ only capped:true is the mini\'s word — "true" or 1 is a shift that needs a look', ['true', 1].every((v) => { const x = one({ long: true, capped: v }); return x.capped === 0 && x.look === 1; }));
  ok('⛔ capped or approved on a shift that is not flagged long is not one of these', (() => { const x = one({ capped: true, approved_by: 'Pat' }); return x.count === 0 && x.approved === 0; })());
  ok('⛔ approved with no name on it is still approved, and no name is made up', (() => { const x = one({ long: true, span_hours: 18, approved_by: null, approved_at: 1797526800000 }); return x.approved === 1 && x.count === 0 && String(x.approvedText).endsWith(' — Dana Example 12/15 (18 h)'); })());
  const c = one(null, { long_shifts: 6, capped_shifts: 3, approved_shifts: 2 }, { longShifts: 6, cappedShifts: 3, approvedShifts: 2 });
  ok('⛔ a mini that sends only the counts: 6 over 16 h = 3 capped, 2 approved, 1 that needs a look, each named with how many', c.capped === 3 && c.approved === 2 && c.look === 1 && c.count === 4
    && c.cappedText.endsWith(' — Dana Example (3 shifts)') && c.approvedText.endsWith(' — Dana Example (2 shifts)') && c.lookText.endsWith(' — Dana Example (1 shift)'));
  const t = LP({ ...REAL, totals: { longShifts: 9, cappedShifts: 4, approvedShifts: 3 } });
  ok('⛔ the mini\'s totals above what is listed: its numbers (4, 3 and the 2 left over)', t.capped === 4 && t.approved === 3 && t.look === 2);
}

// ── G. POS → Reports → Labor, and the tile ───────────────────────────────────────────────────────────────────────────
{
  const html = R.posRepLabor({ labor: REAL, sales: { net_sales_cents: 500000 } }), c = strip(html), w = c.indexOf('WHO');
  const box = (x) => { const i = html.indexOf(x); return html.slice(html.lastIndexOf('<div', i), i); };
  ok('⛔ the report says the capped ones in red, and that the figures below count 16.00', c.includes('⚠ ' + CAPPED) && c.includes('The hours and pay here count 16.00 for each of them until then.') && /color:#f87171/.test(box('⚠ 2 shifts over 16 h')));
  ok('⛔ …which is true of them: Ida and Kay are 16.00 in the table, Jon 18.50', ['Ida Testcook', 'Kay Testserver'].every((n) => c.slice(c.indexOf(n, w), c.indexOf(n, w) + 7).includes('16.00')) && c.slice(c.indexOf('Jon Testserver', w), c.indexOf('Jon Testserver', w) + 6).includes('18.50'));
  ok('⛔ the approved one reads as settled: a ✓, no ⚠, not red, and who approved it', c.includes(APPROVED) && !c.includes('⚠ ' + APPROVED) && !/#f87171|248,113,113/.test(box(APPROVED)) && /#34d399">✓</.test(html));
  ok('⛔ nothing says "counted as punched" or "needs a look" about them', !c.some((x) => /counted as punched|a look/.test(x)));
  const mark = (n) => { const i = html.indexOf('>' + n, html.indexOf('WHO')); return html.slice(i, html.indexOf('</span>\n', i)); };
  ok('⛔ the marks: red "16h+" on Ida and Kay, a green "16h+ ✓" on Jon, none on Hal', ['Ida Testcook', 'Kay Testserver'].every((n) => /color:#f87171[^>]*> 16h\+</.test(mark(n)) && !/✓/.test(mark(n))) && /color:#34d399[^>]*> 16h\+ ✓</.test(mark('Jon Testserver')) && !/#f87171/.test(mark('Jon Testserver')) && !/16h/.test(mark('Hal Testserver')));
  ok('…saying which on hover', mark('Ida Testcook').includes('title="1 shift over 16 h counts 16.00 until a manager fixes the clock-out or approves the full span on the register’s time card"') && mark('Jon Testserver').includes('title="1 shift over 16 h approved in full by a manager"'));
  const both = R.posRepLabor({ labor: { people: [{ emp_id: 1, name: 'Dana Example', long_shifts: 4, capped_shifts: 2, approved_shifts: 1, jobs: [] }], shifts: [], totals: {} } });
  ok('someone with every kind carries both marks, and the hover names what is left to do', /title="2 shifts over 16 h count 16\.00 until [^"]*; 1 shift over 16 h needs a look: [^"]*"[^>]*> 16h\+<\/span><span title="1 shift over 16 h approved in full by a manager"[^>]*> 16h\+ ✓</.test(both));
  const plainC = strip(R.posRepLabor({ labor: plain(noB(REAL)), sales: { net_sales_cents: 500000 } }));
  const figures = (cells) => cells.slice(cells.indexOf('WHO')).filter((x) => !/^16h\+/.test(x) && x !== 'auto' && x !== '⚠ clock-out');
  ok('⛔ every hour, rate and dollar is the mini\'s, flags or none', JSON.stringify(figures(c)) === JSON.stringify(figures(plainC)) && c[0] === plainC[0]);
  const evil = R.posRepLabor({ labor: { people: [{ emp_id: 1, name: 'Dana', approved_shifts: 1, long_shifts: 1, jobs: [] }], shifts: [{ emp_id: 1, date: '2026-12-16', long: true, span_hours: 18, approved_by: '<b>Pat</b>' }], totals: {} } });
  ok('the approver\'s name is escaped', !evil.includes('<b>Pat</b>') && evil.includes('approved by &lt;b&gt;Pat&lt;/b&gt;'));
  const evil2 = R.posRepLabor({ labor: { people: [{ emp_id: 1, name: '<i>Dana</i>', capped_shifts: 1, long_shifts: 1, jobs: [] }], shifts: [{ emp_id: 1, date: '2026-12-16', long: true, span_hours: 18, capped: true }], totals: {} } });
  ok('…and so is the name of somebody with a capped one', !evil2.includes('<i>Dana</i>') && evil2.includes('— &lt;i&gt;Dana&lt;/i&gt; 12/16 (18 h)'));
  const tile = R.posNsLaborHTML({ labor: REAL, sales: { net_sales_cents: 500000 } });
  ok('⛔ the Net sales tile: the capped ones in red as they count, the approved one in plain words', tile.includes('<b style="color:#f87171">' + CAPPED.split(' — ')[0] + '</b>') && tile.includes(' · 1 shift over 16 h approved in full by a manager') && !tile.includes('fix the clock-out at the register'));
}

// ── H. the pull ──────────────────────────────────────────────────────────────────────────────────────────────────────
// No Staff links here: the real answer's register numbers are its own.
const pullReal = async (labor) => { const w = world({ labor, state: { busserSplit: { x: 1 } }, from: [2026, 11, 7], to: [2026, 11, 20], staff: {} }); await w.pull(); w.last = w.status[w.status.length - 1] || {}; return w; };
const hrs = (w, who, job) => ((w.st().hours[who] || {})[job] || {}).h;
{
  const w = await pullReal(REAL1);
  // Jarvis 12/27: "which hours figure the pull carries into the sheet for a long shift"
  ok('⛔ THE HOURS PULLED ARE THE MINI\'S COUNTED HOURS: a capped shift 16 (Ida 16.5 and Kay 17.75 h punched), an approved one its full 18.5 (Jon)', hrs(w, 'Ida Testcook', 'Cook') === 16 && hrs(w, 'Kay Testserver', 'Server') === 16 && hrs(w, 'Jon Testserver', 'Server') === 18.5);
  const far = JSON.parse(JSON.stringify(REAL1)); far.shifts.forEach((s) => { s.in -= 5 * 3600000; s.out += 9 * 3600000; s.span_hours = 99; s.hours = 99; });
  ok('⛔ …never worked out from the punches: with every clock-in, clock-out and span moved, the same hours land', JSON.stringify((await pullReal(far)).st().hours) === JSON.stringify(w.st().hours));
  ok('⛔ …and the flags change none of them', JSON.stringify((await pullReal(plain(noB(REAL1)))).st().hours) === JSON.stringify(w.st().hours));
  ok('⛔ the pull says each as it counts, in amber', String(w.last.s).includes('  ·  ⚠ ' + CAPPED) && String(w.last.s).includes('  ·  ✓ ' + APPROVED) && w.last.c === '#fbbf24' && !/a look/.test(w.last.s));
  const onlyOk = JSON.parse(JSON.stringify(REAL1)); onlyOk.shifts = onlyOk.shifts.filter((s) => !s.capped); onlyOk.people.forEach((p) => { p.long_shifts -= p.capped_shifts; p.capped_shifts = 0; }); onlyOk.totals.longShifts = 1; onlyOk.totals.cappedShifts = 0;
  const k = await pullReal(onlyOk);
  ok('⛔ only an approved one: said, and the line stays green', String(k.last.s).includes('✓ ' + APPROVED) && !/⚠/.test(k.last.s) && k.last.c === '#34d399');
  const anon = JSON.parse(JSON.stringify(onlyOk)); anon.shifts.forEach((s) => { if (s.long) s.approved_by = null; });
  const a = await pullReal(anon), ap = a.st().punches.find((x) => x.long);
  ok('⛔ approved with no name on it: settled all the same, "approved in full by a manager"', a.last.c === '#34d399' && String(a.last.s).endsWith('1 shift over 16 h approved in full by a manager — Jon Testserver 12/16 (18.5 h)') && ap.okBy === 'a manager'
    && a.checkAll([], [ap]).length === 1 && a.checkAll([], [ap])[0].detail.endsWith(', approved in full by a manager'));
  const p = Object.fromEntries(w.st().punches.filter((x) => x.long).map((x) => [x.name, [x.capped, x.okBy]]));
  ok('⛔ each long punch keeps how it counts, saved with the period; the others carry neither key', JSON.stringify(p) === JSON.stringify({ 'Jon Testserver': [undefined, 'Pat Testmanager'], 'Ida Testcook': [true, undefined], 'Kay Testserver': [true, undefined] }) && w.st().punches.filter((x) => !x.long).every((x) => !('capped' in x) && !('okBy' in x)));
}

// ── I. the time-sheet checks ─────────────────────────────────────────────────────────────────────────────────────────
{
  const w = world({ labor: LABOR });
  const row = (r) => w.check({ name: 'Dana Example', date: '12/16', job: 'Server', src: 'pos', ...r }, 'Restaurant', null), rules = (r) => row(r).map((x) => x.rule);
  const cap = { inTime: '10:30', outTime: '03:00', long: true, spanH: 16.5, capped: true }, x = row(cap).find((v) => v.rule === 'posCapped') || {};
  ok('⛔ a capped one is HIGH, with its span, its times and what it counts', x.sev === 'high' && x.detail === '16.5 h from clock-in 10:30am to clock-out 3:00am' && /^it counts 16\.00 until a manager fixes the clock-out or approves the full span on the register’s time card/.test(x.why));
  ok('⛔ …and nothing says it "counts as 16.5h": that guess, and the 14 h one, give way to the mini\'s own line', JSON.stringify(rules(cap)) === '["forgotOut","posCapped"]' && JSON.stringify(rules({ inTime: '06:00', outTime: '22:30', long: true, spanH: 16.5, capped: true })) === '["posCapped"]');
  ok('…still clocked in: "18.25 h since clock-in 5:00pm, still clocked in", counting 16.00', (row({ inTime: '17:00', outTime: '', long: true, spanH: 18.25, capped: true }).find((v) => v.rule === 'posCapped') || {}).detail === '18.25 h since clock-in 5:00pm, still clocked in');
  const okd = { inTime: '08:00', outTime: '02:30', long: true, spanH: 18.5, okBy: 'Pat Testmanager' }, y = row(okd);
  ok('⛔ one approved in full is one settled line that names who: no "clocked out BEFORE clocking in", no "nobody clocked them out"', y.length === 1 && y[0].rule === 'posApproved' && y[0].sev === 'ok' && y[0].detail === '18.5 h from clock-in 8:00am to clock-out 2:30am, approved in full by Pat Testmanager' && y[0].why === 'so all of it counts');
  // Who approved it AND whose clock-out it was, on the one line about that shift. "So it counts as punched" could not stand after
  // that second half (12/27: Jarvis's nit), so it says what holds for both: all of it counts.
  const mini = (auto) => row({ ...okd, auto }), said = (auto) => mini(auto).map((v) => v.sev + ' ' + v.detail + ' — ' + v.why), OK18 = 'ok 18.5 h from clock-in 8:00am to clock-out 2:30am, approved in full by Pat Testmanager';
  ok('⛔ approved, but the clock-out was the mini\'s: its one green line says both', JSON.stringify(said('cutoff')) === JSON.stringify([OK18 + ', clock-out by the mini (at the cutoff) — so all of it counts'])
    && JSON.stringify(said('last_check')) === JSON.stringify([OK18 + ', clock-out by the mini (after the last check) — so all of it counts']), [said('cutoff'), said('last_check')]);
  ok('…a rule this page does not know: said, with no reason made up', JSON.stringify(said('mini')) === JSON.stringify([OK18 + ', clock-out by the mini — so all of it counts']), said('mini'));
  ok('⛔ one that needs a real clock-out time keeps its own red line, and the green one does not say it again', JSON.stringify(mini('stale').map((v) => v.rule)) === '["autoStale","posApproved"]' && !/by the mini/.test(mini('stale')[1].detail), said('stale'));
  ok('a punched one says nothing about the mini', !/by the mini/.test(y[0].detail));
  const hhmm = (h) => String(Math.floor(h) % 24).padStart(2, '0') + ':' + (h % 1 ? '30' : '00'); let red = 0, low = 0, n = 0;
  for (let i = 0; i < 24; i += 0.5) for (let o = 0; o < 24; o += 0.5) for (const auto of [undefined, 'cutoff', 'last_check']) { n++; const t = { inTime: hhmm(i), outTime: hhmm(o), long: true, spanH: 18, auto };
    if (row({ ...t, okBy: 'Pat' }).some((v) => v.sev !== 'ok')) red++; if (!row({ ...t, capped: true }).some((v) => v.sev === 'high')) low++; }
  ok(`⛔ whatever its times and whoever clocked it out: an approved one is never red or amber, a capped one always HIGH (${n} punches)`, n === 6912 && red === 0 && low === 0);
  const seen = {}; w.check({ name: 'Dana Example', date: '12/16', ...okd }, 'Restaurant', seen);
  ok('⛔ the same approved shift entered twice is still caught', w.check({ name: 'Dana Example', date: '12/16', ...okd }, 'Restaurant', seen).some((v) => v.rule === 'duplicate' && v.sev === 'warn'));
  ok('⛔ approved or capped without the mini\'s long flag means nothing', JSON.stringify(rules({ inTime: '08:00', outTime: '02:30', okBy: 'Pat', capped: true })) === JSON.stringify(rules({ inTime: '08:00', outTime: '02:30' })));
  const mixed = w.checkAll([], [{ name: 'Al Example', date: '12/14', ...okd }, { name: 'Bo Example', date: '12/15', inTime: '08:00', outTime: '22:30', src: 'pos' }, { name: 'Cy Example', date: '12/16', ...okd }, { name: 'Di Example', date: '12/17', ...cap, outTime: '02:30' }, { name: 'Ed Example', date: '12/13', inTime: '08:00', outTime: '22:30', src: 'pos' }]);
  ok('⛔ still sorted: what changes pay first, then the rest, then the settled ones, each by date', JSON.stringify(mixed.map((v) => v.sev + ' ' + v.date)) === '["high 12/17","high 12/17","warn 12/13","warn 12/15","ok 12/14","ok 12/16"]');
  ok('…one the mini says nothing more about: as it was', JSON.stringify(rules({ inTime: '10:30', outTime: '03:00', long: true, spanH: 16.5 })) === '["reversed","forgotOut","posLong"]');
}

// ── J. the checks panel, from the real answer ────────────────────────────────────────────────────────────────────────
{
  const w = await pullReal(REAL1), html = H(w.checkAll([], w.st().punches)), c = strip(html);
  const n = (/⚠ (\d+) things to check/.exec(html) || [])[1], rows = c.filter((x) => /^12\/\d+$/.test(x)).length;
  ok('⛔ the approved one is not one of the things to check: it is listed after them, in green', rows === +n + 1 && html.lastIndexOf('approved in full by Pat Testmanager') > html.lastIndexOf('it counts 16.00') && /#34d399">18\.5 h from clock-in/.test(html));
  const only = H(w.checkAll([], w.st().punches.filter((p) => p.okBy)));
  ok('⛔ with nothing else on the sheet it is still "clean", with that line under it', only.includes('✓ Time sheets look clean') && only.includes('approved in full by Pat Testmanager') && !/to check on the time sheets|#f87171|#fbbf24/.test(only));
  const cut = JSON.parse(JSON.stringify(REAL1)); cut.shifts.forEach((s) => { if (s.approved_by) { s.auto = true; s.auto_rule = 'cutoff'; } });
  const w2 = await pullReal(cut), both = strip(H(w2.checkAll([], w2.st().punches))).filter((x) => /approved in full by/.test(x));
  ok('⛔ through the real pull: the approved shift\'s clock-out was the mini\'s, and its green line says so', both.length === 1 && both[0].endsWith('approved in full by Pat Testmanager, clock-out by the mini (at the cutoff)'), both);
  ok('(control) no checks at all: "clean", and nothing under it', H([]).includes('✓ Time sheets look clean') && !H([]).includes('approved in full'));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
