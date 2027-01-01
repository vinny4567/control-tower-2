// A PULL ASKS BEFORE IT TAKES ANYONE'S HOURS (Jarvis 12/27). "Pull hours from POS" puts the register's hours in place of every
// restaurant row on the sheet. While staff still clock in on MICROS, one press after importing the timesheet left only the
// person who had punched in on the register, and said "✓ hours for 1 employee pulled from the register" in green. Now it
// counts first. If anyone would end up with fewer hours than the sheet has for them, it asks, with the numbers, and only
// "Pull anyway" goes on. No, Enter, Escape and a tap outside leave everything exactly as it was. A pull that takes nothing
// from anybody asks nothing.
//
//     node tools/check-pull-asks.mjs
//
// RUN, not read: the real pull, question box, PDF parser, import, save, load and date change, lifted out of index.html. The
// PDF text and the names are made up, and fixture-labor-real.json is a real answer from the mini's code for made-up people.
// This repo is public.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const REAL = JSON.parse(readFileSync(new URL('./fixture-labor-real.json', import.meta.url), 'utf8'));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got))); };
const cut = (i, open) => { let d = 0; for (let k = src.indexOf('{', open); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
const has = (name) => src.includes('function ' + name + '(');
const grab = (name) => { let i = src.indexOf('async function ' + name + '('); if (i === -1) i = src.indexOf('function ' + name + '('); if (i === -1) throw new Error('missing ' + name); return cut(i, src.indexOf(')', i)); };
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); return cut(i, i); };
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); return cut(i, i).trimEnd() + ';\n'; };
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const START = /^let tipsState=\{.*\};$/m.exec(src)[0];   // the page's own starting state
const KEY = 'ct_hours_2026_12_7', OTHER = 'ct_hours_2026_11_23';
['tipsRestHours', 'tipsPullTakes'].forEach((n) => ok(n + ' is on the page', has(n)));

// `never`: the same page with nothing to ask, so its pull is the one there was before the question.
function world({ store = {}, labor = REAL, log = [], staff = {}, aliases = {}, spell = {}, never = false } = {}) {
  const ctx = { store, labor, log, pushed: [], timers: [], statuses: [], pdf: [], boxes: [], keys: [], focus: '', threw: '' };
  ctx.readPdf = async () => ctx.pdf;   // the PDF's text lines
  new Function('ctx', `
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    let staffS={people:${JSON.stringify(staff)},aliases:${JSON.stringify(aliases)}},tipsGen=1,tipsHoursSaveTimer=null,tipsPulledAt=0,tipsPullAsking=false;
    ${START}Object.assign(tipsState,{start:new Date(2026,11,7),end:new Date(2026,11,20),view:'hours',loaded:true});
    const posS={srv:'http://mini',sec:'tips'};
    // just enough of a page for the question: the box, its two buttons, what has the focus, and the keyboard
    const box=()=>{const b={style:{},innerHTML:'',on:{},addEventListener(t,f){b.on[t]=f;},remove(){ctx.boxes=ctx.boxes.filter(x=>x!==b);},querySelector:(q)=>({style:{},focus(){ctx.focus=/data-a="(\\w+)"/.exec(q)[1];}})};return b;};
    const document={getElementById:()=>null,createElement:box,body:{appendChild:(b)=>ctx.boxes.push(b)},addEventListener:(t,f)=>ctx.keys.push(f),removeEventListener:(t,f)=>{ctx.keys=ctx.keys.filter(x=>x!==f);}};
    const setTimeout=(f)=>{ctx.timers.push(f);return ctx.timers.length;},clearTimeout=(n)=>{if(n)ctx.timers[n-1]=null;};
    const TIPS_LOG_URL='https://log',TIP_RANGE_LS='r',KV_FAIL={failed:1};
    const schedFetch=async()=>({ok:true,status:200,json:async()=>({log:JSON.parse(JSON.stringify(ctx.log))})});
    const posSrv=async()=>({ok:true,status:200,body:JSON.parse(JSON.stringify(ctx.labor))});
    const kvPush=(k,v)=>{ctx.pushed.push(k);ctx.store[k]=JSON.parse(JSON.stringify(v));};
    const kvGet=async(k)=>ctx.store[k]?{v:JSON.parse(JSON.stringify(ctx.store[k]))}:null;
    const tipsActive=()=>true,tipRangeRemember=()=>{},tipsRedraw=()=>{},tipsScanTimesheets=async()=>{},tipsSetStatus=(s)=>{ctx.statuses.push(String(s));};
    const tipsFetchIgnore=async()=>{},tipMigrateCells=()=>false,tipCleanAdds=()=>false,tipsPull=async()=>{},tipsPullWeddings=async()=>{},tipsPullWeddingHours=async()=>{};
    const tipsExtractPdfLines=async()=>ctx.readPdf(),TIP_NAME_ALIASES=${JSON.stringify(spell)},TIP_ROSTER_CANON={};
    ${grabLast('tipMoney')}${grabConst('POS_LONG_SAY')}${grabConst('POS_AUTO_SAY')}
    ${['posAsk', 'docTime', 'tipsPullSay', 'tipsPullSaidHTML', 'kvFailed', 'kvGetOrLegacy', 'tipParseISO', 'tipCurrentPeriod', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'tipsInit', 'tipsReload', 'tipsSetStart', 'tipsSetEnd',
    'tipsSaveBlocked', 'tipsSaveHoursSoon', 'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'staffKeyOf', 'staffResolveForTips', 'staffDisplayName', 'tipPersonKey', 'tipsStaffByEmpId', 'tipsPosPersonName',
    'tipsClockDec', 'tipsClock24', 'tsDec', 'tipsBusserShifts', 'tipsParseMicros', 'tipPoolsTyped', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros', 'tipsPullFromPos', 'tipsRunnerSplit', 'tipRunnersShared', 'tipRunnerTyped', 'tipsRunnerSaid', 'tipCell', 'tipsImportTimesheet', 'tipHrsMs', 'tipHrs2', 'tipsRestHours',
    'posLongHow', 'posLongShifts', 'posFlagged', 'posAutoRule', 'posAutoShifts'].concat(never ? [] : 'tipsPullTakes').filter((n) => !/^tips(RestHours|PullTakes)$/.test(n) || has(n)).map(grab).join('')}
    ${never ? "const tipsPullTakes=()=>'';" : ''}
    ctx.pull=()=>{tipsPullFromPos().catch((e)=>{ctx.threw=String(e);});};ctx.st=()=>tipsState;ctx.reload=tipsReload;ctx.setStart=tipsSetStart;ctx.setEnd=tipsSetEnd;ctx.saidHTML=tipsPullSaidHTML;
    ctx.importPdf=()=>tipsImportTimesheet({files:[{name:'t.pdf',arrayBuffer:async()=>0}],value:'x'});
  `)(ctx);
  ctx.settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
  ctx.fire = () => ctx.timers.splice(0).filter(Boolean).forEach((f) => f());   // the half-second save
  ctx.press = async () => { ctx.pull(); await ctx.settle(); return ctx.asks(); };
  // the question on the screen, as it reads: '' when there is none
  ctx.asks = () => (ctx.boxes.length ? /font-size:15px[^>]*>(.*?)<\/div>/s.exec(ctx.boxes[ctx.boxes.length - 1].innerHTML)[1].replace(/<br><br>/g, ' | ').replace(/<\/?b>/g, '') : '');
  ctx.button = (a) => { const m = ctx.boxes.length && new RegExp('data-a="' + a + '"[^>]*>([^<]*)<').exec(ctx.boxes[ctx.boxes.length - 1].innerHTML); return m ? m[1] : ''; };
  // yes / no: its buttons. outside: the page around the box. Enter / Escape: the keyboard. Nothing on the screen: nothing happens.
  ctx.answer = async (how) => {
    const b = ctx.boxes[ctx.boxes.length - 1];
    if (/^(yes|no)$/.test(how)) { if (b) b.on.click({ target: { closest: () => ({ dataset: { a: how } }) } }); }
    else if (how === 'outside') { if (b) { b.closest = () => null; b.on.click({ target: b }); } }
    else ctx.keys.slice().forEach((f) => f({ key: how }));
    await ctx.settle();
  };
  // everything a pull writes: the hours, the clock times, its two warnings, the split
  ctx.held = () => { const { hours, punches, pullWarn, busserSplit, busserSplitByDay, hoursOut, empIds, cells } = ctx.st(); return JSON.stringify({ hours, punches, pullWarn, busserSplit, busserSplitByDay, hoursOut, empIds, cells }); };
  ctx.line = () => (Object.entries(ctx.st().pullSaid || {}).find(([k]) => k === 'pull 2026-12-07 → 2026-12-20') || [0, { t: '' }])[1].t;   // the message that stays
  return ctx;
}
// A made-up time card in the shape tipsParseMicros reads: one shift, and the person's hours for the period.
const card = (n, name, job, date, reg, ot = 0) => [n + ' - ' + name, 'Job # and Name Date Time Hours', job + ' IN Wed ' + date + ' 3:00pm', 'OUT Wed ' + date + ' 10:00pm 7.00', 'Job Totals',
  job + ' ' + reg.toFixed(2) + (ot ? ' ' + ot.toFixed(2) : '') + ' ' + (reg * 9).toFixed(2) + ' ' + (ot * 13.5).toFixed(2) + ' ' + (reg * 9 + ot * 13.5).toFixed(2), 'Total Hours Worked This Pay Period 7.00'];
const PDF = [...card(4, 'Eve Testserver', '101 - Server', '12/17/26', 40, 2), ...card(7, 'Bo Busser', '102 - Busser', '12/16/26', 40, 2), ...card(9, 'Lee Testserver', '101 - Server', '12/15/26', 40, 2)];
const WED = { 'Eve Testserver': { Wedding: { h: 4, r: 12, src: 'wed' } }, 'Hand Typed': { Hours: { h: 3, r: 10, m: 1, src: 'hand' } } };
// The register while staff are still on MICROS: one person, one shift, 0.02 h. It also names two people who share a name, and did one night's tips.
const EVE = REAL.people[0], ONE = { ...REAL, people: [{ ...EVE, jobs: [{ ...EVE.jobs[0], regular: 0.02, regular_ms: 72000, pay_cents: 20 }] }], shifts: REAL.shifts.slice(-1), tip_name_collisions: ['Eve Testserver'] };
const night = (share) => [{ date: '12/19/2026', source: 'pos', bussers: [{ emp_id: 90, name: 'Bo Busser', share }], pools: { busser: share } }];   // 12.50 at the import, saved again as 15.00 before the pull
const hoursOf = (people) => ({ ...REAL, people: people.map(([name, ...jobs], i) => ({ emp_id: 50 + i, name, jobs: jobs.map(([job, regular, ot = 0]) => ({ job, regular, ot, regular_ms: Math.round(regular * 3600000), ot_ms: Math.round(ot * 3600000), rate_cents: null })) })), shifts: [] });
// The timesheet imported and saved, with a wedding row and hours typed for someone who had none already on the sheet; then the register's answer is `labor`.
const imported = async (labor = ONE, more = {}) => { const w = world({ log: night(12.5), store: { [KEY]: { hours: copy(WED) } }, ...more }); w.reload(); await w.settle(); w.pdf = more.pdf || PDF; await w.importPdf(); w.fire(); await w.settle(); w.labor = labor; w.log = night(15); return w; };

console.log('\nA. the timesheet is imported, then someone presses Pull: one person is on the register');
{
  const w = await imported(), before = w.held(), record = JSON.stringify(w.store), saves = w.pushed.length;
  ok('the start: three people at 40 h and 2 h overtime, saved', same(Object.keys(w.store[KEY].hours).sort(), ['Bo Busser', 'Eve Testserver', 'Hand Typed', 'Lee Testserver']) && same(w.store[KEY].hours['Bo Busser'], { Busser: { h: 40, src: 'rest', r: 9, o: 2 } }) && w.store[KEY].punches.length === 3, w.store[KEY]);
  const q = await w.press();
  ok('⛔ it asks', w.boxes.length === 1, w.statuses.slice(-2));
  ok('⛔ how many people and hours are on the sheet, overtime included, and how many the register has', /restaurant hours of 3 people \(126\.00 h\) on this sheet with the register’s 1 person \(0\.02 h\)/.test(q), q);
  ok('⛔ who would have none, and who would have fewer, from what to what', q.includes('2 people would have no restaurant hours: Bo Busser, Lee Testserver.') && q.includes('1 person would have fewer: Eve Testserver 42.00 → 0.02 h.'), q);
  ok('the buttons say what they do', q.endsWith('Pull anyway?') && w.button('yes') === 'Pull anyway' && w.button('no') === 'No, keep these hours', [w.button('yes'), w.button('no')]);
  ok('⛔ No is the one that is ready', w.focus === 'no', w.focus);
  ok('⛔ nothing has changed while it waits: no hours, clock times, warnings or split, and no save', w.held() === before && JSON.stringify(w.store) === record && w.pushed.length === saves && !w.timers.filter(Boolean).length && !w.statuses.some((s) => /^✓ hours|from the register —/.test(s)));
}

console.log('\nB. No, however it is said');
for (const [how, what] of [['no', 'the No button'], ['Enter', 'Enter'], ['Escape', 'Escape'], ['outside', 'a tap outside']]) {
  const w = await imported(), before = w.held(), record = JSON.stringify(w.store), saves = w.pushed.length, from = w.statuses.length;
  await w.press(); await w.answer(how); w.fire(); await w.settle();
  ok('⛔ ' + what + ': the saved record is byte for byte what it was, and nothing was saved', JSON.stringify(w.store) === record && w.pushed.length === saves, w.pushed.length - saves + ' saves');
  ok('⛔ …and so is the sheet: hours, clock times, warnings, split', w.held() === before);
  ok('…it says it was cancelled, in the message that stays too, and never ✓', !w.boxes.length && !w.keys.length && w.line() === 'Pull cancelled. Nothing was changed.' && w.saidHTML().includes('Pull cancelled') && !w.statuses.slice(from).some((s) => s.includes('✓')), w.statuses.slice(from));
}

console.log('\nC. Pull anyway: exactly what a pull did before there was a question');
{
  const w = await imported(), was = await imported(ONE, { never: true });
  await w.press(); await w.answer('yes'); w.fire(); await w.settle();
  await was.press(); was.fire(); await was.settle();
  ok('⛔ the saved record is the same, byte for byte', JSON.stringify(w.store) === JSON.stringify(was.store) && same(w.pushed, was.pushed), w.store[KEY]);
  ok('⛔ …the register\'s hours in place of the timesheet\'s, the wedding row and the typed hours still there', same(w.store[KEY].hours, { 'Eve Testserver': { Wedding: WED['Eve Testserver'].Wedding, Server: { h: 0.02, src: 'rest', r: 10 } }, 'Hand Typed': WED['Hand Typed'] }), w.store[KEY].hours);
  ok('…the register\'s clock time beside the timesheet\'s, its warning, and its night\'s busser split', w.store[KEY].punches.filter((p) => p.src === 'pos').length === 1 && w.store[KEY].punches.length === 4 && same(w.store[KEY].pullWarn.names, ['Eve Testserver']) && same(w.store[KEY].busserSplitByDay['12/19'], { 'Bo Busser': 15 }), w.store[KEY]);
  ok('…and it says the same', w.line() === was.line() && /^✓ hours for 1 employee pulled/.test(w.line()) && same(w.statuses.slice(-3), was.statuses.slice(-3)), [w.line(), was.line()]);
  const record = JSON.stringify(w.store), q = await w.press(); w.fire(); await w.settle();
  ok('⛔ pressed again, it takes nothing from anybody, so it asks nothing and saves the same record', q === '' && JSON.stringify(w.store) === record && /^✓ hours for 1 employee pulled/.test(w.line()), q);
}

console.log('\nD. nobody would have fewer hours: nothing is asked');
const quiet = async (name, w, then = () => true) => { const q = await w.press(); w.fire(); await w.settle(); ok('⛔ ' + name, q === '' && !w.boxes.length && !w.threw && /^✓ /.test(w.line()) && then(w), q || w.threw || w.st().hours); };
await quiet('an empty sheet', world(), (w) => Object.keys(w.st().hours).length === 7);
{
  const w = world({ labor: hoursOf([['Ann Testserver', ['Server', 8]], ['Ben Testcook', ['Cook', 12, 1]]]) }); await w.press(); w.fire(); await w.settle();
  w.labor = hoursOf([['Ann Testserver', ['Server', 14.25]], ['Ben Testcook', ['Cook', 12, 1]], ['Cat Testhost', ['Host', 5]]]);
  await quiet('the same people with more hours, and someone new', w, (x) => x.st().hours['Ann Testserver'].Server.h === 14.25);
  w.labor = hoursOf([['Ann Testserver', ['Server', 10], ['Bartender', 4.25]], ['Ben Testcook', ['Cook', 13]], ['Cat Testhost', ['Host', 5]]]);
  await quiet('the same hours for everyone, some of them moved to another job', w, (x) => x.st().hours['Ann Testserver'].Bartender.h === 4.25);
}
{
  const w = world({ store: { [KEY]: { hours: copy(WED) } }, labor: hoursOf([['Ann Testserver', ['Server', 8]]]) }); w.reload(); await w.settle();
  await quiet('only wedding hours, and hours typed for someone who had none: a pull leaves those alone', w, (x) => same(x.st().hours['Hand Typed'], WED['Hand Typed']) && same(x.st().hours['Eve Testserver'], WED['Eve Testserver']));
}
{
  const staff = { 'ann testserver': { key: 'ann testserver', pid: 'p1', name: 'Ann Testserver', register: { emp_id: 50 } } }, aliases = { 'annie testserver': 'ann testserver' };
  const w = await imported(hoursOf([['Ann T', ['Server', 8]]]), { staff, aliases, pdf: card(4, 'Annie Testserver', '101 - Server', '12/17/26', 8) });
  await quiet('one Staff person, spelled one way on the timesheet and another on the register', w, (x) => x.st().hours['Ann Testserver'].Server.h === 8 && !x.st().hours['Annie Testserver']);
}
{
  // the timesheet's old re-spelling list: a pull's names never go through it, so neither may the count
  const w = world({ labor: hoursOf([['Ann Testserver', ['Server', 8]]]), spell: { 'ann testserver': 'Annette Testserver' } }); await w.press(); w.fire(); await w.settle();
  await quiet('a name the timesheet import would re-spell', w, (x) => x.st().hours['Ann Testserver'].Server.h === 8);
}
{
  const w = world({ store: { [KEY]: { hours: { 'Day Party': { Server: { h: 30, src: 'rest' } }, 'Busser Pool': { Busser: { h: 5, src: 'rest' } } } } }, labor: hoursOf([['Ann Testserver', ['Server', 8]]]) }); w.reload(); await w.settle();
  await quiet('a "Day Party" or "Busser Pool" row from an old import: not people, and never shown', w);
}

console.log('\nE. who counts');
const asked = async (name, rows, labor, want, not) => { const w = world({ labor: rows }); await w.press(); w.fire(); await w.settle(); w.labor = labor; const q = await w.press(); ok('⛔ ' + name, want.every((x) => q.includes(x)) && !(not && q.includes(not)), q || w.line()); };
await asked('one person\'s shift was shortened on the register', hoursOf([['Ann Testserver', ['Server', 16]], ['Ben Testcook', ['Cook', 12]]]), hoursOf([['Ann Testserver', ['Server', 6.25]], ['Ben Testcook', ['Cook', 12]]]),
  ['2 people (28.00 h)', '2 people (18.25 h)', '1 person would have fewer: Ann Testserver 16.00 → 6.25 h.'], 'no restaurant hours');
await asked('one person is missing, though the register has more hours in all', hoursOf([['Ann Testserver', ['Server', 8]], ['Ben Testcook', ['Cook', 12]]]), hoursOf([['Ben Testcook', ['Cook', 60]]]),
  ['2 people (20.00 h)', '1 person (60.00 h)', '1 person would have no restaurant hours: Ann Testserver.'], 'would have fewer');
await asked('overtime is hours too', hoursOf([['Ann Testserver', ['Server', 40, 2]]]), hoursOf([['Ann Testserver', ['Server', 40]]]), ['1 person (42.00 h)', 'Ann Testserver 42.00 → 40.00 h']);
await asked('the register\'s shared "Day Party" login is not one of its people', hoursOf([['Ann Testserver', ['Server', 8]]]), hoursOf([['Ann Testserver', ['Server', 5]], ['Day Party', ['Server', 16]]]), ['with the register’s 1 person (5.00 h)', 'Ann Testserver 8.00 → 5.00 h']);
await asked('the smallest step there is', hoursOf([['Ann Testserver', ['Server', 8.01]]]), hoursOf([['Ann Testserver', ['Server', 8]]]), ['Ann Testserver 8.01 → 8.00 h']);
await asked('a person\'s jobs are added up', hoursOf([['Ann Testserver', ['Server', 8], ['Bartender', 4]]]), hoursOf([['Ann Testserver', ['Server', 9]]]), ['Ann Testserver 12.00 → 9.00 h']);
await asked('a long list: the three who lose most, and how many more', hoursOf([['Ann A', ['Server', 1]], ['Ben B', ['Cook', 5]], ['Cat C', ['Host', 3]], ['Dan D', ['Cook', 4]], ['Fay F', ['Cook', 2]]]), hoursOf([['Gus G', ['Cook', 1]]]),
  ['5 people would have no restaurant hours: Ben B, Dan D, Cat C and 2 more.']);
{
  const w = world({ store: { [KEY]: { hours: { 'Ann Testserver': { Server: { h: 38, r: 9, src: 'rest' }, Training: { h: 2.5, r: 9, m: 1, src: 'rest' } } } } }, labor: hoursOf([['Ann Testserver', ['Server', 38]]]) }); w.reload(); await w.settle();
  const q = await w.press(); ok('⛔ a restaurant row typed by hand counts: a pull drops it', q.includes('Ann Testserver 40.50 → 38.00 h'), q || w.line());
}
{
  const w = world({ labor: hoursOf([['<b>Evil</b>', ['Server', 8]]]) }); await w.press(); w.fire(); w.labor = hoursOf([['Ann Testserver', ['Server', 8]]]); await w.press();
  ok('⛔ a name is shown as text, never as a tag', w.boxes.length === 1 && w.boxes[0].innerHTML.includes('&lt;b&gt;Evil&lt;/b&gt;') && !w.boxes[0].innerHTML.includes('<b>Evil'), w.asks());
}
{
  const w = await imported({ ...REAL, people: [{ emp_id: 3, name: 'Gus Testcook', jobs: [] }], shifts: [] }), q = await w.press();
  ok('⛔ a register answer that would leave nobody', q.includes('3 people (126.00 h)') && q.includes('0 people (0.00 h)'), q || w.line());
}

console.log('\nF. something else happens while the question is open');
{
  const w = await imported(), record = JSON.stringify(w.store); w.store[OTHER] = { hours: { 'Lee Testserver': { Server: { h: 11, r: 9, src: 'rest' } } } }; const all = JSON.stringify(w.store);
  await w.press(); w.setStart('2026-11-23'); w.setEnd('2026-12-06'); await w.settle(); const shown = w.held();
  await w.answer('yes'); w.fire(); await w.settle();
  ok('⛔ the dates change: even a yes fills in nothing, on either dates', record.length > 0 && JSON.stringify(w.store) === all && w.held() === shown && w.st().hours['Lee Testserver'].Server.h === 11);
  ok('…and it says the dates changed', /^⚠ nothing filled in — the dates changed/.test(w.line()), w.line());
}
{
  // the timesheet he picked a moment before is still being read when he presses Pull
  const w = await imported(); let done; w.readPdf = () => new Promise((r) => { done = () => r([...PDF, ...card(11, 'Moe Testcook', '103 - Cook', '12/18/26', 30)]); });
  const importing = w.importPdf(); await w.settle(); const first = await w.press(); done(); await importing; w.fire(); await w.settle();
  const after = w.held(), record = JSON.stringify(w.store); await w.answer('yes'); const second = w.asks();
  ok('⛔ an import finishes behind it: the yes was to other numbers, so it asks again with these', first.includes('3 people (126.00 h)') && second.includes('4 people (156.00 h)') && w.held() === after, [first, second]);
  await w.answer('no'); w.fire(); await w.settle();
  ok('⛔ …and No leaves the new import exactly as it is', w.held() === after && JSON.stringify(w.store) === record && w.line() === 'Pull cancelled. Nothing was changed.', w.line());
  await w.press(); await w.answer('yes');
  ok('…while a yes to the same numbers is asked once', !w.boxes.length && /^✓ hours for 1 employee pulled/.test(w.line()) && !w.st().hours['Moe Testcook'], w.asks() || w.line());
}
for (const how of ['yes', 'no']) {
  const w = await imported(), before = w.held(), one = await imported(); await one.press(); await one.answer(how); one.fire(); await one.settle();
  w.pull(); await w.press(); const n = w.boxes.length; await w.answer(how); w.fire(); await w.settle();
  ok('⛔ pressed twice, answered ' + how + ': one question, and its answer settles it', n === 1 && !w.boxes.length && JSON.stringify(w.store) === JSON.stringify(one.store) && w.line() === one.line() && (how === 'yes' || w.held() === before), [n, w.boxes.length, w.line()]);
  if (how === 'no') ok('⛔ …and the next press asks again', (await w.press()).includes('3 people (126.00 h)'));
}

console.log('\n' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
