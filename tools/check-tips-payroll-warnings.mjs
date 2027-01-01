// ⚠ PAYROLL WARNINGS on the Tips tab (Jarvis's Tips-tab payroll sweep, 12/24: K, and the G/F/B warnings). DISPLAY ONLY.
//
//     node tools/check-tips-payroll-warnings.mjs
//
// K  A refused or failed read of the tip-out log (or of wedding tips) was read as an EMPTY log: a 401 answers {error}, the
//    pull ran with no nights, said "✓ in sync with calculator", and the export paid only what an earlier save had kept.
//    Now every status says so first, in red (never "in sync"), the check-before-payroll banner carries a red line, and
//    nothing on the sheet is touched, until a good read. Wedding HOURS too (section 10), on the status line only: a
//    refused hours read said "✓ in sync" on a manual ↻ and nothing at all on an automatic pull.
// G  A night with only a draft in the log (if it pays somebody) is flagged, and the export names it. Since 12/27 the pull
//    takes nothing from a draft: that is the pay change, pinned in tools/check-tips-draft-night.mjs.
// F  Once any night in view is split, a night whose busser pool is not fully split is flagged, with the amount.
// B  A period that loses or doubles a day around a clock change says which.
// None of these change what is pulled, saved or paid. The fixes that do (A-G) wait for Vinny's yes.
//
// RUN, not read: lifts the real tipsSetStatus, tipsPull, tipsPullWeddings, tipsPullWeddingHours, tipsCheckNights,
// tipsCheckBanner and tipsHTML.
// Made-up names only (public repo).
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Chicago';   // the clock-change cases; the Watch Tower runs in Chicago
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
const HAS_BANNER = src.includes('function tipsCheckBanner(');
ok('⭐ the Tips tab has one place for everything the check-before-payroll banner shows (tipsCheckBanner)', HAS_BANNER);
ok('(harness) Chicago time: 3/14/2027 is the spring clock change', new Date(2027, 2, 14).getTimezoneOffset() === 360 && new Date(2027, 2, 15).getTimezoneOffset() === 300);

const MISS = ': nights saved in the calculator may be missing from this sheet and the export';
const WMISS = ': wedding tips on this sheet may be missing or out of date';
const LOG_401 = 'the tip-out log refused this device (check the Schedule key)' + MISS;
const WED_500 = 'wedding tips could not be read (error 500)' + WMISS;
const WED_BAD = 'wedding tips could not be read (an unusable answer)' + WMISS;
const HMISS = ': wedding hours on this sheet may be missing or out of date';
const HRS_401 = 'wedding hours refused this device (check the Schedule key)' + HMISS;
const HRS_500 = 'wedding hours could not be read (error 500)' + HMISS;
const HRS_BAD = 'wedding hours could not be read (an unusable answer)' + HMISS;

// ── 1. tipsSetStatus ────────────────────────────────────────────────────────────────────────────────────────────────
function statusOf(state) {
  return new Function(`
    let tipsState=${JSON.stringify(state)};
    const el={textContent:'',style:{color:''}};const document={getElementById:(id)=>id==='tips-status'?el:null};
    ${src.includes('function tipsKeptErrs(') ? grab('tipsKeptErrs') : ''}
    ${grab('tipsSetStatus')}
    return (s,c)=>{tipsSetStatus(s,c);return {s:el.textContent,c:el.style.color};};
  `)();
}
console.log('1. While a read is failing, every status says so first');
{
  const plain = statusOf({});
  ok('nothing failing: a status is shown exactly as given', JSON.stringify(plain('Saved ✓', '#34d399')) === JSON.stringify({ s: 'Saved ✓', c: '#34d399' }));
  const set = statusOf({ logReadErr: LOG_401 });
  const a = set('✓ in sync with calculator', 'var(--text-dim)');
  ok('⛔ the log refused: "✓ in sync with calculator" becomes the warning, in red', a.s === '⚠ ' + LOG_401 && a.c === '#f87171', a);
  const b = set('✓ in sync · 1 row held for a Paychex ID', 'var(--text-dim)');
  ok('⛔ …"✓ in sync" is dropped and the rest of the status is kept', b.s === '⚠ ' + LOG_401 + ' · 1 row held for a Paychex ID' && !/in sync/i.test(b.s), b);
  const c = set('Saved ✓', '#34d399');
  ok('⛔ any other status (a save, an export) comes after the warning, in red', c.s === '⚠ ' + LOG_401 + ' · Saved ✓' && c.c === '#f87171', c);
  ok('the warning is not said twice when the status already is the warning', set('⚠ ' + LOG_401, '#f87171').s === '⚠ ' + LOG_401);
  const both = statusOf({ logReadErr: LOG_401, wedReadErr: WED_500 });
  ok('⛔ both reads failing: both are said, once each', both('Pulling wedding tips…', 'var(--text-dim)').s === '⚠ ' + LOG_401 + ' · ⚠ ' + WED_500 + ' · Pulling wedding tips…');
  ok('…and a status that is one of them is not doubled', both('⚠ ' + WED_500, '#f87171').s === '⚠ ' + LOG_401 + ' · ⚠ ' + WED_500);
  const wed = statusOf({ wedReadErr: WED_500 })('✓ in sync', 'var(--text-dim)');
  ok('⛔ wedding tips refused alone: "✓ in sync" becomes that warning', wed.s === '⚠ ' + WED_500 && wed.c === '#f87171', wed);
}

// ── 2. tipsPull: a refused or failed read is not an empty log ───────────────────────────────────────────────────────
const night = (date, alpha, extra = {}) => ({
  date, savedAt: extra.savedAt || '2026-12-01T00:00:00Z', draft: false,
  servers: [{ name: 'Server Alpha', tips: alpha + 40, remaining: alpha }], bartenders: [], bussers: [],
  runners: [{ name: 'Runner Delta', tipReceived: 25 }], pools: { runner: 25, bar: 0, busser: 0 }, party: [], partyTotal: 0, direct: [], ...extra,
});
const FETCH = `
      let call=0;
      const fetch=async ()=>{const a=steps[Math.min(call++,steps.length-1)].answer;
        if(a==='offline')throw new TypeError('Failed to fetch');
        return {ok:a.status>=200&&a.status<300,status:a.status,json:async()=>{if(a.body===undefined)throw new SyntaxError('Unexpected token <');return JSON.parse(JSON.stringify(a.body));}};};
      const schedFetch=(...a)=>fetch(...a);`;
const RECORD = `
      let redraws=0; const tipsActive=()=>true; const tipsRedraw=()=>{redraws++;};
      const el={textContent:'',style:{color:''}};const document={getElementById:(id)=>id==='tips-status'?el:null};
      ${src.includes('function tipsKeptErrs(') ? grab('tipsKeptErrs') : ''}
      ${grab('tipsSetStatus').replace('function tipsSetStatus(', 'function realSetStatus(')}
      const shown=[];const tipsSetStatus=(s,c)=>{realSetStatus(s,c);shown.push({s:el.textContent,c:el.style.color});};`;
async function pulls(steps, preCells = {}, code = src) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      const steps=${JSON.stringify(steps)};
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey', code)}
      ${grab('tipCanon', code)}
      let tipsState={loaded:true,start:new Date(2026,11,21),end:new Date(2027,0,3),cells:${JSON.stringify(preCells)},adds:{}};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[]; const tipBaseSection=()=>null;
      ${RECORD}
      let saved=0; const tipsSaveBlocked=()=>false; const tipPeriodKey=()=>'k'; const kvPush=()=>{saved++;};
      const setTimeout=(f)=>{f();return 1;}; const clearTimeout=()=>{};
      let tipsSaveTimer=null;
      ${grab('tipsSaveSoon', code)}
      ${grab('tipEnsureRange', code)}
      ${grab('tipDays', code)}
      ${grab('tipDayLabel', code)}
      ${grab('tipCell', code)}
      ${grab('tipSetComp', code)}
      const TIPS_LOG_URL='x';
      ${FETCH}
      ${grab('tipsCheckNights', code)}
      ${grab('tipsPullLiveNight', code)}${grab('tipISO', code)}${grab('tipPoolsTyped', code)}
      ${grab('tipsPull', code)}
      ctx.after=[];
      for(const st of steps){const r0=redraws,s0=shown.length;let threw=null;
        try{await tipsPull(st.auto!==false);}catch(e){threw=String(e&&e.message||e);}
        ctx.after.push({threw,redraws:redraws-r0,status:shown.slice(s0),last:shown[shown.length-1]||null,err:tipsState.logReadErr||null,
          ck:JSON.parse(JSON.stringify(tipsState.checkNights||null)),cells:JSON.parse(JSON.stringify(tipsState.cells)),saved});}
      ctx.set=(s,c)=>{tipsSetStatus(s,c);return shown[shown.length-1];};
    })();
  `)(ctx);
  if (code === src) TRACE.push([[steps, preCells], JSON.stringify(ctx.after.map(({ redraws, ...a }) => a))]);
  return ctx;
}
const PRE = { 'Server Alpha': { '12/22': { p: 110 } } };
const LOG = [night('12/22/2026', 110), night('12/23/2026', 150)];
const refused = (status) => ({ answer: { status, body: { error: 'Unauthorized' } } });

console.log('\n2. tipsPull: a refused or failed read of the tip-out log');
{
  const a = (await pulls([refused(401)], PRE)).after[0];
  ok('(harness) the pull ran to the end', a.threw === null, a.threw);
  ok('⛔ a refused read (401) on the auto pull on load says so, in red', a.last && a.last.s === '⚠ ' + LOG_401 && a.last.c === '#f87171', a.last);
  ok('⛔ …and never says "in sync"', a.status.length && !a.status.some((x) => /in sync/i.test(x.s)), a.status);
  ok('⭐ nothing on the sheet is touched: the cells are exactly as saved', JSON.stringify(a.cells) === JSON.stringify(PRE), a.cells);
  ok('⭐ …and nothing is saved', a.saved === 0, a.saved);
  ok('⛔ the tab is redrawn, so the banner shows the red line', a.redraws >= 1, a.redraws);
  ok('⛔ the failure is kept, for every later status and the banner', a.err === LOG_401, a.err);
  const f403 = (await pulls([refused(403)], PRE)).after[0];
  ok('⛔ a 403 is a refusal too', f403.err === LOG_401, f403.err);
  const f500 = (await pulls([{ answer: { status: 500, body: { error: 'boom' } } }], PRE)).after[0];
  ok('⛔ a server error says "could not be read (error 500)"', f500.err === 'the tip-out log could not be read (error 500)' + MISS, f500.err);
  const f503 = (await pulls([{ answer: { status: 503, body: { log: LOG } } }], PRE)).after[0];
  ok('⛔ an error status is not trusted even when its answer carries a log', f503.err === 'the tip-out log could not be read (error 503)' + MISS && JSON.stringify(f503.cells) === JSON.stringify(PRE), { err: f503.err, cells: f503.cells });
  const e200 = (await pulls([{ answer: { status: 200, body: { error: 'Unauthorized', log: [] } } }], PRE)).after[0];
  ok('⛔ a 200 that carries an error is not an empty log', e200.err === 'the tip-out log could not be read (an unusable answer)' + MISS, e200.err);
  const n200 = (await pulls([{ answer: { status: 200, body: { events: [] } } }], PRE)).after[0];
  ok('⛔ a 200 with no log in it says "an unusable answer", without breaking the pull', n200.threw === null && n200.err === 'the tip-out log could not be read (an unusable answer)' + MISS, { threw: n200.threw, err: n200.err });
  const j200 = (await pulls([{ answer: { status: 200 } }], PRE)).after[0];
  ok('⛔ a 200 that is not JSON (an error page) says the same', j200.err === 'the tip-out log could not be read (an unusable answer)' + MISS, j200.err);
  const off = (await pulls([{ answer: 'offline' }], PRE)).after[0];
  ok('⛔ unreachable on an AUTO pull is said too (it used to be silent)', off.last && off.last.s === '⚠ could not reach the tip-out log' + MISS && off.last.c === '#f87171', off.last);
  const man = (await pulls([{ ...refused(401), auto: false }], PRE)).after[0];
  ok('⛔ the ↻ button (a manual pull): "Pulling tip-outs…", then the warning', man.status.length === 2 && man.status[0].s === 'Pulling tip-outs…' && man.last.s === '⚠ ' + LOG_401, man.status);
}

console.log('\n3. tipsPull: after the read is good again');
{
  const r = await pulls([{ answer: { status: 200, body: { log: LOG } } }, refused(401), { answer: { status: 200, body: { log: LOG } } }], PRE);
  const [one, two, three] = r.after;
  ok('(harness) the first read filled 12/23', one.err === null && ((one.cells['Server Alpha'] || {})['12/23'] || {}).p === 150, one.cells);
  ok('⭐ a refused read later leaves what the earlier pull put on the sheet', two.err === LOG_401 && JSON.stringify(two.cells) === JSON.stringify(one.cells), two.cells);
  ok('⛔ the next good read clears the warning', three.err === null, three.err);
  ok('…and says "✓ in sync with calculator" again, plainly', three.last && three.last.s === '✓ in sync with calculator' && three.last.c === 'var(--text-dim)', three.last);
  ok('⛔ the tab is redrawn so the red line goes, though nothing new was filled and no flag changed', three.redraws === 1, three.redraws);
  ok('…and later statuses are plain again', JSON.stringify(r.set('Saved ✓', '#34d399')) === JSON.stringify({ s: 'Saved ✓', c: '#34d399' }));
  const eve = night('12/24/2026', 870, { savedAt: '2026-12-25T06:20:00Z' });
  const k = await pulls([{ answer: { status: 200, body: { log: [eve, { ...eve, date: '12/25/2026', savedAt: '2026-12-26T21:00:00Z', autoSaved: true }] } } }, refused(401)]);
  ok('(harness) the good read flagged 12/25 as a copy of 12/24', ((k.after[0].ck || { byDay: {} }).byDay['12/25'] || []).includes('same people and amounts as 12/24'), k.after[0].ck);
  ok('⭐ a failed read keeps the last good read\'s flags (they describe the nights still on the sheet)', JSON.stringify(k.after[1].ck) === JSON.stringify(k.after[0].ck), k.after[1].ck);
}

// ── 4. tipsPullWeddings ─────────────────────────────────────────────────────────────────────────────────────────────
async function weds(steps, preCells = {}) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      const steps=${JSON.stringify(steps)};
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey')}
      ${grab('tipCanon')}
      let tipsState={loaded:true,start:new Date(2026,11,21),end:new Date(2027,0,3),cells:${JSON.stringify(preCells)},adds:{}};
      let tipsGen=1;
      const TIP_SECTIONS=['Server','Bartender','Busser','Food Runner','Weddings','NoDept'];
      const tipSectionPeople=()=>[];
      ${RECORD}
      let saved=0; const tipsSaveSoon=()=>{saved++;};
      ${grab('tipEnsureRange')}${grab('tipDays')}${grab('tipDayLabel')}${grab('tipISO')}${grab('tipCell')}${grab('tipSetComp')}
      const EVENTS_TIPS_URL='https://restaurant-scheduler-hh5e.onrender.com/api/events-tips';
      ${FETCH}
      ${grab('tipsPullWeddings')}
      ctx.after=[];
      for(const st of steps){const r0=redraws,s0=shown.length;let threw=null;
        try{await tipsPullWeddings(st.auto!==false);}catch(e){threw=String(e&&e.message||e);}
        ctx.after.push({threw,redraws:redraws-r0,status:shown.slice(s0),last:shown[shown.length-1]||null,err:tipsState.wedReadErr||null,
          cells:JSON.parse(JSON.stringify(tipsState.cells)),saved});}
    })();
  `)(ctx);
  return ctx;
}
const PRE_W = { 'Eve Sample': { '12/26': { w: 60 } } };
const EVENTS = (amount) => ({ events: [{ date: '2026-12-26', people: [{ name: 'Eve Sample', amount }] }] });
console.log('\n4. tipsPullWeddings: a refused or failed read of wedding tips');
{
  const a = (await weds([refused(401)], PRE_W)).after[0];
  ok('(harness) the pull ran to the end', a.threw === null, a.threw);
  ok('⛔ a refused read says so, in red', a.last && a.last.s === '⚠ wedding tips refused this device (check the Schedule key)' + WMISS && a.last.c === '#f87171', a.last);
  ok('⛔ …never "in sync"', !a.status.some((x) => /in sync/i.test(x.s)), a.status);
  ok('⭐ Eve\'s wedding tip on the sheet is untouched, and nothing is saved', JSON.stringify(a.cells) === JSON.stringify(PRE_W) && a.saved === 0, { cells: a.cells, saved: a.saved });
  ok('⛔ the failure is kept, and the tab redrawn for the banner', a.err === 'wedding tips refused this device (check the Schedule key)' + WMISS && a.redraws >= 1, { err: a.err, redraws: a.redraws });
  const f = (await weds([{ answer: { status: 500, body: EVENTS(99) } }], PRE_W)).after[0];
  ok('⛔ an error status is not trusted even when its answer lists events', f.err === WED_500 && f.cells['Eve Sample']['12/26'].w === 60, { err: f.err, cells: f.cells });
  const off = (await weds([{ answer: 'offline' }], PRE_W)).after[0];
  ok('⛔ unreachable says "could not reach wedding tips"', off.err === 'could not reach wedding tips' + WMISS, off.err);
  // A 200 is not a good read by itself (Jarvis's survivor on 8fd22fa: cut to \`if(!r.ok)\`, the whole suite still passed)
  const same = (x) => x.threw === null && JSON.stringify(x.cells) === JSON.stringify(PRE_W) && x.saved === 0;
  const e200 = (await weds([{ answer: { status: 200, body: { error: 'database is waking up' } } }], PRE_W)).after[0];
  ok('⛔ a 200 that carries an error is not "no weddings": it says so in red, Eve\'s tip stays, nothing is saved', e200.err === WED_BAD && e200.last && e200.last.s === '⚠ ' + WED_BAD && e200.last.c === '#f87171' && same(e200), e200);
  const both = (await weds([{ answer: { status: 200, body: Object.assign({ error: 'partial answer' }, EVENTS(99)) } }], PRE_W)).after[0];
  ok('⛔ …even when that answer also lists events: none is applied (Eve stays $60), nothing is saved', both.err === WED_BAD && both.cells['Eve Sample']['12/26'].w === 60 && both.saved === 0, { err: both.err, cells: both.cells, saved: both.saved });
  const n200 = (await weds([{ answer: { status: 200, body: { people: [] } } }], PRE_W)).after[0];
  ok('⛔ a 200 with no events list says "an unusable answer", runs to the end, and touches nothing', n200.err === WED_BAD && same(n200), n200);
  const j200 = (await weds([{ answer: { status: 200 } }], PRE_W)).after[0];
  ok('⛔ a 200 that is not JSON (an error page) says the same, not "could not reach", and touches nothing', j200.err === WED_BAD && same(j200), j200);
  const r = await weds([refused(401), { answer: { status: 200, body: EVENTS(60) } }], PRE_W);
  ok('⛔ the next good read clears it and redraws, though nothing changed', r.after[1].err === null && r.after[1].redraws === 1, r.after[1]);
  ok('…and says "✓ in sync", plainly', r.after[1].last && r.after[1].last.s === '✓ in sync' && r.after[1].last.c === 'var(--text-dim)', r.after[1].last);
  const moved = (await weds([{ answer: { status: 200, body: EVENTS(75) } }], PRE_W)).after[0];
  ok('(control) a good read still mirrors the schedule app: Eve $60 → $75, saved', moved.cells['Eve Sample']['12/26'].w === 75 && moved.saved === 1, moved.cells);
}

// ── 5. tipsCheckNights: a night with only a draft in the log (G) ────────────────────────────────────────────────────
const DAYS = []; for (let d = new Date(2026, 11, 21); d <= new Date(2027, 0, 3); d.setDate(d.getDate() + 1)) DAYS.push((d.getMonth() + 1) + '/' + d.getDate());
const IN = Object.fromEntries(DAYS.map((lb) => [lb, true]));
const check = new Function(grab('tipsCheckNights') + '; return tipsCheckNights;')();
const DRAFT = 'only a draft in the log: nothing is pulled from it until the night is saved in the tip-out calculator';
console.log('\n5. A night with only a draft in the log (sweep G)');
{
  const tue = night('12/22/2026', 120, { draft: true, savedAt: '2026-12-23T02:30:00Z' });
  ok('⛔ a Tuesday with only a draft, paying somebody, is flagged', (check([tue], IN).byDay['12/22'] || []).includes(DRAFT), check([tue], IN).byDay);
  ok('⭐ once the night is saved, the final is paid and nothing is flagged (an older draft beside it)', !check([tue, night('12/22/2026', 165, { savedAt: '2026-12-23T04:00:00Z' })], IN).byDay['12/22']);
  ok('⭐ …and the same when the leftover draft is newer than the final', !check([night('12/22/2026', 165, { savedAt: '2026-12-23T01:00:00Z' }), tue], IN).byDay['12/22']);
  const empty = { ...tue, servers: [{ name: 'Server Alpha', tips: 0, remaining: 0 }], runners: [] };
  ok('a draft that pays nobody is not flagged', !check([empty], IN).byDay['12/22'], check([empty], IN).byDay);
  const mon = check([night('12/28/2026', 90, { draft: true })], IN).byDay['12/28'] || [];
  ok('a Monday draft keeps its own wording, once (not both)', mon.length === 1 && mon[0] === 'a Monday with only a backup draft, never saved: nothing is pulled from it', mon);
  const xmas = check([night('12/25/2026', 90, { draft: true })], IN).byDay['12/25'] || [];
  ok('…and so does a Christmas Day draft', xmas.length === 1 && xmas[0] === 'Christmas Day with only a backup draft, never saved: nothing is pulled from it', xmas);
  ok('a practice draft is skipped, as tipsPull skips it', !check([{ ...tue, practice: true }], IN).byDay['12/22']);
  const p = (await pulls([{ answer: { status: 200, body: { log: [tue] } } }])).after[0];
  ok('⛔ the pull\'s status says it, in amber', p.last && p.last.s.includes('⚠ check before payroll: 12/22 — ' + DRAFT) && p.last.c === '#fbbf24', p.last);
  ok('⛔ …and nothing is pulled from the draft (sweep G, 12/27: tools/check-tips-draft-night.mjs)', !Object.keys(p.cells).some((n) => (p.cells[n] || {})['12/22']), p.cells);
}

// ── 6. tipsCheckBanner: the busser pool (F) and the clock change (B) ────────────────────────────────────────────────
function bannerOf({ start, end, cells = {}, split = {}, checkNights = null, logReadErr = null, wedReadErr = null, days = null }) {
  return new Function(`
    let tipsState={start:new Date(${start}),end:new Date(${end}),cells:${JSON.stringify(cells)},busserSplitByDay:${JSON.stringify(split)},
      checkNights:${JSON.stringify(checkNights)},logReadErr:${JSON.stringify(logReadErr)},wedReadErr:${JSON.stringify(wedReadErr)}};
    ${grab('tipEnsureRange')}${days || grab('tipDays')}${grab('tipDayLabel')}${grab('tipBusserPoolDay')}${grab('tipMoney')}
    ${HAS_BANNER ? grab('tipsCheckBanner') : 'function tipsCheckBanner(){return {lbs:[],byDay:{},period:[]};}'}
    return tipsCheckBanner();
  `)();
}
// The F proof's fortnight: pools 12/1 $100, 12/2 $80 (no busser shift that night, so no split), 12/3 $95 (split at $70).
const F = { start: '2026,10,30', end: '2026,11,13', cells: { 'Busser Pool': { '12/1': { u: 100 }, '12/2': { u: 80 }, '12/3': { u: 95 } } },
  split: { '12/1': { 'Cal Busser': 100 }, '12/3': { 'Cal Busser': 35, 'Dee Busser': 35 } } };
console.log('\n6. A busser pool that is not fully split (sweep F)');
{
  const b = bannerOf(F);
  ok('⛔ 12/2 (a pool, no split): "busser pool $80.00, split $0.00: $80.00 not split"', JSON.stringify(b.byDay['12/2']) === JSON.stringify(['busser pool $80.00, split $0.00: $80.00 not split']), b.byDay);
  ok('⛔ 12/3 (split before the pool changed): "$25.00 not split"', JSON.stringify(b.byDay['12/3']) === JSON.stringify(['busser pool $95.00, split $70.00: $25.00 not split']), b.byDay);
  ok('⭐ 12/1 (split = pool) is not flagged', !b.byDay['12/1'], b.byDay);
  ok('⛔ the whole sheet: "busser pool not split: $105.00 in all", in amber', b.period.length === 1 && b.period[0].t === 'busser pool not split: $105.00 in all (the nights are marked ⚠)' && b.period[0].c === '#fbbf24', b.period);
  ok('…and the same $105.00 as a number, for the export (unsplit)', b.unsplit === 105, b.unsplit);
  const none = bannerOf({ ...F, split: {} });
  ok('before any night is split, nothing (the Busser section already says why, and the lumped pool counts)', !Object.keys(none.byDay).length && !none.period.length, none);
  const over = bannerOf({ ...F, split: { ...F.split, '12/2': { 'Cal Busser': 90 } } });
  ok('⛔ a split bigger than its pool is flagged too', JSON.stringify(over.byDay['12/2']) === JSON.stringify(['the busser split ($90.00) is more than the pool ($80.00)']), over.byDay);
  const thirds = bannerOf({ ...F, cells: { 'Busser Pool': { '12/1': { u: 100 } } }, split: { '12/1': { 'Cal Busser': 33.33, 'Dee Busser': 33.33, 'Fay Busser': 33.33 } } });
  ok('⭐ three shares of $33.33 for a $100 pool are rounding, not a gap', !thirds.byDay['12/1'] && !thirds.period.length, thirds);
  const cent = bannerOf({ ...F, cells: { 'Busser Pool': { '12/1': { u: 100 } } }, split: { '12/1': { 'Cal Busser': 99.99 } } });
  ok('⛔ …but one share a cent short of its pool is a gap', JSON.stringify(cent.byDay['12/1']) === JSON.stringify(['busser pool $100.00, split $99.99: $0.01 not split']), cent.byDay);
  const log = bannerOf({ ...F, checkNights: { byDay: { '12/3': [DRAFT], '11/27': ['x'] }, lines: [] } });
  ok('the log\'s flags come first on a night, and a date not on screen shows nothing', JSON.stringify(log.byDay['12/3']) === JSON.stringify([DRAFT, 'busser pool $95.00, split $70.00: $25.00 not split']) && !log.byDay['11/27'], log.byDay);
}
const CLOCK = (miss, ch, twice = '') => 'this period crosses the clock change on ' + ch + ': ' + miss + ' is missing from the sheet, so its tip-outs and wedding tips are not pulled or exported' + (twice ? ', and ' + twice + ' is shown twice' : '');
console.log('\n7. A period with a clock change (sweep B)');
{
  const mar = bannerOf({ start: '2027,2,8', end: '2027,2,21' });
  ok('⛔ Mar 8-21 2027: "crosses the clock change on 3/14: 3/21 is missing…"', mar.period.length === 1 && mar.period[0].t === CLOCK('3/21', '3/14') && mar.period[0].c === '#fbbf24', mar.period);
  const nov = bannerOf({ start: '2027,10,1', end: '2027,10,14' });
  ok('⛔ Nov 1-14 2027: 11/14 missing, and 11/7 shown twice', nov.period.length === 1 && nov.period[0].t === CLOCK('11/14', '11/7', '11/7'), nov.period);
  ok('the doubled day is one entry in the list of nights', nov.lbs.length === 13 && new Set(nov.lbs).size === 13, nov.lbs);
  const oct = bannerOf({ start: '2026,9,19', end: '2026,10,1' });
  ok('(control) Oct 19-Nov 1 2026: the change falls on the last day and no day is lost, so no line', !oct.period.length, oct.period);
  ok('(control) Dec 21 2026-Jan 3 2027: no line', !bannerOf({ start: '2026,11,21', end: '2027,0,3' }).period.length);
  const fixed = 'function tipDays(){const out=[];for(let d=new Date(tipsState.start.getFullYear(),tipsState.start.getMonth(),tipsState.start.getDate());d<=tipsState.end;d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1))out.push(d);return out;}';
  ok('⭐ once tipDays steps by the calendar (sweep B\'s fix), the line goes by itself', !bannerOf({ start: '2027,2,8', end: '2027,2,21', days: fixed }).period.length);
}
console.log('\n8. A failed read in the banner (K)');
{
  const b = bannerOf({ start: '2026,11,21', end: '2027,0,3', logReadErr: LOG_401, wedReadErr: WED_500 });
  ok('⛔ a red line for each failed read, saying to pull again once fixed', b.period.length === 2 && b.period.every((x) => x.c === '#f87171') && b.period[0].t === LOG_401 + '. Pull again with ↻ once it is fixed.' && b.period[1].t === WED_500 + '. Pull again with ↻ once it is fixed.', b.period);
}

// ── 9. tipsHTML: the banner ─────────────────────────────────────────────────────────────────────────────────────────
function world({ start = '2026,11,21', end = '2027,0,3', cells = {}, split = {}, checkNights = null, logReadErr = null, wedReadErr = null, hoursReadErr = null } = {}) {
  const ctx = {};
  new Function('ctx', `
    ${grabConst('TIP_SECTIONS')}
    ${grabConst('TIP_SEC_LABEL')}
    ${grabConst('TIP_SECTION_FROM_DEPT')}
    ${grabConst('TIP_DEPT_CHOICES')}
    let staffS={people:{},aliases:{}};
    let tipsState={loaded:true,view:'tips',start:new Date(${start}),end:new Date(${end}),cells:${JSON.stringify(cells)},busserSplitByDay:${JSON.stringify(split)},
      busserSplit:{},adds:{},moves:{},checkNights:${JSON.stringify(checkNights)},logReadErr:${JSON.stringify(logReadErr)},wedReadErr:${JSON.stringify(wedReadErr)},hoursReadErr:${JSON.stringify(hoursReadErr)}};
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
    ${HAS_BANNER ? grab('tipsCheckBanner') : ''}
    ${src.includes('function tipsStatusSpan(') ? grab('tipsKeptErrs') + grab('tipsStatusSpan') : ''}
    ${grab('tipsPullSaidHTML')}${grab('tipPoolsTyped')}${grab('tipPoolSaved')}${grab('tipPoolNow')}${grab('tipsHTML')}
    ctx.html=tipsHTML;
  `)(ctx);
  return ctx.html();
}
const bannerHtml = (html) => { const i = html.indexOf('<div data-check-nights'); if (i < 0) return ''; let depth = 0;
  for (let k = i; k < html.length; k++) { if (html.startsWith('<div', k)) depth++; else if (html.startsWith('</div>', k)) { depth--; if (!depth) return html.slice(i, k + 6); } } return html.slice(i); };
console.log('\n9. The Tips tab');
{
  const k = world({ logReadErr: LOG_401 });
  const kb = bannerHtml(k);
  ok('⛔ a failed read alone puts up the banner, its line in red', kb.includes('<div data-check-period style="margin-top:4px;color:#f87171">⚠ ' + LOG_401 + '. Pull again with ↻ once it is fixed.</div>'), kb);
  ok('…above the grid', k.indexOf('data-check-nights') > -1 && k.indexOf('data-check-nights') < k.indexOf('data-keep-x="tips-grid"'));
  ok('…and with no night flagged, no ⚠ on any date', !/data-check-night[ =]/.test(k.replace(/data-check-nights/g, '')));
  const f = world({ ...F });
  const fb = bannerHtml(f);
  ok('⛔ the pool line, in amber, then the nights in their own line', fb.includes('<div data-check-period style="margin-top:4px;color:#fbbf24">⚠ busser pool not split: $105.00 in all (the nights are marked ⚠)</div><div style="margin-top:4px"><b>12/2</b>: busser pool $80.00, split $0.00: $80.00 not split · <b>12/3</b>: busser pool $95.00, split $70.00: $25.00 not split. These nights are pulled as saved; nothing was changed.</div>'), fb);
  const th = [...f.matchAll(/<th data-check-night title="([^"]*)"[^>]*>⚠[^<]*<br>(\d+\/\d+)<\/th>/g)].map((m) => m[2] + ' ' + m[1]);
  ok('⛔ 12/2 and 12/3 carry the amber ⚠ with the reason as their tooltip', th.includes('12/2 Check before payroll: busser pool $80.00, split $0.00: $80.00 not split') && th.includes('12/3 Check before payroll: busser pool $95.00, split $70.00: $25.00 not split') && new Set(th.map((x) => x.split(' ')[0])).size === 2, th);
  ok('the "filed twice" sentence is only for a copy or a closed day, not a pool', !/filed twice/.test(fb), fb);
  const both = bannerHtml(world({ ...F, checkNights: { byDay: { '12/7': ['a Monday saved automatically, not by hand'] }, lines: [] } }));
  ok('…and it is there when a closed day is flagged', /<b>12\/7<\/b>: a Monday saved automatically, not by hand/.test(both) && /usually that night filed twice\.<\/div><\/div>$/.test(both), both);
  const b = bannerHtml(world({ start: '2027,2,8', end: '2027,2,21' }));
  ok('⛔ Mar 8-21 2027 shows the clock-change line', b.includes('⚠ ' + CLOCK('3/21', '3/14') + '</div>'), b);
  ok('no failed read, no flags, no clock change: no banner (the tab is as it was)', !/data-check-night/.test(world()));
  // the status line next to ↻ is drawn with the read failures it keeps: a redraw used to blank it
  const SPAN = (t, c) => '<span id="tips-status" style="font-size:12px;color:' + c + '">' + t + '</span>';
  const spanOf = (h) => (h.match(/<span id="tips-status"[^>]*>[^<]*<\/span>/) || [null])[0];
  ok('with no failed read, the status line is drawn exactly as before (empty)', spanOf(world()) === SPAN('', 'var(--text-dim)'), spanOf(world()));
  ok('⛔ a redrawn tab starts its status line with the failed read, in red', spanOf(k) === SPAN('⚠ ' + LOG_401, '#f87171'), spanOf(k));
  const three = world({ logReadErr: LOG_401, wedReadErr: WED_500, hoursReadErr: HRS_401 });
  ok('⛔ …all three kinds, in the order the status line gives them (log, wedding tips, wedding hours)', spanOf(three) === SPAN('⚠ ' + LOG_401 + ' · ⚠ ' + WED_500 + ' · ⚠ ' + HRS_401, '#f87171'), spanOf(three));
  const odd = world({ hoursReadErr: 'x <b>y</b> & "z"' });
  ok('…and escaped, like everything else on the banner', odd.includes('<span id="tips-status" style="font-size:12px;color:#f87171">⚠ x &lt;b>y&lt;/b> &amp; &quot;z&quot;</span>'), odd.slice(odd.indexOf('id="tips-status"') - 6, odd.indexOf('id="tips-status"') + 120));
}

// ── 10. tipsPullWeddingHours: the same for wedding hours, on the status line only ──────────────────────────────────────
// The per-person replace is not touched (Money Bug 2 stays as Vinny decided): the controls at the end pin that.
async function hrs(steps, preHours) {
  const ctx = {};
  await new Function('ctx', `
    return (async () => {
      const steps=${JSON.stringify(steps)};
      let TIP_NAME_ALIASES={}, TIP_ROSTER_CANON={};
      ${grab('tipNormKey')}
      ${grab('tipCanon')}
      let tipsState={loaded:true,start:new Date(2026,11,21),end:new Date(2027,0,3),cells:{},adds:{},view:'hours',hours:${JSON.stringify(preHours)}};
      let tipsGen=1;
      ${RECORD}
      let saved=0; const tipsSaveHoursSoon=()=>{saved++;};
      ${grab('tipISO')}
      const EVENTS_HOURS_URL='https://restaurant-scheduler-hh5e.onrender.com/api/events-hours';
      let cur=null;
      const fetch=async ()=>{const a=cur.answer;
        if(a==='offline')throw new TypeError('Failed to fetch');
        return {ok:a.status>=200&&a.status<300,status:a.status,json:async()=>{if(a.body===undefined)throw new SyntaxError('Unexpected token <');return JSON.parse(JSON.stringify(a.body));}};};
      const schedFetch=(...a)=>fetch(...a);
      ${grab('tipsPullWeddingHours')}
      ctx.after=[];
      for(const st of steps){cur=st;const s0=shown.length;let threw=null;
        if(st.say!==undefined)tipsSetStatus(st.say,'var(--text-dim)');
        else{try{await tipsPullWeddingHours(st.auto!==false);}catch(e){threw=String(e&&e.message||e);}}
        ctx.after.push({threw,status:shown.slice(s0),last:shown[shown.length-1]||null,err:tipsState.hoursReadErr||null,
          hours:JSON.parse(JSON.stringify(tipsState.hours||null)),saved});}
    })();
  `)(ctx);
  return ctx;
}
const PRE_H = { 'Eve Sample': { Server: { h: 5, r: 18, src: 'wed' } }, 'Gus Sample': { Server: { h: 4, r: 18, src: 'wed' } } };
const PEOPLE = (h) => ({ people: [{ name: 'Eve Sample', positions: [{ sec: 'Server', hrs: h, rate: 18 }] }], dates: 1 });
console.log('\n10. tipsPullWeddingHours: a refused or failed read of wedding hours (status line only)');
{
  const same = (x) => x.threw === null && JSON.stringify(x.hours) === JSON.stringify(PRE_H) && x.saved === 0;
  const m = (await hrs([{ auto: false, ...refused(401) }], PRE_H)).after[0];
  ok('(harness) the hours pull ran to the end', m.threw === null, m.threw);
  ok('⛔ a refused read on ↻ says so, in red', m.last && m.last.s === '⚠ ' + HRS_401 && m.last.c === '#f87171', m.last);
  ok('⛔ …never "✓ in sync" (it said exactly that before)', !m.status.some((x) => /in sync/i.test(x.s)), m.status);
  ok('⭐ the hours on the sheet are untouched, and nothing is saved', same(m), { hours: m.hours, saved: m.saved });
  ok('⛔ the failure is kept for the status line', m.err === HRS_401, m.err);
  const a = (await hrs([refused(403)], PRE_H)).after[0];
  ok('⛔ an automatic pull says it too (it used to say nothing), a 403 the same as a 401', a.last && a.last.s === '⚠ ' + HRS_401 && a.last.c === '#f87171' && same(a), a);
  const f = (await hrs([{ answer: { status: 500, body: PEOPLE(8) } }], PRE_H)).after[0];
  ok('⛔ an error status is not trusted even when its answer lists people: Eve stays 5 h', f.err === HRS_500 && f.hours['Eve Sample'].Server.h === 5 && f.saved === 0, { err: f.err, hours: f.hours });
  const e200 = (await hrs([{ answer: { status: 200, body: { error: 'database is waking up' } } }], PRE_H)).after[0];
  ok('⛔ a 200 that carries an error says "an unusable answer", and touches nothing', e200.err === HRS_BAD && same(e200), e200);
  const both = (await hrs([{ answer: { status: 200, body: Object.assign({ error: 'partial answer' }, PEOPLE(8)) } }], PRE_H)).after[0];
  ok('⛔ …even when that answer also lists people: none is applied (Eve stays 5 h)', both.err === HRS_BAD && both.hours['Eve Sample'].Server.h === 5 && both.saved === 0, { err: both.err, hours: both.hours });
  const n200 = (await hrs([{ answer: { status: 200, body: { dates: 0 } } }], PRE_H)).after[0];
  ok('⛔ a 200 with no people list says the same, runs to the end, and touches nothing', n200.err === HRS_BAD && same(n200), n200);
  const j200 = (await hrs([{ answer: { status: 200 } }], PRE_H)).after[0];
  ok('⛔ a 200 that is not JSON (an error page) says the same, not "could not reach"', j200.err === HRS_BAD && same(j200), j200);
  const off = (await hrs([{ answer: 'offline' }], PRE_H)).after[0];
  ok('⛔ unreachable says "could not reach wedding hours", now on an automatic pull too', off.err === 'could not reach wedding hours' + HMISS && off.last && off.last.c === '#f87171' && same(off), off);
  const st = (await hrs([refused(401), { say: '✓ in sync with calculator' }], PRE_H)).after[1];
  ok('⛔ the next status line (↻ goes on to the time sheets) still leads with it, in red, and drops "in sync"', st.last && st.last.s === '⚠ ' + HRS_401 && st.last.c === '#f87171', st.last);
  const r = await hrs([refused(401), { auto: false, answer: { status: 200, body: PEOPLE(5) } }], PRE_H);
  ok('⛔ the next good read clears it…', r.after[1].err === null, r.after[1].err);
  ok('…and ↻ says "✓ in sync", plainly', r.after[1].last && r.after[1].last.s === '✓ in sync' && r.after[1].last.c === 'var(--text-dim)', r.after[1].last);
  const good = (await hrs([{ auto: false, answer: { status: 200, body: PEOPLE(8) } }], PRE_H)).after[0];
  ok('(control) a good read still replaces a listed person\'s wedding rows: Eve 5 h → 8 h, saved', good.hours['Eve Sample'].Server.h === 8 && good.saved === 1 && good.last && good.last.s === 'Pulled 1 wedding hour line ✓', good);
  ok('(control) Money Bug 2 is left as Vinny decided: someone the schedule app no longer lists keeps their wedding rows', !!good.hours['Gus Sample'] && good.hours['Gus Sample'].Server.h === 4, good.hours);
  const empty = (await hrs([{ auto: false, answer: { status: 200, body: { people: [], dates: 0 } } }], PRE_H)).after[0];
  ok('(control) a period with no events (an empty people list, as the scheduler answers) is a good read: "✓ in sync", nothing touched', empty.err === null && empty.last && empty.last.s === '✓ in sync' && same(empty), empty);
  const held = (await hrs([{ auto: false, answer: { status: 200, body: PEOPLE(5) } }], { ...PRE_H, 'Ida Sample': { Hours: { h: 6, r: 20, src: 'wed', m: 1 } } })).after[0];
  ok('(control) rows set by hand are still counted on a good read', held.last && held.last.s === '✓ in sync · 1 row you set by hand', held.last);
}

// ── 11. tipsDownloadCsv: the export names the busser pool it pays to no one (F, display only) ───────────────────────
// RUN: the real tipsDownloadCsv and the real tipsCheckBanner, both ways the file is saved (straight into Payroll/ in
// Chrome, or a download). What the file holds is not touched: tipsPaychexCsv is a stub here.
async function exportOf({ start, end, cells = {}, split = {}, skipped = [], picker = false, checkNights = null }) {
  const ctx = { status: [] };
  await new Function('ctx', `
    return (async () => {
      let tipsState={start:new Date(${start}),end:new Date(${end}),cells:${JSON.stringify(cells)},busserSplitByDay:${JSON.stringify(split)},checkNights:${JSON.stringify(checkNights)},logReadErr:null,wedReadErr:null};
      ${grab('tipEnsureRange')}${grab('tipDays')}${grab('tipDayLabel')}${grab('tipBusserPoolDay')}${grab('tipMoney')}${grab('tipISO')}
      ${HAS_BANNER ? grab('tipsCheckBanner') : ''}
      const tipsPaychexCsv=()=>({csv:'header\\n',people:['Cal Busser','Dee Busser'],skipped:${JSON.stringify(skipped)}});
      const tipsPeriodFolder=()=>'11-30 to 12-13';
      const staffDisplayName=(n)=>({name:n});
      const tipsCsvLeftOff=()=>{};
      const tipsSetStatus=(s,c)=>{ctx.status.push({s,c});};
      const window=${picker ? '{showDirectoryPicker:()=>{}}' : '{}'};
      const tipsPayrollDir=async()=>({getDirectoryHandle:async()=>({getFileHandle:async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{}})})})});
      class Blob{constructor(p){this.p=p;}}
      const URL={createObjectURL(){return 'blob:x';},revokeObjectURL(){}};
      const document={createElement(){return {click(){},remove(){}};},body:{appendChild(){}},getElementById(){return null;}};
      const setTimeout=()=>{};
      ${grab('tipsDownloadCsv')}
      await tipsDownloadCsv();
    })();
  `)(ctx);
  return ctx.status[ctx.status.length - 1] || null;
}
console.log('\n11. The export names the busser pool it pays to no one (sweep F, display only)');
{
  const FN = ' — ⚠ $105.00 of the busser pool is not split, so this file pays it to no one (the nights are marked ⚠ on the Tips page)';
  const HINT = ' — (open the Watch Tower in Chrome to save straight into Payroll/11-30 to 12-13/)';
  const d = await exportOf(F);
  ok('⛔ a download says how much of the pool the file pays to no one ($105.00), in amber', d && d.s === 'CSV downloaded to Downloads' + FN + HINT && d.c === '#fbbf24', d);
  const c = await exportOf({ ...F, picker: true });
  ok('⛔ …and so does a save straight into Payroll/', c && c.s === 'Saved to Payroll/11-30 to 12-13/ ✓ — 2 people' + FN && c.c === '#fbbf24', c);
  const both = await exportOf({ ...F, picker: true, skipped: ['Ann Nobody'] });
  ok('…after the people it left off, when there are any', both && both.s === 'Saved to Payroll/11-30 to 12-13/ ✓ — 2 people — left off, no Paychex ID on Staff: Ann Nobody' + FN && both.c === '#fbbf24', both);
  const whole = await exportOf({ ...F, split: { ...F.split, '12/2': { 'Cal Busser': 80 }, '12/3': { 'Cal Busser': 47.5, 'Dee Busser': 47.5 } } });
  ok('(control) every pool split in full: the line is as it was, in green', whole && whole.s === 'CSV downloaded to Downloads' + HINT && whole.c === '#34d399', whole);
  const none = await exportOf({ ...F, split: {} });
  ok('(control) before any night is split, no pool line (the same rule as the banner)', none && none.s === 'CSV downloaded to Downloads' + HINT && none.c === '#34d399', none);
  // G (12/27): nothing is pulled from a night that is only a draft, so the line that says the file is saved names it
  const PLAIN = { ...F, split: {} }, ck = (...drafts) => ({ byDay: {}, lines: [], drafts });
  const GN = (nights) => ' — ⚠ nothing pulled for ' + nights + ': only a draft in the tip-out calculator, not saved';
  const g1 = await exportOf({ ...PLAIN, checkNights: ck('12/3') });
  ok('⛔ a download names a night that is only a draft, in amber', g1 && g1.s === 'CSV downloaded to Downloads' + GN('12/3') + HINT && g1.c === '#fbbf24', g1);
  const g2 = await exportOf({ ...PLAIN, picker: true, checkNights: ck('12/3', '12/5') });
  ok('⛔ …and so does a save straight into Payroll/, every such night', g2 && g2.s === 'Saved to Payroll/11-30 to 12-13/ ✓ — 2 people' + GN('12/3, 12/5') && g2.c === '#fbbf24', g2);
  const g3 = await exportOf({ ...F, picker: true, skipped: ['Ann Nobody'], checkNights: ck('12/3') });
  ok('…after the people left off and the pool that is not split', g3 && g3.s === 'Saved to Payroll/11-30 to 12-13/ ✓ — 2 people — left off, no Paychex ID on Staff: Ann Nobody' + FN + GN('12/3') && g3.c === '#fbbf24', g3);
  const g4 = await exportOf({ ...PLAIN, checkNights: ck('11/27', '12/14') });
  ok('⭐ a night that is not on this sheet is not named (it is not in this file\'s dates)', g4 && g4.s === 'CSV downloaded to Downloads' + HINT && g4.c === '#34d399', g4);
}

// ── G2 is display only: every tipsPull run above, again on the page without G2 (Jarvis's condition, 12/24) ─────────
if (OFF) {
  const diff = [];
  for (const [args, out] of TRACE) { const o = await pulls(args[0], args[1], OFF); if (JSON.stringify(o.after.map(({ redraws, ...a }) => a)) !== out) diff.push(JSON.stringify(args).slice(0, 80)); }
  ok(`⭐ G2 is display only: all ${TRACE.length} pulls here leave the same cells, saves, status and kept errors without it`, TRACE.length >= 12 && !diff.length, diff.slice(0, 2));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
