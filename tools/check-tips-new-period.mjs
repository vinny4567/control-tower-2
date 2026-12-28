// A NEW PAY PERIOD OPENS EMPTY, NEVER ON ANOTHER DAY'S SHEET (Jarvis's Tips sweep C; Vinny's Work on now, 12/27).
//
//     node tools/check-tips-new-period.mjs
//
// When a period had no saved sheet of its own, the Tips tab loaded the one saved under the day BEFORE its start. That was
// for one fortnight, Nov 2–15 2026, whose key had moved by a day with the clock change. Since free dates (12/01) a look at
// one Sunday on its own is saved under that Sunday, so the pay period starting the next morning opened on it: that Sunday
// was paid in both periods, and no column on screen showed it. And a period whose own sheet could not be READ (a dropped
// connection) opened on it too, and the next save wrote it over the real one.
//
// RUN, not read: the real tipsInit, kvGetOrLegacy and the key functions, on a made-up store. Made-up names only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (!c && got !== undefined ? '  → ' + JSON.stringify(got) : '')); };
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0;
  for (let k = src.indexOf('{', src.indexOf(')', i)); k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1) + '\n'; }
  }
  throw new Error('unbalanced ' + name);
};

// Open from–to on a store. fail = the keys whose read fails. → what the sheet holds, which keys were read, any save.
async function open(from, to, store, fail = []) {
  return new Function('store', 'fail', `
    return (async () => {
      const KV_FAIL={failed:1}; ${grab('kvFailed')}
      const reads=[], saves=[], status=[];
      const kvGet=async(k)=>{reads.push(k);if(fail.includes(k))return KV_FAIL;return store[k]?JSON.parse(JSON.stringify({v:store[k]})):null;};
      const TIP_RANGE_LS='r', localStorage={getItem:()=>null,setItem(){},removeItem(){}};
      let tipsState={}, tipsGen=0, tipsPulledAt=0;
      const tipsFetchIgnore=async()=>{}, tipsActive=()=>false, tipsRedraw=()=>{}, tipsSetStatus=(s)=>{status.push(s);};
      const tipMigrateCells=()=>false, tipCleanAdds=()=>false, tipsSaveSoon=()=>{saves.push(1);};
      const tipsPull=async()=>{}, tipsPullWeddings=async()=>{}, tipsPullWeddingHours=async()=>{}, tipsScanTimesheets=async()=>{};
      ${['tipISO', 'tipParseISO', 'tipCurrentPeriod', 'tipEnsureRange', 'tipPeriodKey', 'tipHoursKey', 'tipLegacyKey', 'kvGetOrLegacy', 'tipsInit'].map(grab).join('')}
      tipsState.start=tipParseISO(${JSON.stringify(from)}); tipsState.end=tipParseISO(${JSON.stringify(to)});
      await tipsInit();
      return {cells:tipsState.cells,adds:tipsState.adds,hours:tipsState.hours,split:tipsState.busserSplit,byDay:tipsState.busserSplitByDay,
        punches:tipsState.punches,loaded:!!tipsState.loaded,loadFailed:!!tipsState.loadFailed,reads,saves:saves.length,status};
    })();`)(store, fail);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Sunday 12/27 looked at on its own, and saved: its tips, its hours, its busser split.
const sunday = {
  ct_tips_2026_12_27: { cells: { 'Ana Example': { '12/27': { p: 175 } } }, adds: { Server: ['Ana Example'] } },
  ct_hours_2026_12_27: { hours: { 'Ana Example': { Server: { h: 6, r: 9 } } }, busserSplit: { 'Cal Sample': 40 }, busserSplitByDay: { '12/27': { 'Cal Sample': 40 } }, punches: [{ n: 'Ana Example' }] },
};

console.log('The pay period that starts the next morning, Dec 28 – Jan 10, with nothing saved in it yet');
{
  const r = await open('2026-12-28', '2027-01-10', sunday);
  ok('it opens', r.loaded && !r.loadFailed, r);
  ok('⛔ no tips from Sunday 12/27', same(r.cells, {}), r.cells);
  ok('⛔ nobody carried over from it', same(r.adds, {}), r.adds);
  ok('⛔ no hours from it', same(r.hours, {}), r.hours);
  ok('⛔ no busser shares and no punches from it', same([r.split, r.byDay, r.punches], [{}, {}, []]), [r.split, r.byDay, r.punches]);
  ok('it reads its own two sheets and no other', same(r.reads, ['ct_tips_2026_12_28', 'ct_hours_2026_12_28']), r.reads);
}
console.log('\nThe same period, when its own sheet cannot be read');
{
  const own = { ...sunday, ct_tips_2026_12_28: { cells: { 'Ana Example': { '12/29': { p: 130 } } }, adds: {} } };
  const r = await open('2026-12-28', '2027-01-10', own, ['ct_tips_2026_12_28']);
  ok('⛔ it stops and says so: not loaded, so nothing can be saved over the real sheet', !r.loaded && r.loadFailed, { loaded: r.loaded, loadFailed: r.loadFailed, cells: r.cells });
  ok('…with the store message', r.status.some((s) => /Could not reach the store/.test(s)), r.status);
  const h = await open('2026-12-28', '2027-01-10', { ...own }, ['ct_hours_2026_12_28']);
  ok('⛔ the same when only its hours cannot be read', !h.loaded && h.loadFailed, { loaded: h.loaded, hours: h.hours });
}
console.log('\nEverything else loads as before');
{
  const own = { ...sunday, ct_tips_2026_12_28: { cells: { 'Ana Example': { '12/29': { p: 130 } } }, adds: {} } };
  const r = await open('2026-12-28', '2027-01-10', own);
  ok('a period with its own sheet opens on it', same(r.cells, { 'Ana Example': { '12/29': { p: 130 } } }), r.cells);
  const s = await open('2026-12-27', '2026-12-27', sunday);
  ok('the Sunday on its own still opens on its own sheet', same(s.cells, sunday.ct_tips_2026_12_27.cells) && s.hours['Ana Example'].Server.h === 6, s);
}
console.log('\nThe one fortnight the fallback was written for, Nov 2–15 2026');
{
  const old = { ct_tips_2026_11_1: { cells: { 'Ana Example': { '11/3': { p: 90 } } }, adds: {} }, ct_hours_2026_11_1: { hours: { 'Ana Example': { Server: { h: 5, r: 9 } } } } };
  const r = await open('2026-11-02', '2026-11-15', old);
  ok('still opens on what was typed before its key moved, tips and hours', same(r.cells, old.ct_tips_2026_11_1.cells) && same(r.hours, old.ct_hours_2026_11_1.hours), r);
  const both = { ...old, ct_tips_2026_11_2: { cells: { 'Ana Example': { '11/3': { p: 95 } } }, adds: {} } };
  ok('its own sheet wins once it has one', same((await open('2026-11-02', '2026-11-15', both)).cells, both.ct_tips_2026_11_2.cells));
  const f = await open('2026-11-02', '2026-11-15', both, ['ct_tips_2026_11_2']);
  ok('⛔ its own sheet could not be read: it stops, and does not open on the older copy', !f.loaded && f.loadFailed, { loaded: f.loaded, cells: f.cells });
}
console.log('\nEvery pay period from Mar 23 2026 to the end of 2028, with a sheet saved under the day before it');
{
  const key = (d) => d.getFullYear() + '_' + (d.getMonth() + 1) + '_' + d.getDate(), iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const took = []; let n = 0;
  for (let i = 0; ; i++) {
    const a = new Date(2026, 2, 23 + i * 14), z = new Date(2026, 2, 36 + i * 14), b = new Date(2026, 2, 22 + i * 14);
    if (a.getFullYear() > 2028) break;
    n++;
    const r = await open(iso(a), iso(z), { ['ct_tips_' + key(b)]: { cells: { 'Ana Example': { x: { p: 1 } } } } });
    if (Object.keys(r.cells || {}).length) took.push(iso(a));
  }
  ok(`⛔ of ${n}, only the Nov 2 2026 one takes it`, n === 73 && same(took, ['2026-11-02']), { n, took: took.length + ' periods', first: took.slice(0, 3) });
}
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
