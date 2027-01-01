// CLOCK-OUTS THE MINI FILED ITSELF — M1 of the time-clock sweep (Jarvis 12/27). At its cutoff the mini clocks out anyone
// still on the clock, and since 12/25 its payroll answer says so: auto:true with auto_rule last_check | cutoff | stale on
// the shift, needs_real_out:true on a stale one (closed a minute after a clock-in over 24 h old, so it pays almost
// nothing), auto_shifts / stale_shifts per person, autoShifts / staleShifts in all. The Watch Tower showed none of it: a
// stale shift went into the payroll sheet at 0.02 h without a word. Display only: no hours, pay or rate is changed.
//
//     node tools/check-auto-clockout.mjs
//
// RUN, not read: the real functions are lifted out of index.html, the Hours screen included. tools/fixture-labor-real.json
// is one real /api/reports/labor answer made by the mini's live code (live-labnext 9d3ee13b: its Store, its 3:00 AM auto
// clock-out, its pairing and its report, in memory) for seven made-up people. This repo is public.
process.env.TZ = 'America/Chicago';   // the mini's clock: the fixture's punches are real moments
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const REAL = JSON.parse(readFileSync(new URL('./fixture-labor-real.json', import.meta.url), 'utf8'));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got))); };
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
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); let d = 0, k = src.indexOf('{', i); for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) break; } } return src.slice(i, k + 1) + '\n'; };
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); let d = 0, k = src.indexOf('{', i); for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) break; } } return src.slice(i, src.indexOf(';', k) + 1) + '\n'; };
const line = (name) => src.slice(src.indexOf('const ' + name + '='), src.indexOf(';', src.indexOf('const ' + name + '=')) + 1) + '\n';
const all = (names) => names.map(grab).join('');
const strip = (h) => String(h).replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').split('|').map((x) => x.trim()).filter(Boolean);
const clone = (x) => JSON.parse(JSON.stringify(x));

// On a page from before this change there is no posAutoShifts. A stand-in that finds nothing keeps every block below
// RUNNING, so that page fails by assertion, never by a crash.
ok('posAutoShifts is on the page', has('posAutoShifts'));
const AUTO = has('posAutoShifts') ? grabConst('POS_AUTO_SAY') + all(['posFlagged', 'posAutoRule', 'posAutoShifts'])
  : 'function posAutoShifts(){return {stale:0,filed:0,staleText:"",filedText:""};}\n';
const A = new Function(AUTO + 'return posAutoShifts;')();
// The same answer from a mini without M1: none of its keys.
const M1 = ['auto', 'auto_rule', 'needs_real_out', 'auto_shifts', 'stale_shifts', 'autoShifts', 'staleShifts'];
const plain = (b) => JSON.parse(JSON.stringify(b, (k, v) => (M1.includes(k) ? undefined : v)));

const STALE = '1 shift needs a real clock-out time — Eve Testserver 12/19';
const FILED = '3 clock-outs by the mini, not punched — Gus Testcook 12/15 (at the cutoff); Fay Testserver 12/15 (after the last check); Ida Testcook 12/16 (at the cutoff)';

// ── A. the two kinds, counted and named ──────────────────────────────────────────────────────────────────────────────
console.log('\nA. what the mini sent, counted and named');
{
  ok('the fixture is what it says: 4 clock-outs by the mini, 1 of them stale, and the stale one is 0.02 h of pay', REAL.totals.autoShifts === 4 && REAL.totals.staleShifts === 1
    && REAL.shifts.filter((s) => s.needs_real_out).length === 1 && REAL.shifts.find((s) => s.needs_real_out).hours === 0.02);
  const r = A(REAL);
  ok('⛔ "1 shift needs a real clock-out time", naming who and the night', r.stale === 1 && r.staleText === STALE, r);
  ok('⛔ "3 clock-outs by the mini, not punched" — not 4: the mini counts the stale one inside its total, and it is said once — each with where its time came from', r.filed === 3 && r.filedText === FILED, r);
  const none = [plain(REAL), undefined, null, 'x', 5, {}, { people: null, shifts: 'x', totals: null }].map((b) => A(b));
  ok('⛔ a mini without M1, or no answer at all: nothing, and no words', none.every((x) => x.stale === 0 && x.filed === 0 && x.staleText === '' && x.filedText === ''), none);
  const one = (sh, who = {}, totals = {}) => A({ people: [{ emp_id: 1, name: 'Dana Example', ...who }], shifts: sh ? [{ emp_id: 1, date: '2026-12-15', ...sh }] : [], totals });
  ok('⛔ only auto:true is the flag — "true" or 1 is a punched clock-out', ['true', 1, 'yes', null].every((v) => { const x = one({ auto: v, auto_rule: 'cutoff' }); return x.filed === 0 && x.stale === 0; }));
  ok('⛔ needs_real_out, or the rule "stale", each make it one that needs a real time', one({ needs_real_out: true }).stale === 1 && one({ auto: true, auto_rule: 'stale' }).stale === 1 && one({ auto: true, auto_rule: 'stale' }).filed === 0);
  const odd = one({ auto: true, auto_rule: 'something new' }), nul = one({ auto: true, auto_rule: null });
  ok('⛔ a rule this page does not know is still said, with no reason made up for it', odd.filedText === '1 clock-out by the mini, not punched — Dana Example 12/15' && nul.filedText === odd.filedText, odd);
  ok('two of each: "2 shifts need", "2 clock-outs"', (() => { const x = A({ people: [], shifts: [1, 2].flatMap((i) => [{ emp_id: i, name: 'P' + i, date: '2026-12-1' + i, auto: true, auto_rule: 'stale' }, { emp_id: i, name: 'P' + i, date: '2026-12-1' + i, auto: true, auto_rule: 'cutoff' }]), totals: {} });
    return x.staleText === '2 shifts need a real clock-out time — P1 12/11; P2 12/12' && x.filedText.startsWith('2 clock-outs by the mini, not punched — P1 12/11 (at the cutoff); P2'); })());
  const counts = one(null, { auto_shifts: 3, stale_shifts: 1 }, { autoShifts: 3, staleShifts: 1 });
  ok('⛔ a mini that sends only the counts: the person is named with how many of each (3 in all, 1 stale → 1 and 2)', counts.staleText === '1 shift needs a real clock-out time — Dana Example (1 shift)' && counts.filedText === '2 clock-outs by the mini, not punched — Dana Example (2 shifts)', counts);
  const tot = A({ ...clone(REAL), totals: { autoShifts: 9, staleShifts: 3 } });
  ok('⛔ the mini\'s totals above what is listed: its numbers, never fewer (3 stale, 6 others)', tot.stale === 3 && tot.filed === 6, tot);
  const many = A({ people: [], shifts: [1, 2, 3, 4, 5, 6].map((i) => ({ emp_id: i, name: 'P' + i, date: '2026-12-1' + i, auto: true, auto_rule: 'cutoff' })), totals: {} });
  ok('six: all six counted, four named, then "…"', many.filed === 6 && many.filedText.endsWith('P4 12/14 (at the cutoff) …') && !many.filedText.includes('P5'), many);
  ok('⛔ a caller\'s own names win (the Tips pull names people the way its sheet does)', A(REAL, (eid) => 'Staff ' + eid).staleText.endsWith('— Staff 1 12/19'));
}

// ── B. POS → Reports → Labor, and the Net sales labor tile ───────────────────────────────────────────────────────────
console.log('\nB. the Labor report and the Net sales tile');
const HTMLESC = "function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');}\n";
const LONG = has('posLongHow') ? grabConst('POS_LONG_SAY') + all(['posLongHow', 'posLongShifts', 'posLongMark']) : grab('posLongShifts');   // how a shift over 16 h is said is check-long-shifts.mjs's
const EXACT = src.includes('function posLabExact(') ? grab('tipHrs2') + src.match(/const POS_LAB_OLD=.*\n/)[0] + grab('posLabExact') : '';   // the report reads the mini's exact time and pay (check-labor-exact.mjs)
const R = new Function(HTMLESC + src.match(/const posRepMoney=.*;/)[0] + `
  const posCardCss='card';const posRepEmpty=(m)=>'EMPTY:'+m;const posRepMissing=(w)=>'MISSING:'+w;
  const posRange=()=>({to:'2026-12-20'}),posBizToday=()=>'2026-12-28';
  const posStat=(label,value,sub)=>'STAT|'+label+'|'+value+'|'+sub;
  ${all(['posLabHrs', 'posLabOt', 'posLabPay', 'posLabPct', 'posLabNet', 'posLabPctColor'])}${LONG}${AUTO}${EXACT}${all(['posRepLabor', 'posNsLaborHTML'])}
  return {posRepLabor,posNsLaborHTML};`)();
{
  const rep = (lb) => R.posRepLabor({ labor: lb, sales: { net_sales_cents: 500000 } }), html = rep(REAL), c = strip(html), w = c.indexOf('WHO');
  ok('⛔ the report opens with the shift that needs a real time, ahead of every other warning', c.indexOf('⚠ ' + STALE) > 0 && c.slice(0, w).filter((x) => x.startsWith('⚠'))[0] === '⚠ ' + STALE, c.slice(0, w));
  ok('⛔ …in red, with what it does to pay and where to fix it', /border:2px solid #f87171[^>]*>⚠ 1 shift needs/.test(html) && c.some((x) => /^The mini doesn’t guess at a clock-in over 24 hours old: it closes it after one minute, so it pays almost nothing\. Set the real time on the register’s time card before payroll\.$/.test(x)));
  ok('⛔ …and the other three, in amber, each with where its time came from', c.includes('⚠ ' + FILED) && new RegExp('color:#fbbf24[^>]*>⚠ 3 clock-outs').test(html));
  const row = (n) => { const i = c.indexOf(n, w); return c.slice(i + 1, i + 4); };
  ok('⛔ the marks sit on the right rows: Eve "⚠ clock-out"; Fay, Gus and Ida "auto"; Hal, Jon and Kay neither', row('Eve Testserver')[0] === '⚠ clock-out' && ['Fay Testserver', 'Gus Testcook'].every((n) => row(n)[0] === 'auto')
    && row('Ida Testcook').includes('auto') && ['Hal Testserver', 'Jon Testserver', 'Kay Testserver'].every((n) => !row(n).includes('auto') && !row(n).includes('⚠ clock-out')) && !row('Eve Testserver').includes('auto'));
  const bare = rep(plain(REAL)), SAID = /real clock-out time|by the mini|doesn’t guess at|so the mini did/;
  const drop = (cells) => cells.filter((x) => !SAID.test(x) && x !== 'auto' && x !== '⚠ clock-out');
  ok('⛔ every hour, rate and dollar is exactly as without the flags: only the banners and marks differ', JSON.stringify(drop(c)) === JSON.stringify(strip(bare)));
  ok('…and a mini without M1 shows none of it', !SAID.test(bare) && !bare.includes('⚠ clock-out') && !/>\s*auto</.test(bare));
  const evil = rep({ people: [{ emp_id: 1, name: '<b>Evil</b>', stale_shifts: 1, auto_shifts: 2, jobs: [] }], shifts: [{ emp_id: 1, date: '2026-12-19', auto: true, auto_rule: 'stale' }, { emp_id: 1, date: '2026-12-18', auto: true, auto_rule: 'cutoff' }], totals: {} });
  ok('names in both banners are escaped', !evil.includes('<b>Evil') && (evil.match(/&lt;b&gt;Evil&lt;\/b&gt; 12\/1[89]/g) || []).length === 2);
  const tile = (lb) => R.posNsLaborHTML({ labor: lb, sales: { net_sales_cents: 500000 } });
  ok('⛔ the Net sales labor tile names a shift that needs a real time (its cost is short), in red', tile(REAL).includes('<b style="color:#f87171">1 shift needs a real clock-out time</b>'));
  ok('…not the others, which are not wrong by themselves; and nothing without M1', !tile(REAL).includes('by the mini') && !SAID.test(tile(plain(REAL))));
}

// ── C–E. the Tips tab: the real pull, save, scan and Hours screen, from the button to what is on the screen after ─────
const HOURS_FNS = ['tipsAutoOuts', 'tipsAutoOutHTML', 'tipsAutoMark', 'docTime', 'tipsPullSay', 'tipsPullSaidHTML', 'tipsPullWarnHTML'].filter(has);   // the last four: the pull's lasting line, check-pull-line.mjs's
function world({ labor, staff = {}, saved = null, wedding = [] }) {
  const ctx = { status: [], timers: [], pushed: [], labor };
  new Function('ctx', HTMLESC + `
    let staffS={people:${JSON.stringify(staff)},aliases:{}};
    let tipsState=Object.assign({loaded:true,view:'hours',hours:{},cells:{},busserSplit:{},busserSplitByDay:{},punches:[],hoursOut:{},checks:null},${JSON.stringify(saved || {})});
    tipsState.start=new Date(2026,11,7);tipsState.end=new Date(2026,11,20);
    let tipsGen=1,tsScanAt=0,tipsHoursSaveTimer=null;const posS={srv:'http://mini',sec:'tips'};
    const vp={innerHTML:''},line={textContent:'',style:{color:''}};
    const document={getElementById:(id)=>id==='pos-body'?vp:id==='tips-status'?line:null};
    const setTimeout=(f)=>{ctx.timers.push(f);return ctx.timers.length;},clearTimeout=()=>{};
    const TIPS_LOG_URL='https://log',WED_TS_FEED='https://feed',TIPS_LOG_KEY=()=>'k';
    const schedFetch=async(u)=>({ok:true,json:async()=>u.startsWith('https://feed')?{rows:u.endsWith('2026-12-12')?${JSON.stringify(wedding)}:[]}:{log:[]}});
    async function posSrv(){return {ok:true,status:200,body:JSON.parse(JSON.stringify(ctx.labor))};}
    const kvPush=(k,v)=>{ctx.pushed.push(JSON.parse(JSON.stringify(v)));},tipsSaveBlocked=()=>false,tipHoursKey=()=>'k';
    const tipsActive=()=>true,posRedrawKeepScroll=(f)=>f(),tipsHTML=()=>hoursHTML();
    const staffDisplayMark=()=>'',tipsToggleHTML=()=>'',tipsImportBtnHTML=()=>'',tipsCsvBtnHTML=()=>'';
    const TIP_NAME_ALIASES={},TIP_ROSTER_CANON={};
    let tipsPullAsking=false;const posAsk=async()=>true;   // what a pull asks first is check-pull-asks.mjs's; here the answer is yes
    ${grabLast('tipMoney')}${line('TIP_HAND_SEC')}${grabConst('TS_RULES')}
    ${all(['tipsRedraw', 'tipsKeptErrs', 'tipsStatusSpan', 'tipsSaveHoursSoon', 'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'staffKeyOf', 'staffResolveForTips', 'staffDisplayName',
    'tipsStaffByEmpId', 'tipsPosPersonName', 'tipPoolsTyped', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros', 'tipsRestHours', 'tipsPullTakes', 'tipsPullFromPos', 'tipsPosBtnHTML',
    'tsDec', 'tsLen', 'tsFmt', 'tsCheckRow', 'tsCheckAll', 'tsChecksHTML', 'tsFetchWeddingRows', 'tsRestaurantRows', 'tipsScanTimesheets',
    'tipBusserSplit', 'tipBusserSplitPeople', 'tipRunnerDay', 'tipRunnerPeople', 'tipPoolShare', 'tipPoolSharePeople', 'tipRowTotals', 'tipId', 'tipPaychexId', 'tipIdBadgeHTML', 'tipHours', 'tipPersonKey', 'tipGroupNames', 'tipRegisterGroups', 'tipGroupTotals',
    'hoursSrc', 'isRestEmp', 'tipHandSrc', 'tipRestSide', 'tipHoursPosPay', 'tipHrsMs', 'tipHrs2', 'tipHrsShown', 'tipHoursGroupTot', 'hoursHTML'])}${LONG}${AUTO}${all(HOURS_FNS)}
    ${grab('tipsSetStatus').replace('function tipsSetStatus(s,c){', 'function tipsSetStatus(s,c){ctx.status.push({s:String(s),c});')}
    ctx.pull=tipsPullFromPos;ctx.check=tsCheckRow;ctx.checkAll=tsCheckAll;ctx.rules=TS_RULES;ctx.st=()=>tipsState;ctx.html=()=>hoursHTML();ctx.screen=()=>vp.innerHTML;ctx.redraw=tipsRedraw;ctx.line=line;
  `)(ctx);
  // press the button, then let everything it started finish: the save half a second later, and the time-sheet scan. Since
  // 12/27 the pull's own line stays on the screen after that (check-pull-line.mjs), in the same words as the banner, so it is
  // dismissed here: what the screens below say is the banner's, the checks' and the sheet's own. ctx.after = before that.
  ctx.press = async () => { await ctx.pull(); ctx.said = ctx.status[ctx.status.length - 1]; for (let i = 0; i < 40; i++) await null; while (ctx.timers.length) ctx.timers.shift()(); for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); ctx.after = ctx.screen(); ctx.st().pullSaid = {}; ctx.redraw(); };
  return ctx;
}
const pressed = async (labor, more = {}) => { const w = world({ labor, ...more }); await w.press(); return w; };
const live = await pressed(REAL), bare = await pressed(plain(REAL));

console.log('\nC. the pull');
{
  ok('⛔ the pull says it, the shift that needs a real time first', live.said.s.includes('untouched  ·  ⚠ ' + STALE + '  ·  ') && live.said.s.includes('  ·  ⚠ ' + FILED) && live.said.s.indexOf(STALE) < live.said.s.indexOf(FILED), live.said);
  ok('⛔ …in red', live.said.c === '#f87171', live.said.c);
  const calm = clone(REAL); calm.shifts = calm.shifts.filter((s) => !s.long); calm.people.forEach((p) => { p.long_shifts = p.capped_shifts = p.approved_shifts = 0; }); calm.totals.longShifts = calm.totals.cappedShifts = calm.totals.approvedShifts = 0;
  const filedOnly = clone(calm); filedOnly.shifts = filedOnly.shifts.filter((s) => !s.needs_real_out); filedOnly.people.forEach((p) => { p.auto_shifts -= p.stale_shifts; p.stale_shifts = 0; }); filedOnly.totals.autoShifts = 3; filedOnly.totals.staleShifts = 0;
  const f = await pressed(filedOnly, { saved: { busserSplit: { x: 1 } } }), g = await pressed(plain(calm), { saved: { busserSplit: { x: 1 } } });
  ok('⛔ only clock-outs that need no real time: amber, where the same pull without the flags is green', f.said.c === '#fbbf24' && f.said.s.includes('clock-outs by the mini, not punched') && !f.said.s.includes('real clock-out') && g.said.c === '#34d399' && !/by the mini|real clock-out/.test(g.said.s), [f.said, g.said]);
  const un = clone(REAL); un.people[3].open_shifts = 1; const u = await pressed(un);
  ok('⛔ with an unfinished shift as well, the line says all three, still in red', /⚠ 1 unfinished shift/.test(u.said.s) && u.said.s.includes(STALE) && u.said.s.includes(FILED) && u.said.c === '#f87171', u.said);
  const un2 = plain(un), u2 = await pressed(un2);
  ok('(control) an unfinished shift without the flags is amber, as before', u2.said.c === '#fbbf24' && !/by the mini|real clock-out/.test(u2.said.s));
  ok('⛔ DISPLAY ONLY: the hours filled in and saved are the same with and without the flags', JSON.stringify(live.st().hours) === JSON.stringify(bare.st().hours) && JSON.stringify(live.pushed[0].hours) === JSON.stringify(bare.pushed[0].hours) && Object.keys(live.st().hours).length === 7);
  const min = (who, job) => Math.round(((live.st().hours[who] || {})[job] || {}).h * 3600000) / 60000;
  ok('⛔ …and they are the mini\'s own, to the second: Eve 5 h 1 m, Fay 6 h 50 m, Gus 12 h', min('Eve Testserver', 'Server') === 301 && min('Fay Testserver', 'Server') === 410 && min('Gus Testcook', 'Cook') === 720, [min('Eve Testserver', 'Server'), min('Fay Testserver', 'Server'), min('Gus Testcook', 'Cook')]);
  const flag = Object.fromEntries(live.st().punches.filter((p) => 'auto' in p).map((p) => [p.name + ' ' + p.date, p.auto]));
  ok('⛔ each punch keeps the rule that filed it, saved with the period; a punched one carries no key', JSON.stringify(flag) === JSON.stringify({ 'Gus Testcook 12/15': 'cutoff', 'Fay Testserver 12/15': 'last_check', 'Ida Testcook 12/16': 'cutoff', 'Eve Testserver 12/19': 'stale' })
    && live.pushed[0].punches.filter((p) => 'auto' in p).length === 4 && live.pushed[0].punches.length === 8, flag);
  ok('…without M1 no punch carries it, and the rest of every punch is the same', bare.st().punches.every((p) => !('auto' in p)) && JSON.stringify(live.st().punches.map(({ auto, ...p }) => p)) === JSON.stringify(bare.st().punches));
}

console.log('\nD. the time-sheet checks');
{
  const row = (r) => live.check({ name: 'Dana Example', date: '12/15', job: 'Server', src: 'pos', ...r }, 'Restaurant', null), rules = (r) => row(r).map((x) => x.rule);
  const st = row({ inTime: '17:00', outTime: '17:01', auto: 'stale' });
  ok('⛔ a stale one is HIGH — it changes pay — where the same punch without the flag is nothing at all', st.length === 1 && st[0].sev === 'high' && st[0].detail === 'in at 5:00pm, no real clock-out' && rules({ inTime: '17:00', outTime: '17:01' }).length === 0, st);
  ok('⛔ …and says what to do: the real time on the register\'s time card, then pull again', !!st[0] && /pays almost nothing: set the real clock-out time on the register’s time card, then pull the hours again/.test(st[0].why));
  const cu = row({ inTime: '15:00', outTime: '03:00', auto: 'cutoff' });
  ok('⛔ one closed at the cutoff: the mini\'s own word in place of the guess "usually nobody clocked them out", still HIGH', cu.length === 1 && cu[0].rule === 'autoCutoff' && cu[0].sev === 'high' && cu[0].detail === 'out at 3:00am, the cutoff' && /clocked out by the mini, not punched: if they left earlier/.test(cu[0].why), cu);
  const lc = row({ inTime: '16:00', outTime: '22:50', auto: 'last_check' });
  ok('⛔ one closed after the last check is a warning, with its time', lc.length === 1 && lc[0].sev === 'warn' && lc[0].detail === 'out at 10:50pm, after the last check' && /clocked out by the mini, not punched/.test(lc[0].why), lc);
  ok('…a rule this page does not know: said, with no reason made up', (() => { const x = row({ inTime: '16:00', outTime: '22:50', auto: 'mini' }); return x.length === 1 && x[0].rule === 'autoFiled' && x[0].detail === 'out at 10:50pm'; })());
  ok('⛔ the small-hours check still fires on a punched 2:30am clock-out, and on a last-check one that late', JSON.stringify(rules({ inTime: '17:00', outTime: '02:30' })) === '["forgotOut"]' && JSON.stringify(rules({ inTime: '17:00', outTime: '02:30', auto: 'last_check' })) === '["forgotOut","autoFiled"]');
  // no severity ever goes DOWN: every length of shift, every rule, against the same punch without the flag
  const top = (list) => list.some((x) => x.sev === 'high') ? 2 : list.length ? 1 : 0; let lower = 0, n = 0;
  const hhmm = (h) => String(Math.floor(h) % 24).padStart(2, '0') + ':' + (h % 1 ? '30' : '00');
  for (let i = 0; i < 24; i += 0.5) for (let o = 0; o < 24; o += 0.5) for (const auto of ['stale', 'cutoff', 'last_check', 'mini']) { n++; const t = { inTime: hhmm(i), outTime: hhmm(o) }; if (top(row({ ...t, auto })) < Math.max(1, top(row(t)))) lower++; }
  ok(`⛔ a clock-out by the mini is always listed, and never as less than before (${n} punches × rules)`, n === 9216 && lower === 0, lower);
  ok('the other rules are as they were', ['missingHalf', 'midnightIn', 'reversed', 'forgotOut', 'tooLong', 'posLong', 'duplicate', 'junk'].every((k) => live.rules[k]) && live.rules.forgotOut.why === 'clocked out in the small hours — usually nobody clocked them out');
}

console.log('\nE. the Hours screen, after the pull, the save and the scan have all finished');
{
  const html = live.screen(), c = strip(html), at = (x) => html.indexOf(x), head = 'needs a real clock-out time</div>';
  ok('(control) the save did run, the scan drew the screen again after it, and the pull\'s own line is not on it', live.after.includes('to check on the time sheets') && live.pushed.length === 1 && live.status.some((x) => x.s === 'Saved ✓') && !c.some((x) => x.startsWith('✓ hours for')));
  ok('⛔ the shift that needs a real time is STILL on the screen, above the checks and the pull button', at(head) > 0 && at(head) < at('to check on the time sheets') && at(head) < at('Pull hours from POS</button>'), [at(head), at('to check on the time sheets'), at('Pull hours from POS</button>')]);
  ok('⛔ …hard to miss: a red box, large, naming who, the night and the clock-in', /border:2px solid #f87171/.test(html) && /font-size:17px;font-weight:800;color:#f87171">⚠ 1 shift needs a real clock-out time/.test(html) && c.includes('Eve Testserver 12/19 (in at 5:00pm)'));
  ok('⛔ …what to do about it: the register\'s time card, then this pull again', c.some((x) => /so the hours below hold almost nothing for it\. Set the real time on the register’s time card, then press Pull hours from POS again\.$/.test(x)));
  ok('⛔ …and the other three under it, in amber', c.includes('⚠ ' + FILED) && /color:#fbbf24;margin-top:7px">⚠ 3 clock-outs/.test(html));
  const tbl = html.slice(html.indexOf('<table')), marks = (n) => { const i = tbl.indexOf('>' + n); return tbl.slice(i, tbl.indexOf('</div></td>', i)); };   // the name's own cell
  ok('⛔ the marks sit on the right rows of the sheet: Eve "⚠ clock-out", Fay, Gus and Ida "auto", the rest none', /⚠ clock-out/.test(marks('Eve Testserver')) && !/>auto</.test(marks('Eve Testserver')) && ['Fay Testserver', 'Gus Testcook', 'Ida Testcook'].every((n) => />auto</.test(marks(n)) && !/⚠ clock-out/.test(marks(n)))
    && ['Hal Testserver', 'Jon Testserver', 'Kay Testserver'].every((n) => marks(n).length > 0 && !/>auto<|⚠ clock-out/.test(marks(n))), ['Eve Testserver', 'Fay Testserver', 'Hal Testserver'].map(marks));
  ok('…each with the night and the rule on hover', marks('Eve Testserver').includes('title="Needs a real clock-out time: 12/19"') && marks('Fay Testserver').includes('title="Clocked out by the mini, not punched: 12/15 (after the last check)"'));
  ok('⛔ the checks panel lists all four and counts them', ['in at 5:00pm, no real clock-out', 'out at 3:00am, the cutoff', 'out at 10:50pm, after the last check'].every((x) => c.includes(x)) && live.st().checks.filter((x) => /^auto/.test(x.rule)).length === 4);
  // a later visit: only what was saved comes back
  const later = world({ labor: REAL, saved: live.pushed[0] });
  ok('⛔ on a later visit it is still there, from what was saved with the period — before any scan has run', later.st().checks === null && strip(later.html()).includes('⚠ 1 shift needs a real clock-out time') && /⚠ clock-out/.test(later.html()));
  const nights = world({ labor: REAL, saved: { ...live.pushed[0], punches: live.pushed[0].punches.map((p) => ({ ...p, date: p.date.replace('12/1', '11/1') })) } });
  ok('⭐ a punch from a night that is not on this sheet is not counted', !/real clock-out time|by the mini/.test(nights.html()));
  // a manager sets the real time: the mini drops the marks, and the next pull clears all of it
  const fixed = clone(REAL); fixed.shifts = fixed.shifts.map(({ auto, auto_rule, needs_real_out, ...s }) => s); fixed.people.forEach((p) => { p.auto_shifts = 0; p.stale_shifts = 0; }); fixed.totals.autoShifts = 0; fixed.totals.staleShifts = 0;
  live.labor = fixed; live.timers.length = 0; await live.press();
  ok('⛔ fixed at the register and pulled again: the banner, the marks and the checks are gone', !/real clock-out time|by the mini|⚠ clock-out|>auto</.test(live.screen()) && !live.st().checks.some((x) => /^auto/.test(x.rule)));
  ok('⛔ a mini without M1: the screen has none of it', !/real clock-out time|by the mini|⚠ clock-out|>auto</.test(bare.screen()) && bare.screen().includes('Pull hours from POS</button>'));
  const evil = clone(REAL); evil.people[0].name = '<img src=x>'; evil.shifts.forEach((s) => { if (s.emp_id === 1) s.name = '<img src=x>'; });
  const e = await pressed(evil);
  ok('names on the screen are escaped', !e.screen().includes('<img src=x>') && e.screen().includes('&lt;img src=x&gt; 12/19 (in at 5:00pm)'));
  const many = clone(REAL); many.shifts = [8, 9, 10, 11, 12, 13].map((d, i) => ({ ...REAL.shifts[0], emp_id: 20 + i, name: 'P' + i, date: '2026-12-' + String(d).padStart(2, '0') })); many.people = many.shifts.map((s) => ({ ...REAL.people[2], emp_id: s.emp_id, name: s.name })); many.totals.autoShifts = 6; many.totals.staleShifts = 0;
  const m = strip((await pressed(many)).screen()).find((x) => x.startsWith('⚠ 6 clock-outs')) || '';
  ok('six by the mini and none stale: one amber line, four named, then "…"', m.endsWith('P3 12/11 (at the cutoff) …') && !m.includes('P4'), m);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
