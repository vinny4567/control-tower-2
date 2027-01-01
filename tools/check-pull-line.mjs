// THE REGISTER PULL'S OWN LINE STAYS (Jarvis 12/27). "Pull hours from POS" ends with a line: how many people, which shifts
// need a look, two people who share a name, a busser split it could not bring up to date. It was written into the one
// status line that every save and redraw writes over: "Saved ✓" replaced it after about half a second and the time-sheet
// scan's redraw blanked it at one second. The last two of those were written nowhere else. Now the line stays under the
// button until the next pull of those dates or its ✕, and those two are saved with the period. Display only: no hours,
// tips or busser split change. The timesheet import ends with a line of its own, on both views, which went the same way
// ("…the busser split could NOT be worked out" was up for 0.6 s): section H.
//
//     node tools/check-pull-line.mjs
//
// RUN, not read: the real pull, save, scan, date change, load, import and both views, lifted out of index.html, on a
// model of the page in which a redraw rebuilds the status line, as it does in a browser. fixture-labor-real.json is a real
// answer from the mini's code for made-up people. This repo is public.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const REAL = JSON.parse(readFileSync(new URL('./fixture-labor-real.json', import.meta.url), 'utf8'));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + JSON.stringify(got))); };
const has = (name) => src.indexOf('function ' + name + '(') !== -1;
const cut = (i, open) => { let d = 0; for (let k = src.indexOf('{', open); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
const grab = (name) => { let i = src.indexOf('async function ' + name + '('); if (i === -1) i = src.indexOf('function ' + name + '('); if (i === -1) throw new Error('missing ' + name); return cut(i, src.indexOf(')', i)); };
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); return cut(i, i); };
const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); return cut(i, i).trimEnd() + ';\n'; };
const line = (name) => { const i = src.indexOf('const ' + name + '='); return src.slice(i, src.indexOf(';', i) + 1) + '\n'; };
const all = (names) => names.map(grab).join('');
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (h) => h.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const cells = (h) => String(h).split(/<[^>]*>/).map((x) => plain(x).trim()).filter(Boolean);

// On a page from before this change none of these are there. The run below then goes on without them and fails by
// assertion, never by a crash.
const NEW = ['tipsPullSay', 'tipsPullSaidHTML', 'tipsPullWarnHTML'];
NEW.forEach((n) => ok(n + ' is on the page', has(n)));

const START = /^let tipsState=\{.*\};$/m.exec(src)[0];   // the page's own starting state
const CONTAINER = '<div id="tips-pull-said">', AFTER = '<div data-keep-x="hours-grid"', KEY = 'ct_hours_2026_12_7';
const inside = (h) => { const i = h.indexOf(CONTAINER); let d = 0; if (i >= 0) for (const m of h.slice(i).matchAll(/<(\/?)div\b/g)) { d += m[1] ? -1 : 1; if (!d) return [i + CONTAINER.length, i + m.index]; } return null; };   // where the container's own HTML starts and ends
function world({ labor = REAL, log = [], store = {} } = {}) {
  const ctx = { store, pushed: [], timers: [], statuses: [], reads: 0, fetches: 0, moneyBefore: null };
  ctx.register = async () => ({ ok: true, status: 200, body: copy(labor) });
  ctx.log = async () => ({ ok: true, status: 200, json: async () => ({ log: copy(log) }) });
  ctx.readPdf = async () => [];
  ctx.sheets = Promise.resolve();   // the wedding sheets the scan reads: held back until ctx.sheets resolves
  new Function('ctx', 'inside', `
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    let staffS={people:{},aliases:{}},tipsGen=1,tsScanAt=0,tipsHoursSaveTimer=null,tipsPulledAt=0;
    ${START}Object.assign(tipsState,{start:new Date(2026,11,7),end:new Date(2026,11,20),view:'hours',loaded:true});
    const posS={srv:'http://mini',sec:'tips'},screen={html:''},line={textContent:'',style:{color:''}};
    const document={getElementById:(id)=>{
      if(id==='pos-body')return {set innerHTML(h){screen.html=h;const m=/<span id="tips-status"[^>]*>([^<]*)<\\/span>/.exec(h);line.textContent=m?m[1]:'';}};
      if(id==='tips-status')return line;
      const at=inside(screen.html);
      if(id==='tips-pull-said'&&at)return {set innerHTML(h){screen.html=screen.html.slice(0,at[0])+h+screen.html.slice(at[1]);}};
      return null;}};
    const setTimeout=(f,ms)=>{ctx.timers.push({f,ms});return ctx.timers.length;},clearTimeout=(n)=>{if(n)ctx.timers[n-1]=null;};
    const TIPS_LOG_URL='https://log',WED_TS_FEED='https://feed',TIPS_LOG_KEY=()=>'k',TIP_RANGE_LS='r',KV_FAIL={failed:1};
    const schedFetch=async(u)=>{ctx.fetches++;if(u.startsWith('https://feed')){await ctx.sheets;return {ok:true,json:async()=>({rows:[]})};}return ctx.log();};
    async function posSrv(){ctx.reads++;return ctx.register();}
    const kvPush=(k,v)=>{const w=JSON.parse(JSON.stringify(v));ctx.pushed.push({k,v:w});ctx.store[k]=w;};
    const kvGet=async(k)=>ctx.store[k]?{v:JSON.parse(JSON.stringify(ctx.store[k]))}:null;
    const tipsActive=()=>true,posRedrawKeepScroll=(f)=>f(),tipRangeRemember=()=>{};
    const tipsFetchIgnore=async()=>{},tipMigrateCells=()=>false,tipCleanAdds=()=>false,tipsPull=async()=>{},tipsPullWeddings=async()=>{},tipsPullWeddingHours=async()=>{};
    const staffDisplayMark=()=>'',staffFlagHTML=()=>'',tipsToggleHTML=()=>'',tipsCsvBtnHTML=()=>'',tipsExtractPdfLines=async()=>ctx.readPdf(),tipsParseMicros=()=>JSON.parse(JSON.stringify(ctx.pdf));
    const TIP_NAME_ALIASES={},TIP_ROSTER_CANON={};
    let tipsPullAsking=false;const posAsk=async()=>true;   // what a pull asks first is check-pull-asks.mjs's; here the answer is yes
    ${['TIP_SECTIONS', 'TIP_SEC_LABEL', 'TIP_SECTION_FROM_DEPT', 'TIP_DEPT_CHOICES', 'STAFF_DEPARTMENTS'].map(line).join('')}
    ${grabLast('tipMoney')}${line('TIP_HAND_SEC')}${grabConst('TS_RULES')}${grabConst('POS_LONG_SAY')}${grabConst('POS_AUTO_SAY')}
    ${all(['docTime', 'kvFailed', 'kvGetOrLegacy', 'tipParseISO', 'tipCurrentPeriod', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'tipsInit', 'tipsReload', 'tipsSetStart', 'tipsSetEnd', 'tipsSaveBlocked',
    'tipsRedraw', 'tipsKeptErrs', 'tipsStatusSpan', 'tipsSaveHoursSoon', 'tipCanon', 'tipNormKey', 'tipEnsureRange', 'tipDays', 'tipISO', 'tipDayLabel', 'staffKeyOf', 'staffResolveForTips', 'staffDisplayName',
    'tipsStaffByEmpId', 'tipsPosPersonName', 'tipPoolsTyped', 'tipPoolSaved', 'tipPoolNow', 'tipsComputeBusserSplit', 'tipsApplyPosSplit', 'tipsMergeMicros', 'tipsRestHours', 'tipsPullTakes', 'tipsPullFromPos', 'tipsBusserShifts', 'tipsRunnerSplit', 'tipRunnersShared', 'tipRunnerTyped', 'tipsRunnerSaid', 'tipsImportTimesheet', 'tipsPosBtnHTML',
    'posLongHow', 'posLongShifts', 'posLongMark', 'posFlagged', 'posAutoRule', 'posAutoShifts', 'tipsAutoOuts', 'tipsAutoOutHTML', 'tipsAutoMark',
    'tsDec', 'tsLen', 'tsFmt', 'tsCheckRow', 'tsCheckAll', 'tsChecksHTML', 'tsFetchWeddingRows', 'tsRestaurantRows', 'tipsScanTimesheets',
    'tipBusserSplit', 'tipBusserSplitPeople', 'tipRunnerDay', 'tipRunnerPeople', 'tipPoolShare', 'tipPoolSharePeople', 'tipRowTotals', 'tipId', 'tipPaychexId', 'tipIdBadgeHTML', 'tipHours', 'tipPersonKey', 'tipGroupNames', 'tipRegisterGroups', 'tipGroupTotals',
    'hoursSrc', 'isRestEmp', 'tipHandSrc', 'tipRestSide', 'tipHoursPosPay', 'tipHrsMs', 'tipHrs2', 'tipHrsShown', 'tipHoursGroupTot', 'hoursHTML',
    'tipsImportBtnHTML', 'tipsHTML', 'tipsCheckBanner', 'staffEmployed', 'staffFlagIgnored', 'tipNotAPerson', 'tipPersonHasHoursThisPeriod', 'tipBaseSection', 'tipEffSection', 'tipBusserDay', 'tipBusserPoolDay', 'tipStaffLive',
    'tipPersonHasTipsThisPeriod', 'tipSectionPeople', 'tipHasTips', 'tipsGrandTotals', 'tipCell', 'tipCellComps', 'tipNum', 'tipCompsHTML', 'tipGroupFor', 'tipGroupDayCell'].concat(NEW.filter(has)))}
    ${grab('tipsSetStatus').replace('function tipsSetStatus(s,c){', 'function tipsSetStatus(s,c){ctx.statuses.push({s:String(s),c});')}
    ctx.pull=tipsPullFromPos;ctx.st=()=>tipsState;ctx.screen=()=>screen.html;ctx.line=()=>line.textContent;ctx.redraw=tipsRedraw;ctx.reload=tipsReload;ctx.setStart=tipsSetStart;ctx.setEnd=tipsSetEnd;
    ctx.saveHours=tipsSaveHoursSoon;ctx.importPdf=(files)=>tipsImportTimesheet({files:files||[{name:'t.pdf',arrayBuffer:async()=>0}],value:'x'});ctx.click=(code)=>eval(code);
    tipsRedraw();
  `)(ctx, inside);
  ctx.settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
  ctx.fire = () => { const t = ctx.timers.splice(0).filter(Boolean); t.forEach((x) => x.f()); return t.length; };   // the half-second save
  // what is on the screen
  ctx.boxes = () => { const h = ctx.screen(), at = inside(h); return at ? h.slice(...at).split('<div data-pull-said').slice(1).map((x) => ({ what: (/^="(\w+)"/.exec(x) || [0, 'pull'])[1], html: '<div data-pull-said' + x })) : []; };
  ctx.boxHTML = (what = 'pull') => ctx.boxes().filter((b) => b.what === what).map((b) => b.html).join('');
  ctx.box = (what) => cells(ctx.boxHTML(what));                            // ["Register pull, 10:15 PM", each part of the line, "✕"]
  ctx.said = (what) => ctx.box(what).slice(1, -1);
  ctx.edge = (what) => (/border-left:4px solid ([^;]+);/.exec(ctx.boxHTML(what)) || [])[1];
  ctx.kept = () => { const m = /<div data-pull-warn[\s\S]*?<\/div><\/div>/.exec(ctx.screen()); return m ? cells(m[0]) : []; };
  ctx.hide = (what) => { const m = /<button onclick="([^"]*)" title="Hide this message"/.exec(ctx.boxHTML(what)); if (m) ctx.click(plain(m[1])); return !!m; };
  ctx.last = () => ctx.statuses[ctx.statuses.length - 1];
  ctx.savedWarn = (k = KEY) => (ctx.store[k] || {}).pullWarn;
  return ctx;
}
const parts = (s) => String(s).split('  ·  ');
const POS_NIGHT = { date: '12/15/2026', source: 'pos', savedAt: '2026-12-16T05:00:00Z', bussers: [{ emp_id: 90, name: 'Bo Busser', share: 12.5 }], pools: { busser: 12.5 } };
const busy = { ...copy(REAL), tip_name_collisions: ['Fay & Co <b>Testserver'] };
busy.people = busy.people.map((p, i) => (i ? p : { ...p, charge_tips_cents: 12345 }));

// ── A. the line stays, whole ─────────────────────────────────────────────────────────────────────────────────────────
console.log('\nA. the line, from the press to a minute later');
{
  let release; const w = world({ labor: busy });
  w.sheets = new Promise((r) => { release = r; });
  w.log = async () => ({ ok: false, status: 500, json: async () => ({}) });
  await w.pull();
  const said = w.last(), want = parts(said.s);
  ok('the pull ends with its line: people, what needs a look, tips, the shared name, the split', want.length >= 7 && /^✓ hours for 7 employees pulled/.test(want[0]) && want.some((x) => /share the name/.test(x)) && want.some((x) => /busser split not updated/.test(x)), want);
  ok('⛔ the box under the button has the same line, word for word, one part per row', want.length > 6 && same(w.said(), want), w.box());
  ok('…with when it was said', /^Register pull, \d{1,2}:\d{2}\s?[AP]M$/.test(w.box()[0] || ''), w.box()[0]);
  ok('…with the line\'s own colour on its edge (red here: a shift needs a real clock-out), the words in plain text', said.c === '#f87171' && w.edge() === '#f87171' && !/[^-]color:#(f87171|fbbf24)/.test(w.boxHTML()), [said.c, w.edge()]);
  ok('one save is waiting', w.timers.filter(Boolean).length === 1);
  w.fire();
  ok('"Saved ✓" takes the status line half a second later', w.line() === 'Saved ✓', w.line());
  ok('⛔ …and the box still has the whole line', w.said().length > 6 && same(w.said(), want), w.said());
  release(); await w.settle();
  ok('the time-sheet scan redraws and the status line is blank', w.line() === '' && w.screen().includes('to check on the time sheets'), w.line());
  ok('⛔ …and the box still has the whole line', w.said().length > 6 && same(w.said(), want), w.said());
  w.st().view = 'tips'; w.redraw(); const away = w.screen().includes('Register pull'); w.st().view = 'hours'; w.redraw();
  ok('⛔ a look at the Tips view and back: still there (and not drawn over there)', !away && w.said().length > 6 && same(w.said(), want));
  ok('it sits under the button and over the sheet', w.screen().indexOf('Pull hours from POS</button>') < w.screen().indexOf(CONTAINER) && w.screen().indexOf(CONTAINER) < w.screen().indexOf(AFTER) && w.screen().includes(CONTAINER));
  ok('⛔ a name is escaped in the box, and plain in the status line (it read "&amp;amp;" there)', w.boxHTML().includes('Fay &amp; Co &lt;b&gt;Testserver') && !w.boxHTML().includes('<b>Testserver') && said.s.includes('the name Fay & Co <b>Testserver —'));
  const quiet = world({ labor: { ...copy(REAL), shifts: REAL.shifts.filter((s) => !s.long && !s.auto), people: REAL.people.filter((p) => p.name === 'Hal Testserver'), totals: {} }, log: [POS_NIGHT] });
  await quiet.pull(); quiet.fire(); await quiet.settle();
  ok('a pull with nothing to look at stays too, in green', same(quiet.said(), ['✓ hours for 1 employee pulled from the register — rates and tips untouched', 'busser split from the register for 1 night']) && quiet.edge() === '#34d399', [quiet.said(), quiet.edge()]);
  ok('…and before any pull the box is empty', world().screen().includes(CONTAINER) && same(world().box(), []));
}

// ── B. ✕ ────────────────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\nB. the ✕');
{
  const w = world({ labor: busy }); w.log = async () => ({ ok: false, status: 500, json: async () => ({}) });
  await w.pull(); w.fire(); await w.settle();
  const before = { pushed: w.pushed.length, fetches: w.fetches, reads: w.reads, state: JSON.stringify({ ...w.st(), pullSaid: 0 }), kept: w.kept() };
  const there = w.said().length > 6, hidden = w.hide();
  ok('⛔ ✕ takes the line away', there && hidden && same(w.box(), []), w.box());
  w.redraw(); ok('…and it stays away after a redraw', hidden && same(w.box(), []));
  ok('⛔ ✕ saves nothing, reads nothing and changes nothing else: an old page can\'t write its hours over newer ones', hidden && w.pushed.length === before.pushed && w.fire() === 0 && w.fetches === before.fetches && w.reads === before.reads && JSON.stringify({ ...w.st(), pullSaid: 0 }) === before.state);
  ok('⛔ the shared name and the split warning are still on the screen', before.kept.length === 2 && same(w.kept(), before.kept), w.kept());
  ok('…and so are the clock-out banner and the time-sheet checks', w.screen().includes('needs a real clock-out time') && w.screen().includes('to check on the time sheets'));
}

// ── C. the next pull, and one that fails ─────────────────────────────────────────────────────────────────────────────
console.log('\nC. the next pull, and every way one can end');
{
  const w = world({ labor: busy, log: [POS_NIGHT] }); await w.pull(); w.fire(); await w.settle();
  const first = w.said(); let answer; const real = w.register;
  w.register = () => new Promise((r) => { answer = r; });
  const second = w.pull(); await w.settle();
  ok('⛔ the old line is gone the moment the next pull starts', first.length > 4 && same(w.box(), []) && w.line().startsWith('Reading the register'), [w.box(), w.line()]);
  answer({ ok: true, status: 200, body: { ...copy(REAL), people: REAL.people.slice(0, 2), shifts: [], totals: {} } }); await second; w.fire(); await w.settle();
  ok('⛔ …and the new one takes its place', w.said()[0] === '✓ hours for 2 employees pulled from the register — rates and tips untouched' && !w.said().some((x) => /share the name/.test(x)), w.said());
  const ways = [['the register can\'t be reached', async () => { throw new Error('Failed to fetch'); }, '⚠ could not reach the register: Failed to fetch', '#f87171'],
    ['a mini that does not serve it', async () => ({ ok: false, status: 404, body: null }), '⚠ this mini does not serve /api/reports/labor yet', '#fbbf24'],
    ['an error from the mini', async () => ({ ok: false, status: 500, body: { error: 'a <b>bad</b> day' } }), '⚠ the register answered 500 — a <b>bad</b> day', '#f87171'],
    ['no hours in these dates', async () => ({ ok: true, status: 200, body: { people: [] } }), 'The register has no hours in 2026-12-07 → 2026-12-20 — nobody punched, or these dates are before the clock went live', 'var(--text-dim)']];
  for (const [what, answerIt, says, colour] of ways) {
    const state = JSON.stringify({ ...w.st(), pullSaid: 0 }), n = w.pushed.length; w.register = answerIt; await w.pull(); w.redraw();
    ok('⛔ ' + what + ': that line stays, in its colour, and nothing on the sheet or in the store changed', same(w.said(), [says]) && w.edge() === colour && !w.boxHTML().includes('<b>bad') && w.last().s === says
      && w.fire() === 0 && w.pushed.length === n && JSON.stringify({ ...w.st(), pullSaid: 0 }) === state, w.box());
  }
  const open = copy(REAL); open.people.find((p) => p.name === 'Hal Testserver').open_shifts = 1;
  w.register = async () => ({ ok: true, status: 200, body: open }); await w.pull(); w.fire(); await w.settle();
  ok('⛔ a shift nobody punched out of: that line stays too, whole', (w.said()[0] || '').startsWith('✓ 7 from the register — ⚠ 1 unfinished shift: Hal Testserver') && w.said().length > 3 && w.statuses.some((x) => same(parts(x.s), w.said())), w.said());
  w.register = real; await w.pull();
  ok('…and the next good pull replaces it', (w.said()[0] || '').startsWith('✓ hours for 7 employees'), w.said()[0]);
}

// ── D. one fortnight's line never shows on another ───────────────────────────────────────────────────────────────────
console.log('\nD. other dates');
{
  const w = world({ labor: busy, log: [POS_NIGHT] }); await w.pull(); w.fire(); await w.settle(); const mine = w.said();
  w.setEnd('2026-12-13'); await w.settle();
  ok('⛔ other dates: the line is not on them', mine.length > 4 && w.screen().includes(CONTAINER) && same(w.box(), []), w.box());
  w.setEnd('2026-12-20'); await w.settle();
  ok('⛔ back on its own dates: there it is', mine.length > 4 && same(w.said(), mine), w.said());
  w.setStart('2026-12-21'); w.setEnd('2027-01-03'); await w.settle();
  ok('…and not on the next pay period', w.screen().includes(CONTAINER) && same(w.box(), []));
  // the dates change while the register is being read
  let answer; w.register = () => new Promise((r) => { answer = r; });
  const slow = w.pull(); await w.settle(); w.setStart('2026-12-07'); w.setEnd('2026-12-20'); await w.settle();
  const n = w.pushed.length, sheet = JSON.stringify({ ...w.st(), pullSaid: 0 });
  answer({ ok: true, status: 200, body: { ...copy(REAL), tip_name_collisions: ['Somebody Else'] } }); await slow; w.redraw();
  ok('⛔ dates changed while it was reading: nothing filled in or saved, its warnings included, and the line already on these dates is left alone', w.fire() === 0 && w.pushed.length === n && w.kept().length === 1 && JSON.stringify({ ...w.st(), pullSaid: 0 }) === sheet && mine.length > 4 && same(w.said(), mine), w.said());
  ok('…the status line still says it at once', w.last().s.startsWith('⚠ nothing filled in — the dates changed'));
  w.setStart('2026-12-21'); w.setEnd('2027-01-03'); await w.settle();
  ok('⛔ …and the dates it was pressed for say so', same(w.said(), ['⚠ nothing filled in — the dates changed while the register was being read. Press it again.']), w.said());
}

// ── E. the two warnings only that line carried ───────────────────────────────────────────────────────────────────────
console.log('\nE. the shared name, and the busser split that was not updated');
const CLASH = '⚠ two people share the name Fay & Co <b>Testserver — their on-check tips could not be split, verify by hand';
const SPLIT = '⚠ busser split not updated at the last register pull (the tip-out log answered 500): the bussers’ shares here are from before it. Press Pull hours from POS again.';
{
  const w = world({ labor: busy }), down = async () => ({ ok: false, status: 500, json: async () => ({}) }), up = w.log; w.log = down;
  w.st().busserSplit = { 'Bo Busser': 30 }; w.st().busserSplitByDay = { '12/9': { 'Bo Busser': 30 } };
  await w.pull(); w.fire(); await w.settle();
  ok('⛔ both are in their own box, the shared name in the line\'s own words', same(w.kept(), [CLASH, SPLIT]) && w.said().includes(CLASH), w.kept());
  ok('…over the pull button, with the clock-out banner', w.screen().indexOf('data-pull-warn') > w.screen().indexOf('needs a real clock-out time') && w.screen().indexOf('data-pull-warn') < w.screen().indexOf('Pull hours from POS</button>'));
  ok('⛔ names and the reason are escaped', w.screen().includes('Fay &amp; Co &lt;b&gt;Testserver — their') && !w.screen().includes('<b>Testserver'));
  const saved = w.savedWarn();
  ok('⛔ they are saved with the period, by the pull\'s own save', w.pushed.length === 1 && w.pushed[0].k === KEY && same(saved, { names: ['Fay & Co <b>Testserver'], split: 'the tip-out log answered 500' }), saved);
  // a later visit: another page opens the same period from the store
  const later = world({ store: copy(w.store) }); later.reload(); await later.settle();
  ok('⛔ on a later visit they are still there, and the line itself is not (that page pulled nothing)', same(later.kept(), [CLASH, SPLIT]) && same(later.box(), []), [later.kept(), later.box()]);
  later.saveHours(); later.fire();
  ok('⛔ …and an hour typed there saves them back, not away', !!saved && same(later.savedWarn(), saved), later.savedWarn());
  // other dates
  later.setStart('2026-12-21'); const during = later.st().pullWarn; later.setEnd('2027-01-03'); await later.settle(); later.saveHours(); later.fire();
  ok('⛔ they never travel to another pay period, on the screen or in its save', same(later.kept(), []) && same(during, {}) && same(later.savedWarn('ct_hours_2026_12_21'), {}), [later.kept(), during]);
  // a failed pull says nothing about them
  w.register = async () => ({ ok: false, status: 500, body: null }); await w.pull(); w.redraw();
  ok('⛔ a pull that fails leaves them: nothing was read', same(w.kept(), [CLASH, SPLIT]), w.kept());
  // the next good pull answers them, one at a time
  w.register = async () => ({ ok: true, status: 200, body: copy(busy) }); w.log = up; await w.pull(); w.fire(); await w.settle();
  ok('⛔ a pull that reads the log clears the split warning and keeps the shared name', same(w.kept(), [CLASH]) && same(w.savedWarn(), { names: ['Fay & Co <b>Testserver'], split: '' }), [w.kept(), w.savedWarn()]);
  w.register = async () => ({ ok: true, status: 200, body: copy(REAL) }); await w.pull(); w.fire(); await w.settle();
  ok('⛔ a pull with no shared name clears that one: no box, and none on a later visit', same(w.kept(), []) && !w.screen().includes('data-pull-warn') && same(w.savedWarn(), { names: [], split: '' }), w.savedWarn());
  const many = world({ labor: { ...copy(REAL), tip_name_collisions: ['A One', 'B Two', 'C Three', 'D Four'] }, log: [POS_NIGHT] }); await many.pull();
  many.fire(); await many.settle();
  ok('four shared names: the line names three and "…", the box that stays names all four', many.said().some((x) => x.startsWith('⚠ two people share the name A One, B Two, C Three … —')) && (many.kept()[0] || '').startsWith('⚠ two people share the name A One, B Two, C Three, D Four —'), many.kept());
  const threw = world(); threw.log = async () => { throw new Error('Failed to fetch'); }; await threw.pull(); threw.fire(); await threw.settle();
  ok('a log that can\'t be reached at all is kept the same way', (threw.kept()[0] || '').includes('at the last register pull (Failed to fetch): '), threw.kept());
  const drawn = (v) => { const o = world(); o.st().pullWarn = v; try { o.redraw(); return o.screen().includes(AFTER) ? o.kept() : 'no sheet'; } catch (e) { return String(e); } };
  ok('a record from before this change, or an empty one: no box, and the sheet is drawn', [undefined, null, {}, { names: null }, { names: '' }, { names: [], split: '' }].every((v) => same(drawn(v), [])), [undefined, null, {}, { names: null }].map(drawn));
  ok('⛔ an odd one can never stop the Hours screen', NEW.every(has) && Array.isArray(drawn({ names: 'One Name' })) && Array.isArray(drawn({ names: { a: 1 }, split: 5 })), [drawn({ names: 'One Name' }), drawn({ names: { a: 1 }, split: 5 })]);
}

// ── F. the timesheet import ──────────────────────────────────────────────────────────────────────────────────────────
console.log('\nF. a timesheet import after it');
{
  const w = world({ labor: busy }), up = async () => ({ ok: true, status: 200, json: async () => ({ log: [{ date: '12/16/2026', savedAt: '2026-12-17T05:00:00Z', pools: { busser: 40 } }] }) });
  w.log = async () => ({ ok: false, status: 500, json: async () => ({}) }); await w.pull(); w.fire(); await w.settle();
  w.pdf = { people: { 7: { name: 'Bo Busser', jobs: { Busser: { reg: 10, ot: 0, rate: 9 } } } }, shifts: [{ md: '12/16', name: 'Bo Busser', after330: 5 }], punches: [] };
  await w.importPdf(); w.fire(); await w.settle();
  ok('⛔ one that can\'t read the log either leaves the split warning', same(w.kept(), [CLASH, SPLIT]), w.kept());
  w.log = up; await w.importPdf(); w.fire(); await w.settle();
  ok('⛔ one that works the split out clears it, not the shared name', same(w.st().busserSplit, { 'Bo Busser': 40 }) && same(w.kept(), [CLASH]) && same(w.savedWarn(), { names: ['Fay & Co <b>Testserver'], split: '' }), [w.st().busserSplit, w.kept(), w.savedWarn()]);
}

// ── G. nothing but words ─────────────────────────────────────────────────────────────────────────────────────────────
console.log('\nG. no hours, tips or split change');
{
  const run = async (labor, down) => { const w = world({ labor, log: [POS_NIGHT] }); w.st().busserSplit = { 'Bo Busser': 30 }; w.st().busserSplitByDay = { '12/9': { 'Bo Busser': 30 } }; w.st().hours = { 'Hal Testserver': { Server: { h: 1, r: 9.5, src: 'rest' } } };
    if (down) w.log = async () => ({ ok: false, status: 500, json: async () => ({}) }); await w.pull(); w.fire(); await w.settle(); w.hide(); return w.store[KEY]; };
  const a = await run(REAL), b = await run(busy), c = await run(busy, true);
  const counted = Object.fromEntries(REAL.people.map((p) => [p.name, p.jobs.reduce((s, j) => s + j.regular_ms, 0)]));
  ok('⛔ the hours saved are the mini\'s counted time, with or without the warnings', Object.keys(counted).length === 7 && Object.keys(counted).every((n) => Object.values(a.hours[n]).reduce((s, j) => s + Math.round(j.h * 3600000), 0) === counted[n]) && same(a.hours, b.hours) && same(a.hours, c.hours));
  ok('⛔ the split is the mini\'s for its night and as it was for the others; a log that can\'t be read changes none of it', same(a.busserSplit, { 'Bo Busser': 42.5 }) && same(a.busserSplitByDay, { '12/9': { 'Bo Busser': 30 }, '12/15': { 'Bo Busser': 12.5 } }) && same(b.busserSplit, a.busserSplit) && same(c.busserSplit, { 'Bo Busser': 30 }) && same(c.busserSplitByDay, { '12/9': { 'Bo Busser': 30 } }), [a.busserSplit, c.busserSplit]);
  // plus, since 1/1, the runner pools an import split: a register pull carries them along (check-tips-pools.mjs)
  ok('⛔ the saved record is the one it always was, plus pullWarn and runnerSplitByDay', same(a.runnerSplitByDay, {}) && same(Object.keys(a).sort(), ['busserSplit', 'busserSplitByDay', 'empIds', 'hours', 'hoursOut', 'pullWarn', 'punches', 'runnerSplitByDay']) && same({ ...b, pullWarn: 0 }, { ...a, pullWarn: 0 }), Object.keys(a));
}

// ── H. the timesheet import's own line ───────────────────────────────────────────────────────────────────────────────
console.log('\nH. the timesheet import\'s line');
const PDF = { people: { 7: { name: 'Bo Busser', jobs: { Busser: { reg: 10, ot: 0, rate: 9 } } } }, shifts: [{ md: '12/16', name: 'Bo Busser', after330: 5 }], punches: [] };
const LOG16 = [{ date: '12/16/2026', savedAt: '2026-12-17T05:00:00Z', pools: { busser: 40 } }];
const down = (error) => async () => ({ ok: false, status: 500, json: async () => (error ? { error } : {}) });
const NOT = '✓ imported 1 employees — but the busser split could NOT be worked out: the tip-out log answered 500 (check the Schedule key)';
{
  const w = world(); w.pdf = PDF; w.log = down(); w.st().view = 'tips'; w.redraw();
  ok('before any import: no box on either view', same(w.boxes(), []) && w.screen().includes('data-keep-x="tips-grid"'));
  await w.importPdf();
  ok('the import says the busser split could not be worked out, and why', w.last().s === NOT, w.last());
  w.fire();
  ok('"Saved ✓" takes the status line half a second later', w.line() === 'Saved ✓', w.line());
  ok('⛔ …and the box on the Tips view still says it, word for word', same(w.said('import'), [NOT]), w.boxes());
  ok('…with what it was and when, in the line\'s own colour (red)', /^Timesheet import, \d{1,2}:\d{2}\s?[AP]M$/.test(w.box('import')[0] || '') && w.edge('import') === '#f87171', [w.box('import')[0], w.edge('import')]);
  const at = inside(w.screen()) || [0, 0];
  ok('it sits under the import button and over the sheet', at[0] > w.screen().indexOf('Import timesheet<input') && at[1] < w.screen().indexOf('data-keep-x="tips-grid"') && w.screen().includes('Import timesheet<input'));
  w.redraw(); ok('⛔ a redraw leaves it', w.line() === '' && same(w.said('import'), [NOT]));
  w.st().view = 'hours'; w.redraw();
  ok('⛔ the Hours view has the same button, and the same box', w.screen().includes('Import timesheet<input') && same(w.said('import'), [NOT]) && w.boxes().length === 1, w.boxes());
}
{
  // every way an import can end, on the view it is pressed on
  const ways = [
    ['a good one', { log: LOG16 }, '✓ imported 1 employees + busser split $40.00 across 1 — saved', '#34d399', true],
    ['the log answers with a reason', { answers: down('a <b>bad</b> key') }, '✓ imported 1 employees — but the busser split could NOT be worked out: a <b>bad</b> key (check the Schedule key)', '#f87171', true],
    ['the log can\'t be reached', { answers: async () => { throw new Error('Failed to fetch'); } }, '✓ imported 1 employees — but the busser split could NOT be worked out: Failed to fetch (check the Schedule key)', '#f87171', true],
    ['no busser lines in the PDF', { pdf: { ...PDF, shifts: [] } }, '✓ imported 1 employees — but no busser clock-in lines were found in this PDF, so there is no split', '#fbbf24', true],
    ['no pool on those nights', {}, '✓ imported 1 employees — busser shifts found, but the tip-out log has no busser pool on those nights, so there is nothing to split', '#fbbf24', true],
    ['not a timesheet', { pdf: { people: {}, shifts: [], punches: [] } }, '⚠ no employees found — is this the MICROS time-card PDF?', '#f87171', false],
    ['a PDF that can\'t be read', { read: async () => { throw new Error('Invalid <i>PDF</i>'); } }, '⚠ import failed: Invalid <i>PDF</i>', '#f87171', false],
  ];
  for (const [what, o, says, colour, saves] of ways) for (const view of ['tips', 'hours']) {
    const w = world({ log: o.log || [] }); w.pdf = o.pdf || PDF; if (o.answers) w.log = o.answers; if (o.read) w.readPdf = o.read;
    w.st().view = view; w.redraw(); await w.importPdf(); w.redraw(); const n = w.fire(); w.redraw();
    ok('⛔ ' + what + ' (' + view + '): the line stays, in its colour, escaped', w.last().s === (saves ? 'Saved ✓' : says) && same(w.said('import'), [says]) && w.edge('import') === colour && !/<[bi]>/.test(w.boxHTML('import')) && n === (saves ? 1 : 0) && w.pushed.length === n, [w.box('import'), w.edge('import'), n]);
  }
}
{
  // the import's line and the pull's: each its own
  const w = world({ labor: busy, log: LOG16 }), tick = () => new Promise((r) => setTimeout(r, 4)); w.pdf = PDF;
  await w.pull(); w.fire(); await w.settle(); const pulled = w.said(); await tick();
  await w.importPdf(); w.fire(); await w.settle(); const GOOD = ['✓ imported 1 employees + busser split $40.00 across 1 — saved'];
  ok('⛔ an import after a pull: both lines, the newest first', pulled.length > 4 && same(w.said(), pulled) && same(w.said('import'), GOOD) && same(w.boxes().map((b) => b.what), ['import', 'pull']), w.boxes().map((b) => b.what));
  let answer; const real = w.register; w.register = () => new Promise((r) => { answer = r; });
  await tick(); const again = w.pull(); await w.settle();
  ok('⛔ the next pull clears its own line, not the import\'s', same(w.said(), []) && same(w.said('import'), GOOD), w.boxes().map((b) => b.what));
  answer(await real()); await again; w.fire(); await w.settle();
  ok('…and its new line goes first', same(w.boxes().map((b) => b.what), ['pull', 'import']) && w.said().length > 4 && same(w.said('import'), GOOD), w.boxes().map((b) => b.what));
  w.st().view = 'tips'; w.redraw();
  ok('⛔ the Tips view shows the import\'s and not the pull\'s: its button is not there', same(w.boxes().map((b) => b.what), ['import']) && !w.screen().includes('Pull hours from POS</button>'), w.boxes().map((b) => b.what));
  let read; w.readPdf = () => new Promise((r) => { read = r; });
  const had = same(w.said('import'), GOOD), next = w.importPdf(); await w.settle();
  ok('⛔ the old line is gone the moment the next import starts', had && same(w.boxes(), []) && w.line() === 'Parsing the timesheet…', [w.box('import'), w.line()]);
  read([]); await next; w.fire(); w.st().view = 'hours'; w.redraw();
  ok('…and the pull\'s is still on Hours', w.said().length > 4 && same(w.said('import'), GOOD));
  await w.importPdf([]); ok('choosing no file changes nothing', same(w.said('import'), GOOD) && w.said().length > 4 && w.fire() === 0);
  const state = () => JSON.stringify({ ...w.st(), pullSaid: 0 }), before = { state: state(), pushed: w.pushed.length, fetches: w.fetches, reads: w.reads, kept: w.kept(), pull: w.said() };
  const hid = w.hide('import'); w.redraw();
  ok('⛔ ✕ on the import\'s hides that one only, for good', hid && same(w.box('import'), []) && same(w.said(), before.pull) && before.pull.length > 4, w.boxes().map((b) => b.what));
  ok('⛔ …and saves nothing, reads nothing and changes nothing else', hid && w.fire() === 0 && w.pushed.length === before.pushed && w.fetches === before.fetches && w.reads === before.reads && state() === before.state && same(w.kept(), before.kept));
  w.readPdf = async () => []; await w.importPdf(); w.fire(); const both = w.boxes().length; w.hide(); w.redraw();
  ok('⛔ ✕ on the pull\'s hides that one only', both === 2 && same(w.box(), []) && same(w.said('import'), GOOD), w.boxes().map((b) => b.what));
}
{
  // its dates
  const w = world({ log: LOG16 }); w.pdf = PDF; w.st().view = 'tips'; w.redraw(); await w.importPdf(); w.fire(); const mine = w.said('import');
  w.setStart('2026-12-21'); w.setEnd('2027-01-03'); await w.settle();
  ok('⛔ another pay period does not show it', mine.length === 1 && w.screen().includes(CONTAINER) && same(w.boxes(), []));
  let read; w.readPdf = () => new Promise((r) => { read = r; });
  const slow = w.importPdf(); await w.settle(); w.setStart('2026-12-07'); w.setEnd('2026-12-20'); await w.settle();
  ok('⛔ …and back on its own dates it is there', mine.length === 1 && same(w.said('import'), mine), w.box('import'));
  const n = w.pushed.length; read([]); await slow; w.redraw();
  ok('⛔ dates changed while the PDF was being read: nothing saved, and the line on these dates is left alone', w.fire() === 0 && w.pushed.length === n && mine.length === 1 && same(w.said('import'), mine) && w.last().s.startsWith('⚠ nothing filled in — the dates changed'), w.box('import'));
  w.setStart('2026-12-21'); w.setEnd('2027-01-03'); await w.settle();
  ok('⛔ …the dates it was chosen for say so', same(w.said('import'), ['⚠ nothing filled in — the dates changed while the timesheet was being read. Import it again.']) && w.edge('import') === '#fbbf24', w.box('import'));
}

console.log('\n' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
