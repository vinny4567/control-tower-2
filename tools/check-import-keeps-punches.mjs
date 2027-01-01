// AN IMPORT THAT STOPS LEAVES THE CLOCK TIMES ALONE (Jarvis 12/27). "Import timesheet" fills in nothing when the PDF has no
// employees in it, or when the dates were changed while it was being read. The hours did stay, but the stored clock times
// had already been replaced the moment the PDF was parsed: emptied by a wrong PDF, or, after a date change, swapped for the
// other fortnight's. The next save of anything kept that, and on the next visit the red "needs a real clock-out time" was
// gone and the check read "Time sheets look clean". No hours or pay were involved. A false "clean" before payroll was.
//
//     node tools/check-import-keeps-punches.mjs
//
// RUN, not read: the real pull, PDF parser, import, save, load, date change and time-sheet scan, lifted out of index.html,
// with the banner and the checks list drawn by the page's own functions. The PDF text is made up, in the shape the parser
// reads, and fixture-labor-real.json is a real answer from the mini's code for made-up people. This repo is public.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const REAL = JSON.parse(readFileSync(new URL('./fixture-labor-real.json', import.meta.url), 'utf8'));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got))); };
const cut = (i, open) => { let d = 0; for (let k = src.indexOf('{', open); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
const grab = (name) => { let i = src.indexOf('async function ' + name + '('); if (i === -1) i = src.indexOf('function ' + name + '('); if (i === -1) throw new Error('missing ' + name); return cut(i, src.indexOf(')', i)); };
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); return cut(i, i); };
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); return cut(i, i).trimEnd() + ';\n'; };
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const START = /^let tipsState=\{.*\};$/m.exec(src)[0];   // the page's own starting state
const KEY = 'ct_hours_2026_12_7', OTHER = 'ct_hours_2026_11_23';

function world(store = {}, log = []) {
  const ctx = { store, pushed: [], timers: [], statuses: [], pdf: [] };
  ctx.log = async () => ({ ok: true, status: 200, json: async () => ({ log: copy(log) }) });
  ctx.readPdf = async () => ctx.pdf;   // the PDF's text lines
  new Function('ctx', `
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    let staffS={people:{},aliases:{}},tipsGen=1,tsScanAt=0,tipsHoursSaveTimer=null,tipsPulledAt=0,screen='';
    ${START}Object.assign(tipsState,{start:new Date(2026,11,7),end:new Date(2026,11,20),view:'hours',loaded:true});
    const posS={srv:'http://mini',sec:'tips'},document={getElementById:()=>null};
    const setTimeout=(f,ms)=>{ctx.timers.push(f);return ctx.timers.length;},clearTimeout=(n)=>{if(n)ctx.timers[n-1]=null;};
    const TIPS_LOG_URL='https://log',WED_TS_FEED='https://feed',TIPS_LOG_KEY=()=>'k',TIP_RANGE_LS='r',KV_FAIL={failed:1};
    const schedFetch=async(u)=>u.startsWith('https://feed')?{ok:true,json:async()=>({rows:[]})}:ctx.log();
    const posSrv=async()=>({ok:true,status:200,body:${JSON.stringify(REAL)}});
    const kvPush=(k,v)=>{const w=JSON.parse(JSON.stringify(v));ctx.pushed.push(k);ctx.store[k]=w;};
    const kvGet=async(k)=>ctx.store[k]?{v:JSON.parse(JSON.stringify(ctx.store[k]))}:null;
    const tipsActive=()=>true,tipRangeRemember=()=>{},tipsPullSay=()=>{},tipsSetStatus=(s)=>{ctx.statuses.push(String(s));};
    const tipsFetchIgnore=async()=>{},tipMigrateCells=()=>false,tipCleanAdds=()=>false,tipsPull=async()=>{},tipsPullWeddings=async()=>{},tipsPullWeddingHours=async()=>{};
    const staffDisplayMark=()=>'',tipsExtractPdfLines=async()=>ctx.readPdf(),TIP_NAME_ALIASES={},TIP_ROSTER_CANON={};
    const tipsRedraw=()=>{screen=tipsAutoOutHTML(tipsAutoOuts())+tsChecksHTML();};   // the banner and the checks, as the Hours view draws them
    let tipsPullAsking=false;const posAsk=async()=>true;   // what a pull asks first is check-pull-asks.mjs's; here the answer is yes
    ${grabLast('tipMoney')}${grabConst('TS_RULES')}${grabConst('POS_LONG_SAY')}${grabConst('POS_AUTO_SAY')}
    ${['kvFailed', 'kvGetOrLegacy', 'tipParseISO', 'tipCurrentPeriod', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'tipsInit', 'tipsReload', 'tipsSetStart', 'tipsSetEnd', 'tipsSaveBlocked', 'tipsSaveHoursSoon',
    'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'staffKeyOf', 'staffResolveForTips', 'staffDisplayName', 'tipsStaffByEmpId', 'tipsPosPersonName',
    'tipsClockDec', 'tipsClock24', 'tipsBusserShifts', 'tipsParseMicros', 'tipPoolsTyped', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros', 'tipPersonKey', 'tipHrsMs', 'tipHrs2', 'tipsRestHours', 'tipsPullTakes', 'tipsPullFromPos', 'tipsRunnerSplit', 'tipRunnersShared', 'tipRunnerTyped', 'tipsRunnerSaid', 'tipCell', 'tipsImportTimesheet',
    'posLongHow', 'posLongShifts', 'posFlagged', 'posAutoRule', 'posAutoShifts', 'tipsAutoOuts', 'tipsAutoOutHTML',
    'tsDec', 'tsLen', 'tsFmt', 'tsCheckRow', 'tsCheckAll', 'tsChecksHTML', 'tsFetchWeddingRows', 'tsRestaurantRows', 'tipsScanTimesheets'].map(grab).join('')}
    ctx.pull=tipsPullFromPos;ctx.st=()=>tipsState;ctx.screen=()=>screen;ctx.reload=tipsReload;ctx.setStart=tipsSetStart;ctx.setEnd=tipsSetEnd;ctx.recheck=()=>tipsScanTimesheets(true);
    ctx.saveHours=tipsSaveHoursSoon;ctx.importPdf=()=>tipsImportTimesheet({files:[{name:'t.pdf',arrayBuffer:async()=>0}],value:'x'});
  `)(ctx);
  ctx.settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
  ctx.fire = () => ctx.timers.splice(0).filter(Boolean).forEach((f) => f());   // the half-second save
  ctx.last = () => ctx.statuses[ctx.statuses.length - 1];
  ctx.times = () => copy(ctx.st().punches);
  // what the Hours view says about them: as last drawn, and after its own ↻ re-check
  ctx.shows = () => { const h = ctx.screen(), m = /⚠ (\d+) things? to check on the time sheets/.exec(h); return { banner: /role="alert"/.test(h) && h.includes('needs a real clock-out time'), toCheck: m ? +m[1] : 0, clean: h.includes('Time sheets look clean') }; };
  ctx.says = async () => { await ctx.recheck(); return ctx.shows(); };
  return ctx;
}
// Any later save of these dates, then the page opened again: what the next visit is told.
const nextVisit = async (w) => { w.saveHours(); w.fire(); const later = world(copy(w.store)); later.reload(); await later.settle(); return later; };
// A made-up time card in the shape tipsParseMicros reads.
const card = (n, name, days, totals) => [n + ' - ' + name, 'Job # and Name Date Time Hours', ...days.flatMap(([job, date, i, o]) => [job + ' IN Wed ' + date + ' ' + i, 'OUT Wed ' + date + ' ' + o + ' 7.00']), 'Job Totals', ...totals, 'Total Hours Worked This Pay Period 7.00'];
const GOOD = [...card(7, 'Bo Busser', [['102 - Busser', '12/16/26', '3:00pm', '10:00pm']], ['102 - Busser 7.00 63.00 0.00 63.00']), ...card(9, 'Hal Testserver', [['101 - Server', '12/15/26', '4:00pm', '9:30pm']], ['101 - Server 41.50 1.50 373.50 20.25 393.75'])];
const EARLIER = card(7, 'Bo Busser', [['102 - Busser', '11/24/26', '3:00pm', '10:00pm']], ['102 - Busser 7.00 63.00 0.00 63.00']);
const WRONG = ['ACME LINEN SUPPLY', 'Invoice 4471', '12 - Aprons, white', 'Total due 84.00'];

// A period with a good register pull in it: eight clock times, one closed by the mini that needs a real clock-out.
const pulled = async () => { const w = world(); await w.pull(); w.fire(); await w.settle(); return w; };
console.log('\nA. the start: a good pull, saved');
const first = await pulled(), TIMES = first.times(), HOURS = copy(first.st().hours), SAYS = await first.says();
ok('the register\'s clock times are held and saved with the period', TIMES.length === REAL.shifts.length && TIMES.length === 8 && same(first.store[KEY].punches, TIMES));
ok('the Hours view shows the red clock-out banner and things to check', SAYS.banner && SAYS.toCheck > 1 && !SAYS.clean, SAYS);
{
  const back = await nextVisit(await pulled());
  ok('…and so does the next visit', same(await back.says(), SAYS) && same(back.times(), TIMES));
}

console.log('\nB. a wrong PDF: no employees in it');
{
  const w = await pulled(); w.pdf = WRONG; await w.importPdf();
  ok('it says so, and the hours stay', /^⚠ no employees found/.test(w.last()) && same(w.st().hours, HOURS), w.last());
  ok('⛔ the stored clock times are exactly what they were', same(w.times(), TIMES), w.times().length + ' of ' + TIMES.length);
  ok('⛔ the banner and the checks still show', same(await w.says(), SAYS), await w.says());
  const back = await nextVisit(w);
  ok('⛔ a later save keeps every one of them', same(w.store[KEY].punches, TIMES), w.store[KEY].punches.length + ' of ' + TIMES.length);
  ok('⛔ …and the next visit still shows both, never "Time sheets look clean"', same(await back.says(), SAYS), await back.says());
}

console.log('\nC. the dates change while the PDF is being read');
{
  // 11/23–12/6 is on the screen when he picks its PDF; he goes to 12/7–12/20, which finishes loading first
  const w = world((await pulled()).store); w.setStart('2026-11-23'); w.setEnd('2026-12-06'); await w.settle();
  let done; w.pdf = EARLIER; w.readPdf = () => new Promise((r) => { done = () => r(EARLIER); });
  const importing = w.importPdf(); await w.settle(); w.setStart('2026-12-07'); w.setEnd('2026-12-20'); await w.settle();
  ok('the new dates are loaded, with their own clock times', same(w.times(), TIMES) && w.st().loaded === true);
  done(); await importing;
  ok('it says nothing was filled in, and the hours stay', /^⚠ nothing filled in — the dates changed/.test(w.last()) && same(w.st().hours, HOURS), w.last());
  ok('⛔ the clock times of the dates on the screen are exactly what they were', same(w.times(), TIMES), w.times().map((p) => p.name + ' ' + p.date));
  ok('⛔ the banner and the checks still show', same(await w.says(), SAYS), await w.says());
  const back = await nextVisit(w);
  ok('⛔ a later save writes none of the other dates\' clock times on them', same(w.store[KEY].punches, TIMES), w.store[KEY].punches.map((p) => p.date));
  ok('⛔ …and the next visit still shows both, never "Time sheets look clean"', same(await back.says(), SAYS), await back.says());
  ok('nothing was written for the dates he left', !w.pushed.includes(OTHER) && !w.store[OTHER]);
}
{
  // the other order: the PDF is read first, and the dates change while the import waits for the tip-out log
  const w = await pulled(); let done; const answer = w.log; w.log = () => new Promise((r) => { done = () => r(answer()); }); w.pdf = GOOD;
  const importing = w.importPdf(); await w.settle(); w.setStart('2026-11-23'); w.setEnd('2026-12-06'); await w.settle(); w.setStart('2026-12-07'); w.setEnd('2026-12-20'); await w.settle();
  done(); await importing;
  ok('away and back while it waits for the tip-out log: nothing filled in, the clock times are the saved ones', /^⚠ nothing filled in/.test(w.last()) && same(w.times(), TIMES), w.last());
}

console.log('\nD. an import that fails');
{
  const w = await pulled(); w.pdf = GOOD; w.log = async () => ({ ok: true, status: 200, json: async () => ({ log: 'not a list' }) }); await w.importPdf();
  ok('⛔ after the PDF was read (the tip-out log answered with something unusable): the clock times are exactly what they were', /^⚠ import failed/.test(w.last()) && same(w.times(), TIMES) && same(w.st().hours, HOURS), [w.last(), w.times().length]);
  const u = await pulled(); u.readPdf = async () => { throw new Error('Invalid PDF'); }; await u.importPdf();
  ok('…and after a PDF that cannot be read at all', /^⚠ import failed: Invalid PDF/.test(u.last()) && same(u.times(), TIMES) && same(u.st().hours, HOURS), u.last());
}

console.log('\nE. a good import still replaces them, with the hours');
{
  const w = await pulled(), before = w.shows().banner; w.pdf = GOOD; await w.importPdf();
  ok('⛔ the Hours view is drawn with the new ones straight away: the register\'s red clock-out banner is gone before any re-check', before === true && w.shows().banner === false, [before, w.shows()]);
  w.fire(); await w.settle();
  const WANT = [{ name: 'Bo Busser', job: 'Busser', date: '12/16', inTime: '15:00', outTime: '22:00' }, { name: 'Hal Testserver', job: 'Server', date: '12/15', inTime: '16:00', outTime: '21:30' }];
  ok('⛔ the clock times are the PDF\'s', same(w.times(), WANT), w.times());
  ok('⛔ …saved with the period, in the same save as the hours', same(w.store[KEY].punches, WANT) && same(w.store[KEY].hours, { 'Bo Busser': { Busser: { h: 7, src: 'rest', r: 9 } }, 'Hal Testserver': { Server: { h: 41.5, src: 'rest', r: 9, o: 1.5 } } }), w.store[KEY]);
  const back = await nextVisit(w);
  ok('…and the next visit checks those', same(back.times(), WANT) && (await back.says()).clean, await back.says());
  const again = await pulled(); again.pdf = WRONG; await again.importPdf(); again.pdf = GOOD; await again.importPdf(); again.fire();
  ok('a wrong PDF first, then the right one: the same record as the right one alone', same(again.store[KEY], w.store[KEY]));
}

console.log('\n' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
