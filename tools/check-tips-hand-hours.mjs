// AN HOURS LINE FOR EVERYONE — Vinny 12/01, on the owners' rows (tips, but no hours line):
// "just give us an hours and rate section like everyone else".
//
//     node tools/check-tips-hand-hours.mjs
//
// RUN, not read: the real hoursHTML, tipHoursInputHand → tipHoursInput → tipHoursSetPos, the
// real wedding-hours pull and the real Paychex CSV builder, against built fixtures (the world
// below is check-tips-one-row's). Made-up names; this repo is public.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
// WT XSS part B (12/23): a name rides in data-name/data-sec and the handler reads this.dataset, so a name is never part
// of the script. asCalled() puts each value back where the handler reads it (and drops the attribute it came from),
// giving the call exactly as it is made, as the markup used to spell it.
const asCalled = (h) => String(h).replace(/<[a-z]+\b(?:[^>"]|"[^"]*")*>/gi, (tag) => {
  if (!/this\.dataset\./.test(tag)) return tag;
  const data = {}; for (const m of tag.matchAll(/\sdata-([a-z-]+)="([^"]*)"/g)) data[m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = m;
  const used = new Set();
  let out = tag.replace(/this\.dataset\.([a-zA-Z]+)/g, (all, k) => { if (!data[k]) return all; used.add(k); return "'" + data[k][2].replace(/'/g, "\\'") + "'"; });
  for (const k of used) out = out.replace(data[k][0], '');
  return out;
});

const grabConst = (name) => { const i = src.indexOf('const ' + name + '='); if (i === -1) throw new Error('missing const ' + name); return src.slice(i, src.indexOf(';', i) + 1); };
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1);
};
const grabLast = (name) => { const i = src.lastIndexOf('function ' + name + '('); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) { j = k; break; } } } return src.slice(i, j + 1); };

function world({ people = {}, aliases = {}, cells = {}, hours = {}, empIds = {}, busserSplit = {}, runnerSplitByDay = {}, confirmAnswer = true, readOnly = false, writeOk = true } = {}) {
  const ctx = { calls: { confirms: [], saves: 0, moveSaves: 0 } };
  new Function('ctx', `
    ${grabConst('TIP_SECTIONS')}
    ${grabConst('TIP_SEC_LABEL')}
    ${grabConst('TIP_SECTION_FROM_DEPT')}
    ${grabConst('TIP_DEPT_CHOICES')}
    let staffS={people:${JSON.stringify(people)},aliases:${JSON.stringify(aliases)},readOnly:${JSON.stringify(readOnly)}};
    ${grabConst('STAFF_DEPARTMENTS')}
    ctx.calls.writes=[];ctx.calls.redraws=0;
    // the mini: applies the patch, and staffWriteOp's own re-pull lands it in staffS
    async function staffWriteOp(op){ctx.calls.writes.push(op);if(!${JSON.stringify(writeOk)})return null;const k=Object.keys(staffS.people).find(x=>staffS.people[x].pid===op.pid);Object.assign(staffS.people[k],op.patch);return {};}
    function tipsRedraw(){ctx.calls.redraws++;}
    let tipsState={loaded:true,view:'tips',start:new Date(2026,10,2),end:new Date(2026,10,15),
      cells:${JSON.stringify(cells)},hours:${JSON.stringify(hours)},empIds:${JSON.stringify(empIds)},
      busserSplit:${JSON.stringify(busserSplit)},busserSplitByDay:{},runnerSplitByDay:${JSON.stringify(runnerSplitByDay)},adds:{},hoursOut:{},ignoreSet:{}};
    const POS='pos',TIPS='tips';let activeTab=POS,posS={sec:'tips'};function tipsActive(){return true;}
    const els={};
    const document={getElementById(id){if(id==='pos-body')return els['pos-body']=els['pos-body']||{innerHTML:''};return els[id]||null;},createElement(){return {style:{},querySelector(){return null;},set innerHTML(v){this._h=v;},get innerHTML(){return this._h;}};},body:{appendChild(){}}};
    ctx.els=els;
    let tipEdit={};
    function confirm(m){ctx.calls.confirms.push(m);return ${JSON.stringify(confirmAnswer)};}
    function tipsSaveSoon(){ctx.calls.saves++;} function tipsSaveHoursSoon(){ctx.calls.saves++;} function tipsSaveMoves(){ctx.calls.moveSaves++;}
    function tipsRerender(){} function tipsSetStatus(){} function tipCellClearHighlight(){} function tipCellEditorEl(){return ctx.popup=ctx.popup||{style:{},querySelector(){return null;}};}
    const setTimeout=()=>{};let fetchImpl=null;const fetch=(...a)=>fetchImpl(...a);const schedFetch=(...a)=>fetch(...a);const EVENTS_HOURS_URL='x';const TIPS_LOG_KEY=()=>'k';let tipsGen=1;
    const window={innerWidth:1000,innerHeight:800};
    const esc=(s)=>(s||'').toString();
    const staffDisplayMark=()=>'';const staffFlagHTML=()=>'';const tipsToggleHTML=()=>'';const tipsImportBtnHTML=()=>'';const tipsPosBtnHTML=()=>'';const tipsCsvBtnHTML=()=>'';const tsChecksHTML=()=>'';
    ${grab('staffKeyOf')}${grab('staffEmployed')}${grab('staffResolveForTips')}${grab('staffDisplayName')}
    ${grab('staffFlagIgnored')}${grab('tipNotAPerson')}${grab('tipPersonHasHoursThisPeriod')}
    ${grab('tipBaseSection')}${grab('tipEffSection')}${grab('tipBusserSplit')}${grab('tipBusserDay')}${grab('tipBusserSplitPeople')}${grab('tipRunnerDay')}${grab('tipRunnerPeople')}${grab('tipPoolShare')}${grab('tipPoolSharePeople')}${grab('tipBusserPoolDay')}
    ${grab('tipRowTotals')}${grab('tipStaffLive')}${grab('tipPersonHasTipsThisPeriod')}${grab('tipSectionPeople')}${grab('tipHasTips')}${grab('tipsGrandTotals')}
    ${grab('tipEnsureRange')}${grab('tipDays')}${grab('tipDayLabel')}${grab('tipISO')}${grab('tipId')}${grab('tipCell')}${grab('tipSetComp')}${grab('tipCellComps')}${grab('tipNum')}${grab('tipCompsHTML')}${grabLast('tipMoney')}
    ${grab('tipPaychexId')}${grab('tipIdBadgeHTML')}${grab('csvEsc')}${grab('tipHours')}
    ${grab('tipPersonKey')}${grab('tipGroupNames')}${grab('tipGroupFor')}${grab('tipRegisterGroups')}${grab('tipGroupDayCell')}${grab('tipGroupTotals')}${grab('tipEditTarget')}${grab('tipCellEditGroup')}${grab('tipSetDept')}
    ${src.includes('function tipsStatusSpan(') ? grab('tipsKeptErrs') + grab('tipsStatusSpan') : ''}${grab('tipsCheckBanner')}${grab('tipsHTML')}${grab('tipsPaychexCsv')}${grab('tipCellEdit')}${grab('tipEditSet')}${grab('tipRefreshCell')}${grab('tipRefreshRow')}${grab('tipsUpdateGrand')}
    ${grab('hoursSrc')}${grab('isRestEmp')}${grab('tipHoursPosPay')}${grab('tipHrsMs')}${grab('tipHrs2')}${grab('tipHrsShown')}${grab('tipHoursGroupTot')}${grabConst('POS_AUTO_SAY')}${grab('tipsAutoOuts')}${grab('tipsAutoOutHTML')}${grab('tipsAutoMark')}${grab('tipsPullSaidHTML')}${grab('tipsPullWarnHTML')}${grab('hoursHTML')}
    ${grab('tipNormKey')}${grab('tipHoursDelPerson')}${grab('tipHoursDelGroup')}
    ${grabConst('TIP_HAND_SEC')}${grab('tipHandSrc')}${grab('tipHoursSetPos')}${grab('tipHoursInput')}${grab('tipHoursInputHand')}${grab('tipHoursDelPos')}${grab('tipRestSide')}${grab('tipsMergeMicros')}
    function tipHoursGrandAll(){}
    function tipCanon(n){return n;}
    ${grab('tipsPullWeddingHours')}
    ctx.hand=tipHoursInputHand;ctx.merge=tipsMergeMicros;ctx.delPos=tipHoursDelPos;ctx.pullWed=tipsPullWeddingHours;ctx.setFetch=(f)=>{fetchImpl=f;};
    ctx.tips=()=>{tipsState.view='tips';return tipsHTML();};ctx.hours=()=>hoursHTML();ctx.csv=tipsPaychexCsv;ctx.grand=tipsGrandTotals;
    ctx.editGroup=tipCellEditGroup;ctx.edit=()=>tipEdit;ctx.set=tipEditSet;ctx.setDept=tipSetDept;ctx.delGroup=tipHoursDelGroup;ctx.st=()=>tipsState;
  `)(ctx);
  return ctx;
}
const P = (key, name, extra = {}) => ({ [key]: { key, name, active: true, ...extra } });
const people = { ...P('owner one', 'Owner One', { pid: 'o1', department: 'server', paychex_id: '901' }),
                 ...P('owner two', 'Owner Two', { pid: 'o2', department: 'server', paychex_id: '902' }),
                 ...P('sam server', 'Sam Server', { pid: 's1', department: 'server', paychex_id: '903' }),
                 ...P('wed only', 'Wed Only', { pid: 'w1', department: 'events', paychex_id: '904' }) };
const cells = { 'Owner One': { '11/20': { p: 164.4 } }, 'Owner Two': { '11/21': { u: 469.21 } },
                'Sam Server': { '11/20': { p: 50 } }, 'Wed Only': { '11/22': { w: 80 } } };
const hours = { 'Sam Server': { Server: { h: 29.47, r: 9, src: 'rest' } } };
const rowOf = (html, name) => { const i = html.indexOf(name); if (i < 0) return ''; const a = html.indexOf('</tr>', i); return html.slice(a, html.indexOf('</tr>', a + 5) + 5); };
const handLine = (tr) => /tipHoursInputHand\(/.test(tr) && />Hours</.test(tr);
const csvLine = (csv, id) => csv.split('\n').filter((l) => l.split(',')[1] === id);

// ── the line is there ───────────────────────────────────────────────────────────────────────
{
  const w = world({ people, cells, hours: JSON.parse(JSON.stringify(hours)) });
  const html = w.hours();
  ok('⛔ a person with tips and NO hours gets a rate | hours | OT line under their name', handLine(rowOf(html, 'Owner One')) && handLine(rowOf(html, 'Owner Two')));
  ok('…with the three inputs (rate, hours, OT), empty', (rowOf(html, 'Owner One').match(/tipHoursInputHand\(/g) || []).length === 3 && !/value="[^"]+" placeholder="0"/.test(rowOf(html, 'Owner One')));
  ok('⛔ someone who already has an hours line gets NO extra empty line (anywhere in their block)', !asCalled(html).includes("tipHoursInputHand('Sam Server'") && /tipHoursInput\('Sam Server','Server','h'/.test(asCalled(html)));
  ok('⛔ exactly one empty line per person who needs one — three people, three lines', (html.match(/>Hours<\/span> <span title="No hours were imported/g) || []).length === 3);
  ok('works for anyone in that situation — a wedding-tips-only person too', handLine(rowOf(html, 'Wed Only')));
  ok('restaurant tips → a hand line; wedding-only tips → the wedding side',
     /tipHoursInputHand\('Owner Two','Hours','h',this\.value,'hand'\)/.test(asCalled(html)) && /tipHoursInputHand\('Wed Only','Hours','h',this\.value,'wed'\)/.test(asCalled(html)));

  // ── blank adds nothing ────────────────────────────────────────────────────────────────────
  ok('⛔ a blank line stores NOTHING (no row until he types)', !w.st().hours['Owner One'] && !w.st().hours['Owner Two']);
  const { csv } = w.csv();
  const o1 = csvLine(csv, '901');
  ok('⛔ blank line → the CSV is exactly what it was: one tips line, 0 hours, no phantom rate row', o1.length === 1 && o1[0].split(',')[4] === '' && o1[0].split(',')[5] === '' && o1[0].split(',')[6] === '164.40');

  // ── he types ──────────────────────────────────────────────────────────────────────────────
  w.hand('Owner One', 'Hours', 'r', '15', 'hand');
  w.hand('Owner One', 'Hours', 'h', '22.5', 'hand');
  w.hand('Owner One', 'Hours', 'o', '2', 'hand');
  const H = w.st().hours['Owner One'].Hours;
  ok('⛔ what he types is stored, hand-set (m:1), as a hand line (src hand — not rest, which the import wipes)', H.r === 15 && H.h === 22.5 && H.o === 2 && H.m === 1 && H.src === 'hand');
  const c2 = csvLine(w.csv().csv, '901');
  ok('⛔ …and lands in the CSV: 22.50 h at $15, 2.00 OT, tips on the same line', c2.length === 1 && c2[0].split(',')[4] === '22.50' && c2[0].split(',')[5] === '15' && c2[0].split(',')[8] === '2.00' && c2[0].split(',')[6] === '164.40');
  const html2 = w.hours();
  ok('once typed it is a normal hand-set line (✎), and the empty line is gone', !handLine(rowOf(html2, 'Owner One')) && /tipHoursInput\('Owner One','Hours','h'/.test(asCalled(html2)) && /value="22.5"/.test(html2));
  ok('the name row totals show it (22.5 reg, 2 OT)', /id="hreg-Owner_One"[^>]*>22\.5</.test(html2) && /id="hot-Owner_One"[^>]*>2</.test(html2));
}

// ── no pull overwrites it ───────────────────────────────────────────────────────────────────
{
  const w = world({ people, cells, hours: {} });
  w.hand('Wed Only', 'Hours', 'h', '6', 'wed');
  w.hand('Wed Only', 'Hours', 'r', '20', 'wed');
  // the schedule app says this person worked an event — a 💍 row arrives; the typed one stays
  w.setFetch(async () => ({ ok: true, status: 200, json: async () => ({ people: [{ name: 'Wed Only', positions: [{ sec: 'Hours', hrs: 3, rate: 18 }, { sec: 'Server', hrs: 5, rate: 18 }] }] }) }));
  await w.pullWed(true);
  const H = w.st().hours['Wed Only'];
  ok('⛔ the wedding-hours pull never writes over the hand-typed line (even under the same name)', H.Hours.h === 6 && H.Hours.r === 20 && H.Hours.m === 1);
  ok('…while it still adds the event\'s own row', H.Server && H.Server.h === 5 && H.Server.src === 'wed');
}
// ── the MICROS import / register pull (tipsMergeMicros) ─────────────────────────────────────
{
  const w = world({ people, cells, hours: JSON.parse(JSON.stringify(hours)) });
  w.hand('Owner One', 'Hours', 'h', '22.5', 'hand'); w.hand('Owner One', 'Hours', 'r', '15', 'hand');
  w.merge({ 903: { name: 'Sam Server', jobs: { Server: { reg: 31, ot: 1, rate: 9 } } } }, {}, {}, { keepSplit: true });
  const H = w.st().hours;
  ok('⛔ a MICROS import / register pull does NOT wipe the hand line', H['Owner One'] && H['Owner One'].Hours.h === 22.5 && H['Owner One'].Hours.r === 15 && H['Owner One'].Hours.m === 1);
  ok('…while it still replaces the imported restaurant rows exactly as before', H['Sam Server'].Server.h === 31 && H['Sam Server'].Server.o === 1 && H['Sam Server'].Server.src === 'rest');
  // even an import that DOES carry this person, under a real job, adds beside the hand line
  w.merge({ 901: { name: 'Owner One', jobs: { Server: { reg: 4, ot: 0, rate: 9 } } } }, {}, {}, { keepSplit: true });
  ok('an import that carries the person adds its job row beside the hand line (both count)', H['Owner One'].Hours.h === 22.5 && H['Owner One'].Server.h === 4);
}
// ── where they sit ─────────────────────────────────────────────────────────────────────────
{
  const w = world({ people, cells, hours: JSON.parse(JSON.stringify(hours)) });
  w.st().hours['Wed Only'] = { Gala: { h: 5, r: 18, src: 'wed' } };
  const html = w.hours();
  ok('the owners sit with the restaurant, not at the wedding-only end', html.indexOf('Owner One') < html.indexOf('Wed Only') && html.indexOf('Owner Two') < html.indexOf('Wed Only'));
  w.st().hoursFilter = 'rest';
  const r = w.hours();
  ok('…and show under the 🍽 Restaurant filter (the wedding-only person does not)', r.includes('Owner One') && r.includes('Sam Server') && !r.includes('Wed Only'));
  // a hand line AND a 💍 event row: still restaurant-side (the hand line is restaurant work)
  w.st().hours['Owner Two'] = { Hours: { h: 6, r: 15, src: 'hand', m: 1 }, Gala: { h: 4, r: 18, src: 'wed' } };
  ok('a hand line + a 💍 event row → still under 🍽 Restaurant', w.hours().includes('Owner Two'));
  delete w.st().hours['Owner Two'];
  w.st().hoursFilter = 'wed';
  const v = w.hours();
  ok('…and not under 💍 Weddings', !v.includes('Owner One') && v.includes('Wed Only'));
}

// ── a deleted-row marker under the same name ────────────────────────────────────────────────
{
  const w = world({ people, cells, hours: { 'Wed Only': { Hours: { src: 'wed', m: 1, x: 1 } } } });
  ok('a person whose only row was deleted (tombstone) gets the empty line back', handLine(rowOf(w.hours(), 'Wed Only')));
  w.hand('Wed Only', 'Hours', 'h', '4', 'wed');
  const H = w.st().hours['Wed Only'].Hours;
  ok('⛔ typing replaces the tombstone — the figure does not land on a hidden row', H.h === 4 && !H.x && H.m === 1);
}
// ── clearing it ─────────────────────────────────────────────────────────────────────────────
{
  const w = world({ people, cells, hours: {} });
  w.hand('Owner Two', 'Hours', 'h', '5', 'hand');
  w.hand('Owner Two', 'Hours', 'h', '', 'hand');
  const c = csvLine(w.csv().csv, '902');
  ok('typed then cleared → back to 0h in the CSV (one tips line, no hours)', c.length === 1 && c[0].split(',')[4] === '' && c[0].split(',')[7] === '469.21');
}

// ── K: a refused wedding-hours read stays on the Hours view's status line through a redraw ─────────────────────────
// (on the Hours view the time-sheet scan redraws right after the hours pull, and the redraw used to blank the warning)
{
  const SPAN = (t, c) => '<span id="tips-status" style="font-size:12px;color:' + c + '">' + t + '</span>';
  const spanOf = (h) => (h.match(/<span id="tips-status"[^>]*>[^<]*<\/span>/) || [null])[0];
  const w = world({ people, cells, hours: JSON.parse(JSON.stringify(hours)) });
  ok('(K) with no failed read, the Hours view\'s status line is drawn exactly as before (empty)', spanOf(w.hours()) === SPAN('', 'var(--text-dim)'), spanOf(w.hours()));
  w.setFetch(async () => ({ ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) }));
  await w.pullWed(true);
  ok('⛔ (K) after a refused wedding-hours read, the redrawn Hours view still says so, in red', spanOf(w.hours()) === SPAN('⚠ wedding hours refused this device (check the Schedule key): wedding hours on this sheet may be missing or out of date', '#f87171'), spanOf(w.hours()));
  ok('…and nothing on the sheet changed', JSON.stringify(w.st().hours) === JSON.stringify(hours), w.st().hours);
  w.setFetch(async () => ({ ok: true, status: 200, json: async () => ({ people: [], dates: 0 }) }));
  await w.pullWed(true);
  ok('(K) the next good read clears it from the redrawn view', spanOf(w.hours()) === SPAN('', 'var(--text-dim)'), spanOf(w.hours()));
}

console.log('\n(L) someone whose only pay is a share of a pool (the runners\' since 1/1/27)');
{
  const names = (w) => ['Ray Testrunner', 'Rue Testrunner', 'Bo Testbusser'].filter((n) => w.hours().includes(n)), people = Object.fromEntries(['Ray Testrunner', 'Rue Testrunner', 'Bo Testbusser'].map((name) => [name.toLowerCase(), { key: name.toLowerCase(), name, active: true }]));
  ok('⛔ a runner has a row in the Hours view, as a busser does', JSON.stringify(names(world({ people, busserSplit: { 'Bo Testbusser': 30 }, runnerSplitByDay: { '11/3': { 'Ray Testrunner': 42.5 } } }))) === JSON.stringify(['Ray Testrunner', 'Bo Testbusser']));
  ok('…and not for a share he took away by hand, or with none', names(world({ people, runnerSplitByDay: { '11/3': { 'Rue Testrunner': 0 } } })).length === 0 && names(world({ people })).length === 0);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
