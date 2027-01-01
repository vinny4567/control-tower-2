// ⚠ CHECK BEFORE PAYROLL on the Tips tab (Jarvis's tip-out sweep H1, 12/24). DISPLAY ONLY.
//
//     node tools/check-tips-check-nights.mjs
//
// The tip-out page's midnight catch-up used to file the LIVE screen under the day that had just ended, so after a
// closed day (every Monday, Christmas) the last night worked was filed AGAIN under the closed day, and this tab pays any
// date in the period. That is fixed in the tip-out page (tipout 81ba2a4), but an old page or an old entry can still
// hold a copy. This tab flags, on the nights it pays (tipsPull's own one-entry-per-date choice):
//   · a night whose people and amounts are identical to another night's (any date: a Monday copy of the Sunday before
//     it sits in the next pay period);
//   · a Monday nobody saved by hand (auto-saved, or only a backup draft);
//   · a night saved more than once (12/24), saying whether the copies match and which one is paid (section 8).
// It changes nothing: every night is still pulled exactly as saved, and nothing about it is saved with the sheet.
//
// RUN, not read: lifts the real tipsCheckNights(), tipsPull() and tipsHTML(). Made-up names only (public repo).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// G2 (Jarvis, 12/24): the page WITHOUT G2 is this page with its four lines marked "// G2 (display only)" taken out. G2
// is display only, so at the end every tipsPull run below goes again on that page and must leave the same cells, saves
// and status lines (tools/check-tips-saved-night.mjs pins G2 itself).
const G2 = '// G2 (display only)';
const OFF = src.includes(G2) ? src.split('\n').filter((l) => !l.includes(G2)).join('\n') : null;
const TRACE = [];

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (!c && got !== undefined ? '  → ' + JSON.stringify(got) : '')); };
const grabConst = (name) => {
  const i = src.indexOf('const ' + name + '=');
  if (i === -1) throw new Error('missing const ' + name);
  return src.slice(i, src.indexOf(';', i) + 1);
};
const grab = (name, from = src) => {
  let i = from.indexOf('async function ' + name + '(');
  if (i === -1) i = from.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = from.indexOf('{', i);
  for (let k = j; k < from.length; k++) {
    if (from[k] === '{') depth++;
    else if (from[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return from.slice(i, j + 1);
};
const HAS = src.includes('function tipsCheckNights(');
ok('⭐ the Tips tab has a check-before-payroll helper (tipsCheckNights)', HAS);

// The fortnight on screen: Monday 12/21/26 → Sunday 1/3/27 (12/25 a Friday, 12/21 and 12/28 Mondays, 12/20 a Sunday
// in the period before).
const DAYS = []; for (let d = new Date(2026, 11, 21); d <= new Date(2027, 0, 3); d.setDate(d.getDate() + 1)) DAYS.push((d.getMonth() + 1) + '/' + d.getDate());
const IN = Object.fromEntries(DAYS.map((lb) => [lb, true]));
const check = HAS ? new Function(grab('tipsCheckNights') + '; return tipsCheckNights;')() : () => ({ byDay: {}, lines: [] });

const night = (date, a, b, extra = {}) => ({
  date, savedAt: extra.savedAt || '2026-12-01T00:00:00Z', draft: false,
  servers: [{ name: 'Server Alpha', tips: a, remaining: a - 40 }, { name: 'Server Echo', tips: b, remaining: b - 30 }],
  bartenders: [{ name: 'Bar Bravo', hours: 6, tipReceived: 45, total: 45 }],
  bussers: [], runners: [{ name: 'Runner Delta', tipReceived: 25 }],
  pools: { runner: 25, bar: 45, busser: 0 }, party: [], partyTotal: 0, direct: [], balance: null, ...extra,
});
// the closed day's copy, as the old catch-up filed it: the live screen under another date, no balance sheet
const copyOf = (e, date, savedAt, extra = {}) => ({ ...JSON.parse(JSON.stringify(e)), date, savedAt, id: 'La' + savedAt, autoSaved: true, balance: null, ...extra });

console.log('1. Christmas: 12/24 saved by hand, the old catch-up files it again as 12/25');
{
  const eve = night('12/24/2026', 910, 700, { savedAt: '2026-12-25T06:20:00Z', balance: { cash: 812, tips: 100 } });
  const r = check([eve, copyOf(eve, '12/25/2026', '2026-12-26T21:00:00Z')], IN);
  ok('⛔ 12/25 is flagged: same people and amounts as 12/24', (r.byDay['12/25'] || []).includes('same people and amounts as 12/24'), r.byDay);
  ok('…and 12/24 is flagged as its pair, so both sides of the double payment are looked at', (r.byDay['12/24'] || []).includes('same people and amounts as 12/25'), r.byDay);
  const noBal = check([eve, copyOf(eve, '12/25/2026', '2026-12-26T21:00:00Z', { balance: { cash: 1, tips: 2 } })], IN);
  ok('…whatever balance sheet either one carries: the balance sheet is not part of the comparison', eve.balance && (noBal.byDay['12/25'] || []).includes('same people and amounts as 12/24'), noBal.byDay);
  ok('the lines read in date order: "12/24 — …", then "12/25 — …"', r.lines.length === 2 && r.lines[0].startsWith('12/24 — ') && r.lines[1].startsWith('12/25 — '), r.lines);
}

console.log('\n2. A closed Monday copying the Sunday before it, which sits in the previous pay period');
{
  const sun = night('12/20/2026', 612.4, 488.15, { savedAt: '2026-12-21T03:30:00Z' });
  const r = check([sun, copyOf(sun, '12/21/2026', '2026-12-22T21:00:00Z')], IN);
  ok('⛔ Monday 12/21 is flagged as the same people and amounts as 12/20 (another period)', (r.byDay['12/21'] || []).includes('same people and amounts as 12/20'), r.byDay);
  ok('⛔ …and as a Monday saved automatically, not by hand', (r.byDay['12/21'] || []).includes('a Monday saved automatically, not by hand'), r.byDay);
  ok('12/20 is not in this period, so it gets no line here', !r.byDay['12/20'], r.byDay);
}

console.log('\n3. Mondays');
{
  const banquet = { date: '12/28/2026', savedAt: '2026-12-29T04:00:00Z', draft: false, servers: [{ name: 'Server Golf', tips: 350, remaining: 350 }], bartenders: [{ name: 'Bar Bravo', hours: 4, tipReceived: 30 }], bussers: [], runners: [], pools: { runner: 0, bar: 30, busser: 0 }, party: [], partyTotal: 0, direct: [] };
  ok('⭐ a Monday banquet saved by hand is NOT flagged', !check([banquet], IN).byDay['12/28']);
  ok('⛔ a Monday with only a backup draft is flagged, and the flag says nothing is pulled from it (sweep G, 12/27)', (check([{ ...banquet, draft: true }], IN).byDay['12/28'] || []).includes('a Monday with only a backup draft, never saved: nothing is pulled from it'));
  ok('⛔ a Monday saved automatically is flagged', (check([{ ...banquet, autoSaved: true }], IN).byDay['12/28'] || []).includes('a Monday saved automatically, not by hand'));
  // the hand-saved banquet at 10 PM, then the old catch-up's copy of Sunday at 12:05 AM: tipsPull pays the NEWER final
  const sun = night('12/27/2026', 500, 400, { savedAt: '2026-12-28T03:00:00Z' });
  const r = check([sun, banquet, copyOf(sun, '12/28/2026', '2026-12-29T06:05:00Z')], IN);
  // 12/24: the Monday holds two saved copies, so it also carries the saved-more-than-once flag (section 8)
  const twice = /^saved 2 times in the log, and the copies differ: the newest \(saved \d+\/\d+ \d+:\d\d [AP]M\) is the one paid$/;
  const f28 = r.byDay['12/28'] || [];
  ok('⛔ the same choice as tipsPull: a newer auto-saved copy beats the hand-saved banquet on that Monday, and is flagged (a copy, auto-saved, and saved twice)', f28.length === 3 && f28.includes('same people and amounts as 12/27') && f28.includes('a Monday saved automatically, not by hand') && twice.test(f28[2]), r.byDay);
  const r2 = check([sun, copyOf(sun, '12/28/2026', '2026-12-29T03:05:00Z'), banquet], IN);
  const g28 = r2.byDay['12/28'] || [];
  ok('…and when the hand-saved banquet is the newer final, it is what gets paid: not flagged as a copy or as auto-saved, only as saved twice', g28.length === 1 && twice.test(g28[0]), r2.byDay);
  ok('a weekday auto-saved by the failsafe (a forgotten Save) is not flagged for that alone', !check([night('12/26/2026', 300, 200, { autoSaved: true })], IN).byDay['12/26']);
}

console.log('\n3b. Christmas Day is a closed day too (Jarvis, 12/24)');
{
  const eve = night('12/24/2026', 910, 700, { savedAt: '2026-12-25T06:20:00Z' });
  // the old catch-up filed the stale screen, but a figure was fixed after Save to Log, so it is no longer a twin
  const fixed = copyOf(eve, '12/25/2026', '2026-12-26T21:00:00Z');
  fixed.servers[0].tips = 920; fixed.servers[0].remaining = 880;
  const r = check([eve, fixed], IN);
  ok('⛔ an auto-saved 12/25 that differs from 12/24 by one amount is still flagged: Christmas Day saved automatically', (r.byDay['12/25'] || []).includes('Christmas Day saved automatically, not by hand'), r.byDay);
  ok('…and the twin rule rightly does not call it a copy', !(r.byDay['12/25'] || []).some((w) => /same people/.test(w)) && !r.byDay['12/24'], r.byDay);
  const hand = { date: '12/25/2026', savedAt: '2026-12-26T02:00:00Z', draft: false, servers: [{ name: 'Server Golf', tips: 300, remaining: 300 }], bartenders: [], bussers: [], runners: [], pools: {}, party: [], partyTotal: 0, direct: [] };
  ok('⭐ a 12/25 saved by hand (a Christmas event) is not flagged', !check([eve, hand], IN).byDay['12/25']);
  ok('⛔ a 12/25 with only a backup draft is flagged', (check([eve, { ...hand, draft: true }], IN).byDay['12/25'] || []).includes('Christmas Day with only a backup draft, never saved: nothing is pulled from it'));
  ok('the days around it are not closed days: an auto-saved 12/24 is not flagged for that alone', !check([night('12/24/2026', 1, 2, { autoSaved: true })], IN).byDay['12/24']);
}

console.log('\n4. What is NOT the same night');
{
  const a = night('12/22/2026', 400, 300), b = night('12/23/2026', 400, 301);
  ok('the same people with one amount different are not flagged', !Object.keys(check([a, b], IN).byDay).length, check([a, b], IN).byDay);
  const z = (date) => ({ date, savedAt: '2026-12-01T00:00:00Z', draft: false, servers: [{ name: 'Server Alpha', tips: 0, remaining: 0 }], bartenders: [], bussers: [], runners: [], pools: {}, party: [], partyTotal: 0, direct: [] });
  ok('two nights with nobody paid anything (names only) are not flagged as copies', !Object.keys(check([z('12/22/2026'), z('12/23/2026')], IN).byDay).length);
  const p = { ...JSON.parse(JSON.stringify(a)), date: '12/23/2026', practice: true };
  ok('a practice night identical to a real one is skipped outright (never paid, never a twin)', !Object.keys(check([a, p], IN).byDay).length);
  const later = night('12/26/2026', 800, 600, { savedAt: '2026-12-27T06:00:00Z' });
  const staleDraft = { ...copyOf(a, '12/26/2026', '2026-12-26T20:00:00Z'), draft: true, autoSaved: undefined };
  ok('a superseded draft that copies another night is not paid, so neither night is flagged', !Object.keys(check([a, later, staleDraft], IN).byDay).length, check([a, later, staleDraft], IN).byDay);
  const shuffled = { ...copyOf(a, '12/27/2026', '2026-12-28T06:00:00Z'), servers: [...a.servers].reverse() };
  ok('…but a copy that only lists the people in another order IS the same night', (check([a, shuffled], IN).byDay['12/27'] || []).includes('same people and amounts as 12/22'));
}

console.log('\n5. Across the new year');
{
  const sat = night('1/2/2027', 700, 650, { savedAt: '2027-01-03T06:00:00Z' });
  const mon = { date: '12/28/2026', savedAt: '2026-12-29T06:00:00Z', draft: true, servers: [{ name: 'Server Golf', tips: 90, remaining: 90 }], bartenders: [], bussers: [], runners: [], pools: {}, party: [], partyTotal: 0, direct: [] };
  const r = check([sat, copyOf(sat, '1/3/2027', '2027-01-04T06:00:00Z'), mon], IN);
  ok('lines are in date order across the year, not string order (12/28 before 1/2 before 1/3)', r.lines.map((l) => l.split(' — ')[0]).join(',') === '12/28,1/2,1/3', r.lines);
}

console.log('\n8. A night saved more than once (Jarvis, 12/24): the tip-out catch-up\'s repeat filing while its reads failed');
{
  // savedAt built from LOCAL times, so the flag's time reads the same in any time zone
  const L = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).toISOString();
  const screen = night('12/26/2026', 455, 300, { savedAt: L(2026, 12, 27, 4, 0), id: 'La1', autoSaved: true });
  const backup = (sAt, id) => night('12/26/2026', 400, 300, { savedAt: sAt, id, autoSaved: true });
  const four = [screen, backup(L(2026, 12, 27, 4, 0, 30), 'La2'), backup(L(2026, 12, 27, 4, 1, 30), 'La3'), backup(L(2026, 12, 27, 4, 2, 30), 'La4')];
  const r = check(four, IN);
  ok('⛔ four saved copies, the later three older numbers: "saved 4 times in the log, and the copies differ: the newest (saved 12/27 4:02 AM) is the one paid"', JSON.stringify(r.byDay['12/26']) === JSON.stringify(['saved 4 times in the log, and the copies differ: the newest (saved 12/27 4:02 AM) is the one paid']), r.byDay);
  ok('…and the line reads "12/26 — saved 4 times…"', r.lines.length === 1 && r.lines[0].startsWith('12/26 — saved 4 times in the log'), r.lines);
  const same = check([night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 4, 0), id: 'Lb1' }), night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 4, 1), id: 'Lb2' })], IN);
  ok('⛔ two identical saved copies: "saved 2 times in the log (identical copies)"', JSON.stringify(same.byDay['12/26']) === JSON.stringify(['saved 2 times in the log (identical copies)']), same.byDay);
  const oneAndDrafts = check([night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 1, 0) }), night('12/26/2026', 410, 300, { savedAt: L(2026, 12, 26, 23, 0), draft: true }), night('12/26/2026', 420, 300, { savedAt: L(2026, 12, 27, 2, 0), draft: true })], IN);
  ok('one saved copy and two backup drafts: not flagged (drafts are not saved copies)', !oneAndDrafts.byDay['12/26'], oneAndDrafts.byDay);
  const practice = check([night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 1, 0) }), night('12/26/2026', 0, 0, { savedAt: L(2026, 12, 27, 2, 0), practice: true })], IN);
  ok('one saved copy and a practice night on the same date: not flagged (a practice night is never paid)', !practice.byDay['12/26'], practice.byDay);
  const lastYear = check([night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 1, 0) }), night('12/26/2025', 380, 290, { savedAt: L(2025, 12, 27, 1, 0) })], IN);
  ok('the same night a year earlier is another night: not counted as a copy', !lastYear.byDay['12/26'], lastYear.byDay);
  const zero = (sAt, id) => ({ date: '12/26/2026', savedAt: sAt, id, draft: false, servers: [{ name: 'Server Alpha', tips: 0, remaining: 0 }], bartenders: [], bussers: [], runners: [], pools: {}, party: [], partyTotal: 0, direct: [] });
  ok('two saved copies that pay nobody: not flagged (nothing to pay twice or wrong)', !check([zero(L(2026, 12, 27, 1, 0), 'Lz1'), zero(L(2026, 12, 27, 2, 0), 'Lz2')], IN).byDay['12/26']);
  const late = check([night('12/26/2026', 455, 300, { savedAt: L(2026, 12, 26, 23, 50), id: 'Lc1' }), night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 0, 5), id: 'Lc2' })], IN);
  ok('a copy saved just after midnight reads "12:05 AM", on its own date (12/27)', ((late.byDay['12/26'] || [])[0] || '').endsWith('the newest (saved 12/27 12:05 AM) is the one paid'), late.byDay);
  const noTime = check([night('12/26/2026', 455, 300, { savedAt: '', id: 'Ln1' }), night('12/26/2026', 400, 300, { savedAt: '', id: 'Ln2' })], IN);
  ok('copies with no saved time still flag, and say so', ((noTime.byDay['12/26'] || [])[0] || '').endsWith('the newest (saved at an unknown time) is the one paid'), noTime.byDay);
}

// ── tipsPull: still pulls everything as saved, says so in its status, saves nothing new ─────────────────────────────
async function pull(log, preCells = {}, code = src) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey', code)}
      ${grab('tipCanon', code)}
      let tipsState={loaded:false,start:new Date(2026,11,21),end:new Date(2027,0,3),cells:${JSON.stringify(preCells)},adds:{},gen:1};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[];
      const tipBaseSection=()=>null;
      let active=true,redraws=0; const tipsActive=()=>active; const tipsRedraw=()=>{redraws++;};
      const document={getElementById(){return null;}};
      let saved=[]; const tipsSaveBlocked=()=>false; const tipPeriodKey=()=>'k'; const kvPush=(k,v)=>{saved.push(v);};
      const setTimeout=(f)=>{f();return 1;}; const clearTimeout=()=>{};
      let tipsSaveTimer=null;
      let statusCalls=[]; const tipsSetStatus=(s,c)=>{statusCalls.push({s,c});};
      ${grab('tipsSaveSoon', code)}
      ${grab('tipEnsureRange', code)}
      ${grab('tipDays', code)}
      ${grab('tipDayLabel', code)}
      ${grab('tipCell', code)}
      ${grab('tipSetComp', code)}
      const TIPS_LOG_URL='x'; const fetch=async ()=>({ok:true,status:200,json:async()=>(${JSON.stringify({ log })})}); const schedFetch=(...a)=>fetch(...a);
      ${HAS ? grab('tipsCheckNights', code) : ''}
      ${grab('tipsPullLiveNight', code)}${grab('tipISO', code)}${grab('tipPoolsTyped', code)}
      ${grab('tipsPull', code)}
      await tipsPull(false);
      const first=redraws;
      await tipsPull(true);   // the same log again: nothing new, flags unchanged
      ctx.cells=tipsState.cells;ctx.statusCalls=statusCalls;ctx.saved=saved;ctx.state=tipsState;ctx.redraws=[first,redraws];
    })();
  `)(ctx);
  if (code === src) TRACE.push([[log, preCells], JSON.stringify({ cells: ctx.cells, status: ctx.statusCalls, saved: ctx.saved, ck: ctx.state.checkNights, adds: ctx.state.adds })]);
  return ctx;
}
console.log('\n6. tipsPull: display only');
{
  const eve = night('12/24/2026', 910, 700, { savedAt: '2026-12-25T06:20:00Z' });
  const w = await pull([eve, copyOf(eve, '12/25/2026', '2026-12-26T21:00:00Z')]);
  const cell = (n, lb) => (w.cells[n] || {})[lb] || {};
  ok('⭐ the copied night is still pulled exactly as saved (nothing skipped or changed): 12/25 shows 870 for Server Alpha', cell('Server Alpha', '12/25').p === 870 && cell('Server Alpha', '12/24').p === 870, w.cells['Server Alpha']);
  const ck = w.state.checkNights || { byDay: {} };
  ok('⛔ tipsPull keeps the flags for the tab to show: 12/25 same as 12/24', (ck.byDay['12/25'] || []).includes('same people and amounts as 12/24'), ck);
  const st = w.statusCalls.filter((x) => /calculator|Nothing new/.test(x.s)).shift() || {};
  ok('⛔ the pull status says "check before payroll", in amber', /⚠ check before payroll: 12\/24 — .*12\/25 — /.test(st.s || '') && st.c === '#fbbf24', st);
  // (1/1/27: and the busser pools he typed, busserPools: check-tips-pools.)
  ok('⭐ nothing new is saved: the sheet still saves only its cells, adds and the busser pools he typed', w.saved.length >= 1 && w.saved.every((v) => Object.keys(v).sort().join() === 'adds,busserPools,cells'), w.saved.map((v) => Object.keys(v)));
  // every amount already on the sheet (typed earlier, or a pull before this one): this pull fills nothing new
  const typed = await pull([eve, copyOf(eve, '12/25/2026', '2026-12-26T21:00:00Z')], w.cells);
  ok('⛔ the tab is redrawn when the flags first appear, though the pull filled nothing new', typed.redraws[0] === 1 && !typed.statusCalls.some((x) => /Pulled \d/.test(x.s)), { redraws: typed.redraws, status: typed.statusCalls.map((x) => x.s) });
  ok('…and not again when the same log is pulled and nothing changed', typed.redraws[1] === typed.redraws[0], typed.redraws);
  // 12/24: a night saved four times is still pulled exactly as the newest copy (display only), and flagged in the status
  const L = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).toISOString();
  const rep = await pull([night('12/26/2026', 455, 300, { savedAt: L(2026, 12, 27, 4, 0), id: 'La1', autoSaved: true }), night('12/26/2026', 400, 300, { savedAt: L(2026, 12, 27, 4, 2, 30), id: 'La4', autoSaved: true })]);
  const rc = (n, lb) => (rep.cells[n] || {})[lb] || {};
  ok('⭐ a night saved twice is pulled exactly as the newest copy (what this tab has always paid): Server Alpha 360 on 12/26', rc('Server Alpha', '12/26').p === 360, rep.cells['Server Alpha']);
  ok('⛔ …and the pull status says to check it: "12/26 — saved 2 times in the log, and the copies differ…"', rep.statusCalls.some((x) => /⚠ check before payroll: 12\/26 — saved 2 times in the log, and the copies differ: the newest \(saved 12\/27 4:02 AM\) is the one paid/.test(x.s)), rep.statusCalls.map((x) => x.s));
  const clean = await pull([night('12/22/2026', 400, 300)]);
  ok('a period with nothing to check says nothing about it', !clean.statusCalls.some((x) => /check before payroll/.test(x.s)) && !Object.keys((clean.state.checkNights || { byDay: {} }).byDay).length);
}

// ── tipsHTML: the banner and the ⚠ on the date ──────────────────────────────────────────────────────────────────────
function world(checkNights) {
  const ctx = {};
  new Function('ctx', `
    ${grabConst('TIP_SECTIONS')}
    ${grabConst('TIP_SEC_LABEL')}
    ${grabConst('TIP_SECTION_FROM_DEPT')}
    ${grabConst('TIP_DEPT_CHOICES')}
    let staffS={people:{},aliases:{}};
    let tipsState={loaded:true,view:'tips',start:new Date(2026,11,21),end:new Date(2027,0,3),cells:{},busserSplitByDay:{},busserSplit:{},adds:{},moves:{},checkNights:${JSON.stringify(checkNights)}};
    const esc=(s)=>(s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    const staffDisplayMark=()=>'';const tipsToggleHTML=()=>'';const tipsImportBtnHTML=()=>'';const staffFlagHTML=()=>'';
    ${grab('staffKeyOf')}${grab('staffEmployed')}${grabConst('staffJobCanon')}${grabConst('staffJobKey')}${grab('staffResolveForTips')}
    ${grab('tipPersonHasHoursThisPeriod')}
    let _ign={}; Object.defineProperty(tipsState,'ignoreSet',{value:_ign,writable:true});
    ${grab('staffFlagIgnored')}${grab('tipNotAPerson')}${grab('tipBaseSection')}${grab('tipEffSection')}${grab('tipBusserSplit')}
    ${grab('tipBusserDay')}${grab('tipBusserSplitPeople')}${grab('tipRunnerDay')}${grab('tipRunnerPeople')}${grab('tipPoolShare')}${grab('tipPoolSharePeople')}${grab('tipBusserPoolDay')}${grab('tipRowTotals')}${grab('tipStaffLive')}
    ${grab('tipPersonHasTipsThisPeriod')}${grab('tipSectionPeople')}${grab('tipHasTips')}${grab('tipsGrandTotals')}${grab('tipEnsureRange')}
    ${grab('tipDays')}${grab('tipDayLabel')}${grab('tipISO')}${grab('tipId')}${grab('tipCell')}${grab('tipCellComps')}${grab('tipNum')}
    ${grab('tipCompsHTML')}${grab('tipMoney')}${grab('staffDisplayName')}${grab('tipPaychexId')}${grab('tipIdBadgeHTML')}${grab('tipPersonKey')}
    ${grab('tipGroupNames')}${grab('tipGroupFor')}${grab('tipRegisterGroups')}${grab('tipGroupDayCell')}${grab('tipGroupTotals')}
    ${src.includes('function tipsCheckBanner(') ? grab('tipsCheckBanner') : ''}
    ${src.includes('function tipsStatusSpan(') ? grab('tipsKeptErrs') + grab('tipsStatusSpan') : ''}
    ${grab('tipsPullSaidHTML')}${grab('tipPoolsTyped')}${grab('tipPoolSaved')}${grab('tipPoolNow')}${grab('tipsHTML')}
    ctx.html=tipsHTML;
  `)(ctx);
  return ctx.html();
}
console.log('\n7. The Tips tab');
{
  const html = world({ byDay: { '12/25': ['same people and amounts as 12/24'], '12/21': ['a Monday saved automatically, not by hand'] }, lines: [] });
  const banner = (html.match(/<div data-check-nights[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '';
  ok('⛔ a banner above the grid says "Check before payroll", with each night and why', /⚠ Check before payroll/.test(banner) && /<b>12\/21<\/b>: a Monday saved automatically, not by hand/.test(banner) && /<b>12\/25<\/b>: same people and amounts as 12\/24/.test(banner), banner);
  ok('…in date order (12/21 before 12/25)', banner.indexOf('12/21') > -1 && banner.indexOf('12/21') < banner.indexOf('12/25'));
  ok('…and says nothing was changed (display only)', /pulled as saved; nothing was changed/.test(banner));
  ok('⭐ the banner sits above the grid', html.indexOf('data-check-nights') > -1 && html.indexOf('data-check-nights') < html.indexOf('data-keep-x="tips-grid"'));
  const th = [...html.matchAll(/<th data-check-night title="([^"]*)" style="([^"]*)">⚠([^<]*)<br>(\d+\/\d+)<\/th>/g)];
  ok('⛔ the flagged dates carry an amber ⚠ with the reason as their tooltip, in every repeated date row', th.length >= 2 && th.every((m) => /color:#fbbf24/.test(m[2])) && th.some((m) => m[4] === '12/25' && m[1] === 'Check before payroll: same people and amounts as 12/24'), th.map((m) => m[4] + ' ' + m[1]));
  ok('…and only those dates', new Set(th.map((m) => m[4])).size === 2);
  const none = world(undefined);
  ok('no flags → no banner and no ⚠ (the tab is as it was)', !/data-check-night/.test(none));
  const elsewhere = world({ byDay: { '11/30': ['a Monday saved automatically, not by hand'] }, lines: [] });
  ok('a flag for a date outside the dates on screen shows nothing', !/data-check-night/.test(elsewhere));
}

// ── G2 is display only: every tipsPull run above, again on the page without G2 (Jarvis's condition, 12/24) ─────────
if (OFF) {
  const diff = [];
  for (const [args, out] of TRACE) { const o = await pull(args[0], args[1], OFF); if (JSON.stringify({ cells: o.cells, status: o.statusCalls, saved: o.saved, ck: o.state.checkNights, adds: o.state.adds }) !== out) diff.push(JSON.stringify(args).slice(0, 80)); }
  ok(`⭐ G2 is display only: all ${TRACE.length} pulls here leave the same cells, saves, status and flags without it`, TRACE.length >= 3 && !diff.length, diff.slice(0, 2));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
