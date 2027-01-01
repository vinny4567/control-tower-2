// A NIGHT THAT ISN'T SAVED YET NEVER FILLS THE TIPS SHEET (Jarvis's Tips sweep G; Vinny's Work on now, 12/27).
//
//     node tools/check-tips-draft-night.mjs
//
// The tip-out calculator backs up the night in progress as a DRAFT every few seconds. The Tips tab used to pull a draft
// when a date had nothing else. Every save writes the whole sheet, and one of them, the wedding pull's, runs by itself
// when the tab opens. So a draft's numbers were saved into the pay period, and a pull fills only EMPTY cells: the final
// could never replace them. In the sweep, Ana was paid the draft's $120 instead of $165, and Rob, whom the final
// dropped, kept $30.
//
// Now tipsPull skips a draft as it skips a practice night. A night fills the sheet once it is saved, by hand or by the
// tip-out page's own save after 4 AM. The price is a night whose final never lands: it pays nobody. So three places name
// it: the pull's status line, the check-before-payroll box, and the export's line (the last one is pinned in
// tools/check-tips-payroll-warnings.mjs, section 11).
//
// RUN, not read: the real tipsPull, tipsPullWeddings, tipsPullLiveNight, tipsSaveSoon, tipsCheckNights and
// tipsCheckBanner on a made-up pay period. Made-up names only (public repo).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (!c && got !== undefined ? '  → ' + JSON.stringify(got) : '')); };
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

// The pay period Mon 12/14 – Sun 12/27/26. steps, in order: {log, auto} a pull answered with that log · {wed: events}
// the wedding pull answered with those events · {edit: [name, night, comp, value]} a hand edit and its save.
// After each step: the cells, who was added, what was saved, the status line, the box.
async function sheet(steps, { preCells = {} } = {}) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      const steps=${JSON.stringify(steps)};
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey')}${grab('tipCanon')}
      let tipsState={loaded:false,start:new Date(2026,11,14),end:new Date(2026,11,27),cells:${JSON.stringify(preCells)},adds:{},hours:{},hoursOut:{},busserSplit:{},busserSplitByDay:{}};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=(sec)=>tipsState.adds[sec]||[]; const tipBaseSection=()=>null;
      let redraws=0; const tipsActive=()=>true; const tipsRedraw=()=>{redraws++;};
      const saves=[]; const tipsSaveBlocked=()=>false; const tipPeriodKey=()=>'k'; const kvPush=(k,v)=>{saves.push(JSON.parse(JSON.stringify(v)));};
      const setTimeout=(f)=>{f();return 1;}; const clearTimeout=()=>{};
      let tipsSaveTimer=null;
      const status=[]; const tipsSetStatus=(s,c)=>{status.push({s,c});};
      const staffS={people:{},aliases:{}};
      ${grab('staffKeyOf')}${grab('staffResolveForTips')}${grab('tipsStaffByEmpId')}${grab('tipsPosPersonName')}
      ${grab('tipsSaveSoon')}
      ${grab('tipEnsureRange')}${grab('tipDays')}${grab('tipDayLabel')}${grab('tipISO')}${grab('tipCell')}${grab('tipSetComp')}
      let cur=null; const TIPS_LOG_URL='log', EVENTS_TIPS_URL='events';
      const schedFetch=async (u)=>({ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(u==='log'?{log:cur.log}:{events:cur.wed}))});
      ${grab('tipsCheckNights')}${grab('tipsPartyName')}${grab('tipsPullLiveNight')}${grab('tipPoolsTyped')}${grab('tipsPull')}${grab('tipsPullWeddings')}
      ${grab('tipBusserPoolDay')}${grab('tipMoney')}${grab('tipsCheckBanner')}
      ctx.after=[];
      for(const st of steps){
        const s0=saves.length,t0=status.length;let threw=null,b={};
        try{
          if(st.edit){const [n,lb,k,v]=st.edit;tipSetComp(n,lb,k,v);tipsSaveSoon();}
          else if(st.wed){cur=st;await tipsPullWeddings(st.auto!==false);}
          else{cur=st;await tipsPull(st.auto!==false);}
          b=tipsCheckBanner();
        }catch(e){threw=String(e&&e.stack||e);}
        ctx.after.push({threw,cells:JSON.parse(JSON.stringify(tipsState.cells)),adds:JSON.parse(JSON.stringify(tipsState.adds)),
          saves:saves.slice(s0),status:status.slice(t0),last:status[status.length-1]||null,byDay:b.byDay||{},differs:b.differs||[],drafts:b.drafts});
      }
    })();
  `)(ctx);
  ctx.after.forEach((a, i) => { if (a.threw) ok('(harness) step ' + (i + 1) + ' ran', false, a.threw.slice(0, 300)); });
  return ctx.after;
}
const entry = (date, savedAt, extra = {}) => ({ date, savedAt, draft: false, servers: [], runners: [], bartenders: [], bussers: [], pools: {}, direct: [], party: [], partyTotal: 0, ...extra });
const cell = (a, n, lb) => ((a.cells || {})[n] || {})[lb] || {};
const onNight = (cells, lb) => Object.keys(cells || {}).filter((n) => cells[n] && cells[n][lb]);
const people = (a) => Object.values(a.adds).flat().sort();
const none = (d) => Array.isArray(d) && !d.length;   // no night named (a page with no such list at all is not "none")
const WHY = 'only a draft in the log: nothing is pulled from it until the night is saved in the tip-out calculator';
const SAID = ' · ⚠ check before payroll: ';

// The sweep's proof, night for night.
const mon = entry('12/21/2026', '2026-12-22T03:00:00Z', { bartenders: [{ name: 'Bea Test', tipReceived: 35 }] });
const draft = entry('12/22/2026', '2026-12-23T02:20:00Z', { draft: true, servers: [{ name: 'Ana Example', remaining: 120 }], runners: [{ name: 'Rob Sample', tipReceived: 30 }], pools: { busser: 70 } });
const final = entry('12/22/2026', '2026-12-23T04:05:00Z', { servers: [{ name: 'Ana Example', remaining: 165 }], runners: [{ name: 'Sid Runner', tipReceived: 25 }], pools: { busser: 95 } });
const wedding = [{ date: '2026-12-19', people: [{ name: 'Eve Sample', amount: 75 }] }];

console.log('1. The sweep\'s night: the tab is open during service, the sheet gets saved, then the night is finished');
{
  const [open, wed, edit, pay, again] = await sheet([
    { log: [mon, draft] },                       // Tue 12/22, 8:30 PM: he opens the tab, and it pulls by itself
    { wed: wedding },                            // …and a new wedding tip saves the sheet
    { edit: ['Bea Test', '12/21', 'u', 38] },    // his own correction ($35 → $38) saves it again
    { log: [mon, final] },                       // 12/28, payroll: Save to Log replaced the draft with the final
    { log: [mon, final], auto: false },          // …and he taps ↻, which saves
  ]);
  ok('(harness) the saved night beside it is pulled: 12/21 Bea Unpaid $35', cell(open, 'Bea Test', '12/21').u === 35, open.cells);
  ok('⛔ nothing is pulled from the draft: no one has a cell on 12/22', !onNight(open.cells, '12/22').length, open.cells);
  ok('⛔ …not even its busser pool', !cell(open, 'Busser Pool', '12/22').u, open.cells['Busser Pool']);
  ok('⛔ …and nobody is added to the sheet because of it', JSON.stringify(people(open)) === '["Bea Test"]', open.adds);
  ok('⛔ the status line counts only the saved night, and names the other one, in amber', open.last.s === 'Pulled 1 from calculator ✓' + SAID + '12/22 — ' + WHY && open.last.c === '#fbbf24', open.last);
  ok('⛔ the box names it too', JSON.stringify(open.byDay['12/22']) === JSON.stringify([WHY]) && JSON.stringify(open.drafts) === '["12/22"]', { byDay: open.byDay, drafts: open.drafts });
  ok('(harness) the wedding pull saved the sheet (Eve\'s 12/19 W)', wed.saves.length === 1 && wed.saves[0].cells['Eve Sample']['12/19'].w === 75, wed.saves);
  ok('⛔ that save holds nothing for 12/22 (this is how a draft used to freeze)', wed.saves.length === 1 && !onNight(wed.saves[0].cells, '12/22').length, wed.saves);
  ok('⛔ …and neither does the save his own correction makes', edit.saves.length === 1 && !onNight(edit.saves[0].cells, '12/22').length, edit.saves);
  ok('⛔ once the night is saved, Ana gets the final\'s $165', cell(pay, 'Ana Example', '12/22').p === 165, pay.cells);
  ok('⛔ …Sid his $25, Rob nothing, and the pool is the final\'s $95', cell(pay, 'Sid Runner', '12/22').u === 25 && !pay.cells['Rob Sample'] && cell(pay, 'Busser Pool', '12/22').u === 95, pay.cells);
  ok('⭐ his own correction stays: Bea $38, not the log\'s $35', cell(pay, 'Bea Test', '12/21').u === 38, pay.cells['Bea Test']);
  ok('⭐ the warnings are gone, from the box and from the status', !pay.byDay['12/22'] && none(pay.drafts) && !/check before payroll/.test(pay.last.s), { byDay: pay.byDay, drafts: pay.drafts, last: pay.last });
  ok('⭐ …and only the night he corrected himself differs from its saved night', JSON.stringify(pay.differs.map((d) => d.lb)) === '["12/21"]', pay.differs);
  ok('…pulling again fills nothing more and changes nothing', JSON.stringify(again.cells) === JSON.stringify(pay.cells) && !again.saves.length && again.last.s === 'Nothing new to pull', { last: again.last, saves: again.saves });
}

console.log('\n2. A night with only a draft, whoever is on it');
{
  const full = entry('12/23/2026', '2026-12-24T02:00:00Z', { draft: true, servers: [{ name: 'Ana Example', remaining: 120 }], runners: [{ name: 'Rob Sample', tipReceived: 30 }], bartenders: [{ name: 'Bea Test', tipReceived: 20 }],
    direct: [{ name: 'Bea Test', role: 'Bartender', tips: 12 }, { name: 'Gus Busser', role: 'Busser', tips: 9 }], pools: { busser: 70, bar: 20, runner: 30 } });
  const [a, m] = await sheet([{ log: [full] }, { log: [full], auto: false }]);
  ok('⛔ servers, bar, runners, direct tips, the pool: the sheet stays empty', JSON.stringify(a.cells) === '{}' && JSON.stringify(a.adds) === '{}', { cells: a.cells, adds: a.adds });
  ok('⭐ "in sync", with the night named in amber', a.last.s === '✓ in sync with calculator' + SAID + '12/23 — ' + WHY && a.last.c === '#fbbf24', a.last);
  ok('⛔ ↻ takes nothing from it either, and saves nothing', JSON.stringify(m.cells) === '{}' && !m.saves.length && m.last.s === 'Nothing new to pull' + SAID + '12/23 — ' + WHY, { cells: m.cells, saves: m.saves, last: m.last });
  const live = { ...full, source: 'pos', party: [{ name: 'Gus Busser', role: 'Busser', tips: 40 }], partyTotal: 100, direct: [{ name: 'Bea Test', role: 'Bartender', tips: 12, own: true }] };
  const [l, lf] = await sheet([{ log: [live] }, { log: [{ ...live, draft: false }] }]);
  ok('⛔ the same on a night from the new register: nothing pulled, and no day-party note about it', JSON.stringify(l.cells) === '{}' && !/day party/.test(l.last.s) && /12\/23 — only a draft/.test(l.last.s), { cells: l.cells, last: l.last });
  ok('(control) …the same register night, saved, is pulled', cell(lf, 'Ana Example', '12/23').p === 120 && cell(lf, 'Gus Busser', '12/23').u === 40 && cell(lf, 'Busser Pool', '12/23').u === 70, lf.cells);
}

console.log('\n3. Which entry fills the night when there are several');
{
  const at = (h, p, extra = {}) => entry('12/22/2026', '2026-12-23T' + h + ':00:00Z', { servers: [{ name: 'Ana Example', remaining: p }], ...extra });
  const ana = async (log) => { const [a] = await sheet([{ log }]); return { p: cell(a, 'Ana Example', '12/22').p, drafts: a.drafts }; };
  const D = { draft: true };
  for (const [t, log, want] of [
    ['a draft newer than the saved night', [at('05', 999, D), at('03', 150)], 150],
    ['…listed after it', [at('03', 150), at('05', 999, D)], 150],
    ['a draft older than the saved night', [at('01', 999, D), at('03', 150)], 150],
    ['the newest of two saved copies, a still newer draft beside them', [at('03', 150), at('06', 999, D), at('04', 160)], 160],
    ['…in the other order', [at('04', 160), at('03', 150), at('06', 999, D)], 160],
  ]) { const r = await ana(log); ok('⛔ ' + t + ' → $' + want + ', and no warning', r.p === want && none(r.drafts), r); }
  const old = at('03', 150); delete old.draft;
  ok('⭐ an entry from before drafts existed (no draft field) counts as saved', (await ana([old])).p === 150);
  const [p] = await sheet([{ log: [{ ...at('03', 150), practice: true }, at('02', 999, D)] }]);
  ok('⛔ a practice night does not stand in for the final: the date is still only a draft, and pays nobody', JSON.stringify(p.cells) === '{}' && JSON.stringify(p.drafts) === '["12/22"]', { cells: p.cells, drafts: p.drafts });
}

console.log('\n4. What is already on the sheet stays');
{
  const typed = { 'Ana Example': { '12/22': { p: 70 } }, 'Busser Pool': { '12/22': { u: 60 } }, 'Eve Sample': { '12/22': { w: 50 } } };
  const [a] = await sheet([{ log: [draft] }], { preCells: typed });
  ok('⭐ amounts typed in for a night that is only a draft are not touched', JSON.stringify(a.cells) === JSON.stringify(typed), a.cells);
  ok('⭐ …and the night is still named, since nothing was pulled for it', JSON.stringify(a.drafts) === '["12/22"]', a.drafts);
  const [, b] = await sheet([{ log: [final] }, { log: [final, { ...draft, savedAt: '2026-12-23T06:00:00Z' }] }]);
  ok('⭐ a night reopened in the calculator after it was saved: the sheet keeps the saved numbers', cell(b, 'Ana Example', '12/22').p === 165 && cell(b, 'Busser Pool', '12/22').u === 95 && none(b.drafts), { cells: b.cells, drafts: b.drafts });
}

console.log('\n5. Which nights are named');
{
  const IN = {}; for (let d = 14; d <= 27; d++) IN['12/' + d] = true;
  const check = new Function(grab('tipsCheckNights') + '; return tipsCheckNights;')();
  const n = (date, extra = {}) => entry(date, '2026-12-28T03:00:00Z', { servers: [{ name: 'Ana Example', tips: 90, remaining: 90 }], ...extra });
  const D = { draft: true };
  const names = (log) => check(log, IN).drafts;
  ok('⛔ in date order, a closed Monday and Christmas Day included', JSON.stringify(names([n('12/27/2026', D), n('12/25/2026', D), n('12/16/2026', D), n('12/21/2026', D)])) === '["12/16","12/21","12/25","12/27"]', names([n('12/27/2026', D), n('12/25/2026', D), n('12/16/2026', D), n('12/21/2026', D)]));
  ok('⭐ not a night that is saved, nor one saved by the 4 AM catch-up', none(names([n('12/16/2026'), n('12/17/2026', { autoSaved: true })])));
  ok('⭐ not a draft that pays nobody (the page opened, nothing entered)', none(names([n('12/16/2026', { draft: true, servers: [{ name: 'Ana Example', tips: 0, remaining: 0 }] })])));
  ok('⭐ not a practice night, nor a date outside the period', none(names([n('12/16/2026', { draft: true, practice: true }), n('12/28/2026', D), n('12/13/2026', D)])));
  const [a] = await sheet([{ log: [n('12/16/2026', D), n('12/18/2026')] }]);
  ok('…and the box hands the export the same list', JSON.stringify(a.drafts) === '["12/16"]', a.drafts);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
