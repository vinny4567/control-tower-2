// 🥡 PICKUP TIPS REPORT (POS → Reports; "Takeout tips" until 12/22). Vinny 12/22, via Jarvis: "i dont want to pull money
// out anymore i just want a running total in the back office" · "only pickup catering orders go to that running total,
// the deliveries go to the drivers as direct tips. i still want to show what pickup tips are catering vs to go".
//   TO-GO            the mini (angelis-pos 001446e): GET /api/reports/takeout?from&to → {from,to,nights:[{day,sales_cents,
//                    tips_cents,checks}],totals}. Over 92 nights it silently stops early (`to` comes back earlier).
//   CATERING PICKUP  the catering server (angelis-app pickup-tips.js): GET /api/reports/catering-pickup-tips?from&to →
//                    {from,to,basis,capped,nights:[{day,tips_cents,orders}],totals,left_out,flags}. Card tips on catering
//                    PICKUP orders only; delivery tips go to the drivers and are never in its answer.
// ⛔ The two lines must add up to the total, night by night and for the range, and a line that can't be read is
// UNAVAILABLE, never $0.00, with no combined total.
//
//     node tools/check-takeout.mjs
//
// RUN, not read: the real report loader + renderer (and the real ordersReadHeaders) against a fake mini and a fake
// catering server. Made-up numbers and keys only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const a = src.indexOf('function posRepQuery()'), b = src.indexOf('function posReportsHTML()', a);
const h0 = src.indexOf('function ordersReadHeaders(){'), h1 = src.indexOf('\n', h0);
if (a < 0 || b < 0 || h0 < 0) throw new Error('missing the POS reports block or ordersReadHeaders');
const block = src.slice(a, b), headersFn = src.slice(h0, h1);
const CAT = 'https://order.angeliscatering.com/api/reports/catering-pickup-tips';

// mini(u) and cat(u, opts) answer like the two servers: {ok,status,body} for the mini (posSrv), a Response-ish for fetch.
async function run(mini, cat, range = { from: '2026-11-01', to: '2026-11-30', days: null }, store = { ct_kv_key: 'sync-key-test' }) {
  const asked = [], fetched = [];
  const posSrv = async (u) => { asked.push(u); const r = mini(u); if (r instanceof Error) throw r; return r; };
  const fetch = async (u, o) => { fetched.push({ u, o }); const r = cat(u, o); if (r instanceof Error) throw r;
    return { ok: r.status < 300, status: r.status, json: async () => { if (r.raw) throw new Error('not json'); return r.body; } }; };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null) };
  const w = new Function('posSrv', 'fetch', 'localStorage', 'R', `
    const posS={srv:'http://mini',repShow:'takeout'};let draws=0;
    const posRange=()=>R, posRedraw=()=>{draws++}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ This computer has no Back office key';
    const posCardCss='', posMoney=(c)=>c==null?'—':'$'+(c/100).toFixed(2);
    const posStat=(l,v,s)=>'<stat>'+l+'|'+v+'|'+s+'</stat>';
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${headersFn}
    ${block}
    return {posS,POS_REPORTS,POS_REPORT_RENDER,load:posLoadReports,draws:()=>draws};`)(posSrv, fetch, localStorage, range);
  await w.load();
  let html = '';
  try { html = w.posS.rep ? w.POS_REPORT_RENDER.takeout(w.posS.rep) : ''; } catch (e) { html = '<b>the report threw: ' + e.message + '</b>'; }   // a broken render fails the checks, it doesn’t stop them
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // The table, read back the way a person reads it: every row's three money columns.
  const rows = [...html.matchAll(/<span style="flex:1;min-width:96px[^"]*">([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>/g)]
    .map((m) => ({ night: m[1], toGo: m[2], cat: m[3], total: m[4] })).filter((x) => x.night !== 'NIGHT');   // not the column heads
  const stat = (l) => { const m = html.match(new RegExp('<stat>' + l + '\\|([^|]*)\\|([^<]*)</stat>')); return m ? { v: m[1], sub: m[2] } : null; };
  return { w, asked, fetched, html, text, rows, stat };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });
const C = (body, status = 200) => ({ status, body });
const cents = (s) => (/^\$\d+\.\d\d$/.test(s) ? Math.round(parseFloat(s.slice(1)) * 100) : null);
const MINI = { from: '2026-11-01', to: '2026-11-30', nights: [{ day: '2026-11-28', sales_cents: 41250, tips_cents: 3875, checks: 9 }, { day: '2026-11-29', sales_cents: 12000, tips_cents: 0, checks: 2 }],
  totals: { sales_cents: 53250, tips_cents: 3875, checks: 11 } };
const CATR = { from: '2026-11-01', to: '2026-11-30', basis: 'pickup', capped: false,
  nights: [{ day: '2026-11-27', tips_cents: 1500, orders: 1 }, { day: '2026-11-28', tips_cents: 2250, orders: 2 }],
  totals: { tips_cents: 3750, orders: 3 }, left_out: { delivery: 4, refunded: 1, cancelled: 0, party: 1, test: 0 }, flags: [] };

{ const r = await run(() => J(MINI), () => C(CATR));
  ok('it is on the report list as "Pickup tips" (the same report, key takeout)', r.w.POS_REPORTS.some((x) => x.k === 'takeout' && x.name === 'Pickup tips') && !r.w.POS_REPORTS.some((x) => /Takeout tips/.test(x.name)));
  ok('running it asks the mini for /api/reports/takeout with the picked dates, and nothing else from the mini', r.asked.length === 1 && r.asked[0] === '/api/reports/takeout?from=2026-11-01&to=2026-11-30', r.asked);
  ok('…and the catering server ONCE for the pickup-tips report with the same dates — never the order list', r.fetched.length === 1 && r.fetched[0].u === CAT + '?from=2026-11-01&to=2026-11-30', r.fetched.map((f) => f.u));
  ok('…with the Sync key in the x-sync-token header (the real ordersReadHeaders), never in the address', r.fetched[0]?.o?.headers?.['x-sync-token'] === 'sync-key-test' && !/sync-key-test/.test(r.fetched[0]?.u || ''));
  ok('the stats: Pickup tips $76.25 = To-go $38.75 + Catering pickup $37.50', r.stat('Pickup tips')?.v === '$76.25' && r.stat('To-go')?.v === '$38.75' && r.stat('Catering pickup')?.v === '$37.50', { s: [r.stat('Pickup tips'), r.stat('To-go'), r.stat('Catering pickup')] });
  ok('to-go says it is nobody’s and STAYS IN THE DRAWER, with its checks', /nobody’s tips · stays in the drawer · 11 checks/.test(r.stat('To-go')?.sub || ''), r.stat('To-go'));
  ok('catering pickup says CARD tips — no cash in the drawer to go looking for — with its orders', /card tips · no cash in the drawer · 3 orders/.test(r.stat('Catering pickup')?.sub || ''), r.stat('Catering pickup'));
  ok('nothing says "put to the side" any more', !/put to the side/.test(r.html));
  ok('one row per night with to-go, catering and the total', JSON.stringify(r.rows) === JSON.stringify([
    { night: 'Fri, Nov 27', toGo: '$0.00', cat: '$15.00', total: '$15.00' }, { night: 'Sat, Nov 28', toGo: '$38.75', cat: '$22.50', total: '$61.25' },
    { night: 'Sun, Nov 29', toGo: '$0.00', cat: '$0.00', total: '$0.00' }, { night: 'Total', toGo: '$38.75', cat: '$37.50', total: '$76.25' }]), r.rows);
  ok('⛔ every row adds up: to-go + catering = total, night by night', r.rows.length > 1 && r.rows.every((x) => cents(x.toGo) + cents(x.cat) === cents(x.total)), r.rows);
  ok('⛔ …the Total row is the nights added up, column by column, and the Pickup tips stat is that total',
    (() => { if (r.rows.length < 2) return false; const n = r.rows.slice(0, -1), t = r.rows[r.rows.length - 1]; return ['toGo', 'cat', 'total'].every((k) => n.reduce((s, x) => s + cents(x[k]), 0) === cents(t[k])) && r.stat('Pickup tips')?.v === t.total; })(), r.rows);
  ok('a night only one line had shows $0.00 for the other (it answered), never “—”', r.rows[0]?.toGo === '$0.00' && r.rows[2]?.cat === '$0.00');
  ok('the nights are in date order across both lines', r.text.indexOf('Nov 27') < r.text.indexOf('Nov 28') && r.text.indexOf('Nov 28') < r.text.indexOf('Nov 29'));
  ok('a full answer for the range asked carries no warning', !/⚠/.test(r.html)); }
{ const r = await run(() => J(MINI), () => C(CATR), { from: '2026-12-02', to: '2026-12-02', days: 1 });
  ok('one night (Tonight) asks both for that day', r.asked[0].startsWith('/api/reports/takeout?from=2026-12-02&to=2026-12-02') && r.fetched[0].u.startsWith(CAT + '?from=2026-12-02&to=2026-12-02')); }
{ const r = await run(() => J({ nights: [], totals: { sales_cents: 0, tips_cents: 0, checks: 0 } }), () => C({ ...CATR, nights: [], totals: { tips_cents: 0, orders: 0 } }));
  ok('no pickup tips at all says so, not a table of zeros', /No pickup tips in this range/.test(r.text) && !/Total/.test(r.text)); }

// ── ⛔ BLANK IS NOT ZERO ─────────────────────────────────────────────────────────────────────────────────────────
const unavailable = (r, which) => { const col = which === 'To-go' ? 'toGo' : 'cat', T = r.rows.find((x) => x.night === 'Total');
  return r.stat(which)?.v === 'unavailable' && r.stat('Pickup tips')?.v === '—' && (!T || (T.total === '—' && T[col] === '—')); };   // its Total cell too: “—”, never $0.00
for (const [what, cat, why] of [['no Sync key (401)', () => C({ error: 'key required' }, 401), /no Sync key/],
  ['an older catering server (404)', () => C({ error: 'not found' }, 404), /once the catering server is updated/],
  ['the catering server down', () => new Error('offline'), /didn’t answer/],
  ['an answer with no nights in it', () => C({ totals: { tips_cents: 0 } }), /no nights in it/],
  ['a non-JSON answer', () => ({ status: 200, raw: true }), /no nights in it/],
  ['a server error', () => C({ error: 'could not read the orders' }, 500), /could not read the orders/]]) {
  const r = await run(() => J(MINI), cat);
  ok('⛔ catering pickup — ' + what + ': UNAVAILABLE with the reason, its column “—”, no combined total; to-go still shown in full',
    unavailable(r, 'Catering pickup') && new RegExp('Catering pickup tips unavailable: .*' + why.source).test(r.text) && r.stat('To-go')?.v === '$38.75'
    && r.rows.length > 1 && r.rows.filter((x) => x.night !== 'Total').every((x) => x.cat === '—' && x.total === '—') && r.rows.some((x) => x.toGo === '$38.75'), { rows: r.rows, text: r.text.slice(0, 300) }); }
for (const [what, mini, why] of [['no Back office key (401)', () => J({ error: 'x' }, 401), /no Back office key/],
  ['an older mini (404)', () => J({ error: 'not found' }, 404), /doesn’t serve to-go tips yet/],
  ['a refusal', () => J({ error: 'range too long' }, 400), /range too long/],
  ['the mini down', () => new Error('offline'), /didn’t answer/]]) {
  const r = await run(mini, () => C(CATR));
  ok('⛔ to-go — ' + what + ': UNAVAILABLE with the reason (never "No pickup tips"), no combined total; catering still shown',
    unavailable(r, 'To-go') && new RegExp('To-go tips unavailable: .*' + why.source).test(r.text) && r.stat('Catering pickup')?.v === '$37.50' && !/No pickup tips/.test(r.text)
    && r.rows.length > 1 && r.rows.filter((x) => x.night !== 'Total').every((x) => x.toGo === '—' && x.total === '—'), { rows: r.rows, text: r.text.slice(0, 300) }); }
{ const r = await run(() => new Error('offline'), () => new Error('offline'));
  ok('both down: both unavailable, no table, and never "No pickup tips"', unavailable(r, 'To-go') && r.stat('Catering pickup')?.v === 'unavailable' && !r.rows.length && !/No pickup tips/.test(r.text)); }
{ const r = await run(() => J(MINI), () => C(CATR), undefined, {});
  ok('a computer with no Sync key sends no key at all, and says so', !!r.fetched[0] && (!('x-sync-token' in (r.fetched[0].o?.headers || {})) || r.fetched[0].o.headers['x-sync-token'] === ''), r.fetched[0]?.o); }

// ── a server whose own total disagrees with its nights ──────────────────────────────────────────────────────────
{ const r = await run(() => J({ ...MINI, totals: { ...MINI.totals, tips_cents: 9999 } }), () => C({ ...CATR, totals: { tips_cents: 1, orders: 3 } }));
  ok('a total that disagrees with its own nights is called out, and the NIGHTS are what is added up', /mini’s own to-go total \(\$99\.99\) doesn’t match its nights \(\$38\.75\)/.test(r.text)
    && /catering server’s own total \(\$0\.01\) doesn’t match its nights \(\$37\.50\)/.test(r.text) && r.stat('Pickup tips')?.v === '$76.25'); }

// ── orders the catering server would not guess about ───────────────────────────────────────────────────────────
{ const r = await run(() => J(MINI), () => C({ ...CATR, flags: [{ id: 'web-pi_TEST1', day: '2026-11-28', reason: 'a 18% tip with no dollars saved', cents: null },
    { id: '1734000000005', day: null, reason: 'no pickup date saved', cents: 300 }] }));
  ok('flagged orders are listed to be looked up — reason, amount (or “amount unknown”), id', /2 catering pickup orders not counted — look them up: Sat, Nov 28 · a 18% tip with no dollars saved · amount unknown · web-pi_TEST1; no pickup date saved · \$3\.00 · 1734000000005/.test(r.text), r.text.slice(0, 400));
  ok('⛔ …and never added in: the catering line is still its nights, $37.50', r.stat('Catering pickup')?.v === '$37.50' && r.stat('Pickup tips')?.v === '$76.25'); }

// ── 92 nights ──────────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(() => J({ ...MINI, to: '2026-11-29' }), () => C({ ...CATR, to: '2026-11-30' }));
  ok('30 nights asked, last nights had no tips: NOT called cut short', !/⚠|92/.test(r.html)); }
{ const R = { from: '2026-09-01', to: '2026-12-31', days: null };   // 122 nights
  const r = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-01' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true }), R);
  ok('more than 92 asked and `to` came back early: "only the first 92 nights" with the dates it covers', /Only the first 92 nights: Tue, Sep 1 – Tue, Dec 1/.test(r.text));
  const e = await run(() => J({ from: '2026-09-01', to: '2026-12-01', nights: [], totals: {} }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true, nights: [], totals: { tips_cents: 0, orders: 0 } }), R);
  ok('…and it still says so when those 92 nights had no tips', /Only the first 92 nights/.test(e.text) && /No pickup tips/.test(e.text));
  const c = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-31' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true }), R);
  ok('…the catering server stopping at 92 says so too, even when the mini went all the way', /Only the first 92 nights: Tue, Sep 1 – Tue, Dec 1/.test(c.text));
  const f = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-31' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-31' }), R);
  ok('more than 92 asked but both went all the way: no warning', !/⚠/.test(f.html)); }
{ const r = await run(() => J({ ...MINI, from: '2026-11-03' }), () => C(CATR));
  ok('a `from` echoed as the first night with tips raises no warning', !/⚠/.test(r.html)); }

// ── odd values ─────────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(() => J({ nights: [{ day: '<b>x', sales_cents: 1, tips_cents: 1, checks: 1 }], totals: {} }),
    () => C({ ...CATR, flags: [{ id: '<i>id', day: null, reason: '<b>why', cents: 1 }] }));
  ok('odd values from either server are escaped (nights, flags)', !/<b>x|<i>id|<b>why/.test(r.html) && /&lt;b&gt;x/.test(r.html), r.html.slice(0, 300));
  const e = await run(() => J({ error: '<b>no' }, 400), () => C({ error: '<i>no' }, 500));
  ok('…and so are their error messages', !/<b>no|<i>no/.test(e.html) && /&lt;b&gt;no/.test(e.html) && /&lt;i&gt;no/.test(e.html)); }
{ const r = await run(() => J({ nights: [{ day: '2026-11-28', sales_cents: 1, tips_cents: '38.75', checks: 1 }], totals: {} }), () => C(CATR));
  ok('a tip that isn’t whole cents makes the line unavailable — never a guessed number', r.stat('To-go')?.v === 'unavailable' && r.stat('Pickup tips')?.v === '—'); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
