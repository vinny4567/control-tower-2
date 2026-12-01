// TIPS DATE PICKER — free dates. Vinny 12/01: "for the tips date picker, let me freely select
// dates instead of it jumping to a 2 week period".
//
//     node tools/check-tips-free-dates.mjs
//
// RUN, not read: the real tipsSetStart / tipsSetEnd / tipsThisPeriod and the real save-key
// functions are lifted out of index.html. Before: picking a From reset the To to From+13, and a
// To before the From dragged the From back 13 days.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', src.indexOf(')', i));
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1) + '\n'; }
  }
  throw new Error('unbalanced ' + name);
};
const T = new Function(`
  const tipsState={}; let reloads=0, remembered=0, forgot=0;
  const localStorage={getItem:()=>null,setItem(){},removeItem(){}};
  const TIP_RANGE_LS='x';
  function tipRangeRemember(){remembered++;} function tipRangeForget(){forgot++;}
  function tipsReload(){reloads++;}
  ${['tipISO','tipParseISO','tipCurrentPeriod','tipEnsureRange','tipDays','tipPeriodKey','tipHoursKey','tipsSetStart','tipsSetEnd','tipsThisPeriod'].map(grab).join('')}
  return {S:tipsState,tipISO,tipDays,tipPeriodKey,tipHoursKey,tipsSetStart,tipsSetEnd,tipsThisPeriod,
    counts:()=>({reloads,remembered,forgot}),
    set:(a,b)=>{tipsState.start=tipParseISO(a);tipsState.end=tipParseISO(b);}};`)();

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const rng = () => T.tipISO(T.S.start) + '→' + T.tipISO(T.S.end);

// his screenshot: 11/16/2026 → 11/29/2026
T.set('2026-11-16', '2026-11-29');
T.tipsSetStart('2026-11-20');
ok('⛔ picking a From keeps it, and the To stays where it was (no jump to a 2-week period)', rng() === '2026-11-20→2026-11-29');
T.tipsSetEnd('2026-11-22');
ok('⛔ picking a To keeps it, and the From stays where it was', rng() === '2026-11-20→2026-11-22');
ok('…so the grid has exactly those 3 days', T.tipDays().length === 3);

T.set('2026-11-16', '2026-11-29');
T.tipsSetStart('2026-11-16'); T.tipsSetEnd('2026-11-18');
ok('a short range from the period start', rng() === '2026-11-16→2026-11-18');
T.set('2026-11-16', '2026-11-29');
T.tipsSetEnd('2026-12-10');
ok('a range longer than 14 days is kept too', rng() === '2026-11-16→2026-12-10' && T.tipDays().length === 25);

// backwards picks: corrected to the ONE day picked, never stretched 13 days
T.set('2026-11-16', '2026-11-29');
T.tipsSetStart('2026-12-05');
ok('⛔ a From after the To → just that day (not From+13)', rng() === '2026-12-05→2026-12-05');
T.set('2026-11-16', '2026-11-29');
T.tipsSetEnd('2026-11-10');
ok('⛔ a To before the From → just that day (not To−13)', rng() === '2026-11-10→2026-11-10');

// bad input changes nothing
T.set('2026-11-16', '2026-11-29');
const c0 = T.counts().reloads;
T.tipsSetStart(''); T.tipsSetEnd('nope');
ok('a cleared / unreadable date changes nothing and reloads nothing', rng() === '2026-11-16→2026-11-29' && T.counts().reloads === c0);

// every pick is remembered and reloads
{
  const a = T.counts();
  T.tipsSetStart('2026-11-17'); T.tipsSetEnd('2026-11-19');
  const b = T.counts();
  ok('each pick is remembered across a refresh and reloads the sheet', b.remembered - a.remembered === 2 && b.reloads - a.reloads === 2);
}

// "This period" is still the one-tap 2-week period
T.set('2026-11-20', '2026-11-22');
T.tipsThisPeriod();
{
  const days = T.tipDays().length, mon = T.S.start.getDay();
  ok('⛔ "This period" still jumps to the full 14-day pay period (a Monday)', days === 14 && mon === 1);
  ok('…and forgets the remembered free range', T.counts().forgot === 1);
}

// saves are keyed EXACTLY as before: prefix + the START date
T.set('2026-11-16', '2026-11-22');
ok('⛔ a shorter range from the period start saves under the SAME keys as the period', T.tipPeriodKey() === 'ct_tips_2026_11_16' && T.tipHoursKey() === 'ct_hours_2026_11_16');
T.set('2026-11-20', '2026-11-29');
ok('a range starting mid-period keys on its own start date (unchanged rule)', T.tipPeriodKey() === 'ct_tips_2026_11_20');

// wired
ok('both pickers (Tips + Hours views) call the setters', (src.match(/onchange="tipsSetStart\(this\.value\)"/g) || []).length === 2 && (src.match(/onchange="tipsSetEnd\(this\.value\)"/g) || []).length === 2);

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
