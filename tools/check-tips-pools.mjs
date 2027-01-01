// THE TWO POOLS ON THE TIPS TAB (Vinny 1/1/27: "lets make it to where i can adjust that number myself on the tipsheet", and
// "lets get the runner pool in there displayed just like the bussers"). Each night's busser pool is a number he can change:
// it stays through pulls and visits, that night's bussers share it at once, the time sheet import divides it, and emptying
// the box goes back to the saved night's. The runner pool is the saved nights' own number, to look at only.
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
const USED = ['tipsInit', 'tipsReload', 'tipsPull', 'tipsPullLiveNight', 'tipsPartyName', 'tipsCheckNights', 'tipsImportTimesheet', 'tipsParseMicros', 'tipsClockDec', 'tipsClock24', 'tsDec', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros',
  'tipsPullFromPos', 'tipsRestHours', 'tipsPullTakes', 'posLongHow', 'posLongShifts', 'posFlagged', 'posAutoRule', 'posAutoShifts', 'tipsStaffByEmpId', 'tipsPosPersonName',
  'kvPush', 'kvFailed', 'kvGetOrLegacy', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'tipMigrateCells', 'tipCleanAdds', 'tipsSaveBlocked', 'tipsSaveSoon', 'tipsSaveHoursSoon', 'tipHoursDelPerson', 'tipsRerender',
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
    + USED.concat(NEW.filter(has)).map(grab).join('') + /^document\.addEventListener\('mousedown',e=>\{const p=document\.getElementById\('tip-pop'\).*$/m.exec(code)[0];
};
const START = /^let tipsState=\{.*\};$/m, LIB = new Map();

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const person = (name, department, id) => ({ key: name.toLowerCase(), pid: 'p' + id, name, active: true, department, paychex_id: String(700 + id), register: { emp_id: id } });
const STAFF = [person('Ann Testbusser', 'busser', 1), person('Bo Testbusser', 'busser', 2), person('Cy Testbusser', 'busser', 3), person('Dee Testbusser', 'busser', 4),
  person('Sid Testserver', 'server', 5), person('Ray Testrunner', 'runner', 6), person('Rue Testrunner', 'runner', 7), person('Bea Testbar', 'bartender', 8)];
const TIPS_KEY = 'ct_tips_2026_12_28', HOURS_KEY = 'ct_hours_2026_12_28', NYE = '12/31';
function world({ store = {}, log = [], staff = STAFF, code = src, labor = null, spelled = {} } = {}) {
  if (!LIB.has(code)) LIB.set(code, lib(code));
  const ctx = { store, log: copy(log), pdf: [], labor, spelled, sent: [], now: 0, timers: [], n: 0, els: {}, drawn: {}, screen: '', line: '', down: false };
  new Function('ctx', `
    const esc=(s)=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    let staffS={people:ctx.staff,aliases:{},readOnly:false},tipsGen=1,tipsSaveTimer=null,tipsHoursSaveTimer=null,tipsPulledAt=0,tipsPullAsking=false,tipEdit={name:null,day:null};
    ${START.exec(code)[0]}Object.assign(tipsState,{start:new Date(2026,11,28),end:new Date(2027,0,10)});
    const posS={srv:'http://mini',sec:'tips'},TIP_NAME_ALIASES=ctx.spelled,TIP_ROSTER_CANON={},TIPS_LOG_URL='https://log',TIPS_LOG_KEY=()=>'k',KV_FAIL={failed:1};
    const setTimeout=(f,ms)=>{ctx.timers.push({id:++ctx.n,at:ctx.now+(ms||0),f});return ctx.n;},clearTimeout=(id)=>{ctx.timers=ctx.timers.filter((t)=>t.id!==id);};
    const kvRefused=new Set(),posSpSeen={},kvPending={},kvPushTimers={},kvSend=(k,p)=>{ctx.sent.push(k);ctx.store[k]=JSON.parse(JSON.stringify(p.v));},kvGet=async(k)=>ctx.store[k]?{v:JSON.parse(JSON.stringify(ctx.store[k]))}:null;
    const schedFetch=async()=>ctx.down?{ok:false,status:401,json:async()=>({error:'Unauthorized'})}:{ok:true,status:200,json:async()=>({log:JSON.parse(JSON.stringify(ctx.log))})};
    const posSrv=async()=>({ok:true,status:200,body:JSON.parse(JSON.stringify(ctx.labor))}),posAsk=async()=>true;
    const window={innerWidth:1180,innerHeight:820},confirm=()=>true;
    const el=(id)=>{const e={id,style:{},value:'',html:'',focus(){},select(){},contains:()=>false,offsetHeight:150,getBoundingClientRect:()=>({left:500,bottom:300,width:60}),
      querySelector:()=>ctx.els['tip-pool-in']||null,get innerHTML(){return e.html;},get textContent(){return e.html;},set textContent(t){e.html=esc(t);},
      set innerHTML(h){e.html=h;if(e.id!=='tip-pop')return;for(const k of ['tip-pool-in','tip-pool-note'])delete ctx.els[k];
        for(const m of h.matchAll(/<(?:input|div) id="(tip-pool-\\w+)"[^>]*>/g)){const c=ctx.els[m[1]]=el(m[1]);c.tag=m[0];c.value=(/ value="([^"]*)"/.exec(m[0])||[0,''])[1];}}};return e;};
    const document={createElement:()=>el(''),body:{appendChild:(e)=>{ctx.els[e.id]=e;}},addEventListener:(w,f)=>{ctx.mousedown=f;},getElementById:(id)=>{
      if(id==='pos-body')return {set innerHTML(h){ctx.screen=h;ctx.drawn={};ctx.draws=(ctx.draws||0)+1;const m=/<span id="tips-status"[^>]*>([^<]*)</.exec(h);ctx.line=m?m[1]:'';}};
      if(id==='tips-status')return {style:{},set textContent(t){ctx.line=t;}};
      if(ctx.els[id])return ctx.els[id];
      return ctx.screen.includes('id="'+id+'"')?(ctx.drawn[id]=ctx.drawn[id]||el(id)):null;}};
    const tipsActive=()=>true,tipsFetchIgnore=async()=>{},tipsPullWeddings=async()=>{},tipsPullWeddingHours=async()=>{},tipsScanTimesheets=async()=>{},tipsPullSay=()=>{},tipsExtractPdfLines=async()=>ctx.pdf;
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
console.log('\nJ. the runner pool, shown just like the bussers\' and counted nowhere');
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
{
  const none = LOG.map((e) => ({ ...e, pools: { ...e.pools, runner: 0 } })), a = await imported(), b = await imported({ log: none });
  ok('⛔ a runner pool in the log moves nothing but its own row', a.screen.replace(poolRow(a, 'Runner'), '') === b.screen.replace(poolRow(b, 'Runner'), '') && same(a.csv(), b.csv()) && same(a.totals(), b.totals()) && same(a.store, b.store));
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

console.log(bad ? '\n' + bad + ' FAILED' : '\nall good');
process.exit(bad ? 1 : 0);
