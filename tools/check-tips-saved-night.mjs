// ⚠ CHECK BEFORE PAYROLL: a night whose sheet differs from the night saved in the calculator (Jarvis's G2, 12/24).
// DISPLAY ONLY.
//
//     node tools/check-tips-saved-night.mjs
//
// Jarvis's Tips sweep G: the Tips tab pulls a night's numbers into EMPTY cells only, and every save keeps what is on the
// sheet. So a mid-service draft pulled while the tab was open, then kept by an unrelated save (a hand edit, the wedding
// pull), is never replaced by the final: in the sweep, Ana keeps the draft's $120 instead of the final's $165, and Rob,
// whom the final dropped, keeps $30. New freezes stopped on 12/27 (G: the pull takes nothing from a draft,
// tools/check-tips-draft-night.mjs). Finding the nights ALREADY frozen needs this: tipsPull notes what each saved (final) night would put in a blank sheet, and the check-before-payroll box
// lists every night where the sheet differs, "differs from the saved night (changed by hand, or the night was saved again after it was pulled)".
//
// Jarvis's conditions, each pinned below:
//   · every cell value and every save payload is byte-identical with and without G2: section 9 runs every pull in this
//     file again on the page with the four lines marked "// G2 (display only)" taken out (the four other tipsPull checks
//     do the same with their fixtures);
//   · it compares only what the pull writes, only on nights whose chosen entry is final, and counts a person on the
//     sheet whom the final does not list;
//   · the wording goes through esc(), in the check-before-payroll box only (no ⚠ on the date, no colour on any cell);
//   · a mutant where the recording line changes the fill goes red (section 9, and the cells asserted in section 1).
//
// RUN, not read: lifts the real tipsPull(), tipHoursDelPerson(), tipsCheckBanner() and tipsHTML(). Made-up names only
// (public repo).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (!c && got !== undefined ? '  → ' + JSON.stringify(got) : '')); };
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
const grabConst = (name) => {
  const i = src.indexOf('const ' + name + '=');
  if (i === -1) throw new Error('missing const ' + name);
  return src.slice(i, src.indexOf(';', i) + 1);
};

// The page WITHOUT G2: every line marked "// G2 (display only)" taken out.
const G2 = '// G2 (display only)';
const marked = src.split('\n').filter((l) => l.includes(G2));
const OFF = marked.length ? src.split('\n').filter((l) => !l.includes(G2)).join('\n') : null;

console.log('0. G2 is in the page, inside tipsPull only');
{
  const pull = grab('tipsPull');
  ok('⭐ four lines are marked "// G2 (display only)", all inside tipsPull', marked.length === 4 && marked.every((l) => pull.includes(l)), marked.length);
  const off = OFF ? grab('tipsPull', OFF) : '', code = /savedNights|svWas|saved\[lb\]|const saved=|JSON\.stringify\(saved\)/;
  ok('(guard) with them taken out, tipsPull has none of G2\'s code left (so section 9 compares G2 with no G2)', code.test(pull) && !!off && !code.test(off), off.length);
}

// ── the sheet: the real tipsPull, a hand edit, taking someone out, then the real tipsCheckBanner ───────────────────────
// steps: {log, auto} a pull answered with that log · {refuse: 401} a refused read · {edit: [name, night, comp, value]}
// a hand edit (tipSetComp, then the save a hand edit makes) · {takeOut: name} the real "take out of this pay period".
const TRACE = [], THREW = [];
const view = (after) => JSON.stringify(after.map((a) => ({ threw: a.threw, cells: a.cells, adds: a.adds, saves: a.saves, status: a.status })));
async function sheet(steps, { preCells = {}, code = src } = {}) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      const steps=${JSON.stringify(steps)};
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey', code)}
      ${grab('tipCanon', code)}
      let tipsState={loaded:false,start:new Date(2026,11,14),end:new Date(2026,11,27),cells:${JSON.stringify(preCells)},adds:{},hours:{},hoursOut:{},busserSplit:{},busserSplitByDay:{},gen:1};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[]; const tipBaseSection=()=>null;
      let redraws=0; const tipsActive=()=>true; const tipsRedraw=()=>{redraws++;};
      const document={getElementById(){return null;}};
      const saves=[]; const tipsSaveBlocked=()=>false; const tipPeriodKey=()=>'k'; const kvPush=(k,v)=>{saves.push(JSON.parse(JSON.stringify(v)));};
      const setTimeout=(f)=>{f();return 1;}; const clearTimeout=()=>{};
      let tipsSaveTimer=null;
      const status=[]; const tipsSetStatus=(s,c)=>{status.push({s,c});};
      ${grab('tipsSaveSoon', code)}
      ${grab('tipEnsureRange', code)}${grab('tipDays', code)}${grab('tipDayLabel', code)}${grab('tipCell', code)}${grab('tipSetComp', code)}
      let cur=null; const TIPS_LOG_URL='x';
      const fetch=async ()=>cur.refuse?{ok:false,status:cur.refuse,json:async()=>({error:'Unauthorized'})}:{ok:true,status:200,json:async()=>JSON.parse(JSON.stringify({log:cur.log}))};
      const schedFetch=(...a)=>fetch(...a);
      ${grab('tipsCheckNights', code)}${grab('tipsPartyName', code)}${grab('tipsPullLiveNight', code)}${grab('tipISO', code)}${grab('tipPoolsTyped', code)}${grab('tipsPull', code)}
      const tipsSaveHoursSoon=()=>{}; const tipsRerender=()=>{}; const confirm=()=>true;
      ${grab('tipHoursDelPerson', code)}
      ${grab('tipBusserPoolDay', code)}${grab('tipMoney', code)}${grab('tipsCheckBanner', code)}
      ctx.after=[];
      for(const st of steps){
        const r0=redraws,s0=saves.length,t0=status.length;let threw=null,b={differs:[],byDay:{}};
        try{
          if(st.edit){const [n,lb,k,v]=st.edit;tipSetComp(n,lb,k,v);tipsSaveSoon();}
          else if(st.takeOut){tipHoursDelPerson(st.takeOut,true);tipsSaveSoon();}
          else{cur=st;await tipsPull(st.auto!==false);}
        }catch(e){threw=String(e&&e.message||e);}
        try{b=tipsCheckBanner();}catch(e){threw=threw||('tipsCheckBanner: '+String(e&&e.message||e));}
        ctx.after.push({threw,cells:JSON.parse(JSON.stringify(tipsState.cells)),adds:JSON.parse(JSON.stringify(tipsState.adds)),
          saves:saves.slice(s0),status:status.slice(t0),redraws:redraws-r0,
          savedNights:JSON.parse(JSON.stringify(tipsState.savedNights||null)),differs:b.differs||[],byDay:b.byDay});
      }
    })();
  `)(ctx);
  if (code === src) { TRACE.push([steps, preCells, view(ctx.after)]); ctx.after.forEach((a) => { if (a.threw) THREW.push(a.threw); }); }
  return ctx.after;
}
const entry = (date, savedAt, extra = {}) => ({ date, savedAt, draft: false, servers: [], runners: [], bartenders: [], bussers: [], pools: {}, direct: [], party: [], partyTotal: 0, ...extra });
const cell = (a, n, lb) => (a.cells[n] || {})[lb] || {};
const WHY = 'differs from the saved night (changed by hand, or the night was saved again after it was pulled): ';

// The sweep's G proof, night for night (pay period Mon 12/14 – Sun 12/27/26).
const mon = entry('12/21/2026', '2026-12-22T03:00:00Z', { bartenders: [{ name: 'Bea Test', tipReceived: 35 }] });
const draft = entry('12/22/2026', '2026-12-23T02:20:00Z', { draft: true, servers: [{ name: 'Ana Example', remaining: 120 }], runners: [{ name: 'Rob Sample', tipReceived: 30 }] });
const final = entry('12/22/2026', '2026-12-23T04:05:00Z', { servers: [{ name: 'Ana Example', remaining: 165 }], runners: [{ name: 'Sid Runner', tipReceived: 25 }] });

console.log('\n1. The sweep\'s G night: a draft frozen by a save before 12/27, then the final');
const G = await sheet([
  { log: [mon, draft], auto: true },          // Tue 12/22 8:30 PM: the tab is open during service
  { edit: ['Bea Test', '12/21', 'u', 38] },   // his hand correction ($35 → $38): its save keeps the draft's numbers too
  { log: [mon, final], auto: true },          // 12/28, payroll: "Save to Log" replaced the draft with the final
], { preCells: { 'Ana Example': { '12/22': { p: 120 } }, 'Rob Sample': { '12/22': { u: 30 } } } });   // frozen by the page before 12/27
{
  const [open, edit, pay] = G;
  ok('(harness) the sheet already holds the draft\'s numbers: Ana 12/22 Paid $120, Rob Unpaid $30', cell(open, 'Ana Example', '12/22').p === 120 && cell(open, 'Rob Sample', '12/22').u === 30, open.cells);
  ok('⭐ a night whose chosen entry is a draft is not compared (the draft flag already covers it)', !open.differs.length && !(open.savedNights || {})['12/22'], open.differs);
  ok('⭐ a final night that matches the sheet says nothing: 12/21 Bea $35 = $35', !open.differs.some((d) => d.lb === '12/21'), open.differs);
  ok('⛔ his hand correction shows at once: 12/21 Bea $38 on the sheet, $35 saved', JSON.stringify(edit.differs) === JSON.stringify([{ lb: '12/21', t: WHY + 'Bea Test, Unpaid $38.00 on the sheet, $35.00 in the saved night' }]), edit.differs);
  ok('(harness) and its save kept the draft\'s numbers (this is how a draft freezes)', edit.saves.length === 1 && edit.saves[0].cells['Ana Example']['12/22'].p === 120, edit.saves);
  // what the pull wrote at payroll: exactly as without G2 (the frozen draft stays; G2 changes no pay)
  ok('⭐ payroll pull: Ana stays at the draft\'s $120 and Rob keeps $30 (fill-blank, as before G2)', cell(pay, 'Ana Example', '12/22').p === 120 && cell(pay, 'Rob Sample', '12/22').u === 30, pay.cells);
  ok('⭐ …Sid, new in the final, is filled ($25) and Bea keeps his $38', cell(pay, 'Sid Runner', '12/22').u === 25 && cell(pay, 'Bea Test', '12/21').u === 38, pay.cells);
  ok('⛔ the box lists both nights, each person with the sheet\'s amount and the saved one; Rob is "not in the saved night"', JSON.stringify(pay.differs) === JSON.stringify([
    { lb: '12/21', t: WHY + 'Bea Test, Unpaid $38.00 on the sheet, $35.00 in the saved night' },
    { lb: '12/22', t: WHY + 'Ana Example, Paid $120.00 on the sheet, $165.00 in the saved night; Rob Sample, Unpaid $30.00 on the sheet, not in the saved night' },
  ]), pay.differs);
  // (1/1/27: and the busser pools he typed, busserPools: check-tips-pools.)
  ok('⭐ nothing G2 notes is saved: every save is just cells, adds and the busser pools he typed', G.every((a) => a.saves.every((v) => Object.keys(v).sort().join() === 'adds,busserPools,cells')), G.map((a) => a.saves.map((v) => Object.keys(v))));
  ok('…and it is not a check-before-payroll ⚠ on the date (box only)', !Object.keys(pay.byDay).length, pay.byDay);
}

console.log('\n2. Only nights whose chosen entry is final');
{
  const [a] = await sheet([{ log: [entry('12/23/2026', '2026-12-24T03:00:00Z', { draft: true, servers: [{ name: 'Ana Example', remaining: 90 }] })] }], { preCells: { 'Ana Example': { '12/23': { p: 70 } } } });
  ok('⛔ a draft-only night is not compared, however the sheet differs ($70 on the sheet, a $90 draft)', !a.differs.length && cell(a, 'Ana Example', '12/23').p === 70, { differs: a.differs, cells: a.cells });
  const [b] = await sheet([{ log: [entry('12/23/2026', '2026-12-24T03:00:00Z', { servers: [{ name: 'Ana Example', remaining: 150 }] }), entry('12/23/2026', '2026-12-24T05:00:00Z', { draft: true, servers: [{ name: 'Ana Example', remaining: 999 }] })] }], { preCells: { 'Ana Example': { '12/23': { p: 999 } } } });
  ok('⛔ a final beats a newer draft (tipsPull\'s own choice): compared with the final\'s $150, never the draft', JSON.stringify(b.differs) === JSON.stringify([{ lb: '12/23', t: WHY + 'Ana Example, Paid $999.00 on the sheet, $150.00 in the saved night' }]), b.differs);
  const [c] = await sheet([{ log: [final] }], { preCells: { 'Kim Typed': { '12/24': { p: 40 } } } });
  ok('a night with no entry at all is not compared (hand-typed 12/24)', !c.differs.some((d) => d.lb === '12/24'), c.differs);
  const [d] = await sheet([{ log: [{ ...final, practice: true }] }], { preCells: { 'Ana Example': { '12/22': { p: 1 } } } });
  ok('a practice-only night is not compared (tipsPull skips it outright)', !d.differs.length, d.differs);
}

console.log('\n3. Only what the pull writes');
{
  const night = entry('12/23/2026', '2026-12-24T03:00:00Z', { servers: [{ name: 'Ana Example', remaining: 100 }], pools: { busser: 60 } });
  const [a, b] = await sheet([{ log: [night] }, { edit: ['Busser Pool', '12/23', 'u', 45] }], { preCells: { 'Eve Sample': { '12/23': { w: 75 } }, 'Ana Example': { '12/23': { w: 50 } } } });
  ok('(harness) the pull set the pool row to the log\'s $60 and filled Ana\'s Paid beside her W', cell(a, 'Busser Pool', '12/23').u === 60 && cell(a, 'Ana Example', '12/23').p === 100 && cell(a, 'Ana Example', '12/23').w === 50, a.cells);
  ok('⭐ a wedding W is never compared (Eve has only a W on a saved night; Ana\'s W beside her Paid)', !a.differs.length, a.differs);
  ok('⭐ the Busser Pool row is never compared, even typed over ($45 vs the log\'s $60)', !b.differs.length, b.differs);
  const live = entry('12/24/2026', '2026-12-25T03:00:00Z', { source: 'pos', servers: [{ name: 'Ann Live', remaining: 120 }], direct: [{ name: 'Ann Live', role: 'Server', tips: 25, own: true }, { name: 'Bo Busser', role: 'Busser', tips: 10 }] });
  const [l1, l2] = await sheet([{ log: [live] }, { edit: ['Ann Live', '12/24', 'p', 120] }]);
  ok('(harness) a LIVE register night fills one Paid sum ($145 = $120 + her own $25) and Bo\'s typed $10 as Unpaid', cell(l1, 'Ann Live', '12/24').p === 145 && cell(l1, 'Bo Busser', '12/24').u === 10 && !l1.differs.length, l1.cells);
  ok('⛔ …and the saved night is that sum, so $120 typed over it shows "$145.00 in the saved night"', JSON.stringify(l2.differs) === JSON.stringify([{ lb: '12/24', t: WHY + 'Ann Live, Paid $120.00 on the sheet, $145.00 in the saved night' }]), l2.differs);
  const twice = entry('12/25/2026', '2026-12-26T03:00:00Z', { servers: [{ name: 'Cal Twice', remaining: 100 }, { name: 'Cal Twice', remaining: 20 }] });
  const [t] = await sheet([{ log: [twice] }]);
  ok('⭐ the saved night is what the fill writes: a server listed twice gets the first $100, and that is no difference (sweep H is its own fix)', cell(t, 'Cal Twice', '12/25').p === 100 && !t.differs.length, { cells: t.cells, differs: t.differs });
  const [r] = await sheet([{ log: [final] }], { preCells: { 'Ana Example': { '12/22': { p: 165.004 } }, 'Sid Runner': { '12/22': { u: 25.01 } } } });
  ok('amounts are compared to the cent: $165.004 is $165.00; $25.01 is not $25.00', JSON.stringify(r.differs) === JSON.stringify([{ lb: '12/22', t: WHY + 'Sid Runner, Unpaid $25.01 on the sheet, $25.00 in the saved night' }]), r.differs);
}

console.log('\n4. A person on the sheet whom the saved night does not list, or a saved amount missing from the sheet');
{
  const [, a] = await sheet([{ log: [final] }, { edit: ['Kim Typed', '12/22', 'p', 40] }]);
  ok('⛔ someone typed onto a saved night: "not in the saved night"', JSON.stringify(a.differs) === JSON.stringify([{ lb: '12/22', t: WHY + 'Kim Typed, Paid $40.00 on the sheet, not in the saved night' }]), a.differs);
  const [, b] = await sheet([{ log: [final] }, { edit: ['Ana Example', '12/22', 'p', 0] }]);
  ok('⛔ a saved amount cleared off the sheet: "Paid empty on the sheet, $165.00 in the saved night"', JSON.stringify(b.differs) === JSON.stringify([{ lb: '12/22', t: WHY + 'Ana Example, Paid empty on the sheet, $165.00 in the saved night' }]), b.differs);
}

console.log('\n5. Someone he took out of the period is not compared');
{
  const [, a] = await sheet([{ log: [final] }, { takeOut: 'Ana Example' }]);
  ok('(harness) "take out of this pay period" removed Ana\'s tips', !a.cells['Ana Example'], a.cells);
  ok('⭐ …and the box does not list her as missing (he took her out on purpose)', !a.differs.length, a.differs);
}

console.log('\n6. A night saved again after it was pulled');
{
  const resaved = { ...final, savedAt: '2026-12-23T06:00:00Z', servers: [{ name: 'Ana Example', remaining: 175 }] };
  const [a, b, c, d] = await sheet([{ log: [final] }, { log: [resaved] }, { log: [resaved] }, { refuse: 401 }]);
  ok('(harness) the first pull filled Ana $165; the second filled nothing (fill-blank)', cell(a, 'Ana Example', '12/22').p === 165 && cell(b, 'Ana Example', '12/22').p === 165, b.cells);
  ok('⛔ the box lists the night: $165.00 on the sheet, $175.00 in the saved night', JSON.stringify(b.differs) === JSON.stringify([{ lb: '12/22', t: WHY + 'Ana Example, Paid $165.00 on the sheet, $175.00 in the saved night' }]), b.differs);
  ok('⛔ the tab is redrawn for it, though nothing was filled and no other flag changed', b.redraws === 1 && !b.status.some((x) => /Pulled \d/.test(x.s)), { redraws: b.redraws, status: b.status });
  ok('…and not again when the same log is pulled', c.redraws === 0, c.redraws);
  ok('⭐ a refused read keeps the last good read\'s saved nights (they describe the nights still on the sheet)', JSON.stringify(d.savedNights) === JSON.stringify(c.savedNights) && JSON.stringify(d.differs) === JSON.stringify(c.differs), d.savedNights);
}

console.log('\n7. Every amount, both columns, and the order');
{
  const both = entry('12/26/2026', '2026-12-27T03:00:00Z', { servers: [{ name: 'Zoe Last', remaining: 10 }], bartenders: [{ name: 'Al First', tipReceived: 20 }], direct: [{ name: 'Al First', role: 'Bartender', tips: 5 }] });
  const [a] = await sheet([{ log: [both] }], { preCells: { 'Al First': { '12/26': { p: 6, u: 21 } }, 'Zoe Last': { '12/26': { p: 11 } } } });
  ok('⛔ Paid and Unpaid are each compared, names in order (Al before Zoe)', JSON.stringify(a.differs) === JSON.stringify([{ lb: '12/26', t: WHY + 'Al First, Paid $6.00 on the sheet, $5.00 in the saved night; Al First, Unpaid $21.00 on the sheet, $20.00 in the saved night; Zoe Last, Paid $11.00 on the sheet, $10.00 in the saved night' }]), a.differs);
  const [n] = await sheet([{ log: [mon, final] }]);
  ok('a sheet pulled straight from saved nights lists nothing', !n.differs.length, n.differs);
}

console.log('\n8. Before any good read');
{
  const [a] = await sheet([{ refuse: 401 }], { preCells: { 'Ana Example': { '12/22': { p: 120 } } } });
  ok('no saved nights yet → nothing to compare, and no crash', a.savedNights === null && !a.differs.length, a);
}

console.log('\n9. G2 is display only: every pull in this file again, on the page without it');
ok('(harness) no step of any run above threw (a pull, a hand edit, taking someone out, the box)', !THREW.length, THREW.slice(0, 2));
if (OFF) {
  const diff = [];
  for (const [steps, preCells, out] of TRACE) {
    const off = view(await sheet(steps, { preCells, code: OFF }));
    if (off !== out) diff.push({ steps: steps.length, first: JSON.stringify(steps[0]).slice(0, 80) });
  }
  ok(`⭐ all ${TRACE.length} runs leave byte-identical cells, adds, save payloads and status lines with and without G2`, TRACE.length >= 16 && !diff.length, diff.slice(0, 3));
} else ok('⭐ the page without G2 can be built (four marked lines)', false);

// ── the box on the Tips tab: tipsHTML with the real tipsCheckBanner and the real esc ──────────────────────────────────
function world({ cells = {}, savedNights = null, hoursOut = {} } = {}) {
  const ctx = {};
  new Function('ctx', `
    ${grabConst('TIP_SECTIONS')}
    ${grabConst('TIP_SEC_LABEL')}
    ${grabConst('TIP_SECTION_FROM_DEPT')}
    ${grabConst('TIP_DEPT_CHOICES')}
    let staffS={people:{},aliases:{}};
    let tipsState={loaded:true,view:'tips',start:new Date(2026,11,14),end:new Date(2026,11,27),cells:${JSON.stringify(cells)},busserSplitByDay:{},busserSplit:{},adds:{},moves:{},hoursOut:${JSON.stringify(hoursOut)},savedNights:${JSON.stringify(savedNights)}};
    ${grab('esc')}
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
    ${grab('tipsCheckBanner')}
    ${src.includes('function tipsStatusSpan(') ? grab('tipsKeptErrs') + grab('tipsStatusSpan') : ''}
    ${grab('tipsPullSaidHTML')}${grab('tipPoolsTyped')}${grab('tipPoolSaved')}${grab('tipPoolNow')}${grab('tipsHTML')}
    ctx.html=tipsHTML;
  `)(ctx);
  return ctx.html();
}
const boxOf = (html) => {
  const i = html.indexOf('<div data-check-nights'); if (i < 0) return '';
  const re = /<div\b|<\/div>/g; re.lastIndex = i; let d = 0, m;
  while ((m = re.exec(html))) { d += m[0] === '</div>' ? -1 : 1; if (!d) return html.slice(i, m.index + 6); }
  return html.slice(i);
};
console.log('\n10. The check-before-payroll box');
{
  const pay = G[2];
  const html = world({ cells: pay.cells, savedNights: pay.savedNights });
  const box = boxOf(html);
  const rows = [...box.matchAll(/<div data-check-differs style="margin-top:4px">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
  ok('⛔ the box says "Check before payroll" and lists each night that differs, the night in bold', /⚠ Check before payroll/.test(box) && JSON.stringify(rows) === JSON.stringify([
    '<b>12/21</b> ' + WHY + 'Bea Test, Unpaid $38.00 on the sheet, $35.00 in the saved night',
    '<b>12/22</b> ' + WHY + 'Ana Example, Paid $120.00 on the sheet, $165.00 in the saved night; Rob Sample, Unpaid $30.00 on the sheet, not in the saved night',
  ]), rows);
  ok('⭐ box only: no date carries a check-before-payroll ⚠ for it', !/data-check-night title=/.test(html));
  const plain = world({ cells: pay.cells, savedNights: null });
  ok('⭐ …and outside the box the tab is byte-identical with and without it (no colour on any cell)', html.replace(box, '') === plain && !boxOf(plain), { with: html.length - box.length, without: plain.length });
  const odd = 'Zed <i>"Q"</i> & Co';
  const e = world({ cells: { [odd]: { '12/22': { p: 5 } } }, savedNights: { '12/22': {} } });
  const eb = boxOf(e);
  ok('⛔ through esc(): a name with < > " & is shown as text, never as markup', eb.includes('Zed &lt;i&gt;&quot;Q&quot;&lt;/i&gt; &amp; Co, Paid $5.00 on the sheet, not in the saved night') && !eb.includes('<i>'), eb);
  const none = world({ cells: pay.cells, savedNights: { '12/21': { 'Bea Test': { u: 38 } }, '12/22': { 'Ana Example': { p: 120 }, 'Rob Sample': { u: 30 }, 'Sid Runner': { u: 25 } } } });
  ok('nothing differs → no box (the tab is as it was)', !boxOf(none), boxOf(none));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
