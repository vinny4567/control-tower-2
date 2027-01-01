// tipsPull SKIPS PRACTICE-MODE TIP-OUT LOG ENTRIES — Vinny, 11/20/26.
//
//     node tools/check-tips-pull-practice.mjs
//
// The register will start saving practice nights into the same tip-out log the
// calculator writes to. tipsPull prefers the newest finalized entry per date — without a
// skip, a `practice:true` entry (typically no bussers/runners clocked in) would REPLACE a
// real calculator night in Vinny's pay the moment it is newer. Practice entries are
// skipped OUTRIGHT, never merely out-aged by a newer real one.
//
// RUN, not read — lifts the real tipsPull() and runs it against a stubbed fetch.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// G2 (Jarvis, 12/24): the page WITHOUT G2 is this page with its four lines marked "// G2 (display only)" taken out. G2
// is display only, so at the end every tipsPull run below goes again on that page and must leave the same cells, saves
// and status lines (tools/check-tips-saved-night.mjs pins G2 itself).
const G2 = '// G2 (display only)';
const OFF = src.includes(G2) ? src.split('\n').filter((l) => !l.includes(G2)).join('\n') : null;
const TRACE = [];

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };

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

// A fixed fortnight: Monday 11/2/26 → Sunday 11/15/26.
async function run(log, code = src) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey', code)}
      ${grab('tipCanon', code)}
      let tipsState={loaded:false,start:new Date(2026,10,2),end:new Date(2026,10,15),cells:{},adds:{},gen:1};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[];            // nobody pre-placed — irrelevant to this test
      const tipBaseSection=()=>null;
      const tipsActive=()=>false;
      const document={getElementById(){return null;}};
      let savedSoonCalled=false; const tipsSaveSoon=()=>{savedSoonCalled=true;};
      let statusCalls=[]; const tipsSetStatus=(s)=>{statusCalls.push(s);};
      ${grab('tipEnsureRange', code)}
      ${grab('tipDays', code)}
      ${grab('tipDayLabel', code)}
      ${grab('tipCell', code)}
      ${grab('tipSetComp', code)}
      const TIPS_LOG_URL='x'; const TIPS_LOG_KEY=()=>''; const fetch=async (url)=>({ok:true,status:200,json:async()=>(${JSON.stringify({ log })})}); const schedFetch=(...a)=>fetch(...a);
      ${grab('tipsCheckNights', code)}${grab('tipISO', code)}${grab('tipPoolsTyped', code)}
      ${grab('tipsPull', code)}
      await tipsPull(false);
      ctx.cells=tipsState.cells;ctx.statusCalls=statusCalls;ctx.savedSoonCalled=savedSoonCalled;
    })();
  `)(ctx);
  if (code === src) TRACE.push([log, JSON.stringify({ cells: ctx.cells, status: ctx.statusCalls, saved: ctx.savedSoonCalled })]);
  return ctx;
}

{
  // a calculator entry (final) plus a NEWER practice entry on the SAME date → the
  // calculator's numbers are pulled, the practice entry never even competes on recency.
  const log = [
    { date: '11/3/2026', savedAt: '2026-11-03T20:00:00Z', draft: false, servers: [{ name: 'Amy Server', remaining: 120 }] },
    { date: '11/3/2026', savedAt: '2026-11-03T23:00:00Z', draft: false, practice: true, servers: [{ name: 'Amy Server', remaining: 999 }] },
  ];
  const ctx = await run(log);
  ok('⛔ a calculator entry survives a NEWER practice entry on the same date — practice never wins on recency', ctx.cells['Amy Server'] && ctx.cells['Amy Server']['11/3'] && ctx.cells['Amy Server']['11/3'].p === 120);
}
{
  // a practice-ONLY date pulls nothing at all for that date
  const log = [
    { date: '11/5/2026', savedAt: '2026-11-05T20:00:00Z', draft: false, practice: true, servers: [{ name: 'Nobody Real', remaining: 500 }] },
  ];
  const ctx = await run(log);
  ok('⛔ a practice-only date pulls nothing — no row, no cell, nothing to accidentally pay', !ctx.cells['Nobody Real']);
}
{
  // an older practice entry does not get preferred over an older-but-real one either —
  // sanity check that the skip is unconditional, not merely a tiebreak
  const log = [
    { date: '11/4/2026', savedAt: '2026-11-04T10:00:00Z', draft: false, practice: true, servers: [{ name: 'Decoy', remaining: 1 }] },
    { date: '11/4/2026', savedAt: '2026-11-04T09:00:00Z', draft: false, servers: [{ name: 'Real Night', remaining: 88 }] },
  ];
  const ctx = await run(log);
  ok('⛔ the real (older) entry is pulled even though a practice entry for the same date is present', ctx.cells['Real Night'] && ctx.cells['Real Night']['11/4'].p === 88);
  ok('…and the practice entry contributes nothing', !ctx.cells['Decoy']);
}
{
  // no practice entries at all → unaffected, normal behavior
  const log = [
    { date: '11/6/2026', savedAt: '2026-11-06T20:00:00Z', draft: false, servers: [{ name: 'Plain Night', remaining: 45 }] },
  ];
  const ctx = await run(log);
  ok('a period with no practice entries at all pulls exactly as before', ctx.cells['Plain Night'] && ctx.cells['Plain Night']['11/6'].p === 45);
}

// ── THE MICROS IMPORT'S BUSSER SPLIT SKIPS PRACTICE NIGHTS TOO (Jarvis, 11/20/26) ────────
// tipsComputeBusserSplit reads the nightly busser pool from the SAME log. A practice entry
// that won "newest" for a date would have its pool divided among real bussers' pay.
{
  const split = new Function(`${grab('tipsComputeBusserSplit')}\nreturn tipsComputeBusserSplit;`)();
  const shifts = [
    { md: '11/3', name: 'Bea Bus', after330: 4 },
    { md: '11/3', name: 'Cal Bus', after330: 4 },
    { md: '11/5', name: 'Bea Bus', after330: 5 },
  ];
  const log = [
    { date: '11/3/2026', savedAt: '2026-11-03T22:00:00Z', pools: { busser: 100 } },
    { date: '11/3/2026', savedAt: '2026-11-03T23:30:00Z', practice: true, pools: { busser: 999 } },   // NEWER, practice
    { date: '11/5/2026', savedAt: '2026-11-05T22:00:00Z', practice: true, pools: { busser: 80 } },    // practice-only night
  ];
  const { split: s, byDay } = split(shifts, log);
  ok('⛔ a newer PRACTICE pool never replaces the real night\'s pool — 11/3 splits the calculator\'s $100, not $999', byDay['11/3'] && byDay['11/3']['Bea Bus'] === 50 && byDay['11/3']['Cal Bus'] === 50);
  ok('⛔ a practice-only night produces no split at all', !byDay['11/5']);
  ok('…so the period totals carry only real money ($50 each)', s['Bea Bus'] === 50 && s['Cal Bus'] === 50);
  const { byDay: plain } = split(shifts, [{ date: '11/5/2026', savedAt: 'x', pools: { busser: 80 } }]);
  ok('a non-practice night splits exactly as before', plain['11/5'] && plain['11/5']['Bea Bus'] === 80);
}

// ── G2 is display only: every tipsPull run above, again on the page without G2 (Jarvis's condition, 12/24) ─────────
if (OFF) {
  const diff = [];
  for (const [args, out] of TRACE) { const o = await run(args, OFF); if (JSON.stringify({ cells: o.cells, status: o.statusCalls, saved: o.savedSoonCalled }) !== out) diff.push(JSON.stringify(args).slice(0, 80)); }
  ok(`⭐ G2 is display only: all ${TRACE.length} pulls here leave the same cells, status and save without it`, TRACE.length >= 4 && !diff.length, diff.slice(0, 2));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
