// tipsPull AT CUTOVER — direct + day-party tips → UNPAID (UPT) on LIVE register nights only.
//
//     node tools/check-tips-pull-cutover.mjs
//
// Vinny 11/29 (his words to Jarvis): day-party tips "Yes at cutover, right now dont change
// anything in the calculator the way we do it now"; all other direct tips "Yes, at cutover".
// Board item cut-direct-tips-upt. The gate is PER LOG ENTRY: source 'pos' and not practice.
// Every calculator night (no source) and every practice night keeps the 8/24 rule: direct → Paid,
// party[] not read.
//
// RUN, not read — lifts the real tipsPull() and its helpers and runs them against a stubbed
// fetch and a stubbed Staff list. Made-up names only (public repo).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// G2 (Jarvis, 12/24): the page WITHOUT G2 is this page with its four lines marked "// G2 (display only)" taken out. G2
// is display only, so at the end every tipsPull run below goes again on that page and must leave the same cells, saves
// and status lines (tools/check-tips-saved-night.mjs pins G2 itself).
const G2 = '// G2 (display only)';
const OFF = src.includes(G2) ? src.split('\n').filter((l) => !l.includes(G2)).join('\n') : null;
const TRACE = [];

let bad = 0;
const ok = (t, c, extra) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || extra === undefined ? '' : '  → ' + JSON.stringify(extra))); };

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

// Staff: Ann Alpha (register #11), Ben Beta (#12), and a SECOND "Ann Alpha"-named person is not
// on Staff. "Cy Gamma" is on Staff with #13. Nobody carries #99.
const STAFF = {
  'ann alpha': { name: 'Ann Alpha', register: { emp_id: 11 } },
  'ben beta': { name: 'Ben Beta', register: { emp_id: 12 } },
  'cy gamma': { name: 'Cy Gamma', register: { emp_id: 13 } },
};

// A fixed fortnight: Monday 11/2/26 → Sunday 11/15/26.
async function run(log, code = src) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      const staffS={people:${JSON.stringify(STAFF)},aliases:{}};
      ${grab('staffKeyOf', code)}
      ${grab('staffResolveForTips', code)}
      ${grab('tipsStaffByEmpId', code)}
      ${grab('tipsPosPersonName', code)}
      ${grab('tipNormKey', code)}
      ${grab('tipCanon', code)}
      let tipsState={loaded:false,start:new Date(2026,10,2),end:new Date(2026,10,15),cells:{},adds:{},gen:1};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[];
      const tipBaseSection=()=>null;
      const tipsActive=()=>false;
      const document={getElementById(){return null;}};
      const tipsSaveSoon=()=>{};
      let statusCalls=[]; const tipsSetStatus=(s,c)=>{statusCalls.push(s);};
      ${grab('tipEnsureRange', code)}
      ${grab('tipDays', code)}
      ${grab('tipDayLabel', code)}
      ${grab('tipCell', code)}
      ${grab('tipSetComp', code)}
      const TIPS_LOG_URL='x'; const TIPS_LOG_KEY=()=>''; const fetch=async (url)=>({ok:true,status:200,json:async()=>(${JSON.stringify({ log })})}); const schedFetch=(...a)=>fetch(...a);
      ${grab('tipsPartyName', code)}
      ${grab('tipsPullLiveNight', code)}
      ${grab('tipsCheckNights', code)}${grab('tipISO', code)}${grab('tipPoolsTyped', code)}
      ${grab('tipsPull', code)}
      await tipsPull(false);
      ctx.cells=tipsState.cells;ctx.status=statusCalls[statusCalls.length-1]||'';ctx.adds=tipsState.adds;
    })();
  `)(ctx);
  if (code === src) TRACE.push([log, JSON.stringify({ cells: ctx.cells, status: ctx.status, adds: ctx.adds })]);
  return ctx;
}
const C = (ctx, n, lb) => (ctx.cells[n] && ctx.cells[n][lb]) || {};

// The same night's numbers, three ways: a calculator entry, a practice POS entry, a LIVE POS entry.
const night = (extra) => ({
  date: '11/3/2026', savedAt: '2026-11-03T23:00:00Z',
  servers: [{ name: 'Ann Alpha', tips: 150, remaining: 120 }],
  runners: [{ name: 'Rob Runner', tipReceived: 15 }],
  bartenders: [{ name: 'Bea Bar', tipReceived: 20 }],
  pools: { runner: 15, bar: 20, busser: 30 },
  direct: [
    { name: 'Ann Alpha', role: 'Server', tips: 25 },
    { name: 'Bea Bar', role: 'Bartender', tips: 10 },
    { name: 'Rob Runner', role: 'Runner', tips: 5 },
  ],
  party: [
    { name: 'Ann Alpha', role: 'Server', emp_id: 11, tips: 70, type: 'remaining' },
    { name: 'Bea Bar', role: 'Bartender', emp_id: null, tips: 20, type: 'total' },
    { name: 'Bo Busser', role: 'Busser', emp_id: null, tips: 40.33, type: 'tipout' },
  ],
  partyTotal: 130.35,
  ...extra,
});

async function suite(code, label) {
  const r = {};
  // ── 1. a CALCULATOR entry (no source) → the 8/24 rule, unchanged ─────────────────────────
  {
    const ctx = await run([night({})], code);
    r.calcServer = C(ctx, 'Ann Alpha', '11/3');
    r.calcBar = C(ctx, 'Bea Bar', '11/3');
    r.calcRunner = C(ctx, 'Rob Runner', '11/3');
    r.calcBusser = C(ctx, 'Bo Busser', '11/3');
    r.calcStatus = ctx.status;
  }
  // ── 2. a PRACTICE register entry → skipped outright (as today) ───────────────────────────
  {
    const ctx = await run([night({ source: 'pos', practice: true })], code);
    r.pracCells = Object.keys(ctx.cells).filter(n => n !== 'Busser Pool').length;
  }
  // ── 2b. a practice register night AND a calculator night on the same date → the calculator
  //       night wins and keeps direct → Paid (practice never decides the rule for a date)
  {
    const ctx = await run([night({}), night({ source: 'pos', practice: true, savedAt: '2026-11-03T23:59:00Z' })], code);
    r.mixServer = C(ctx, 'Ann Alpha', '11/3');
  }
  // ── 2c. DEFENCE IN DEPTH: with tipsPull's up-front practice skip taken away, a practice POS
  //       entry must STILL book direct → Paid — the cutover gate itself refuses practice nights
  {
    const SKIP = "log.forEach(e=>{if(!e||!e.date||e.practice||e.draft)return;";
    if (!code.includes(SKIP)) throw new Error('practice-skip anchor missing');
    const ctx = await run([night({ source: 'pos', practice: true })], code.replace(SKIP, "log.forEach(e=>{if(!e||!e.date||e.draft)return;"));
    r.gateServer = C(ctx, 'Ann Alpha', '11/3');
    r.gateBusser = C(ctx, 'Bo Busser', '11/3');
  }
  // ── 3. a LIVE register entry → direct + party → Unpaid ──────────────────────────────────
  {
    const ctx = await run([night({ source: 'pos' })], code);
    r.liveServer = C(ctx, 'Ann Alpha', '11/3');
    r.liveBar = C(ctx, 'Bea Bar', '11/3');
    r.liveRunner = C(ctx, 'Rob Runner', '11/3');
    r.liveBusser = C(ctx, 'Bo Busser', '11/3');
    r.livePool = C(ctx, 'Busser Pool', '11/3');
    r.liveStatus = ctx.status;
    r.liveAdds = ctx.adds;
  }
  // ── 4. party shares MORE than partyTotal → that night's party is refused, shown ──────────
  {
    const ctx = await run([night({ source: 'pos', partyTotal: 100 })], code);
    r.overServer = C(ctx, 'Ann Alpha', '11/3');
    r.overBusser = C(ctx, 'Bo Busser', '11/3');
    r.overStatus = ctx.status;
  }
  // ── 4b. party rows with NO partyTotal at all → refused too (nothing to check against) ────
  {
    const e = night({ source: 'pos' }); delete e.partyTotal;
    const ctx = await run([e], code);
    r.noTotBusser = C(ctx, 'Bo Busser', '11/3');
  }
  // ── 5. emp_id join: the register number wins over the name ───────────────────────────────
  {
    const ctx = await run([night({
      source: 'pos', servers: [], runners: [], bartenders: [], direct: [],
      party: [
        { name: 'Benny B', role: 'Server', emp_id: 12, tips: 50 },        // nickname → #12 = Ben Beta
        { name: 'Cy Gamma', role: 'Busser', emp_id: 99, tips: 10 },      // #99 is nobody; "Cy Gamma" is #13 → kept apart
        { name: 'Dee Delta', role: 'Busser', emp_id: 77, tips: 5 },      // #77 nobody, name nobody → the name
        { name: 'Ann Alpha', role: 'Bartender', emp_id: null, tips: 6 }, // null → the name
      ],
      partyTotal: 71,
    })], code);
    r.empBen = C(ctx, 'Ben Beta', '11/3');
    r.empBenny = C(ctx, 'Benny B', '11/3');
    r.empCy = C(ctx, 'Cy Gamma', '11/3');
    r.empCy99 = C(ctx, 'Cy Gamma #99', '11/3');
    r.empDee = C(ctx, 'Dee Delta', '11/3');
    r.empAnn = C(ctx, 'Ann Alpha', '11/3');
    r.empStatus = ctx.status;
  }
  // ── 6. own:true rows (own card tips, paid from the drawer) stay PAID (Jarvis 12/04, mini f96e6ac).
  //       Same bartender, same night: an own row AND a typed row → p = own, u = typed + tip-out.
  {
    const ctx = await run([night({
      source: 'pos', party: [], partyTotal: 0,
      direct: [
        { name: 'Bea Bar', role: 'Bartender', tips: 12, own: true },
        { name: 'Bea Bar', role: 'Bartender', tips: 10 },
        { name: 'Rob Runner', role: 'Runner', tips: 4, own: true },
        { name: 'Rob Runner', role: 'Runner', tips: 3, own: true },
        { name: 'Ann Alpha', role: 'Server', tips: 25 },
      ],
    })], code);
    r.ownBar = C(ctx, 'Bea Bar', '11/3');
    r.ownRunner = C(ctx, 'Rob Runner', '11/3');
    r.ownServer = C(ctx, 'Ann Alpha', '11/3');
  }
  return r;
}

const r = await suite(src, 'real');

console.log('— calculator night (8/24 rule, unchanged)');
ok('server: Paid = remaining + own direct ($120 + $25 = $145), no Unpaid', r.calcServer.p === 145 && !r.calcServer.u, r.calcServer);
ok('bartender: tip-out → Unpaid $20, direct → Paid $10', r.calcBar.u === 20 && r.calcBar.p === 10, r.calcBar);
ok('runner: tip-out → Unpaid $15, direct → Paid $5', r.calcRunner.u === 15 && r.calcRunner.p === 5, r.calcRunner);
ok('party[] is NOT read on a calculator night — the busser gets nothing from it', !r.calcBusser.u && !r.calcBusser.p, r.calcBusser);
ok('no day-party note on a calculator night', !/day party/.test(r.calcStatus), r.calcStatus);

console.log('— practice register night');
ok('a practice POS night pulls nothing at all', r.pracCells === 0, r.pracCells);
ok('a calculator night beside a NEWER practice POS night keeps direct → Paid', r.mixServer.p === 145 && !r.mixServer.u, r.mixServer);
ok('the gate on its own: a practice POS night (skip removed) still books direct → Paid ($145)', r.gateServer.p === 145 && !r.gateServer.u, r.gateServer);
ok('…and still reads no party[]', !r.gateBusser.u, r.gateBusser);

console.log('— LIVE register night (after cutover)');
ok('server: Paid = remaining only ($120) — the direct tip comes OFF Paid', r.liveServer.p === 120, r.liveServer);
ok('server: Unpaid = direct $25 + day-party $70 = $95', r.liveServer.u === 95, r.liveServer);
ok('bartender: Unpaid = tip-out $20 + direct $10 + party $20 = $50, nothing Paid', r.liveBar.u === 50 && !r.liveBar.p, r.liveBar);
ok('runner: Unpaid = tip-out $15 + direct $5 = $20, nothing Paid', r.liveRunner.u === 20 && !r.liveRunner.p, r.liveRunner);
ok('busser: day-party share → Unpaid $40.33', r.liveBusser.u === 40.33 && !r.liveBusser.p, r.liveBusser);
ok('busser pool still reflects the log ($30)', r.livePool.u === 30, r.livePool);
ok('the floor-cents gap ($130.35 − $130.33 = $0.02) is SHOWN, paid to nobody', /11\/3 day party \$0\.02 not split/.test(r.liveStatus), r.liveStatus);
ok('a busser with only a party share gets a row (Busser section)', (r.liveAdds.Busser || []).includes('Bo Busser'), r.liveAdds);

console.log('— own card tips (own:true) stay Paid');
ok('bartender own $12 → Paid; typed $10 + tip-out $20 → Unpaid $30', r.ownBar.p === 12 && r.ownBar.u === 30, r.ownBar);
ok('runner: two own rows sum to Paid $7 (neither dropped); tip-out $15 → Unpaid', r.ownRunner.p === 7 && r.ownRunner.u === 15, r.ownRunner);
ok('server typed direct still → Unpaid $25, Paid = remaining $120', r.ownServer.p === 120 && r.ownServer.u === 25, r.ownServer);

console.log('— party shares over the total');
ok('shares $130.33 > total $100 → NO party pulled (busser gets nothing)', !r.overBusser.u, r.overBusser);
ok('…the server still gets the direct tip as Unpaid ($25), not the refused party share', r.overServer.u === 25 && r.overServer.p === 120, r.overServer);
ok('…and the refusal is shown', /11\/3 day party NOT pulled/.test(r.overStatus), r.overStatus);
ok('party rows with no partyTotal → refused', !r.noTotBusser.u, r.noTotBusser);

console.log('— emp_id join');
ok('#12 under a nickname pays Ben Beta (the register number wins)', r.empBen.u === 50, r.empBen);
ok('…and nothing lands under the nickname', !r.empBenny.u, r.empBenny);
ok('#99 (nobody) with the name of #13 is kept apart — never paid to Cy Gamma', !r.empCy.u && r.empCy99.u === 10, { cy: r.empCy, cy99: r.empCy99 });
ok('#77 (nobody) with an unknown name → the name', r.empDee.u === 5, r.empDee);
ok('emp_id null → the name, as today', r.empAnn.u === 6, r.empAnn);
ok('shares = total → no gap note', !/day party/.test(r.empStatus), r.empStatus);

// ── MUTANTS — each must turn at least one check red ─────────────────────────────────────────
console.log('\n— mutants');
const MUT = [
  ['gate ignores practice (any pos entry is live)', "if(e.source==='pos'&&e.practice!==true){", "if(e.source==='pos'){"],
  ['gate fires on every entry (calculator nights too)', "if(e.source==='pos'&&e.practice!==true){", "if(true){"],
  ['gate never fires', "if(e.source==='pos'&&e.practice!==true){", "if(false){"],
  ['live direct → Paid (old rule)', "else if(x)addU(tipCanon(x.name),x.tips,ROLE_SEC[x.role]);", "else if(x)add(P,tipCanon(x.name),x.tips,ROLE_SEC[x.role]);"],
  ['live server Paid keeps the direct tip', "add(P,n,(s.remaining!=null?s.remaining:s.tips)||0,'Server');", "add(P,n,((s.remaining!=null?s.remaining:s.tips)||0)+((e.direct||[]).filter(x=>!x.own&&tipCanon(x.name)===n).reduce((a,x)=>a+x.tips,0)),'Server');"],
  ['party not read', "party.forEach(x=>addU(tipsPartyName(x),x.tips,ROLE_SEC[x.role]));", ""],
  ['no over-total check', "if(sum>total+0.004)", "if(false)"],
  ['gap not shown', "if(gap>0)notes.push(", "if(false)notes.push("],
  ['party joined by name only', "party.forEach(x=>addU(tipsPartyName(x),", "party.forEach(x=>addU(tipCanon(x.name),"],
  ['emp_id with no Staff match trusts the name', "  const nm=tipsPosPersonName(eid,raw);\n  return nm===raw?tipCanon(raw):nm;", "  return tipCanon(raw);"],
  ['Unpaid written per part (fill-if-empty drops later parts)', "const addU=(nm,v,s)=>add(U,nm,v,s);", "const addU=(nm,v,s)=>{v=+v||0;if(nm&&v>0)putC(nm,lb,'u',v);};"],
  ['own:true → Unpaid (would pay own card tips twice)', "if(x&&x.own===true)add(P,", "if(false)add(P,"],
  ['own flag ignored the other way (every direct → Paid)', "if(x&&x.own===true)add(P,", "if(x)add(P,"],
  ['Paid written per part (fill-if-empty drops later parts)', "const add=(B,nm,v,s)=>{v=+v||0;if(!nm||!(v>0))return;B[nm]=r2((B[nm]||0)+v);", "const add=(B,nm,v,s)=>{v=+v||0;if(!nm||!(v>0))return;if(B===P){putC(nm,lb,'p',v);return;}B[nm]=r2((B[nm]||0)+v);"],
];
let killed = 0;
for (const [name, a, b] of MUT) {
  if (!src.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
  const code = src.replace(a, b);
  let m;
  try { m = await suite(code, name); } catch (e) { console.log('  ??    ' + name + ' crashed (' + e.message + ') — not counted'); bad++; continue; }
  const red =
    m.calcServer.p !== 145 || m.calcServer.u || m.calcBar.p !== 10 || m.calcBusser.u || m.pracCells !== 0 || m.mixServer.p !== 145 || m.gateServer.p !== 145 || m.gateServer.u || m.gateBusser.u ||
    m.liveServer.p !== 120 || m.liveServer.u !== 95 || m.liveBar.u !== 50 || m.liveRunner.u !== 20 || m.liveBusser.u !== 40.33 ||
    !/\$0\.02 not split/.test(m.liveStatus) || m.overBusser.u || !/NOT pulled/.test(m.overStatus) ||
    m.empBen.u !== 50 || m.empCy.u || m.empCy99.u !== 10 || m.empDee.u !== 5 || m.empAnn.u !== 6 ||
    m.ownBar.p !== 12 || m.ownBar.u !== 30 || m.ownRunner.p !== 7 || m.ownRunner.u !== 15 || m.ownServer.u !== 25;
  if (red) killed++; else bad++;
  console.log((red ? '  ok  ' : '  FAIL') + '  mutant killed: ' + name);
}
console.log(`  ${killed}/${MUT.length} mutants killed`);

// ── G2 is display only: every tipsPull run above, again on the page without G2 (Jarvis's condition, 12/24) ─────────
if (OFF) {
  const diff = [];
  for (const [args, out] of TRACE) { const o = await run(args, OFF); if (JSON.stringify({ cells: o.cells, status: o.status, adds: o.adds }) !== out) diff.push(JSON.stringify(args).slice(0, 80)); }
  ok(`⭐ G2 is display only: all ${TRACE.length} pulls here leave the same cells, status and adds without it`, TRACE.length >= 8 && !diff.length, diff.slice(0, 2));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
