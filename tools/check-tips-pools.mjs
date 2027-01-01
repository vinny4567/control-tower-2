// THE TWO POOLS ON THE TIPS TAB (Vinny 1/1/27: "lets make it to where i can adjust that number myself on the tipsheet", and
// "lets get the runner pool in there displayed just like the bussers"). Each night's busser pool is a number he can change:
// it stays through pulls and visits, that night's bussers share it at once, the time sheet import divides it, and emptying
// the box goes back to the saved night's. The runner pool is the saved nights' own number, to look at only.
// And his answer, "yes split the runner pool the same as the bussers": on a night when no runner has a share, the time sheet
// import divides that pool by the runners' hours after 3:30 (sections L to P).
//
//     node tools/check-tips-pools.mjs
//
// RUN, not read: the real load, log pull, MICROS import, register pull, box, redraw, save and Paychex file, lifted out of
// index.html and driven by the page's own onclick and oninput, on a clock the check moves itself. The store keeps the last
// whole value it is sent, as the cloud store does. Made-up people and amounts: this repo is public.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got).slice(0, 700))); };
const copy = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x))), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (h) => h.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const words = (h) => plain(String(h == null ? '' : h).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const c2 = (x) => Math.round(x * 100) / 100, sum = (a) => c2(a.reduce((x, y) => x + y, 0));

// On the page from before this change the new functions are not there: the check then fails by assertion, never by a crash.
const NEW = ['tipPoolsTyped', 'tipPoolSaved', 'tipPoolNow', 'tipsBusserShifts', 'tipPoolEdit', 'tipPoolMark', 'tipPoolNote', 'tipPoolType', 'tipPoolSet', 'tipPoolShares'];
const SPLIT = ['tipRunnerDay', 'tipRunnerPeople', 'tipPoolShare', 'tipPoolSharePeople', 'tipsRunnerSplit', 'tipRunnersShared', 'tipRunnerTyped', 'tipsRunnerSaid'];
const USED = ['tipsInit', 'tipsReload', 'tipsPull', 'tipsPullLiveNight', 'tipsPartyName', 'tipsCheckNights', 'tipsImportTimesheet', 'tipsParseMicros', 'tipsClockDec', 'tipsClock24', 'tsDec', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros',
  'tipsPullFromPos', 'tipsRestHours', 'tipsPullTakes', 'posLongHow', 'posLongShifts', 'posFlagged', 'posAutoRule', 'posAutoShifts', 'tipsStaffByEmpId', 'tipsPosPersonName',
  'kvPush', 'kvFailed', 'kvGetOrLegacy', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'tipMigrateCells', 'tipCleanAdds', 'tipsSaveBlocked', 'tipsSaveSoon', 'tipsSaveHoursSoon', 'tipHoursDelPerson', 'tipHoursDelPos', 'hoursSrc', 'tipsRerender',
  'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'staffKeyOf', 'staffResolveForTips', 'staffDisplayName', 'staffEmployed', 'staffFlagIgnored', 'tipNotAPerson', 'tipBaseSection', 'tipEffSection', 'tipStaffLive',
  'tipPersonHasHoursThisPeriod', 'tipPersonHasTipsThisPeriod', 'tipSectionPeople', 'tipHasTips', 'tipsGrandTotals', 'tipBusserDay', 'tipBusserSplit', 'tipBusserSplitPeople', 'tipBusserPoolDay', 'tipRowTotals', 'tipGroupTotals',
  'tipCell', 'tipSetComp', 'tipCellComps', 'tipNum', 'tipCompsHTML', 'tipId', 'tipPaychexId', 'tipIdBadgeHTML', 'tipHours', 'tipPersonKey', 'tipGroupNames', 'tipRegisterGroups', 'tipGroupFor', 'tipGroupDayCell', 'tipHrsMs', 'tipHrs2',
  'tipsKeptErrs', 'tipsStatusSpan', 'tipsSetStatus', 'tipsCheckBanner', 'tipsHTML', 'csvEsc', 'tipsPaychexCsv',
  'tipCellEditorEl', 'tipCellClearHighlight', 'tipCellEdit', 'tipEditTarget', 'tipCellEditGroup', 'tipEditSet', 'tipRefreshCell', 'tipRefreshRow', 'tipsUpdateGrand', 'tipHidePopup'];
const lib = (code) => {
  const cut = (i, open) => { let d = 0; for (let k = code.indexOf('{', open); k < code.length; k++) { if (code[k] === '{') d++; else if (code[k] === '}' && --d === 0) return code.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
  const has = (n) => code.includes('function ' + n + '(');
  const grab = (n) => { let i = code.indexOf('async function ' + n + '('); if (i === -1) i = code.indexOf('function ' + n + '('); if (i === -1) throw new Error('missing ' + n); return cut(i, code.indexOf(')', i)); };
  const line = (n) => { const i = code.indexOf('const ' + n + '='); return code.slice(i, code.indexOf(';', i) + 1) + '\n'; };
  const obj = (n) => { const i = code.indexOf('const ' + n + '='); return cut(i, i).trimEnd() + ';\n'; };
  const money = code.lastIndexOf('function tipMoney(');
  return ['TIP_SECTIONS', 'TIP_SEC_LABEL', 'TIP_SECTION_FROM_DEPT', 'TIP_DEPT_CHOICES', 'STAFF_DEPARTMENTS'].map(line).join('') + obj('POS_LONG_SAY') + obj('POS_AUTO_SAY') + cut(money, money)
    + USED.concat(NEW.concat(SPLIT).filter(has)).map(grab).join('') + /^document\.addEventListener\('mousedown',e=>\{const p=document\.getElementById\('tip-pop'\).*$/m.exec(code)[0];
};
const START = /^let tipsState=\{.*\};$/m, LIB = new Map();

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const person = (name, department, id) => ({ key: name.toLowerCase(), pid: 'p' + id, name, active: true, department, paychex_id: String(700 + id), register: { emp_id: id } });
const STAFF = [person('Ann Testbusser', 'busser', 1), person('Bo Testbusser', 'busser', 2), person('Cy Testbusser', 'busser', 3), person('Dee Testbusser', 'busser', 4),
  person('Sid Testserver', 'server', 5), person('Ray Testrunner', 'runner', 6), person('Rue Testrunner', 'runner', 7), person('Bea Testbar', 'bartender', 8)];
const TIPS_KEY = 'ct_tips_2026_12_28', HOURS_KEY = 'ct_hours_2026_12_28', NYE = '12/31';
function world({ store = {}, log = [], staff = STAFF, code = src, labor = null, spelled = {}, aliases = {} } = {}) {
  if (!LIB.has(code)) LIB.set(code, lib(code));
  const ctx = { store, log: copy(log), pdf: [], labor, spelled, aliases, sent: [], said: '', now: 0, timers: [], n: 0, els: {}, drawn: {}, screen: '', line: '', down: false };
  new Function('ctx', `
    const esc=(s)=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    let staffS={people:ctx.staff,aliases:ctx.aliases,readOnly:false},tipsGen=1,tipsSaveTimer=null,tipsHoursSaveTimer=null,tipsPulledAt=0,tipsPullAsking=false,tipEdit={name:null,day:null};
    ${START.exec(code)[0]}Object.assign(tipsState,{start:new Date(2026,11,28),end:new Date(2027,0,10)});
    const posS={srv:'http://mini',sec:'tips'},TIP_NAME_ALIASES=ctx.spelled,TIP_ROSTER_CANON={},TIPS_LOG_URL='https://log',TIPS_LOG_KEY=()=>'k',KV_FAIL={failed:1};
    const setTimeout=(f,ms)=>{ctx.timers.push({id:++ctx.n,at:ctx.now+(ms||0),f});return ctx.n;},clearTimeout=(id)=>{ctx.timers=ctx.timers.filter((t)=>t.id!==id);};
    const kvRefused=new Set(),posSpSeen={},kvPending={},kvPushTimers={},kvSend=(k,p)=>{ctx.sent.push(k);ctx.store[k]=JSON.parse(JSON.stringify(p.v));},kvGet=async(k)=>ctx.store[k]?{v:JSON.parse(JSON.stringify(ctx.store[k]))}:null;
    const schedFetch=async()=>ctx.down?{ok:false,status:401,json:async()=>({error:'Unauthorized',log:ctx.down==='half'?JSON.parse(JSON.stringify(ctx.log)):undefined})}:{ok:true,status:200,json:async()=>({log:JSON.parse(JSON.stringify(ctx.log))})};
    const posSrv=async()=>({ok:true,status:200,body:JSON.parse(JSON.stringify(ctx.labor))}),posAsk=async()=>true;
    const window=ctx.win={innerWidth:1180,innerHeight:820},confirm=()=>true;
    const el=(id)=>{const e={id,style:{},value:'',html:'',focus(){},select(){},contains:()=>false,offsetHeight:150,getBoundingClientRect:()=>({left:500,bottom:300,width:60}),
      querySelector:()=>ctx.els['tip-pool-in']||null,get innerHTML(){return e.html;},get textContent(){return e.html;},set textContent(t){e.html=esc(t);},
      set innerHTML(h){e.html=h;if(e.id!=='tip-pop')return;for(const k of ['tip-pool-in','tip-pool-note'])delete ctx.els[k];
        for(const m of h.matchAll(/<(?:input|div) id="(tip-pool-\\w+)"[^>]*>/g)){const c=ctx.els[m[1]]=el(m[1]);c.tag=m[0];c.value=(/ value="([^"]*)"/.exec(m[0])||[0,''])[1];}}};return e;};
    const document={createElement:()=>el(''),body:{appendChild:(e)=>{ctx.els[e.id]=e;}},addEventListener:(w,f)=>{ctx.mousedown=f;},getElementById:(id)=>{
      if(id==='pos-body')return {set innerHTML(h){ctx.screen=h;ctx.drawn={};ctx.draws=(ctx.draws||0)+1;const m=/<span id="tips-status"[^>]*>([^<]*)</.exec(h);ctx.line=m?m[1]:'';}};
      if(id==='tips-status')return {style:{},set textContent(t){ctx.line=t;}};
      if(ctx.els[id])return ctx.els[id];
      return ctx.screen.includes('id="'+id+'"')?(ctx.drawn[id]=ctx.drawn[id]||el(id)):null;}};
    const tipsActive=()=>true,tipsFetchIgnore=async()=>{},tipsPullWeddings=async()=>{},tipsPullWeddingHours=async()=>{},tipsScanTimesheets=async()=>{},tipsPullSay=(from,to,t,c)=>{if(t){ctx.said=t;ctx.hue=c;}},tipsExtractPdfLines=async()=>ctx.pdf;
    const staffDisplayMark=()=>'',staffFlagHTML=()=>'',tipsToggleHTML=()=>'',tipsImportBtnHTML=()=>'',tipsPosBtnHTML=()=>'',tipsCsvBtnHTML=()=>'',tipsPullSaidHTML=()=>'',tipsPullWarnHTML=()=>'',hoursHTML=()=>'';
    function tipsRedraw(){document.getElementById('pos-body').innerHTML=tipsHTML();}
    ${LIB.get(code)}
    ctx.st=()=>tipsState;ctx.edit=()=>tipEdit;ctx.run=(js,self)=>(function(){return eval(js);}).call(self);ctx.init=tipsInit;ctx.pullLog=tipsPull;ctx.pullHours=tipsPullFromPos;ctx.out=(n)=>tipHoursDelPerson(n,false);ctx.reload=tipsReload;ctx.redraw=tipsRedraw;
    ctx.import=()=>tipsImportTimesheet({files:[{name:'t.pdf',arrayBuffer:async()=>0}],value:'x'});ctx.csv=()=>tipsPaychexCsv();ctx.totals=()=>tipsGrandTotals();ctx.banner=()=>tipsCheckBanner();ctx.shares=(d)=>typeof tipPoolShares==='function'?tipPoolShares(d):undefined;
  `)(Object.assign(ctx, { staff: Object.fromEntries(staff.map((p) => [p.key, p])) }));
  // time passes: everything due runs in order, and what it starts runs too
  ctx.wait = async (ms = 5000) => { const end = ctx.now + ms; for (;;) { await new Promise((r) => setImmediate(r)); const t = ctx.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!t) break; ctx.timers = ctx.timers.filter((x) => x !== t); ctx.now = Math.max(ctx.now, t.at); t.f(); } ctx.now = end; };
  ctx.visit = async () => { await ctx.init(); await ctx.wait(); return ctx; };
  // ── what he does ──
  ctx.tap = (day, row = 'Busser_Pool') => { const m = new RegExp('<td id="tc-' + row + '-' + day.replace('/', '_') + '"([^>]*)>').exec(ctx.screen), c = m && / onclick="([^"]*)"/.exec(m[1]); if (!c) return false; const name = (/ data-name="([^"]*)"/.exec(m[1]) || [])[1]; ctx.run(plain(c[1]), { dataset: { name } }); return !!ctx.open(); };
  ctx.open = () => { const p = ctx.els['tip-pop']; return p && p.style.display === 'flex' && p.html.includes('tip-pool-note') ? p : null; };
  ctx.input = () => ctx.open() && ctx.els['tip-pool-in'];
  ctx.press = (k) => { const i = ctx.input(); if (i) { i.value = k; ctx.run(plain(/ oninput="([^"]*)"/.exec(i.tag)[1]), i); } return !!i; };   // the box now holds k
  ctx.type = (text) => { let on = !!ctx.input(); for (let i = 1; i <= text.length; i++) on = ctx.press(text.slice(0, i)) && on; return on; };   // one key at a time
  ctx.note = () => { const n = ctx.open() && ctx.els['tip-pool-note']; return n ? words(n.html) : ''; };
  ctx.useIt = () => { const b = ctx.open() && /<button onclick="([^"]*)"/.exec(ctx.els['tip-pool-note'].html); if (b) ctx.run(plain(b[1]), {}); return !!b; };
  ctx.away = () => ctx.mousedown({ target: { closest: () => null } });   // a tap somewhere else on the page
  ctx.set = async (day, text) => { const on = ctx.tap(day) && (text === '' ? ctx.press('') : ctx.type(text)); ctx.away(); await ctx.wait(); return on; };
  // ── what is there ──
  ctx.cell = (day, row = 'Busser_Pool') => { const m = new RegExp('<td id="tc-' + row + '-' + day.replace('/', '_') + '"[^>]*>([\\s\\S]*?)</td>').exec(ctx.screen); return m ? words(m[1]) : null; };
  ctx.split = (day) => copy((ctx.st().busserSplitByDay || {})[day] || {});
  ctx.pool = (day) => ((ctx.st().cells['Busser Pool'] || {})[day] || {}).u || 0;
  ctx.kept = () => (ctx.store[TIPS_KEY] || {}).busserPools;
  return ctx;
}
// one person of a MICROS time card: [job, date, in, out] per shift, then the job's hours at a rate
const card = (n, name, shifts, totals) => [n + ' - ' + name, 'Job # and Name Date Time Hours', ...shifts.flatMap(([job, md, i, o]) => [job + ' IN Thu ' + md + (/^1\//.test(md) ? '/27 ' : '/26 ') + i, 'OUT Thu ' + md + ' ' + o + ' 7.00']), 'Job Totals',
  ...totals.map(([job, h, r]) => [job, h.toFixed(2), (h * r).toFixed(2), '0.00', (h * r).toFixed(2)].join(' ')), 'Total Hours Worked This Pay Period 7.00'];
const BUS = '102 - Busser', SRV = '200 - Server', RUN = '117 - Runner';
const PDF = [...card(41, 'Ann Testbusser', [[BUS, '12/30/', '4:00pm', '10:00pm'], [BUS, '12/31/', '3:30pm', '9:54pm']].map((s) => [s[0], s[1].slice(0, -1), s[2], s[3]]), [[BUS, 12.4, 9]]),
  ...card(42, 'Bo Testbusser', [[BUS, '12/31', '3:00pm', '9:08pm']], [[BUS, 6.13, 9]]), ...card(43, 'Cy Testbusser', [[BUS, '12/30', '5:00pm', '11:30pm'], [BUS, '12/31', '5:00pm', '7:31pm']], [[BUS, 9.02, 9]]),
  ...card(45, 'Sid Testserver', [[SRV, '12/31', '4:00pm', '11:00pm']], [[SRV, 7, 6]]), ...card(46, 'Ray Testrunner', [[RUN, '12/31', '4:00pm', '9:00pm']], [[RUN, 5, 8]])];
const night = (date, pools, more = {}) => ({ id: 'n' + date, date: date + '/2026', savedAt: '2027-01-01T05:00:00Z', servers: [{ name: 'Sid Testserver', remaining: 210 }], bartenders: [{ name: 'Bea Testbar', tipReceived: 70 }], bussers: [], runners: [{ name: 'Ray Testrunner', tipReceived: 0 }, { name: 'Rue Testrunner', tipReceived: 0 }], pools, ...more });
const LOG = [night('12/30', { runner: 88.5, bar: 70, busser: 310.25 }), night('12/31', { runner: 160, bar: 70, busser: 500 })];
// 12/31's hours after 3:30: Ann 6.40, Bo 5.6333 (3:00 clocked in counts from 3:30), Cy 2.5167
const H31 = { 'Ann Testbusser': 6.4, 'Bo Testbusser': 5.6333, 'Cy Testbusser': 2.5167 };
const by = (pool, hours) => { const tot = Object.values(hours).reduce((a, b) => a + b, 0), out = {}; Object.keys(hours).forEach((n) => { out[n] = c2(pool * hours[n] / tot); }); const big = Object.keys(out).reduce((a, b) => (out[a] >= out[b] ? a : b)); out[big] = c2(out[big] + c2(pool - sum(Object.values(out)))); return out; };
const TYPED = by(240.5, H31), SAVED = by(500, H31);
const visit = (o = {}) => world({ log: LOG, ...o }).visit();
const imported = async (o = {}) => { const w = await visit(o); w.pdf = PDF; await w.import(); await w.wait(); return w; };

console.log('\n0. the page has it');
ok('all ten functions of the change are on the page', NEW.every((n) => src.includes('function ' + n + '(')), NEW.filter((n) => !src.includes('function ' + n + '(')));
ok('…and the eight of the runner split', SPLIT.every((n) => src.includes('function ' + n + '(')), SPLIT.filter((n) => !src.includes('function ' + n + '(')));
ok('(guard) the made-up time card is read: three bussers, 12/31 at 6.4, 5.6333 and 2.5167 hours after 3:30', same((await imported()).split(NYE), SAVED), (await imported()).split(NYE));
// what moved between two Paychex files: {name: change in Unpaid Tips}, and anything else that differs under "other"
const moved = (a, b) => { const A = a.csv().csv.split('\n'), B = b.csv().csv.split('\n'), d = {}; if (A.length !== B.length) return { other: [A, B] };
  A.forEach((l, i) => { const x = l.split(','), y = B[i].split(','); if (x.length !== y.length || x.some((v, k) => k !== 7 && v !== y[k])) d.other = [l, B[i]]; const g = c2((+y[7] || 0) - (+x[7] || 0)); if (g) d[x[2]] = g; }); return d; };
const gap = (to, from) => Object.fromEntries(Object.keys(from).map((n) => [n, c2((to[n] || 0) - from[n])]).filter(([, v]) => v));
const rows = (w) => w.screen.match(/<tr[\s>][\s\S]*?<\/tr>/g) || [], poolRow = (w, who) => rows(w).find((r) => r.includes('<td id="tc-' + who + '_Pool-')) || '';
const H30 = { 'Ann Testbusser': 6, 'Cy Testbusser': 6.5 }, ON30 = by(310.25, H30);

console.log('\nA. typed before the hours are in, as on the morning after');
{
  const w = await visit(), cells = copy(w.st().cells), t = w.totals();
  ok('the night shows the saved $500, and nothing is saved by looking', w.cell(NYE) === '$500' && w.sent.length === 0, [w.cell(NYE), w.sent]);
  ok('⛔ a tap on it opens one box with that number in it', w.tap(NYE) && w.input() && w.input().value === '500', w.input() && w.input().value);
  ok('…which says where the number is from and when it is divided', w.note() === 'From the saved night. Type another amount to change it. It is divided between the bussers when the hours are brought in.', w.note());
  ok('⛔ 240.50 typed: the night is $240.50, with the saved night\'s $500.00 beside it', w.type('240.50') && w.pool(NYE) === 240.5 && w.cell(NYE) === '$240.5 was $500.00', [w.pool(NYE), w.cell(NYE)]);
  ok('the box says how to go back', w.note().startsWith('The saved night says $500.00. Empty the box to go back to it.'), w.note());
  ok('⛔ the sheet\'s Unpaid total is down by exactly that, and Paid is as it was', c2(t.upt - w.totals().upt) === 259.5 && w.totals().paid === t.paid, [t, w.totals()]);
  w.away(); await w.wait();
  ok('⛔ saved under the night\'s full date', same(w.kept(), { '2026-12-31': 240.5 }), w.kept());
  cells['Busser Pool'][NYE].u = 240.5;
  ok('⛔ …and no other number on the sheet moved', same(w.store[TIPS_KEY]?.cells, cells), w.store[TIPS_KEY]);
  await w.pullLog(true); const auto = w.pool(NYE); await w.pullLog(false); await w.wait();
  ok('⛔ it stays through a pull by itself and through ↻', auto === 240.5 && w.pool(NYE) === 240.5 && w.pool('12/30') === 310.25, [auto, w.pool(NYE)]);
  w.log[1] = { ...w.log[1], id: 'again', savedAt: '2027-01-01T06:00:00Z', pools: { ...w.log[1].pools, busser: 520 } }; await w.pullLog(true);
  ok('⛔ …and when that night is saved again with another pool, which then shows beside it', w.pool(NYE) === 240.5 && w.cell(NYE) === '$240.5 was $520.00', w.cell(NYE));
  const next = await visit({ store: w.store });
  ok('⛔ the next visit still has it', next.pool(NYE) === 240.5 && next.cell(NYE) === '$240.5 was $500.00', [next.pool(NYE), next.cell(NYE)]);
  next.pdf = PDF; await next.import(); await next.wait();
  ok('⛔ the time sheet import divides the $240.50 by the hours after 3:30, to the cent', same(next.split(NYE), TYPED) && sum(Object.values(next.split(NYE))) === 240.5, [next.split(NYE), TYPED]);
  ok('…and the other night by its own saved pool', same(next.split('12/30'), ON30), next.split('12/30'));
  ok('the row shows the pool in force, with the saved one under it', next.cell(NYE) === '$240.50 was $500.00' && next.cell('12/30') === '$310.25', [next.cell(NYE), next.cell('12/30')]);
  ok('…and its total is the pools in force', words(poolRow(next, 'Busser')).endsWith('$550.75'), words(poolRow(next, 'Busser')));
  const never = await imported();
  ok('⛔ the Paychex file differs from a sheet nobody typed on in those three people\'s Unpaid Tips, by exactly the difference, and in nothing else', same(moved(never, next), gap(TYPED, SAVED)) && Object.keys(moved(never, next)).length === 3, moved(never, next));
  // the very number the saved night has, typed over it to lock that night in
  const lock = await visit({ log: [LOG[0], { ...LOG[1], pools: { ...LOG[1].pools, busser: 240.5 } }] }); lock.tap(NYE); lock.away(); await lock.wait();
  ok('a look into the box locks nothing in', same(lock.kept() || {}, {}) && lock.cell(NYE) === '$240.5', [lock.kept(), lock.cell(NYE)]);
  await lock.set(NYE, '240.50');
  ok('⛔ the saved night\'s own number typed over it counts as typed, and the cell says so', same(lock.kept(), { '2026-12-31': 240.5 }) && lock.cell(NYE) === '$240.5 typed', [lock.kept(), lock.cell(NYE)]);
  lock.log[1] = { ...lock.log[1], id: 'again', savedAt: '2027-01-01T06:00:00Z', pools: { ...lock.log[1].pools, busser: 500 } }; await lock.pullLog(false); await lock.wait(); const held = [lock.pool(NYE), lock.cell(NYE)]; lock.pdf = PDF; await lock.import(); await lock.wait();
  ok('⛔ …so that night saved again with $500 leaves it, and the import divides the 240.50', same(held, [240.5, '$240.5 was $500.00']) && same(lock.split(NYE), TYPED) && lock.cell(NYE) === '$240.50 was $500.00', [held, lock.split(NYE), lock.cell(NYE)]);
}

console.log('\nB. typed after the import: that night is shared again at once');
{
  const w = await imported(), was = await imported(), draws = w.draws;
  ok('before: $500 shared, and the two files are the same', same(w.split(NYE), SAVED) && same(moved(was, w), {}));
  w.tap(NYE); w.type('240.50');
  ok('⛔ the shares follow before the box is closed, the same as an import would give', w.draws > draws && same(w.split(NYE), TYPED), w.split(NYE));
  ok('…and the box says so', w.note() === 'The saved night says $500.00. Empty the box to go back to it. The bussers’ shares that night follow it.', w.note());
  w.away(); await w.wait();
  ok('⛔ the other night\'s shares are as they were', same(w.split('12/30'), ON30), w.split('12/30'));
  ok('⛔ the file moves by exactly the difference, for those three and nobody else', same(moved(was, w), gap(TYPED, SAVED)), moved(was, w));
  ok('⛔ both are saved: the number, and the shares', same(w.kept(), { '2026-12-31': 240.5 }) && same(w.store[HOURS_KEY]?.busserSplitByDay[NYE], TYPED), [w.kept(), w.store[HOURS_KEY]?.busserSplitByDay[NYE]]);
  ok('check before payroll has nothing to say about the night', !w.banner().byDay[NYE], w.banner().byDay[NYE]);
  const next = await visit({ store: w.store });
  ok('⛔ the next visit has the same file', same(moved(w, next), {}), moved(w, next));
  // made-up nights: 1 to 6 bussers, any times, any pool at or under the saved one
  let seed = 5; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }, clock = (m) => (((m / 60 | 0) + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (m % 1440 < 720 ? 'am' : 'pm');
  const team = ['Ann', 'Bo', 'Cy', 'Dee', 'Eve', 'Fay'].map((n) => n + ' Testbusser'), off = []; let shared = 0;
  for (let k = 0; k < 150; k++) {
    const on = team.slice(0, 1 + rnd(6)), hours = {}, pdf = on.flatMap((n, i) => { const a = 600 + rnd(600), b = a + 30 + rnd(420); const h = Math.max(0, b - Math.max(a, 930)) / 60; if (h) hours[n] = Math.round(h * 1e4) / 1e4; return card(50 + i, n, [[BUS, NYE, clock(a), clock(b % 1440)]], [[BUS, (b - a) / 60, 9]]); });
    const saved = 100 + rnd(90000) / 100, n = c2(rnd(4) ? rnd(Math.round(saved * 100)) / 100 : rnd(9) / 100), log = [night(NYE, { runner: 0, bar: 0, busser: saved })], want = n && Object.keys(hours).length ? by(n, hours) : {};
    const a = await imported({ log }); a.pdf = pdf; await a.import(); await a.wait(); await a.set(NYE, String(n));
    const b = await visit({ log }); await b.set(NYE, String(n)); b.pdf = pdf; await b.import(); await b.wait();
    const got = Object.fromEntries(Object.entries(a.split(NYE)).filter(([, v]) => v)); if (Object.keys(hours).length) shared++;
    const clean = Object.fromEntries(Object.entries(want).filter(([, v]) => v));
    if (Object.keys(hours).length && (!same(got, clean) || (n && sum(Object.values(got)) !== n))) off.push(['after', n, hours, got]);
    if (Object.keys(hours).length && n && !same(b.split(NYE), want)) off.push(['before', n, hours, b.split(NYE)]);
  }
  ok('⛔ 150 made-up nights: typed after the import or before it, the same shares, and they add up to what was typed', off.length === 0 && shared > 100, [shared, off.length, off[0]]);
}

console.log('\nC. 0 is a number, and an empty box goes back');
{
  const w = await imported(); await w.set(NYE, '0');
  ok('⛔ 0: the pool was paid in cash, so nobody has a share of that night', same(w.split(NYE), {}) && same(w.kept(), { '2026-12-31': 0 }) && w.cell(NYE) === '$0.00 was $500.00', [w.split(NYE), w.kept(), w.cell(NYE)]);
  ok('⛔ …in the file either', same(moved(await imported(), w), gap({}, SAVED)), moved(await imported(), w));
  const next = await visit({ store: w.store }); await next.pullLog(false); await next.wait(); const held = [next.pool(NYE), next.cell(NYE)]; next.pdf = PDF; await next.import(); await next.wait();
  ok('⛔ the next visit, a pull and a new import leave it at 0', held[0] === 0 && held[1] === '$0.00 was $500.00' && same(next.split(NYE), {}) && same(next.split('12/30'), ON30), [held, next.split(NYE)]);
  ok('opened again, the box holds the 0', next.tap(NYE) && next.input().value === '0', next.input() && next.input().value); next.away();
  await next.set(NYE, '');
  ok('⛔ emptied: the saved night\'s $500 and its shares are back', next.pool(NYE) === 500 && same(next.split(NYE), SAVED) && next.cell(NYE) === '$500.00', [next.pool(NYE), next.split(NYE), next.cell(NYE)]);
  ok('⛔ …and the saved record has no number for that night any more', same(next.kept(), {}), next.kept());
  const last = await visit({ store: next.store }); await last.pullLog(false); await last.wait(); const now = [last.pool(NYE), last.cell(NYE), last.split(NYE)]; last.pdf = PDF; await last.import(); await last.wait();
  ok('⛔ …nor after another visit, a pull and an import', same(now, [500, '$500.00', SAVED]) && same(last.split(NYE), SAVED) && same(last.kept() || {}, {}), now);
  ok('⛔ the file is the one of a sheet nobody typed on', same(moved(await imported(), last), {}), moved(await imported(), last));
  const early = await visit(); await early.set(NYE, '0');
  ok('0 before the hours are in shows as $0, and is kept', early.cell(NYE) === '$0 was $500.00' && same(early.kept(), { '2026-12-31': 0 }), [early.cell(NYE), early.kept()]);
}

console.log('\nD. more than the saved night, or not an amount');
{
  const w = await imported(); w.tap(NYE); w.type('240'); await w.wait(); const half = copy(w.kept()); w.press('2405');
  ok('a slipped decimal: 2405 for 240.5', same(half, { '2026-12-31': 240 }) && w.note() === '$2405.00 is more than the $500.00 saved for 12/31. It is not used yet. Use $2405.00', [half, w.note()]);
  ok('⛔ it is not used: the night is as it was when the box was opened, not at the 240 on the way', w.pool(NYE) === 500 && same(w.split(NYE), SAVED), [w.pool(NYE), w.split(NYE)]);
  w.away(); const first = w.line; await w.wait();
  ok('⛔ leaving the box says so, and that is the last thing said', first === '⚠ 12/31: the busser pool was left at $500.00. $2405.00 is more than the saved night says.' && w.line === first, [first, w.line]);
  ok('⛔ …and it is not in the saved record', same(w.kept(), {}) && same(w.store[HOURS_KEY]?.busserSplitByDay[NYE], SAVED), w.kept());
  w.tap(NYE); w.type('2405'); w.tap('12/30'); const other = w.line; await w.wait();
  ok('the same when he goes straight to another night', /12\/31: the busser pool was left/.test(other) && w.line === other && w.input()?.value === '310.25', [other, w.line]); w.away();
  w.tap(NYE); w.type('2405'); const used = w.useIt(); await w.wait();
  ok('⛔ the button that names the amount uses it', used && w.pool(NYE) === 2405 && same(w.split(NYE), by(2405, H31)) && same(w.kept(), { '2026-12-31': 2405 }) && !w.open(), [used, w.pool(NYE), w.kept()]);
  w.tap(NYE); w.press('2405'); ok('…and the same amount is not asked about again', w.pool(NYE) === 2405 && !w.note().includes('not used'), w.note());
  w.press('24050'); ok('⛔ a higher one is, and leaves the 2405 he said yes to', w.pool(NYE) === 2405 && same(w.split(NYE), by(2405, H31)) && w.note().includes('Use $24050.00'), [w.pool(NYE), w.note()]); w.away();
  await w.set(NYE, '240.50'); w.tap(NYE); w.press('24x');
  ok('⛔ text that is not an amount is not used', w.pool(NYE) === 240.5 && same(w.split(NYE), TYPED) && w.note() === 'That is not an amount, so it was not used.', [w.pool(NYE), w.note()]); w.away();
  ok('…which leaving the box says too', /left at \$240\.50\. What was typed is not an amount\./.test(w.line), w.line); await w.wait();
  for (const t of ['-5', '1.2.3', '1e3', 'NaN', '.']) { w.tap(NYE); w.press(t); w.away(); }
  await w.wait(); ok('nor are -5, 1.2.3, 1e3, NaN or a lone point', w.pool(NYE) === 240.5 && same(w.kept(), { '2026-12-31': 240.5 }), [w.pool(NYE), w.kept()]);
  const big = await visit({ log: [night(NYE, { runner: 0, bar: 0, busser: 5000 })] }); await big.set(NYE, '$1,240.50'); const typed = big.pool(NYE); await big.set(NYE, '99.999');
  ok('$1,240.50 is 1240.5, and 99.999 is 100', typed === 1240.5 && big.pool(NYE) === 100 && same(big.kept(), { '2026-12-31': 100 }), [typed, big.pool(NYE), big.kept()]);
  // no pool saved for the night at all
  const none = await imported(); none.tap('12/29'); const said = none.note(); none.type('50');
  ok('⛔ a night with no saved pool asks about any amount', said.startsWith('No busser pool is saved for this night.') && none.pool('12/29') === 0 && none.note() === 'No busser pool is saved for 12/29. It is not used yet. Use $50.00', [said, none.note(), none.pool('12/29')]);
  none.useIt(); await none.wait(); ok('…and takes it on a yes', none.pool('12/29') === 50 && none.cell('12/29') === '$50.00 typed' && same(none.kept(), { '2026-12-29': 50 }), [none.cell('12/29'), none.kept()]);
  const late = await imported({ log: [LOG[0]] }); late.tap(NYE); late.type('240.50'); late.useIt(); await late.wait();
  ok('⛔ bussers worked, and the night was never saved in the calculator: the amount typed is shared', same(late.split(NYE), TYPED), late.split(NYE)); late.pdf = PDF; await late.import(); await late.wait();
  ok('…and a new import does the same', same(late.split(NYE), TYPED) && same(late.split('12/30'), ON30), late.split(NYE));
  // shares that were worked out from an older pool: looking, or a number that is not used, does not touch them
  const old = await imported(); old.log[1] = { ...old.log[1], savedAt: '2027-01-02T05:00:00Z', pools: { runner: 160, bar: 70, busser: 480 } }; await old.pullLog(true);
  old.tap(NYE); old.press('x'); old.press('4800'); old.away(); await old.wait();
  ok('⛔ a number that is not used leaves shares from an older pool exactly as they were', old.pool(NYE) === 480 && same(old.split(NYE), SAVED) && same(old.store[HOURS_KEY]?.busserSplitByDay[NYE], SAVED), [old.pool(NYE), old.split(NYE)]);
}

console.log('\nE. it belongs to one date');
{
  const w = await visit({ store: { [TIPS_KEY]: { cells: {}, adds: {}, busserPools: { '2025-12-31': 11, '2027-12-31': 22, '2026-12-17': 33 } } } });
  ok('⛔ 12/31 of another year, or a night that is not on the sheet, changes nothing here', w.pool(NYE) === 500 && w.cell(NYE) === '$500' && !w.screen.includes('data-pool-typed'), [w.pool(NYE), w.cell(NYE)]);
  const jan = await visit(); jan.tap('1/2'); jan.type('20'); jan.useIt(); await jan.wait();
  ok('a night in January is filed under its own year', same(jan.kept(), { '2027-01-02': 20 }), jan.kept());
  await jan.set(NYE, '240.50'); jan.st().start = new Date(2027, 0, 11); jan.st().end = new Date(2027, 0, 24); jan.reload(); const atOnce = copy(jan.st().busserPools || { x: 1 }); await jan.wait(); const empty = [atOnce, copy(jan.st().busserPools || { x: 1 })]; await jan.set('1/12', '0');
  ok('⛔ another fortnight starts with none, and keeps its own', same(empty, [{}, {}]) && same(jan.store.ct_tips_2027_1_11?.busserPools, { '2027-01-12': 0 }) && same(jan.kept(), { '2027-01-02': 20, '2026-12-31': 240.5 }), [empty, jan.kept()]);
}

// a register answer: [emp_id, name, hours from 4 PM on 12/31]
const mini = (rows) => ({ tip_name_collisions: [], people: rows.map(([id, name, h]) => ({ emp_id: id, name, jobs: [{ job: 'Busser', regular: h, ot: 0, regular_ms: Math.round(h * 3600000), ot_ms: 0, rate_cents: 900 }] })),
  shifts: rows.map(([id, name, h]) => ({ emp_id: id, name, job: 'Busser', date: '2026-12-31', in: +new Date(2026, 11, 31, 16), out: +new Date(2026, 11, 31, 16) + h * 3600000 })) });
console.log('\nE2. the time sheet is brought in with fewer dates picked');
{
  // the import divides every night on the time sheet, picked or not, so it has to know the pools he typed for the others too
  const to = async (w, m, d) => { w.st().end = new Date(m === 1 ? 2027 : 2026, m - 1, d); w.reload(); await w.wait(); };
  const fewer = async (w) => { await to(w, 12, 30); w.pdf = PDF; await w.import(); await w.wait(); const then = copy(w.split(NYE)); await to(w, 1, 10); return [then, copy(w.split(NYE))]; };
  const typedAt = async (text, o) => { const w = await imported(o); if (text) await w.set(NYE, text); return w; };
  const plain = await typedAt(''), p2 = await fewer(plain); ok('nothing typed: a night outside them keeps its shares', same(p2, [by(500, H31), by(500, H31)]), p2);
  const his = await typedAt('240.50'), ref = await typedAt('240.50'), h2 = await fewer(his);
  ok('⛔ a night outside them is still divided by the pool he typed, there and when all the dates are back', same(h2, [by(240.5, H31), by(240.5, H31)]) && his.pool(NYE) === 240.5, h2);
  ok('⛔ …and the file is the one of a sheet whose dates were never changed', same(moved(ref, his), {}), moved(ref, his));
  const nil = await fewer(await typedAt('0')); ok('⛔ …a typed 0 still leaves nobody a share', same(nil, [{}, {}]), nil);
  const none = await imported({ log: [LOG[0]] }); none.tap(NYE); none.type('240.50'); none.useIt(); none.away(); await none.wait(); const only = await fewer(none); ok('⛔ …and a night the calculator never saved is still divided', same(only, [by(240.5, H31), by(240.5, H31)]), only);
  const year = await imported(); year.st().busserPools = { '2025-12-31': 20 }; await year.import(); await year.wait(); ok('the same day of another year is not that night', same(year.split(NYE), by(500, H31)), year.split(NYE));
}

console.log('\nF. nothing to divide it by');
{
  const older = { 'Ann Testbusser': 300, 'Bo Testbusser': 200 };   // a split saved without its clock times
  const w = await visit({ store: { [HOURS_KEY]: { hours: {}, busserSplit: older, busserSplitByDay: { [NYE]: older }, punches: [] } } });
  w.tap(NYE); w.type('240.50'); const said = w.note(); w.away(); await w.wait();
  ok('⛔ no clock times here for the night: the shares stay, and the box says they do', w.pool(NYE) === 240.5 && same(w.split(NYE), older) && said.endsWith('There are no busser clock times here for this night, so nobody’s share changes until the hours are brought in again.'), [w.split(NYE), said]);
  ok('⛔ …and check before payroll names the night', same(w.banner().byDay[NYE], ['the busser split ($500.00) is more than the pool ($240.50)']), w.banner().byDay[NYE]);
  await w.set(NYE, '0'); ok('⛔ 0 does not wipe a split that could not be worked out again', w.pool(NYE) === 0 && same(w.split(NYE), older), w.split(NYE));
}

{
  const w = await imported({ log: [...LOG, night('1/2', { runner: 0, bar: 0, busser: 45 })].map((e) => ({ ...e, date: e.date.replace('1/2/2026', '1/2/2027') })) });
  ok('⛔ a pool on a night no busser worked still shows, and can be changed', w.cell('1/2') === '$45.00' && (await w.set('1/2', '0')) && w.pool('1/2') === 0 && w.cell('1/2') === '$0.00 was $45.00', w.cell('1/2'));
  // practice punches on the register, on a night MICROS ran
  const both = await imported({ labor: mini([[1, 'Ann Testbusser', 1], [2, 'Bo Testbusser', 1]]) }); await both.pullHours(); await both.wait(); both.tap(NYE); both.type('240.50'); const said = both.note(); both.away(); await both.wait();
  ok('⛔ a MICROS night is never divided by the register\'s own punches', same(both.split(NYE), SAVED) && /no busser clock times here/.test(said), [both.split(NYE), said]);
  const nick = await imported({ spelled: { 'ann testbusser': 'Annie Testbusser' }, staff: STAFF.map((p) => (p.name === 'Ann Testbusser' ? { ...p, key: 'annie testbusser', name: 'Annie Testbusser' } : p)) }), first = Object.keys(nick.split(NYE)).sort(); await nick.set(NYE, '240.50');
  ok('⛔ the shares stay under the names the import filed them by', first.includes('Annie Testbusser') && same(Object.keys(nick.split(NYE)).sort(), first) && sum(Object.values(nick.split(NYE))) === 240.5, [first, nick.split(NYE)]);
}

console.log('\nG. the log cannot be read');
{
  const w = await imported(); await w.set(NYE, '240.50'); w.down = true; await w.import(); await w.wait();
  ok('⛔ an import then leaves every night\'s shares as they were, the typed night\'s and the other\'s', same(w.split(NYE), TYPED) && same(w.split('12/30'), ON30), [w.split(NYE), w.split('12/30')]);
  const blind = world({ log: LOG }); blind.down = true; await blind.visit();
  ok('⛔ before the saved nights have ever been read there is no box to type in, and it says why', blind.tap(NYE) && !blind.input() && /have not been read yet/.test(blind.note()) && !blind.press('240'), blind.note());
  const stuck = await visit(); stuck.tap(NYE); stuck.st().loadFailed = true; stuck.press('240.5');
  ok('⛔ nothing is changed on a sheet that could not be loaded', stuck.pool(NYE) === 500 && same(stuck.st().busserPools || {}, {}) && /not saved/.test(stuck.line), [stuck.pool(NYE), stuck.line]);
}

console.log('\nH. a night the register divided');
const ROWS = [[1, 'Ann Testbusser', 6.4], [2, 'Bo Testbusser', 5.64], [30, 'Pat Testtwin', 4], [31, 'Pat Testtwin', 2]], HPOS = { 'Ann Testbusser': 6.4, 'Bo Testbusser': 5.64, 'Pat Testtwin': 4, 'Pat Testtwin #31': 2 };
const posNight = (pool) => { const tot = ROWS.reduce((a, r) => a + r[2], 0); return night(NYE, { runner: 160, bar: 70, busser: pool }, { source: 'pos', runners: [], bartenders: [], servers: [], bussers: ROWS.map(([id, name, h]) => ({ emp_id: id, name, hours: h, after330_hours: h, share: Math.floor(pool * 100 * h / tot) / 100 })) }); };
{
  const log = [LOG[0], posNight(500)], own = Object.fromEntries(log[1].bussers.map((b, i) => [Object.keys(HPOS)[i], b.share]));
  const w = world({ log, labor: mini(ROWS) }); await w.visit(); await w.set(NYE, '240.50');
  ok('typed before the hours are pulled: kept, and nobody has a share yet', w.pool(NYE) === 240.5 && same(w.split(NYE), {}), w.split(NYE));
  await w.pullHours(); await w.wait();
  ok('⛔ the register pull divides it by the hours the register counted, to the cent, two people of one name apart', same(w.split(NYE), by(240.5, HPOS)) && sum(Object.values(w.split(NYE))) === 240.5, [w.split(NYE), by(240.5, HPOS)]);
  await w.pullLog(false); await w.wait(); ok('⛔ ↻ leaves it', w.pool(NYE) === 240.5 && same(w.split(NYE), by(240.5, HPOS)), w.pool(NYE));
  await w.set(NYE, '300'); ok('⛔ another amount: shared again at once', same(w.split(NYE), by(300, HPOS)), w.split(NYE));
  await w.pullHours(); await w.wait(); ok('…and the next register pull agrees', same(w.split(NYE), by(300, HPOS)) && w.pool(NYE) === 300, w.split(NYE));
  await w.set(NYE, '0'); const nil = w.split(NYE); await w.pullHours(); await w.wait(); ok('⛔ 0: nobody has a share, after the next register pull either', same(nil, {}) && same(w.split(NYE), {}) && w.pool(NYE) === 0, [nil, w.split(NYE)]);
  await w.set(NYE, ''); ok('⛔ emptied: the register\'s own shares, cent for cent', same(w.split(NYE), own) && w.pool(NYE) === 500, [w.split(NYE), own]);
  const bare = posNight(500); bare.bussers.forEach((b) => { delete b.after330_hours; }); const v = world({ log: [bare], labor: mini(ROWS) }); await v.visit(); await v.pullHours(); await v.wait(); await v.set(NYE, '250');
  ok('a night saved without those hours goes by the register\'s shares', sum(Object.values(v.split(NYE))) === 250 && Object.entries(v.split(NYE)).every(([n, x]) => Math.abs(x - own[n] / 2) < 0.02), v.split(NYE));
}

console.log('\nI. someone taken out of the period');
{
  const w = await imported(); w.out('Bo Testbusser'); await w.wait(); await w.set(NYE, '240.50'); const two = { 'Ann Testbusser': 6.4, 'Cy Testbusser': 2.5167 };
  ok('⛔ has no share, and the others share all of it', same(w.split(NYE), by(240.5, two)), w.split(NYE));
  await w.import(); await w.wait(); await w.set(NYE, '300');
  ok('⛔ brought back by a later import: has hours again, and a share', !!w.st().hours['Bo Testbusser'] && same(w.split(NYE), by(300, H31)), w.split(NYE));
  const r = world({ log: [posNight(500)], labor: mini(ROWS) }); await r.visit(); await r.pullHours(); await r.wait(); r.out('Pat Testtwin #31'); await r.wait(); await r.set(NYE, '240.50');
  ok('⛔ the same on a register night', same(r.split(NYE), by(240.5, { 'Ann Testbusser': 6.4, 'Bo Testbusser': 5.64, 'Pat Testtwin': 4 })), r.split(NYE));
}

// ── the runner pool row ──────────────────────────────────────────────────────────────────────────────────────────────
console.log('\nJ. the runner pool\'s row, shown just like the bussers\' and counted nowhere');
const ROW = "    }else if(sec==='Food Runner')body+=poolRow(RUNNER_ROW);\n", NOROW = src.replace(ROW, '    }\n');
ok('(guard) the row is one line of the page, and the page runs without it', src.split(ROW).length === 2 && NOROW !== src);
const look = (r) => r.replace(/ (id|onclick|title|data-tipcell)(="[^"]*")?(?=[ >])/g, '').replace(/cursor:pointer;/g, '').replace(/<div data-pool-typed[\s\S]*?<\/div>/g, '').replace(/>[^<]+</g, '>·<');
for (const [when, w, off] of [['before the hours are in', await visit(), await visit({ code: NOROW })], ['after', await imported(), await imported({ code: NOROW })]]) {
  const r = poolRow(w, 'Runner'), b = poolRow(w, 'Busser'), rest = w.screen.replace(r, '');
  ok('⛔ ' + when + ': a row of its own, drawn like the bussers\' to the letter', !!r && !!b && look(r) === look(b), [look(r).slice(0, 300), look(b).slice(0, 300)]);
  ok('⛔ …with the saved nights\' runner pools and their sum', w.cell(NYE, 'Runner_Pool')?.startsWith('$160') && w.cell('12/30', 'Runner_Pool')?.startsWith('$88.5') && w.cell('1/2', 'Runner_Pool') === '' && words(r).endsWith('$248.50'), words(r));
  ok('…first under the Food Runners heading', rows(w).findIndex((x) => x === r) - 1 === rows(w).findIndex((x) => /FOOD RUNNERS<\/th>/.test(x)), rows(w).findIndex((x) => x === r));
  ok('⛔ a tap on it does nothing', w.tap(NYE, 'Runner_Pool') === false && !r.includes('data-tipcell') && !r.includes('cursor:pointer'));
  ok('⛔ everything else on the sheet is the same, byte for byte, with the row and without it', rest === off.screen && off.screen.length > 5000, [rest.length, off.screen.length]);
  ok('⛔ …and so are the totals, the Paychex file with who is left out of it, and check before payroll', same(w.totals(), off.totals()) && same(w.csv(), off.csv()) && same(w.banner(), off.banner()) && !/pool/i.test(JSON.stringify([w.csv().people, w.csv().skipped])), [w.totals(), off.totals()]);
  await w.set(NYE, '499'); await off.set(NYE, '499');
  ok('⛔ …and what is saved, which has no runner pool in it', same(w.store, off.store) && w.sent.length > 0 && !/Runner Pool/.test(JSON.stringify(w.store)) && w.st().cells['Runner Pool'] === undefined, Object.keys(w.store));
}
const NOPOOL = LOG.map((e) => ({ ...e, pools: { ...e.pools, runner: 0 } }));
// re-pointed 1/1: before the hours are in, and once they are on nights the calculator split. A night it did not is section L's.
for (const [when, get, log] of [['before the hours are in', visit, LOG], ['on nights the calculator split between the runners', imported, LOG.map((e) => ({ ...e, runners: [{ name: 'Ray Testrunner', tipReceived: e.pools.runner }] }))]]) {
  const a = await get({ log }), b = await get({ log: log.map((e) => ({ ...e, pools: { ...e.pools, runner: 0 } })) });
  ok('⛔ ' + when + ', a runner pool in the log moves nothing but its own row', a.screen.replace(poolRow(a, 'Runner'), '') === b.screen.replace(poolRow(b, 'Runner'), '') && same(a.csv(), b.csv()) && same(a.totals(), b.totals()) && same(a.store, b.store));
}
{
  const w = await visit({ log: [...LOG, { ...LOG[1], id: 'p', savedAt: '2027-01-01T09:00:00Z', practice: true, pools: { runner: 999, bar: 0, busser: 999 } }, { ...LOG[1], id: 'd', savedAt: '2027-01-01T09:00:00Z', draft: true, pools: { runner: 777, bar: 0, busser: 777 } }] });
  ok('⛔ never from a practice night or a draft', w.cell(NYE, 'Runner_Pool') === '$160' && w.cell(NYE) === '$500', [w.cell(NYE, 'Runner_Pool'), w.cell(NYE)]);
  w.log = [LOG[0], { ...LOG[1], savedAt: '2027-01-01T08:00:00Z', pools: { ...LOG[1].pools, runner: 175 } }]; await w.pullLog(true);
  ok('⛔ saved again with another runner pool: the next pull shows it, though it fills nothing else', w.cell(NYE, 'Runner_Pool') === '$175', w.cell(NYE, 'Runner_Pool'));
  const r = world({ log: [posNight(500)], labor: mini(ROWS) }); await r.visit(); ok('a register night\'s too', r.cell(NYE, 'Runner_Pool') === '$160', r.cell(NYE, 'Runner_Pool'));
}

console.log('\nK. a sheet nobody typed a pool on');
{
  const w = await imported(); w.tap('12/30'); w.away(); await w.wait(); const a = copy(w.store); w.tap(NYE); w.away(); await w.wait();
  ok('⛔ opening the box and closing it changes nothing and saves nothing', same(a, w.store) && !a[TIPS_KEY] && same(w.split(NYE), SAVED), Object.keys(w.store));
  await w.pullLog(false); w.st().cells['Sid Testserver'][NYE] = { p: 211 }; w.redraw(); w.tap(NYE, 'Sid_Testserver'); w.run("tipEditSet('p','212')"); w.away(); await w.wait();
  ok('⛔ a save of anything else on it says so: no typed pools', same(w.store[TIPS_KEY] && w.store[TIPS_KEY].busserPools, {}) && w.store[TIPS_KEY].cells['Sid Testserver'][NYE].p === 212 && w.store[TIPS_KEY].cells['Busser Pool'][NYE]?.u === 500, w.store[TIPS_KEY]);
}

// ── the runner pool, split (Vinny 1/1/27: "yes split the runner pool the same as the bussers") ──────────────────────
// 12/31: Ray 4:00 to 9:00 and Rue 2:00 to 7:45, so 5 and 4.25 hours after 3:30. 12/30: Rue alone.
const RPDF = [...PDF, ...card(47, 'Rue Testrunner', [[RUN, '12/30', '5:00pm', '9:30pm'], [RUN, NYE, '2:00pm', '7:45pm']], [[RUN, 10.25, 8]])];
const R31 = { 'Ray Testrunner': 5, 'Rue Testrunner': 4.25 }, RS = by(160, R31), R30 = { 'Rue Testrunner': 88.5 }, LATER = '2027-01-01T09:00:00Z';
const nye = (more, log = LOG) => log.map((e) => (e.date.startsWith(NYE) ? { ...e, ...more } : e)), gives = (...a) => a.map(([name, tipReceived]) => ({ name, tipReceived }));
const ran = async (o = {}) => { const w = await visit(o); w.pdf = o.pdf || RPDF; await w.import(); await w.wait(); return w; }, again = async (w, pdf) => { if (pdf) w.pdf = pdf; await w.import(); await w.wait(); return w; };
const runs = (w, day = NYE) => copy((w.st().runnerSplitByDay || {})[day] || {}), row = (n) => n.replace(/ /g, '_'), at = (w, n, day = NYE) => w.cell(day, row(n));
const apart = [];   // a cell, row end or total the box updated in place that a full redraw shows differently
// a person's own box: what it holds, and typing in it
const boxed = (w) => (w.els['tip-pop'] && w.els['tip-pop'].style.display === 'flex' ? w.els['tip-pop'].html : '');
const field = (w, k) => { const m = new RegExp('value="([^"]*)" oninput="(tipEditSet\\(\'' + k + '\',this\\.value\\))"').exec(boxed(w)); return m ? { value: m[1], run: (v) => w.run(m[2], { value: v }) } : null; };
const put = async (w, n, k, text, day = NYE) => { w.tap(day, row(n)); const f = field(w, k); if (f) { if (!text) f.run(''); for (let i = 1; i <= text.length; i++) f.run(text.slice(0, i)); } w.away();
  const ids = ['tc-' + row(n) + '-' + day.replace('/', '_'), 'tp-' + row(n), 'tu-' + row(n), 'tips-grand-paid', 'tips-grand-upt'], now = ids.map((id) => (w.drawn[id] && w.drawn[id].html ? words(w.drawn[id].html) : null)); await w.wait(); w.redraw();
  ids.forEach((id, i) => { const m = new RegExp('id="' + id + '"[^>]*>([\\s\\S]*?)</td>').exec(w.screen); if (f && now[i] !== null && now[i] !== words(m ? m[1] : '')) apart.push([n, k, text, id, now[i], m && words(m[1])]); }); return !!f; };

console.log('\nL. the import splits a runner pool nobody has a share of, the same as the bussers\'');
{
  const w = await ran(), none = await ran({ log: NOPOOL });
  ok('⛔ 12/31\'s $160 by the hours after 3:30, to the cent', same(runs(w), RS) && RS['Ray Testrunner'] === 86.49 && sum(Object.values(runs(w))) === 160, [runs(w), RS]);
  ok('⛔ one runner has the whole pool', same(runs(w, '12/30'), R30), runs(w, '12/30'));
  ok('⛔ it is Unpaid, in their own rows', at(w, 'Ray Testrunner') === '$86.49' && at(w, 'Rue Testrunner') === '$73.51' && at(w, 'Rue Testrunner', '12/30') === '$88.5' && at(w, 'Ray Testrunner', '12/30') === '', [at(w, 'Ray Testrunner'), at(w, 'Rue Testrunner')]);
  ok('…with the sum of each row at its end', /id="tu-Ray_Testrunner"[^>]*>\$86\.49</.test(w.screen) && /id="tu-Rue_Testrunner"[^>]*>\$162\.01</.test(w.screen));
  ok('⛔ the Paychex file differs from a sheet with no runner pool in those two people\'s Unpaid Tips, by exactly their shares, and in nothing else', same(moved(none, w), { 'Ray Testrunner': 86.49, 'Rue Testrunner': 162.01 }), moved(none, w));
  ok('⛔ the Unpaid total is up by the two pools, and Paid is as it was', c2(w.totals().upt - none.totals().upt) === 248.5 && w.totals().paid === none.totals().paid, [none.totals(), w.totals()]);
  ok('⛔ the hours and the bussers\' shares are as they were', same(w.st().hours, none.st().hours) && same(w.st().busserSplitByDay, none.st().busserSplitByDay) && same(w.split(NYE), SAVED));
  ok('⛔ saved beside the bussers\' split', same(w.store[HOURS_KEY]?.runnerSplitByDay, { '12/30': R30, [NYE]: RS }) && same(w.store[HOURS_KEY]?.busserSplitByDay[NYE], SAVED), w.store[HOURS_KEY]?.runnerSplitByDay);
  ok('⛔ …and not in the cells: an import still saves nobody else\'s tips', !w.store[TIPS_KEY] && same(w.st().cells, none.st().cells), Object.keys(w.store));
  ok('check before payroll says what it said', same(w.banner(), none.banner()), w.banner());
  const norow = await ran({ code: NOROW });
  ok('⛔ the pool\'s own row still counts nowhere beside the shares: without it the rest of the sheet, the totals, the file and check before payroll are the same, byte for byte', w.screen.replace(poolRow(w, 'Runner'), '') === norow.screen && same(w.totals(), norow.totals()) && same(w.csv(), norow.csv()) && same(w.banner(), norow.banner()) && same(w.store, norow.store));
  ok('the import names the nights', w.said === '✓ imported 6 employees + busser split $810.25 across 3 — saved  ·  runner pool split: 12/30 $88.50, 12/31 $160.00', w.said);
  ok('…and says nothing of runners when no pool is waiting', none.said === '✓ imported 6 employees + busser split $810.25 across 3 — saved', none.said);
  ok('…in green: nothing is waiting for him', w.hue === '#34d399' && none.hue === '#34d399', [w.hue, none.hue]);
  const solo = await ran({ pdf: RPDF.slice(PDF.length - 7) }), flat = await ran({ log: LOG.map((e) => ({ ...e, pools: { ...e.pools, busser: 0 } })) });
  ok('⛔ a time sheet with no bussers on it, and nights with no busser pool: the runner pool is split all the same, and the line says both things', same(runs(solo), RS) && same(runs(flat), RS) && solo.said === '✓ imported 2 employees — but no busser clock-in lines were found in this PDF, so there is no split  ·  runner pool split: 12/30 $88.50, 12/31 $160.00' && flat.said.endsWith('so there is nothing to split  ·  runner pool split: 12/30 $88.50, 12/31 $160.00'), [solo.said, flat.said]);
  const next = await visit({ store: w.store });
  ok('⛔ the next visit has the same file, rows and totals', same(moved(w, next), {}) && at(next, 'Ray Testrunner') === '$86.49' && same(next.totals(), w.totals()), moved(w, next));
  await next.pullLog(false); await next.wait(); await again(next, RPDF);
  ok('⛔ …after ↻ and the same import again, too', same(moved(w, next), {}) && same(runs(next), RS), [moved(w, next), runs(next)]);
  let seed = 11; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }, clock = (m) => (((m / 60 | 0) + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (m % 1440 < 720 ? 'am' : 'pm');
  const team = ['Ann', 'Bo', 'Cy', 'Dee'].map((n) => n + ' Testbusser'), off = []; let shared = 0;
  for (let k = 0; k < 150; k++) {
    const crew = team.slice(0, 1 + rnd(4)).map((n) => { const a = 600 + rnd(600); return [n, a, a + 30 + rnd(420)]; }), pool = c2(1 + rnd(30000) / 100);
    const pdf = (job) => crew.flatMap(([n, a, b], i) => card(50 + i, n, [[job, NYE, clock(a), clock(b % 1440)]], [[job, (b - a) / 60, 9]]));
    const r = await ran({ log: [night(NYE, { runner: pool, bar: 0, busser: 0 })], pdf: pdf(RUN) }), b = await ran({ log: [night(NYE, { runner: 0, bar: 0, busser: pool })], pdf: pdf(BUS) });
    const want = Object.fromEntries(Object.entries(b.split(NYE)).filter(([, v]) => v)); if (Object.keys(want).length) shared++;
    if (!same(runs(r), want) || (Object.keys(want).length && sum(Object.values(runs(r))) !== pool)) off.push([pool, crew, runs(r), want]);
  }
  ok('⛔ 150 made-up nights: a crew of runners gets what the same crew would get as bussers, and it adds up to the pool', off.length === 0 && shared > 100, [shared, off.length, off[0]]);
}

console.log('\nM. nights it leaves alone');
{
  const alone = (w, day = NYE) => same(runs(w, day), {}), quiet = (w) => !/12\/31/.test(w.said || 'x12/31');
  let w = await ran({ log: nye({ runners: gives(['Ray Testrunner', 100], ['Rue Testrunner', 60]) }) });
  ok('⛔ the calculator gave the runners their amounts: those, and nothing on top', alone(w) && at(w, 'Ray Testrunner') === '$100' && at(w, 'Rue Testrunner') === '$60' && quiet(w) && same(runs(w, '12/30'), R30), [runs(w), at(w, 'Ray Testrunner'), w.said]);
  w = await ran({ log: nye({ runners: gives(['Ray Testrunner', 160], ['Rue Testrunner', 0]) }) });
  ok('⛔ …one runner with an amount is enough', alone(w) && at(w, 'Rue Testrunner') === '' && quiet(w), [runs(w), w.said]);
  const typed = async (list, o = {}) => { const v = await visit(o); for (const [n, k, x] of list) await put(v, n, k, x); return again(v, o.pdf || RPDF); };
  w = await typed([['Ray Testrunner', 'u', '80'], ['Rue Testrunner', 'u', '80']]);
  ok('⛔ he typed both shares first: they are not paid twice, and there is nothing to say', alone(w) && at(w, 'Ray Testrunner') === '$80' && at(w, 'Rue Testrunner') === '$80' && quiet(w) && same(runs(w, '12/30'), R30), [runs(w), w.said]);
  w = await typed([['Ray Testrunner', 'u', '85']]);
  ok('⛔ he typed one: left alone, and the import says what is there', alone(w) && at(w, 'Rue Testrunner') === '' && w.said.endsWith('split: 12/30 $88.50  ·  ⚠ runner pool left as it is: 12/31 $160.00 (Ray Testrunner has $85.00 Unpaid)'), [runs(w), w.said]);
  ok('…in amber, for him to look at', w.hue === '#fbbf24', w.hue);
  w = await typed([['Ray Testrunner', 'p', '85']]);
  ok('⛔ typed as Paid, in cash, counts the same', alone(w) && w.said.endsWith('left as it is: 12/31 $160.00 (Ray Testrunner has $85.00 Paid)'), [runs(w), w.said]);
  const crew = [...STAFF, person('Roy Testserver', 'server', 9), person('Rob Testrunner', 'runner', 10)], wrong = nye({ runners: gives(['Roy Testserver', 0], ['Rue Testrunner', 0]) });
  w = await ran({ log: wrong, staff: crew });
  ok('⛔ the host picked the wrong person that night: the time sheet says who ran', same(runs(w), RS) && at(w, 'Roy Testserver') === '', [runs(w), at(w, 'Roy Testserver')]);
  ok('⛔ …but an amount he typed for the one picked counts', alone(await typed([['Roy Testserver', 'u', '160']], { log: wrong, staff: crew })));
  ok('⛔ …and one for a runner who never clocked in', alone(await typed([['Rob Testrunner', 'u', '40']], { staff: crew })));
  w = await typed([['Ann Testbusser', 'u', '20'], ['Sid Testserver', 'u', '15']]);
  ok('an amount typed for a busser or a server who did not run does not', same(runs(w), RS), runs(w));
  const bar = [...RPDF, ...card(48, 'Bea Testbar', [[RUN, NYE, '4:00pm', '9:00pm']], [[RUN, 5, 8]])], three = by(160, { ...R31, 'Bea Testbar': 5 });
  w = await ran({ pdf: bar });
  ok('⛔ a runner who also tended bar: the saved bar share is not a runner\'s, so the two add up', same(runs(w), three) && at(w, 'Bea Testbar') === '$' + c2(70 + three['Bea Testbar']), [runs(w), at(w, 'Bea Testbar')]);
  w = await typed([['Bea Testbar', 'u', '130']], { pdf: bar }); ok('⛔ …until he changes that number', alone(w) && w.said.endsWith('12/31 $160.00 (Bea Testbar has $130.00 Unpaid)'), [runs(w), w.said]);
  w = await visit({ pdf: bar }); w.st().cells['Bea Testbar'][NYE] = { u: 60 }; await again(w, bar);
  ok('a bar share older than the saved night\'s reads as his too: left alone, and named', alone(w) && w.said.endsWith('12/31 $160.00 (Bea Testbar has $60.00 Unpaid)'), [runs(w), w.said]);
  w = await ran({ pdf: bar, log: nye({ bartenders: gives(['Bea Testbar', 70.12857142857143]) }) });
  ok('⛔ a saved amount with more than two decimals is the saved night\'s, not his', same(runs(w), three), [runs(w), w.said]);
  w = await visit({ log: nye({ bartenders: gives(['Bea Testbar', 70.12857142857143]) }) }); w.st().cells['Bea Testbar'][NYE].u = 70.12857142857143; await again(w, bar); ok('⛔ …nor when an older sheet kept it unrounded', same(runs(w), three), [runs(w), w.said]);
  // a runner amount the calculator saved is one, though the saved night put it on the sheet. The sheet and the log can be one save apart:
  const gave = nye({ runners: gives(['Ray Testrunner', 100], ['Rue Testrunner', 60]) }), paid = await ran({ log: gave });
  w = await visit({ log: gave }); w.log = nye({ savedAt: LATER }); await again(w, RPDF);
  ok('⛔ pulled with their amounts, then saved again without them just before the import: what is on the sheet stays, and nothing on top', alone(w) && at(w, 'Ray Testrunner') === '$100' && at(w, 'Rue Testrunner') === '$60' && same(moved(paid, w), {}) && quiet(w), [runs(w), moved(paid, w), w.said]);
  w = await visit(); w.log = nye({ savedAt: LATER, runners: gives(['Ray Testrunner', 100], ['Rue Testrunner', 60]) }); await again(w, RPDF); const before = [copy(runs(w)), at(w, 'Ray Testrunner')]; await w.pullLog(true); await w.wait();
  ok('⛔ …and saved with their amounts just before it: not split either, and the next pull brings them', same(before, [{}, '']) && alone(w) && at(w, 'Ray Testrunner') === '$100' && same(moved(paid, w), {}), [before, at(w, 'Ray Testrunner'), moved(paid, w)]);
  w = await visit({ log: gave }); await put(w, 'Bea Testbar', 'p', '1'); w.down = true; w.reload(); await w.wait(); w.down = false; w.log = nye({ savedAt: LATER }); await again(w, RPDF);
  ok('⛔ …also when the dates were changed while the log could not be read: then nobody knows what it gave, so every amount stops it', alone(w) && at(w, 'Ray Testrunner') === '$100' && at(w, 'Rue Testrunner') === '$60' && quiet(w), [runs(w), w.said]);
  // someone who served and ran: the tips the saved night put in the row are not a runner's share; changed by hand, the line says whose they are
  const both = [...RPDF, ...card(50, 'Sid Testserver', [[RUN, NYE, '4:00pm', '9:00pm']], [[RUN, 5, 8]])], trio = by(160, { ...R31, 'Sid Testserver': 5 });
  w = await ran({ pdf: both }); ok('⛔ a server who also ran: the saved server tips do not block the split', same(runs(w), trio) && at(w, 'Sid Testserver') === '210 $' + String(trio['Sid Testserver']), [runs(w), at(w, 'Sid Testserver')]);
  w = await typed([['Sid Testserver', 'p', '215']], { pdf: both }); ok('⛔ …server tips he changed do, and the line names them, Paid, so nobody looks for a runner share', alone(w) && w.said.endsWith('⚠ runner pool left as it is: 12/31 $160.00 (Sid Testserver has $215.00 Paid)'), [runs(w), w.said]);
  w = await typed([['Sid Testserver', 'p', '296.49']], { pdf: both }); ok('⛔ …and so does a runner share he added to them in the same cell', alone(w) && w.said.endsWith('12/31 $160.00 (Sid Testserver has $296.49 Paid)'), [runs(w), w.said]);
  w = await typed([['Bea Testbar', 'u', '126.14']], { pdf: bar }); ok('⛔ …or to a bar share', alone(w) && w.said.endsWith('12/31 $160.00 (Bea Testbar has $126.14 Unpaid)'), [runs(w), w.said]);
  w = await typed([['Ray Testrunner', 'p', '20'], ['Ray Testrunner', 'u', '30'], ['Rue Testrunner', 'u', '40']]); ok('…each once, with both their amounts', w.said.endsWith('12/31 $160.00 (Ray Testrunner has $20.00 Paid and $30.00 Unpaid, Rue Testrunner has $40.00 Unpaid)'), w.said);
  const jan = [...card(46, 'Ray Testrunner', [[RUN, '1/2', '4:00pm', '9:00pm']], [[RUN, 5, 8]])], dated = (date, runner) => ({ ...night('1/2', { runner, bar: 0, busser: 0 }), date });
  for (const [what, log, want] of [['a night in January, dated 01/02/2027', [dated('01/02/2027', 45)], { 'Ray Testrunner': 45 }], ['…or 1/2/2027', [dated('1/2/2027', 45)], { 'Ray Testrunner': 45 }], ['…and not the one a year before it', [dated('01/02/2026', 45)], {}]]) {
    w = await ran({ log, pdf: jan }); ok('⛔ ' + what, same(runs(w, '1/2'), want), runs(w, '1/2'));
  }
  const only = (e) => [LOG[0], e];
  for (const [what, log] of [['a practice night', only({ ...LOG[1], practice: true })], ['a night with only a draft', only({ ...LOG[1], draft: true })], ['the same date a year before', only({ ...LOG[1], date: '12/31/2025' })], ['a night the register closed', only({ ...LOG[1], source: 'pos', runners: [], bartenders: [], servers: [] })], ['a night that was never saved', [LOG[0]]]]) {
    w = await ran({ log }); ok('⛔ ' + what + ': nothing, and the night beside it as always', alone(w) && quiet(w) && same(runs(w, '12/30'), R30), [runs(w), w.said]);
  }
  w = await ran({ log: [...nye({ savedAt: LATER, pools: { ...LOG[1].pools, runner: 200 } }), LOG[1], { ...LOG[1], savedAt: '2027-01-01T10:00:00Z', draft: true, pools: { runner: 999, bar: 0, busser: 0 } }] });
  ok('⛔ saved twice: the newest saved one', same(runs(w), by(200, R31)), runs(w));
  const lunch = [...PDF.slice(0, -7), ...card(46, 'Ray Testrunner', [[RUN, NYE, '11:00am', '3:10pm']], [[RUN, 4.17, 8]])]; w = await ran({ pdf: lunch });
  ok('⛔ nobody ran after 3:30: not split, and the import says so', same(w.st().runnerSplitByDay, {}) && w.said.endsWith('  ·  ⚠ runner pool not split, no runner hours after 3:30: 12/30 $88.50, 12/31 $160.00') && w.hue === '#fbbf24', [w.st().runnerSplitByDay, w.said, w.hue]);
}

console.log('\nN. his number wins');
{
  const w = await ran(), was = await ran();
  w.tap(NYE, 'Ray_Testrunner');
  ok('⛔ the box holds what the cell shows, and says where it is from', field(w, 'u')?.value === '86.49' && words(boxed(w)).includes('$86.49 came from the runner pool, split by hours after 3:30. What you type replaces it.'), [field(w, 'u')?.value, words(boxed(w))]);
  // that line makes the box taller than the others, and a phone held sideways is not high (the made-up cell ends at 100)
  const top = (high, screen) => { w.els['tip-pop'].offsetHeight = high; w.win.innerHeight = screen; w.away(); w.tap(NYE, 'Ray_Testrunner'); return parseFloat(w.els['tip-pop'].style.top); }, tall = top(200, 300), usual = [top(150, 300), top(150, 820), top(200, 820), top(150, 250)];
  ok('all of the box is on the screen, and one of the usual height opens where it always did', tall + 200 <= 300 && tall > 0 && same(usual, [104, 104, 104, 90]), [tall, usual]); w.els['tip-pop'].offsetHeight = 150; w.win.innerHeight = 820;
  w.away(); await w.wait(); ok('⛔ looking changes nothing and saves nothing', same(w.store, was.store) && same(moved(was, w), {}));
  await put(w, 'Ray Testrunner', 'u', '100');
  ok('⛔ typed over: 100, not 100 on top, and the other runner\'s share stays', at(w, 'Ray Testrunner') === '$100' && at(w, 'Rue Testrunner') === '$73.51' && same(moved(was, w), { 'Ray Testrunner': 13.51 }), [at(w, 'Ray Testrunner'), moved(was, w)]);
  const next = await visit({ store: w.store }); await next.pullLog(false); await next.wait(); const held = copy(moved(w, next)); await again(next, RPDF);
  ok('⛔ the next visit, ↻ and another import leave the night as he left it', same(held, {}) && same(moved(w, next), {}) && at(next, 'Ray Testrunner') === '$100' && at(next, 'Rue Testrunner') === '$73.51', [held, moved(w, next)]);
  ok('…and that import says so', next.said.endsWith('split: 12/30 $88.50  ·  ⚠ runner pool left as it is: 12/31 $160.00 (Ray Testrunner has $100.00 Unpaid, Rue Testrunner has $73.51 Unpaid)'), next.said);
  const e = await ran(); await put(e, 'Ray Testrunner', 'u', ''); await put(e, 'Rue Testrunner', 'u', '', '12/30');
  ok('⛔ emptied: gone from the sheet and the file', at(e, 'Ray Testrunner') === '' && at(e, 'Rue Testrunner', '12/30') === '' && same(moved(was, e), { 'Ray Testrunner': -86.49, 'Rue Testrunner': -88.5 }), moved(was, e));
  const gone = await visit({ store: e.store }); await gone.pullLog(false); await gone.wait(); await again(gone, RPDF);
  ok('⛔ …and it stays gone, on the night with one runner too', same(moved(e, gone), {}) && at(gone, 'Ray Testrunner') === '' && at(gone, 'Rue Testrunner', '12/30') === '' && at(gone, 'Rue Testrunner') === '$73.51', moved(e, gone));
  const nil = await ran(); await put(nil, 'Ray Testrunner', 'u', ''); await put(nil, 'Rue Testrunner', 'u', ''); await again(nil); ok('…and when he took both away the import says nobody has any of it', same(moved(await ran(), nil), { 'Ray Testrunner': -86.49, 'Rue Testrunner': -73.51 }) && nil.said.endsWith('left as it is: 12/31 $160.00 (nobody has any of it)'), [nil.csv().csv.split('\n').filter((l) => /runner/.test(l)), nil.said]);
  const p = await ran(); await put(p, 'Ray Testrunner', 'p', '20'); ok('Paid typed beside it leaves the share alone', at(p, 'Ray Testrunner') === '20 $86.49' && same(runs(p), RS), at(p, 'Ray Testrunner'));
  const b = await ran({ pdf: [...RPDF, ...card(48, 'Bea Testbar', [[RUN, NYE, '4:00pm', '9:00pm']], [[RUN, 5, 8]])] }), all = c2(70 + runs(b)['Bea Testbar']); b.tap(NYE, 'Bea_Testbar'); const shown = field(b, 'u')?.value; b.away(); await put(b, 'Bea Testbar', 'u', '120');
  ok('⛔ a bar share and a runner share in one cell: the box holds the sum, and what he types is all of it', shown === String(all) && at(b, 'Bea Testbar') === '$120', [shown, all, at(b, 'Bea Testbar')]);
  const stuck = await ran(); stuck.tap(NYE, 'Ray_Testrunner'); stuck.st().loadFailed = true; const f = field(stuck, 'u'); if (f) f.run('1'); ok('a sheet that could not be loaded saves none of it', same(stuck.store, was.store) && /not saved/.test(stuck.line), stuck.line);
  // one person under two spellings: the time sheet's, and the calculator's
  const two = { staff: STAFF, aliases: { 'raymundo testrunner': 'ray testrunner' }, pdf: RPDF.map((l) => l.replace('Ray Testrunner', 'Raymundo Testrunner')) }, s = await ran(two); s.tap(NYE, 'Ray_Testrunner'); const held2 = field(s, 'u')?.value; s.away();
  ok('⛔ filed under another spelling of the same person: one row, and the box on it holds the share', at(s, 'Ray Testrunner') === '$86.49' && held2 === '86.49', [runs(s), at(s, 'Ray Testrunner'), held2]);
  await put(s, 'Ray Testrunner', 'u', '100'); ok('⛔ …and typing there replaces it', at(s, 'Ray Testrunner') === '$100' && same(moved(was, s), { 'Ray Testrunner': 13.51 }), [at(s, 'Ray Testrunner'), moved(was, s)]);
  await again(s, two.pdf); ok('…and the import names the person, not the spelling', s.said.endsWith('12/31 $160.00 (Ray Testrunner has $100.00 Unpaid, Rue Testrunner has $73.51 Unpaid)'), s.said);
  const halves = await ran(two); halves.st().cells['Ray Testrunner'] = { [NYE]: { u: 5 } }; halves.redraw(); halves.tap(NYE, 'Ray_Testrunner');
  ok('⛔ money under both spellings: the box edits one and says what is under the other, the share too', at(halves, 'Ray Testrunner') === '$91.49' && field(halves, 'u')?.value === '5' && words(boxed(halves)).includes('+ $86.49 stored as “Raymundo Testrunner” (not edited here)'), [at(halves, 'Ray Testrunner'), field(halves, 'u')?.value, words(boxed(halves))]); halves.away();
  const canon = await ran({ spelled: { 'ray testrunner': 'Raymond Testrunner' }, staff: STAFF.map((p) => (p.name === 'Ray Testrunner' ? { ...p, key: 'raymond testrunner', name: 'Raymond Testrunner' } : p)) });
  ok('⛔ a name the page spells its own way: the share is filed with the hours', !!canon.st().hours['Raymond Testrunner'] && runs(canon)['Raymond Testrunner'] === 86.49 && !runs(canon)['Ray Testrunner'], [Object.keys(canon.st().hours), runs(canon)]);
  const both = await visit(two); await put(both, 'Ray Testrunner', 'u', '85'); await again(both, two.pdf); ok('⛔ an amount typed under the other spelling counts as his', same(runs(both), {}) && at(both, 'Ray Testrunner') === '$85', [runs(both), at(both, 'Ray Testrunner')]);
}

console.log('\nO. the night is saved again later, with the runners\' own amounts');
{
  const log = nye({ savedAt: LATER, runners: gives(['Ray Testrunner', 90], ['Rue Testrunner', 70]) }), w = await ran(), fresh = await ran({ log }); w.log = copy(log); await w.pullLog(true); await w.wait();
  ok('⛔ the calculator\'s amounts take over at the next pull, and the import\'s go', at(w, 'Ray Testrunner') === '$90' && at(w, 'Rue Testrunner') === '$70' && same(runs(w), {}) && same(runs(w, '12/30'), R30), [at(w, 'Ray Testrunner'), runs(w)]);
  ok('⛔ the file is the one of a sheet that never had them', same(moved(fresh, w), {}), moved(fresh, w));
  ok('⛔ …gone from the saved record too', same(w.store[HOURS_KEY]?.runnerSplitByDay, { '12/30': R30 }), w.store[HOURS_KEY]?.runnerSplitByDay);
  const blind = world({ log, store: w.store }); blind.down = true; await blind.visit(); ok('…so a later visit that cannot read the log does not count them either', same(runs(blind), {}) && at(blind, 'Ray Testrunner') === '', at(blind, 'Ray Testrunner'));
  const his = await ran(); await put(his, 'Ray Testrunner', 'u', '100'); his.log = copy(log); await his.pullLog(true); await his.wait(); ok('⛔ a number he typed stays, and the other runner has the calculator\'s', at(his, 'Ray Testrunner') === '$100' && at(his, 'Rue Testrunner') === '$70', [at(his, 'Ray Testrunner'), at(his, 'Rue Testrunner')]);
  const one = await ran(); await put(one, 'Ray Testrunner', 'u', '100'); one.log = nye({ savedAt: LATER, runners: gives(['Ray Testrunner', 100]) }); await one.pullLog(true); await one.wait(); const gone = at(one, 'Rue Testrunner');
  one.st().runnerSplitByDay = { [NYE]: { 'Rue Testrunner': 73.51 } }; one.redraw(); const back = at(one, 'Rue Testrunner'); await one.pullLog(true); await one.wait();
  ok('⛔ a pull with nothing to fill still takes the import\'s share off the screen, also when an older copy of the sheet brought it back', gone === '' && back === '$73.51' && at(one, 'Rue Testrunner') === '' && same(runs(one), {}), [gone, back, at(one, 'Rue Testrunner')]);
  const pos = await ran(); pos.log = nye({ savedAt: LATER, source: 'pos', runners: [], bartenders: [], servers: [] }); await pos.pullLog(true); await pos.wait(); ok('⛔ the register closed the night and found nobody ran: the import\'s shares go', same(runs(pos), {}) && at(pos, 'Ray Testrunner') === '', runs(pos));
  const more = await ran(); more.log = nye({ savedAt: LATER, pools: { ...LOG[1].pools, runner: 200 } }); await more.pullLog(true); await more.wait(); const kept = copy(runs(more)); await again(more);
  ok('⛔ saved again with another pool and still no amounts: the shares stay until the next import, which splits the new one', same(kept, RS) && same(runs(more), by(200, R31)), [kept, runs(more)]);
}

console.log('\nP. another time sheet, no time sheet, and someone taken out');
{
  const w = await ran(), fixed = [...PDF, ...card(47, 'Rue Testrunner', [[RUN, NYE, '4:00pm', '9:00pm']], [[RUN, 5, 8]])]; await again(w, fixed);
  ok('⛔ a corrected time sheet: shared again by the new hours, and nobody ran on 12/30 any more', same(runs(w), { 'Ray Testrunner': 80, 'Rue Testrunner': 80 }) && same(runs(w, '12/30'), {}) && w.said.endsWith('split: 12/31 $160.00  ·  ⚠ runner pool not split, no runner hours after 3:30: 12/30 $88.50'), [runs(w), runs(w, '12/30'), w.said]);
  const other = await ran(); await again(other, card(47, 'Rue Testrunner', [[RUN, '12/15', '4:00pm', '9:00pm']], [[RUN, 5, 8]])); ok('⛔ a time sheet of another fortnight takes nobody\'s share away', same(runs(other), RS) && same(runs(other, '12/30'), R30), runs(other));
  const down = await ran(); down.down = true; await again(down); ok('⛔ nor does one brought in while the tip-out log cannot be read', same(runs(down), RS) && same(runs(down, '12/30'), R30), runs(down));
  const half = await ran(); half.down = 'half'; half.log = nye({ savedAt: LATER, pools: { ...LOG[1].pools, runner: 200 } }); await again(half); ok('⛔ …nor by an answer that says it failed, though nights came with it', same(runs(half), RS) && same(runs(half, '12/30'), R30), runs(half));
  // fewer dates picked: the bussers' split covers every night on the time sheet all the same, and so does this one
  const to = async (v, m, d) => { v.st().end = new Date(m === 1 ? 2027 : 2026, m - 1, d); v.reload(); await v.wait(); return v; }, few = async (v, pdf) => { await to(v, 12, 30); await again(v, pdf); const said = v.said; await to(v, 1, 10); return said; };
  const cut = await visit(), cutSaid = await few(cut, RPDF);
  ok('⛔ brought in with fewer dates picked: every night of the fortnight is split, and the line says which', same([runs(cut, '12/30'), runs(cut)], [R30, RS]) && at(cut, 'Ray Testrunner') === '$86.49' && cutSaid.endsWith('runner pool split: 12/30 $88.50, 12/31 $160.00') && same(moved(await ran(), cut), {}), [runs(cut, '12/30'), runs(cut), cutSaid]);
  const re = await ran(); await few(re, fixed); ok('⛔ …a corrected one: a night outside them goes by the new hours too', same(runs(re), { 'Ray Testrunner': 80, 'Rue Testrunner': 80 }) && same(runs(re, '12/30'), {}), [runs(re), runs(re, '12/30')]);
  const wk = await ran(), only30 = card(47, 'Rue Testrunner', [[RUN, '12/30', '5:00pm', '9:30pm']], [[RUN, 4.5, 8]]), wkSaid = await few(wk, only30);
  ok('⛔ …one that stops at the last date picked: the nights after it keep their shares, and nothing is said about them', same([runs(wk, '12/30'), runs(wk)], [R30, RS]) && !/12\/31/.test(wkSaid), [runs(wk, '12/30'), runs(wk), wkSaid]);
  const mark = await ran(); await put(mark, 'Ray Testrunner', 'u', '100'); const markSaid = await few(mark, RPDF); ok('⛔ …his number on a night outside them still stops it', same(runs(mark), { 'Ray Testrunner': 0, 'Rue Testrunner': RS['Rue Testrunner'] }) && at(mark, 'Ray Testrunner') === '$100' && markSaid.includes('12/31 $160.00 (Ray Testrunner has $100.00 Unpaid, Rue Testrunner has $73.51 Unpaid)'), [runs(mark), markSaid]);
  const gaveThen = await ran({ log: nye({ runners: gives(['Ray Testrunner', 100], ['Rue Testrunner', 60]) }) }); await few(gaveThen, RPDF); ok('⛔ …and so do the calculator\'s own amounts', same(runs(gaveThen), {}) && at(gaveThen, 'Ray Testrunner') === '$100', runs(gaveThen));
  const far = await ran({ log: [...LOG, { ...LOG[1], id: 'far', date: '01/11/2027', savedAt: LATER }], pdf: [...RPDF, ...card(50, 'Lee Testnobody', [[RUN, '1/11', '4:00pm', '9:00pm']], [[RUN, 5, 8]])] }); ok('⛔ a night of the next fortnight that is on the time sheet too is not this sheet\'s', same(Object.keys(far.st().runnerSplitByDay || {}).sort(), ['12/30', NYE]), far.st().runnerSplitByDay);
  const lost = await ran(); lost.log = [LOG[0]]; await again(lost); ok('…nor one brought in when the night is missing from the log', same(runs(lost), RS), runs(lost));
  const o = await ran(), was = await ran(); o.out('Ray Testrunner'); await o.wait();
  ok('⛔ someone taken out of the period has no share, on the sheet, in the file or in the saved record; the other keeps hers', !at(o, 'Ray Testrunner') && !/Ray Testrunner/.test(o.csv().csv) && same(runs(o), { 'Rue Testrunner': RS['Rue Testrunner'] }) && same(o.store[HOURS_KEY]?.runnerSplitByDay?.[NYE], runs(o)), [at(o, 'Ray Testrunner'), runs(o)]);
  const hand = await ran(); await put(hand, 'Ray Testrunner', 'u', '100'); hand.out('Ray Testrunner'); await hand.wait(); await again(hand);
  ok('⛔ taken out after he changed the share: the night stays as he left it, and the import says what is there', same(runs(hand), { 'Ray Testrunner': 0, 'Rue Testrunner': RS['Rue Testrunner'] }) && hand.said.endsWith('12/31 $160.00 (Rue Testrunner has $73.51 Unpaid)'), [runs(hand), hand.said]);
  await again(o); ok('⛔ brought back by a later import: hours and share', same(moved(was, o), {}) && same(runs(o), RS), moved(was, o));
  const t = await ran({ log: nye({ pools: { runner: 2, bar: 70, busser: 500 } }), pdf: [...RPDF, ...card(49, 'Dee Testbusser', [[RUN, NYE, '3:00pm', '3:31pm']], [[RUN, 0.52, 9]])] }), first = copy(runs(t)); await again(t, fixed);
  ok('a share of less than half a cent is nobody\'s, and does not read as a change of his', same(first, by(2, R31)) && same(runs(t), { 'Ray Testrunner': 1, 'Rue Testrunner': 1 }), [first, runs(t)]);
  const stray = await ran({ pdf: [...RPDF, ...card(50, 'Lee Testnobody', [[RUN, NYE, '4:00pm', '9:00pm']], [[RUN, 5, 8]])] }), due = at(stray, 'Lee Testnobody'); stray.run("tipHoursDelPos('Lee Testnobody','Runner')"); await stray.wait(); stray.redraw();
  ok('⛔ someone who is not on Staff, their hours taken out by hand: the share is still pay, so they still have a row', due === '$' + by(160, { ...R31, 'Lee Testnobody': 5 })['Lee Testnobody'] && !stray.st().hours['Lee Testnobody'] && at(stray, 'Lee Testnobody') === due, [due, at(stray, 'Lee Testnobody'), stray.st().hours['Lee Testnobody'], by(160, { ...R31, 'Lee Testnobody': 5 })]);
  // the register's hours put in place of the time sheet's: the shares have no hours beside them any more
  const reg = await ran({ labor: mini([[1, 'Ann Testbusser', 1]]), staff: STAFF.map((p) => (p.name === 'Ray Testrunner' ? { ...p, active: false } : p)) }); await reg.pullHours(); await reg.wait();
  ok('⛔ a share is pay by itself: with no hours left, and for someone who has left, it still has its row and its line in the file', !reg.st().hours['Ray Testrunner'] && at(reg, 'Ray Testrunner') === '$86.49' && /Ray Testrunner,hourly,,,,86\.49/.test(reg.csv().csv) && c2(reg.totals().upt - (await ran({ log: NOPOOL })).totals().upt) === 248.5, [at(reg, 'Ray Testrunner'), reg.csv().csv.split('\n').filter((l) => /Ray/.test(l))]);
  const fresh = await ran(); fresh.st().start = new Date(2027, 0, 11); fresh.st().end = new Date(2027, 0, 24); fresh.reload(); const atOnce = copy(fresh.st().runnerSplitByDay || { x: 1 }); await fresh.wait(); ok('⛔ another fortnight starts with none, from the first moment', same([atOnce, fresh.st().runnerSplitByDay], [{}, {}]), [atOnce, fresh.st().runnerSplitByDay]);
}

ok('⛔ (L to P) every cell, row end and total the box changed in place is what a full redraw shows', apart.length === 0, apart.slice(0, 4));

console.log(bad ? '\n' + bad + ' FAILED' : '\nall good');
process.exit(bad ? 1 : 0);
