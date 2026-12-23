// ONE ANSWER ON SCREEN (board wt-report-race): switching dates quickly must never show the slower answer under newer dates.
//
//     node tools/check-report-race.mjs
//
// RUN, not read: the page's own report loader against a fake mini (and catering server) whose answers come back WHEN THIS
// CHECK SAYS, in any order. It fails if:
//   · an older load's answer lands after a newer load started — whichever order they come back in — for a mini report, or
//     for Pickup tips (two sources, the mini and the catering server)
//   · an older load's ERROR replaces the newer report, or an older load ends the spinner while the newer one still loads
//   · an older load that was still finding the mini asks for its (old) dates anyway
//   · the load nobody raced (the everyday case) doesn't land, or its spinner sticks
//   · going back to the list mid-load leaves the spinner stuck
//   · an older answer covers the three-month note
// Made-up figures only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
const braceOf = (s, from) => { const i = s.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (!d) return s.slice(i, k + 1); } } return ''; };
const lineOf = (s, from) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, s.indexOf('\n', i)); };
const a0 = src.indexOf('function posRangeDefault()'), b0 = src.indexOf('function posReportsHTML()', a0);
const PAGE = [lineOf(src, 'function ordersReadHeaders(){'), braceOf(src, 'function esc(s){'), lineOf(src, 'const posMoney='), braceOf(src, 'function posBtn(c){'), lineOf(src, "const posCardCss='"), braceOf(src, 'function posStat(label,value,sub,click,on){'),
  src.slice(a0, b0), braceOf(src, 'function posReportsHTML(){')].join('\n');
ok('the page has the report loader this check runs', a0 > 0 && b0 > a0 && PAGE.includes('async function posLoadReports()'));

// the page's clock: Dec 22 2026, 3 PM (its reports reach back three months, to Sep 1 — check-three-months.mjs)
const NOW = new Date(2026, 11, 22, 15, 0, 0).getTime();
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const flush = () => new Promise((r) => setTimeout(r, 5));
const NOV = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, DEC = { from: '2026-12-01', to: '2026-12-22', days: null, label: 'December' };
const OCT = { from: '2026-10-01', to: '2026-10-31', days: null, label: 'October' }, OLD = { from: '2026-06-01', to: '2026-06-30', days: null, label: '' };
// each range's own voids answer, so the screen says whose answer it holds
const VOIDS = { '2026-11-01': 1, '2026-12-01': 2, '2026-10-01': 3 };
const voidsFor = (u) => { const f = (/from=(\d{4}-\d{2}-\d{2})/.exec(u) || [])[1]; return { count: VOIDS[f] || 0, total_cents: 100 * (VOIDS[f] || 0), voids: [] }; };

function make({ srv = 'http://mini', findable = false } = {}) {
  const pending = [], finders = [];
  const env = {
    posSrv: (u) => new Promise((res, rej) => pending.push({ u, kind: 'mini', res: (body, status = 200) => res({ ok: status < 300, status, body }), rej })),
    fetch: (u) => new Promise((res, rej) => pending.push({ u: String(u), kind: 'feed', res: (body, status = 200) => res({ ok: status < 300, status, json: async () => body }), rej })),
    localStorage: { getItem: () => null, setItem() {} },
    window: { open: () => null }, alert: () => {}, setTimeout: (f) => f(),
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, Blob: class {}, document: { createElement: () => ({ style: {}, click() {}, remove() {} }), body: { appendChild() {} } },
    Date: FakeDate, FINDERS: finders,
  };
  const w = new Function(...Object.keys(env), 'SRV', `
    const posS={srv:SRV,repShow:null,repRange:null};
    const posRedraw=()=>{}, posAuthNote=()=>'⚠ no key', posToggleConn=()=>{};
    const posFindLocal=(k)=>new Promise((r)=>FINDERS.push(()=>{posS.srv='http://mini';r()}));
    ${PAGE}
    return {posS,open:posRepOpen,pick:posRepPick,back:posRepBack,load:posLoadReports};`)(...Object.values(env), srv);
  const take = (pred) => pending.filter((p) => !p.done && pred(p.u)).map((p) => { p.done = true; return p; });
  const of = (rg) => (u) => u.includes('from=' + rg.from + '&to=' + rg.to);
  return {
    w, pending, finders,
    answer: async (rg) => { for (const p of take(of(rg))) p.kind === 'mini' ? p.res(/takeout/.test(p.u) ? TOGO(rg) : voidsFor(p.u)) : p.res(FEED(rg)); await flush(); },
    fail: async (rg, msg) => { for (const p of take(of(rg))) p.rej(new Error(msg)); await flush(); },
    asked: (rg) => pending.filter((p) => of(rg)(p.u)).length,
    shown: () => (w.posS.rep && w.posS.rep.voids ? w.posS.rep.voids.count : null),
  };
}
const TOGO = (rg) => ({ v: 1, from: rg.from, to: rg.to, nights: [{ day: rg.from, checks: 3, sales_cents: 4500, tips_cents: rg === DEC ? 222 : 111 }], totals: { checks: 3, sales_cents: 4500, tips_cents: rg === DEC ? 222 : 111 } });
const FEED = (rg) => ({ v: 1, from: rg.from, to: rg.to, capped: false, basis: 'day_out', generated_at: 1766000000000, orders: [], flags: [], left_out: { test: 0, party: 0 },
  days: [{ day: rg.from, orders: 1, tip_cents: 500, pickup: { orders: 1, tip_cents: rg === DEC ? 900 : 400 }, delivery: { orders: 0, tip_cents: 0 } }],
  totals: { orders: 1, tip_cents: 500, pickup: { orders: 1, tip_cents: rg === DEC ? 900 : 400 }, delivery: { orders: 0, tip_cents: 0 } } });

// ── 1. the everyday case ───────────────────────────────────────────────────────────────────────────────────────────
console.log('\n1. nobody racing');
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush();
  const busy = P.w.posS.repBusy; await P.answer(NOV);
  ok('one load: asked once, its answer on screen, the spinner ends', busy === true && P.asked(NOV) === 1 && P.shown() === 1 && P.w.posS.repBusy === false && !P.w.posS.repErr, { busy, shown: P.shown(), after: P.w.posS.repBusy }); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); await P.answer(NOV); P.w.pick(DEC); await flush(); await P.answer(DEC);
  ok('one load after another (each answered before the next): each lands in turn', P.shown() === 2 && P.w.posS.repBusy === false, P.shown()); }

// ── 2. two loads in flight ─────────────────────────────────────────────────────────────────────────────────────────
console.log('\n2. switching dates while a report is still loading');
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(DEC); await flush();
  await P.answer(DEC); const mid = P.shown();
  await P.answer(NOV);
  ok('⛔ November asked, then December: December comes back first, then November — the screen keeps December (not November’s figures under December’s dates)', mid === 2 && P.shown() === 2 && P.w.posS.repBusy === false, { mid, end: P.shown() }); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(DEC); await flush();
  await P.answer(NOV); const mid = P.shown(), midBusy = P.w.posS.repBusy;
  await P.answer(DEC);
  ok('⛔ …November comes back first: dropped — nothing shown for it, still loading December — then December lands', mid !== 1 && midBusy === true && P.shown() === 2 && P.w.posS.repBusy === false, { mid, midBusy, end: P.shown() }); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(DEC); await flush(); P.w.pick(OCT); await flush();
  await P.answer(OCT); await P.answer(NOV); await P.answer(DEC);
  ok('three in flight (November, December, October), answered October, November, December: October stays — the last one asked', P.shown() === 3 && P.w.posS.repBusy === false, P.shown()); }

// ── 3. errors ──────────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\n3. an older load that fails');
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(DEC); await flush();
  await P.answer(DEC); await P.fail(NOV, 'connection refused');
  ok('⛔ December on screen, then November’s load fails: December stays, no error screen', P.shown() === 2 && !P.w.posS.repErr && P.w.posS.repBusy === false, { shown: P.shown(), err: P.w.posS.repErr }); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(DEC); await flush();
  await P.fail(NOV, 'connection refused'); const err = P.w.posS.repErr, busy = P.w.posS.repBusy;
  await P.answer(DEC);
  ok('⛔ …November fails while December is still loading: no error, the spinner keeps going, then December lands', !err && busy === true && P.shown() === 2 && P.w.posS.repBusy === false, { err, busy, end: P.shown() }); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); await P.fail(NOV, 'connection refused');
  ok('the latest load failing still says so (the error screen, the spinner ends)', P.w.posS.repErr === 'connection refused' && P.w.posS.repBusy === false && P.w.posS.rep === null, P.w.posS.repErr); }

// ── 4. Pickup tips: two sources ────────────────────────────────────────────────────────────────────────────────────
console.log('\n4. Pickup tips (the mini + the catering server)');
{ const P = make(); P.w.pick(NOV); P.w.open('takeout'); await flush(); P.w.pick(DEC); await flush();
  await P.answer(DEC); await P.answer(NOV);
  const r = P.w.posS.rep || {}, tg = r.takeout && r.takeout.body, cp = r.catPickup && r.catPickup.body;
  ok('⛔ November asked, then December; December back first: both lines stay December’s (to-go $2.22, catering $9.00)', !!tg && !!cp && tg.from === '2026-12-01' && cp.from === '2026-12-01' && tg.totals.tips_cents === 222 && cp.totals.tips_cents === 900, { tg: tg && tg.from, cp: cp && cp.from }); }
{ const P = make(); P.w.pick(NOV); P.w.open('takeout'); await flush(); P.w.pick(DEC); await flush();
  await P.answer(NOV); const mid = P.w.posS.rep, midBusy = P.w.posS.repBusy; await P.answer(DEC);
  const r = P.w.posS.rep || {};
  ok('⛔ …November back first: dropped, still loading — then December', mid == null && midBusy === true && r.takeout && r.takeout.body && r.takeout.body.from === '2026-12-01' && P.w.posS.repBusy === false, { mid, midBusy }); }

// ── 5. still finding the mini ──────────────────────────────────────────────────────────────────────────────────────
console.log('\n5. a load still finding the mini');
{ const P = make({ srv: null }); P.w.pick(NOV); P.w.posS.repShow = 'voids'; P.w.load(); await flush(); P.w.pick(DEC); await flush();
  const n = P.finders.length; P.finders[0](); await flush(); P.finders[1] && P.finders[1](); await flush();
  await P.answer(DEC);
  ok('⛔ November’s load was still finding the mini when December was asked: November is never asked for, December is', n === 2 && P.asked(NOV) === 0 && P.asked(DEC) === 1 && P.shown() === 2, { finders: n, nov: P.asked(NOV), dec: P.asked(DEC) }); }

// ── 6. leaving, and the three-month note ───────────────────────────────────────────────────────────────────────────
console.log('\n6. back to the list mid-load; the three-month note');
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.back(); await P.answer(NOV);
  ok('back to the list while a report loads: the spinner still ends (nothing stuck for the next one)', P.w.posS.repBusy === false && !P.w.posS.repErr, P.w.posS.repBusy); }
{ const P = make(); P.w.pick(NOV); P.w.open('voids'); await flush(); P.w.pick(OLD); await flush(); await P.answer(NOV);
  ok('⛔ November loading, then June picked (older than three months): the note stays — November’s answer doesn’t cover it', P.w.posS.rep && P.w.posS.rep.tooOld === true && P.w.posS.repBusy === false, P.w.posS.rep); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
