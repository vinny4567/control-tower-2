// THE REGISTER'S EXACT TIME, ROUNDED ONCE (Vinny 12/26: "dont round the hours at all"; 12/31: 2 decimals in the Paychex file).
// "Pull hours from POS" added hours the mini had rounded shift by shift: six shifts of 7 h 20 m came to 43.98 h, and the file
// said 3.98 h of overtime instead of 4. Now the sheet keeps the exact time, the file rounds once per pay line (one person, one
// rate), and the Hours view says what the file says. MICROS hours have 2 decimals already, and come out as they always did.
//
//     node tools/check-exact-hours.mjs
//
// RUN, not read: the real pull, its question, the save, the Hours view, typing in it and the Paychex file, lifted out of
// index.html. fixture-labor-exact.json is a real answer from the mini's code (live-labnext 9d3ee13b: its Store, its pairing and
// its payroll report, in memory) for eight made-up people. This repo is public.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const MINI = JSON.parse(readFileSync(new URL('./fixture-labor-exact.json', import.meta.url), 'utf8'));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got))); };
const cut = (i, open) => { let d = 0; for (let k = src.indexOf('{', open); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
const has = (name) => src.includes('function ' + name + '(');
const grab = (name) => { let i = src.indexOf('async function ' + name + '('); if (i === -1) i = src.indexOf('function ' + name + '('); if (i === -1) throw new Error('missing ' + name); return cut(i, src.indexOf(')', i)); };
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); return cut(i, i); };
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); return cut(i, i).trimEnd() + ';\n'; };
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const HOUR = 3600000, KEY = 'ct_hours_2026_12_7';
const ms = (h) => Math.round(h * HOUR);
['tipHrsMs', 'tipHrs2'].forEach((n) => ok(n + ' is on the page', has(n)));

// Everyone in the mini's answer is on Staff, by register number, with a made-up Paychex ID (Amy 101 … Hue 108).
const STAFF = Object.fromEntries(MINI.people.map((p) => [p.name.toLowerCase(), { key: p.name.toLowerCase(), pid: 'p' + p.emp_id, name: p.name, active: true, paychex_id: String(100 + p.emp_id), register: { emp_id: p.emp_id } }]));
function world({ labor = MINI, hours = {}, cells = {}, staff = STAFF, aliases = {} } = {}) {
  const ctx = { labor, store: {}, pushed: 0, timers: [], line: '', colour: '', asked: [], els: {}, screen: '' };
  new Function('ctx', `
    const esc=(s)=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    let staffS={people:${JSON.stringify(staff)},aliases:${JSON.stringify(aliases)}},tipsGen=1,tipsHoursSaveTimer=null,tipsPullAsking=false;
    let tipsState={loaded:true,view:'hours',start:new Date(2026,11,7),end:new Date(2026,11,20),hours:${JSON.stringify(hours)},cells:${JSON.stringify(cells)},empIds:{},busserSplit:{x:0},busserSplitByDay:{},punches:[],hoursOut:{},checks:null};
    const posS={srv:'http://mini',sec:'tips'},TIPS_LOG_URL='https://log',TIP_NAME_ALIASES={},TIP_ROSTER_CANON={},TIP_HAND_SEC='Hours';
    const document={getElementById:(id)=>(ctx.screen.includes('id="'+id+'"')?(ctx.els[id]=ctx.els[id]||{textContent:''}):null)};   // only what is drawn
    const setTimeout=(f)=>{ctx.timers.push(f);return ctx.timers.length;},clearTimeout=(n)=>{if(n)ctx.timers[n-1]=null;};
    const schedFetch=async()=>({ok:true,json:async()=>({log:[]})}),posSrv=async()=>({ok:true,status:200,body:JSON.parse(JSON.stringify(ctx.labor))});
    const posAsk=async(q)=>{ctx.asked.push(q.replace(/<br><br>/g,' | ').replace(/<\\/?b>/g,''));return true;};
    const kvPush=(k,v)=>{ctx.pushed++;ctx.store[k]=JSON.parse(JSON.stringify(v));},tipsSaveBlocked=()=>false;
    const tipsActive=()=>true,tipsScanTimesheets=async()=>{},tipsSetStatus=(s,c)=>{if(/^(✓|⚠)/.test(s)){ctx.line=s;ctx.colour=c;}},tipsPullSay=()=>{},tipsPullSaidHTML=()=>'',tipsPullWarnHTML=()=>'';
    const tipsStatusSpan=()=>'',tipsToggleHTML=()=>'',tipsImportBtnHTML=()=>'',tipsPosBtnHTML=()=>'',tipsCsvBtnHTML=()=>'',tsChecksHTML=()=>'',staffDisplayMark=()=>'',tipsAutoMark=()=>'',tipsAutoOutHTML=()=>'';
    const tipsRedraw=()=>{ctx.els={};ctx.screen=hoursHTML();};
    ${grabLast('tipMoney')}${grabConst('POS_LONG_SAY')}${grabConst('POS_AUTO_SAY')}
    ${['staffKeyOf', 'staffResolveForTips', 'staffDisplayName', 'tipsStaffByEmpId', 'tipsPosPersonName', 'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'tipHoursKey', 'tipsSaveHoursSoon',
    'posLongHow', 'posLongShifts', 'posFlagged', 'posAutoRule', 'posAutoShifts', 'tipsAutoOuts', 'tipPoolsTyped', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros', 'tipsRestHours', 'tipsPullTakes', 'tipsPullFromPos',
    'tipBusserSplit', 'tipBusserSplitPeople', 'tipRunnerDay', 'tipRunnerPeople', 'tipPoolShare', 'tipPoolSharePeople', 'tipRowTotals', 'tipId', 'tipPaychexId', 'tipIdBadgeHTML', 'tipHours', 'tipPersonKey', 'tipGroupNames', 'tipGroupFor', 'tipRegisterGroups', 'tipGroupTotals',
    'hoursSrc', 'isRestEmp', 'tipHandSrc', 'tipRestSide', 'tipHrsMs', 'tipHrs2', 'tipHrsShown', 'tipHoursPosPay', 'tipHoursPersonTot', 'tipHoursGroupTot', 'tipHoursGrandAll', 'tipHoursSetPos', 'tipHoursInput',
    'hoursHTML', 'csvEsc', 'tipsPaychexCsv'].filter((n) => !/^tip(Hrs|HoursPersonTot)/.test(n) || has(n)).map(grab).join('')}
    ctx.press=async()=>{await tipsPullFromPos();for(const f of ctx.timers.splice(0))if(f)f();};ctx.type=tipHoursInput;ctx.draw=tipsRedraw;ctx.st=()=>tipsState;ctx.csv=()=>tipsPaychexCsv().csv;ctx.run=(js,el)=>eval('(function(){'+js+'})').call(el);
  `)(ctx);
  // the file's lines: who, hours, rate, tips, unpaid tips, overtime, training hours, training rate
  ctx.file = () => ctx.csv().split('\n').slice(1).map((l) => { const c = l.split(','); return [c[2], c[4], c[5], c[6], c[7], c[8], c[9], c[10]].join(' | '); });
  const id = (n) => n.replace(/[^a-z0-9]/gi, '_');
  ctx.cell = (i) => { const m = new RegExp('id="' + i + '"[^>]*>([^<]*)<').exec(ctx.screen); return m ? m[1] : null; };
  ctx.tag = (who, job, f) => [...ctx.screen.matchAll(/<input [^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`data-name="${who}"`) && t.includes(`data-sec="${job}"`) && t.includes(`'${f}',this.value`));
  ctx.box = (who, job, f) => { const t = ctx.tag(who, job, f); return t ? / value="([^"]*)"/.exec(t)[1] : null; };
  ctx.row = (who, job) => [ctx.box(who, job, 'r'), ctx.box(who, job, 'h'), ctx.box(who, job, 'o'), ctx.cell('hp-' + id(who) + '-' + id(job))].join(' | ');   // rate, regular, overtime, pay
  ctx.person = (who) => [ctx.cell('hreg-' + id(who)), ctx.cell('hot-' + id(who)), ctx.cell('hpt-' + id(who))].join(' | ');
  ctx.total = () => ctx.cell('hgrand-hrs') + ' | ' + ctx.cell('hgrand-pay');
  // does to one box what a browser does on these events: runs whatever the box itself has for them, holding `value`. → how many it had
  ctx.does = (who, job, f, value, events) => { const on = [...ctx.tag(who, job, f).matchAll(/ on(\w+)="([^"]*)"/g)].filter((m) => events.includes(m[1])); on.forEach((m) => ctx.run(m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&'), { value, dataset: { name: who, sec: job }, blur() {}, focus() {}, select() {} })); return on.length; };
  return ctx;
}
const sum = (lines, at) => lines.reduce((s, l) => s + Math.round((+l.split(' | ')[at] || 0) * 100), 0);   // a column of the file, in hundredths

const one = (people) => ({ ...MINI, shifts: [], people: people.map(([name, r, o]) => ({ emp_id: 50, name, jobs: [{ job: 'Server', num: 200, regular: 0, ot: 0, regular_ms: r, ot_ms: o, rate_cents: 1500 }] })) });   // an answer of its own

console.log('\nA. what the mini sends');
const by = Object.fromEntries(MINI.people.map((p) => [p.name.split(' ')[0], p]));
ok('the fixture is what it says: six 7 h 20 m shifts are 43.98 h in its rounded fields, and 40 h + 4 h in its exact ones', by.Amy.regular === 40 && by.Amy.ot === 3.98 && by.Amy.jobs[0].regular_ms === 40 * HOUR && by.Amy.jobs[0].ot_ms === 4 * HOUR);

console.log('\nB. pulled, and the Paychex file');
const w = world(); await w.press();
{
  const f = w.file(), of = (who) => f.filter((l) => l.startsWith(who));
  ok('⛔ six shifts of 7 h 20 m in one week: 40.00 h and 4.00 h of overtime', same(of('Amy'), ['Amy Testserver | 40.00 | 15 |  |  | 4.00 |  | ']), of('Amy'));
  ok('⛔ 7 h 20 m 40 s: 7.34 h', same(of('Ben'), ['Ben Testcook | 7.34 | 15 |  |  |  |  | ']), of('Ben'));
  ok('⛔ that long in each of two jobs at one rate: one line, added before it is rounded, 14.69 h and not 14.68', same(of('Cal'), ['Cal Testserver | 14.69 | 15 |  |  |  |  | ']), of('Cal'));
  ok('⛔ …and the same when the mini has one job name on two rows', same(of('Dot'), ['Dot Testserver | 14.69 | 15 |  |  |  |  | ']), of('Dot'));
  ok('⛔ two rates: two lines, each rounded on its own', same(of('Eli'), ['Eli Testserver | 6.19 | 12.25 |  |  |  |  | ', 'Eli Testserver | 5.12 | 15 |  |  |  |  | ']), of('Eli'));
  ok('⛔ clocked in for 12 seconds: no line, not a rate with no hours beside it', of('Fox').length === 0, of('Fox'));
  ok('⛔ 7 h 20 m 42 s is 7.345 h exactly: 7.35', same(of('Gil'), ['Gil Testserver | 7.35 | 15 |  |  |  |  | ']), of('Gil'));
  ok('⛔ a second job that crosses 40 h: 40.00 h and 5.17 h of overtime (rounded shift by shift it was 5.15)', same(of('Hue'), ['Hue Testserver | 40.00 | 15 |  |  | 5.17 |  | ']), of('Hue'));
  ok('…and nobody else is in it', f.length === 8, f);
  // Rounded from whole milliseconds, never from hours: 8 h 4 m 30 s is 8.075 h, which a computer holds a hair under.
  const u = world({ labor: one([['Ann Testserver', 29070000, 0]]), staff: { 'ann testserver': { key: 'ann testserver', pid: 'p50', name: 'Ann Testserver', active: true, paychex_id: '150' } } }); await u.press();
  ok('⛔ 8 h 4 m 30 s: 8.08, where rounding the hours themselves gives 8.07', Math.round(u.st().hours['Ann Testserver'].Server.h * 100) / 100 === 8.07 && same(u.file(), ['Ann Testserver | 8.08 | 15 |  |  |  |  | ']) && u.row('Ann Testserver', 'Server') === '15 | 8.08 |  | $121.20', [u.file(), u.row('Ann Testserver', 'Server')]);
  const H = {}; for (let k = 0; k < 8000; k++) H['Job ' + k] = { h: (k * 36000 + 18000) / HOUR, r: 1 + k / 100, src: 'rest' };   // every exact half, each at a rate of its own
  const half = world({ hours: { 'Amy Testserver': H } }).file(), off = half.filter((l, k) => +l.split(' | ')[1] !== (k + 1) / 100);
  ok('⛔ every exact half of a hundredth up to 80 h goes up in the file, 8,000 of 8,000', half.length === 8000 && off.length === 0, [half.length, off.length, off[0]]);
}

console.log('\nC. the sheet keeps the exact time');
{
  const want = {}; MINI.people.forEach((p) => p.jobs.forEach((j) => { const o = (want[p.name] = want[p.name] || {})[j.job] = (want[p.name] || {})[j.job] || { h: 0, o: 0 }; o.h += j.regular_ms; o.o += j.ot_ms; }));
  const wrong = (H) => Object.keys(want).flatMap((n) => Object.keys(want[n]).filter((j) => { const r = (H[n] || {})[j] || {}; return Math.abs((r.h || 0) * HOUR - want[n][j].h) > 1e-6 || Math.abs((r.o || 0) * HOUR - want[n][j].o) > 1e-6; }).map((j) => n + ' ' + j));
  ok('⛔ every job\'s regular and overtime is the mini\'s time to the millisecond', wrong(w.st().hours).length === 0 && Object.keys(w.st().hours).length === 8, wrong(w.st().hours));
  ok('⛔ …and so is the saved record', !!w.store[KEY] && wrong(w.store[KEY].hours).length === 0, w.store[KEY] && wrong(w.store[KEY].hours));
  const was = JSON.stringify(w.store[KEY].hours), again = world({ hours: w.store[KEY].hours }); await again.press();
  ok('⛔ loaded again and pulled again: nothing is asked, and the same record is saved', again.asked.length === 0 && JSON.stringify(again.store[KEY].hours) === was && same(again.file(), w.file()), again.asked);
  const tips = world({ cells: { 'Fox Testcook': { '12/16': { p: 20 } } } }); await tips.press();
  ok('12 seconds and a $20 tip: one line, the tip and no hours or rate', same(tips.file().filter((l) => l.startsWith('Fox')), ['Fox Testcook |  |  | 20.00 |  |  |  | ']), tips.file().filter((l) => l.startsWith('Fox')));
}

console.log('\nD. the Hours view says what the file says');
{
  ok('⛔ six shifts of 7 h 20 m: 40 and 4, $690.00', w.row('Amy Testserver', 'Server') === '15 | 40 | 4 | $690.00' && w.person('Amy Testserver') === '40 | 4 | $690.00', [w.row('Amy Testserver', 'Server'), w.person('Amy Testserver')]);
  ok('⛔ 7 h 20 m 40 s at $15: 7.34 and $110.10, the hours shown times the rate', w.row('Ben Testcook', 'Cook') === '15 | 7.34 |  | $110.10' && w.person('Ben Testcook') === '7.34 |  | $110.10', [w.row('Ben Testcook', 'Cook'), w.person('Ben Testcook')]);
  ok('⛔ two jobs at one rate: 7.34 each, and the person\'s 14.69 and $220.35 are the file\'s', w.row('Cal Testserver', 'Server') === '15 | 7.34 |  | $110.10' && w.row('Cal Testserver', 'Bartender') === '15 | 7.34 |  | $110.10' && w.person('Cal Testserver') === '14.69 |  | $220.35', [w.row('Cal Testserver', 'Bartender'), w.person('Cal Testserver')]);
  ok('⛔ over 40 h across two jobs: 39.17 and 0.83 + 5.17, 40 and 5.17 in all', w.row('Hue Testserver', 'Server').startsWith('15 | 39.17 |  |') && w.row('Hue Testserver', 'Cook').startsWith('15 | 0.83 | 5.17 |') && w.person('Hue Testserver').startsWith('40 | 5.17 |'), [w.row('Hue Testserver', 'Server'), w.row('Hue Testserver', 'Cook'), w.person('Hue Testserver')]);
  ok('⛔ TOTAL is the file\'s hours, regular and overtime', Math.round(w.cell('hgrand-hrs') * 100) === sum(w.file(), 1) + sum(w.file(), 5), [w.total(), sum(w.file(), 1), sum(w.file(), 5)]);
  const long = [...w.screen.matchAll(/value="(\d*\.\d{3,})"|>\$?([\d,]*\.\d{3,})</g)].map((m) => m[1] || m[2]);
  ok('⛔ no box or figure on the sheet has more than 2 decimals', long.length === 0 && w.screen.includes('value="7.34"'), long.slice(0, 4));
}

console.log('\nE. typing on the sheet');
{
  const t = world(); await t.press();
  const live = (ids) => ids.map((i) => (t.els[i] || {}).textContent), ids = ['hp-Cal_Testserver-Server', 'hreg-Cal_Testserver', 'hot-Cal_Testserver', 'hpt-Cal_Testserver', 'hgrand-hrs', 'hgrand-pay'];
  const drawn = () => { t.draw(); return ids.map((i) => t.cell(i)); };
  t.type('Cal Testserver', 'Server', 'r', '16');
  const a = live(ids).map(String), b = drawn();
  ok('⛔ a new rate keeps the exact time', ms(t.st().hours['Cal Testserver'].Server.h) === 26440000 && t.st().hours['Cal Testserver'].Server.r === 16, t.st().hours['Cal Testserver']);
  ok('⛔ …now two rates, so two lines of 7.34 in the file and 14.68 on the sheet', same(t.file().filter((l) => l.startsWith('Cal')), ['Cal Testserver | 7.34 | 15 |  |  |  |  | ', 'Cal Testserver | 7.34 | 16 |  |  |  |  | ']) && t.person('Cal Testserver') === '14.68 |  | $227.54', [t.file().filter((l) => l.startsWith('Cal')), t.person('Cal Testserver')]);
  ok('⛔ …and what changed while he typed is what a redraw says', same(a, b), [a, b]);
  t.type('Cal Testserver', 'Server', 'r', '15'); t.type('Cal Testserver', 'Server', 'h', '7.5');
  const c = live(ids).map(String), d = drawn();
  ok('⛔ typed hours are exactly what he typed, added to the other job\'s exact time: 7.5 + 7 h 20 m 40 s is 14.84', t.st().hours['Cal Testserver'].Server.h === 7.5 && t.person('Cal Testserver') === '14.84 |  | $222.60' && t.file().some((l) => l.startsWith('Cal Testserver | 14.84 | 15 |')), [t.st().hours['Cal Testserver'], t.person('Cal Testserver'), t.file().filter((l) => l.startsWith('Cal'))]);
  ok('⛔ …live as on a redraw', same(c, d), [c, d]);
  const x = world(); await x.press(); const was = JSON.stringify(x.st().hours), saves = x.pushed; x.timers.length = 0;
  const had = x.does('Ben Testcook', 'Cook', 'h', '7.34', ['focus', 'focusin', 'select', 'click', 'keydown', 'keyup', 'change', 'blur', 'focusout']);
  ok('⛔ the box shows 7.34; clicked into and out of, unchanged, it writes nothing: still 7 h 20 m 40 s', x.box('Ben Testcook', 'Cook', 'h') === '7.34' && JSON.stringify(x.st().hours) === was && x.timers.length === 0 && x.pushed === saves, [had, x.st().hours['Ben Testcook']]);
  ok('…and typing in it does write', x.does('Ben Testcook', 'Cook', 'h', '7.5', ['input']) === 1 && x.st().hours['Ben Testcook'].Cook.h === 7.5, x.st().hours['Ben Testcook']);
  x.does('Hue Testserver', 'Cook', 'o', '5.5', ['input']); const hue = x.st().hours['Hue Testserver'];
  ok('⛔ one box typed: the person\'s others keep their exact time', hue.Cook.o === 5.5 && ms(hue.Cook.h) === 3000000 && ms(hue.Server.h) === 141000000, hue);
  const row = () => ({ Server: { h: 26440000 / HOUR, r: 15, src: 'rest' } }), s = world({ hours: { 'Ben Testcook': row(), 'Benny Testcook': row() }, aliases: { 'benny testcook': 'ben testcook' } }); s.draw();
  const two = [s.person('Ben Testcook'), s.cell('hgrand-hrs'), ...s.file()]; s.type('Benny Testcook', 'Server', 'r', '15'); const e = String((s.els['hgrand-hrs'] || {}).textContent); s.draw();
  ok('⛔ one person under two spellings is one line: 14.69 on the sheet, in TOTAL (live too) and in the file', same(two, ['14.69 |  | $220.35', '14.69', 'Ben Testcook | 14.69 | 15 |  |  |  |  | ']) && e === '14.69' && s.cell('hgrand-hrs') === e, [two, e, s.cell('hgrand-hrs')]);
}

console.log('\nF. the question a pull asks');
{
  // six shifts of 7 h 20 m 18 s: rounded one by one 44.04 h (7.34 each), in all 44 h 1 m 48 s = 44.03 h
  const old = { 'Ann Testserver': { Server: { h: 40, o: 4.04, r: 15, src: 'rest' } } };
  const q = world({ hours: old, labor: one([['Ann Testserver', 40 * HOUR, 4 * HOUR + 108000]]) }); await q.press();
  ok('⛔ hours pulled before, a hundredth over the exact time: it says so, 44.04 → 44.03 h', q.asked.length === 1 && q.asked[0].includes('1 person would have fewer: Ann Testserver 44.04 → 44.03 h.'), q.asked);
  const n = world({ hours: { 'Ann Testserver': { Server: { h: 7.35, r: 15, src: 'rest' } } }, labor: one([['Ann Testserver', 26442000, 0]]) }); await n.press();
  ok('⛔ 7.35 h on the sheet and 7.345 h on the register are the same 7.35: nothing is asked', n.asked.length === 0 && ms(n.st().hours['Ann Testserver'].Server.h) === 26442000, n.asked);
  const t = world({ hours: { 'Cal Testserver': { Server: { h: 14.69, r: 15, src: 'rest' } } }, labor: { ...MINI, shifts: [], people: [by.Cal] } }); await t.press();
  ok('⛔ 14.69 h on the sheet, and two jobs of 7 h 20 m 40 s on the register: added up before they are rounded, so nothing is asked', t.asked.length === 0 && t.file()[0] === 'Cal Testserver | 14.69 | 15 |  |  |  |  | ', t.asked);
}

console.log('\nG. a mini from before the exact times');
{
  const EXACT = ['ms', 'regular_ms', 'ot_ms', 'exact_pay_cents', 'regular_pay_cents', 'ot_pay_cents'];
  const SAYS = '  ·  ⚠ the mini is on an older version: it sent hours rounded shift by shift, so some can be a few hundredths off';
  const plain = JSON.parse(JSON.stringify(MINI, (k, v) => (EXACT.includes(k) ? undefined : v)));
  const o = world({ labor: plain }); await o.press();
  const H = Object.fromEntries(MINI.people.map((p) => [p.name, {}])); MINI.people.forEach((p) => p.jobs.forEach((j) => { const r = H[p.name][j.job] = H[p.name][j.job] || { h: 0, src: 'rest', r: j.rate_cents / 100 }; r.h = Math.round((r.h + j.regular) * 100) / 100; if (j.ot) r.o = Math.round(((r.o || 0) + j.ot) * 100) / 100; }));
  ok('⛔ its own rounded hours go in, exactly as they did', same(o.st().hours, H) && H['Amy Testserver'].Server.o === 3.98, o.st().hours);
  ok('⛔ …and the line says they are not exact, in amber', o.line.includes(SAYS) && o.colour === '#fbbf24', [o.line, o.colour]);
  ok('⛔ with the exact times the line says nothing of it, and is green', /^✓ hours for 8 employees pulled/.test(w.line) && !/older version|rounded/.test(w.line) && w.colour === '#34d399', [w.line, w.colour]);
  for (const [what, j] of [['no overtime', { regular_ms: 26440000 }], ['no regular', { ot_ms: 0 }], ['an empty one', { regular_ms: null, ot_ms: 0 }], ['words', { regular_ms: '26440000', ot_ms: '0' }]]) {
    const x = world({ labor: { ...plain, people: [{ emp_id: 2, name: 'Ben Testcook', jobs: [{ job: 'Cook', num: 104, regular: 7.34, ot: 0, rate_cents: 1500, ...j }] }], shifts: [] } }); await x.press();
    ok('⛔ half of an exact time (' + what + ') is not one: the rounded hours, and it says so', same(x.st().hours, { 'Ben Testcook': { Cook: { h: 7.34, src: 'rest', r: 15 } } }) && x.line.includes(SAYS), [x.st().hours, x.line]);
  }
  const u = world({ labor: { ...plain, people: plain.people.map((p, i) => (i ? p : { ...p, open_shifts: 1 })) } }); await u.press();
  ok('…said beside an unfinished shift as well', /⚠ 1 unfinished shift/.test(u.line) && u.line.includes(SAYS), u.line);
}

// Made-up sheets, against sums done by hand in whole hundredths (2-decimal hours) or whole milliseconds (exact time).
let seed = 20261231; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }, pick = (a) => a[rnd(a.length)];
const SPELL = { 'ann testserver': 'Ann Testserver', 'bea testcook': 'Bea Testcook', 'cy testhost': 'Cy Testhost' }, ALIAS = { 'annie testserver': 'ann testserver', 'beatrice testcook': 'bea testcook' };
const PEOPLE = { 'Ann Testserver': ['Ann Testserver', 'Annie Testserver'], 'Bea Testcook': ['Bea Testcook', 'Beatrice Testcook'], 'Cy Testhost': ['Cy Testhost'] };
const TEAM = Object.fromEntries(Object.entries(SPELL).map(([k, name], i) => [k, { key: k, pid: 'q' + i, name, active: true, paychex_id: String(201 + i) }]));
const sheet = (time) => { const H = {}; for (const names of Object.values(PEOPLE)) for (const n of names) { if (names.length > 1 && !rnd(3)) continue; for (const job of ['Server', 'Bartender', 'Cook', 'Training', 'Wedding', 'Server Training']) if (!rnd(2)) (H[n] = H[n] || {})[job] = { h: time(), ...(rnd(3) ? {} : { o: time() }), r: pick([9, 12.25, 15, 15, 15.0003, 16.5]), src: job === 'Wedding' ? 'wed' : 'rest' }; } return H; };
// by hand: each person's lines and figures, `unit` milliseconds to a hundredth of an hour, half up
const byHand = (H) => {
  const up = (x) => Math.floor((x + 18000) / 36000), two = (c) => (c ? (c / 100).toFixed(2) : ''), r2 = (x) => Math.round(x * 100) / 100, out = { file: [], person: {}, hours: 0 };
  for (const [name, names] of Object.entries(PEOPLE)) {
    const rows = names.flatMap((n) => Object.entries(H[n] || {})).map(([job, p]) => ({ job, r: p.r, h: ms(p.h), o: ms(p.o || 0) })); if (!rows.length) continue;
    const lines = {}, tr = rows.filter((x) => /training/i.test(x.job) && (x.h || x.o)); rows.filter((x) => !/training/i.test(x.job)).forEach((x) => { const l = lines[r2(x.r)] = lines[r2(x.r)] || { h: 0, o: 0 }; l.h += x.h; l.o += x.o; });
    const t = up(tr.reduce((s, x) => s + x.h + x.o, 0)), ls = Object.keys(lines).map(Number).sort((a, b) => a - b).map((r) => ({ r, h: up(lines[r].h), o: up(lines[r].o) })).filter((l) => l.h || l.o);
    if (!ls.length && t) ls.push({ r: 0, h: 0, o: 0 });
    ls.forEach((l, i) => out.file.push([name, two(l.h), l.r || '', '', '', two(l.o), i ? '' : two(t), i || !t ? '' : r2(tr.at(-1).r)].join(' | ')));
    const to = up(tr.reduce((s, x) => s + x.o, 0)), reg = ls.reduce((s, l) => s + l.h, 0) + t - to, ot = ls.reduce((s, l) => s + l.o, 0) + to;
    const shown = (xs, f) => xs.reduce((s, x) => s + up(x[f]), 0), moved = (r, xs, h, o) => r * (h - shown(xs, 'h')) / 100 + 1.5 * r * (o - shown(xs, 'o')) / 100;
    const extra = Object.keys(lines).map(Number).reduce((s, r) => s + moved(r, rows.filter((x) => !/training/i.test(x.job) && r2(x.r) === r), up(lines[r].h), up(lines[r].o)), 0) + (tr.length ? moved(tr[0].r, tr, t - to, to) : 0);
    out.person[name] = { reg, ot, pay: rows.reduce((s, x) => s + r2(x.r * (up(x.h) / 100) + x.r * 1.5 * (up(x.o) / 100)), 0) + extra }; out.hours += reg + ot;   // not rounded: half a cent may go either way
  }
  return out;
};
// a person's figures as drawn, under whichever of their spellings the sheet has
const figures = (x, name) => { const [reg, ot, pay] = x.person(PEOPLE[name].find((n) => x.cell('hreg-' + n.replace(/ /g, '_')) !== null)).split(' | '); return { reg: Math.round(reg * 100), ot: Math.round(ot * 100), pay: +pay.replace(/[$,]/g, '') || 0 }; };
const tryAll = (n, time) => { const r = { file: [], person: [], total: [], box: [], pay: [], n: 0 };
  for (let k = 0; k < n; k++) { const H = sheet(time), x = world({ hours: H, staff: TEAM, aliases: ALIAS }), m = byHand(H); x.draw(); const f = x.file(); r.n += f.length;
    if (!same(f, m.file)) r.file.push([f, m.file]);
    for (const p of Object.keys(m.person)) { const g = figures(x, p), e = m.person[p]; if (g.reg !== e.reg || g.ot !== e.ot) r.person.push([p, g, e]); if (Math.abs(g.pay - e.pay) > 0.0051) r.pay.push([p, g, e]); }
    if (Math.round(x.cell('hgrand-hrs') * 100) !== m.hours || m.hours !== sum(f, 1) + sum(f, 5) + sum(f, 6)) r.total.push([x.total(), m.hours]);
    for (const who of Object.keys(H)) for (const job of Object.keys(H[who])) { const p = H[who][job]; if (+x.box(who, job, 'h') !== Math.floor((ms(p.h) + 18000) / 36000) / 100 || (p.o == null ? x.box(who, job, 'o') !== '' : +x.box(who, job, 'o') !== Math.floor((ms(p.o) + 18000) / 36000) / 100)) r.box.push([who, job, p, x.row(who, job)]); } }
  return r; };

console.log('\nH. 2-decimal hours (MICROS, weddings, typed): plain sums, as they always were');
{
  const r = tryAll(150, () => (rnd(8) ? rnd(6000) / 100 : 0));
  ok('⛔ 150 made-up sheets, spellings, rates and training mixed: the file is the plain sums, line for line', r.file.length === 0 && r.n > 400, r.file[0] || r.n);
  ok('⛔ …each person\'s hours are their rows added up, and TOTAL is everyone\'s', r.person.length === 0 && r.total.length === 0, r.person[0] || r.total[0]);
  ok('⛔ …each person\'s pay is their rows\' pay added up, to the cent', r.pay.length === 0, r.pay[0]);
  ok('⛔ …and every box shows the number that is stored', r.box.length === 0, r.box[0]);
}
console.log('\nI. exact time');
{
  const r = tryAll(150, () => pick([() => rnd(216000000) / HOUR, () => (rnd(6000) * 36000 + 18000) / HOUR, () => rnd(18000) / HOUR, () => rnd(6000) / 100, () => 26440000 / HOUR])());
  ok('⛔ 150 made-up sheets, to the millisecond, with exact halves, a few seconds and 2-decimal rows among them: each line is its time added up and rounded once', r.file.length === 0 && r.n > 400, r.file[0] || r.n);
  ok('⛔ …each person\'s hours are the file\'s, and so is TOTAL', r.person.length === 0 && r.total.length === 0, r.person[0] || r.total[0]);
  ok('⛔ …each person\'s pay is their rows\' pay, moved by the hundredths that one rounding adds or takes, overtime at time and a half', r.pay.length === 0, r.pay[0]);
  ok('⛔ …and every box shows its own time to 2 decimals', r.box.length === 0, r.box[0]);
}

console.log('\n' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
