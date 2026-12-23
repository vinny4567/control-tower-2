// 🥡 PICKUP TIPS REPORT (POS → Reports; "Takeout tips" until 12/22). Vinny 12/22, via Jarvis: "i dont want to pull money
// out anymore i just want a running total in the back office" · "only pickup catering orders go to that running total,
// the deliveries go to the drivers as direct tips. i still want to show what pickup tips are catering vs to go".
//   TO-GO            the mini (angelis-pos 001446e): GET /api/reports/takeout?from&to → {from,to,nights:[{day,sales_cents,
//                    tips_cents,checks}],totals}. Over 92 nights it silently stops early (`to` comes back earlier).
//   CATERING PICKUP  the catering feed (angelis-app catering-feed.js v1; Jarvis 12/22: the report "reads the catering
//                    pickup line from this feed"): GET /api/reports/catering-feed?from&to → {v:1,from,to,capped,days:[{day,
//                    pickup:{orders,tip_cents},delivery:{…},tip_cents,…}],totals,flags:[{id,day_out,kind,reason}],…}.
//                    ONLY days[].pickup is read: delivery tips go to the drivers, so they sit on the same nights in every
//                    fixture here (and a deliveries-only night, and a delivery's flag) to prove they never land in it.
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
// The Dashboard's own reading of the name typed next to a delivery — the report must read it the same way.
const fnEnd = (i) => { let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return j + 1; } return -1; };   // the function's own closing brace
const n0 = src.indexOf('function rqNameSaved(o,id){'), n1 = n0 < 0 ? -1 : fnEnd(n0);
if (a < 0 || b < 0 || h0 < 0 || n0 < 0) throw new Error('missing the POS reports block, ordersReadHeaders or rqNameSaved');
const block = src.slice(a, b), headersFn = src.slice(h0, h1), nameFn = src.slice(n0, n1);
const CAT = 'https://order.angeliscatering.com/api/reports/catering-feed', ORDERS = 'https://order.angeliscatering.com/api/orders';
ok('the order list address the report asks is the Dashboard’s own (CATERING_ORDERS_API)', src.includes("const CATERING_ORDERS_API='" + ORDERS + "';"));

// mini(u) and cat(u, opts) answer like the two servers: {ok,status,body} for the mini (posSrv), a Response-ish for fetch.
async function run(mini, cat, range = { from: '2026-11-01', to: '2026-11-30', days: null }, store = { ct_kv_key: 'sync-key-test' }, list = () => C(LIST), mine = {}) {
  const asked = [], fetched = [];
  const posSrv = async (u) => { asked.push(u); const r = mini(u); if (r instanceof Error) throw r; return r; };
  const fetch = async (u, o) => { fetched.push({ u, o }); const r = (u === ORDERS ? list : cat)(u, o); if (r instanceof Error) throw r;
    return { ok: r.status < 300, status: r.status, json: async () => { if (r.raw) throw new Error('not json'); return r.body; } }; };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null) };
  const w = new Function('posSrv', 'fetch', 'localStorage', 'R', 'rqNameMine', `
    const CATERING_ORDERS_API='${ORDERS}';
    ${nameFn}
    const posS={srv:'http://mini',repShow:'takeout'};let draws=0;
    const posRange=()=>R, posRedraw=()=>{draws++}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ This computer has no Back office key';
    const posCardCss='', posMoney=(c)=>c==null?'—':'$'+(c/100).toFixed(2);
    const posStat=(l,v,s)=>'<stat>'+l+'|'+v+'|'+s+'</stat>';
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${headersFn}
    ${block}
    return {posS,POS_REPORTS,POS_REPORT_RENDER,load:posLoadReports,draws:()=>draws};`)(posSrv, fetch, localStorage, range, mine);
  await w.load();
  let html = '';
  try { html = w.posS.rep ? w.POS_REPORT_RENDER.takeout(w.posS.rep) : ''; } catch (e) { html = '<b>the report threw: ' + e.message + '</b>'; }   // a broken render fails the checks, it doesn’t stop them
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // The PICKUP part (stats + table) and the DELIVERY section below it, apart: a delivery figure in the pickup part is the bug.
  const cut = html.indexOf('<div data-sec="delivery"'), phtml = cut < 0 ? html : html.slice(0, cut), dhtml = cut < 0 ? '' : html.slice(cut);
  const ptext = phtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), dtext = dhtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // The pickup table, read back the way a person reads it: every row's sales and three tip columns.
  const rows = [...phtml.matchAll(/<span style="flex:1;min-width:96px[^"]*">([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>/g)]
    .map((m) => ({ night: m[1], sales: m[2], toGo: m[3], cat: m[4], total: m[5] })).filter((x) => x.night !== 'NIGHT');   // not the column heads
  // The delivery tables: first column (a name may carry "· N not paid yet"), deliveries, tips.
  const drows = [...dhtml.matchAll(/<div class="dl-row"[^>]*>\s*<span[^>]*>([^<]*)(?:<span[^>]*>([^<]*)<\/span>)?<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>/g)]
    .map((m) => ({ l: m[1].trim(), sub: (m[2] || '').trim(), n: m[3], t: m[4] }));
  const tot = drows.map((x, i) => (x.l === 'Total' ? i : -1)).filter((i) => i >= 0);
  const dnights = tot.length ? drows.slice(0, tot[0] + 1) : [], ddrivers = tot.length > 1 ? drows.slice(tot[0] + 1, tot[1] + 1) : [];
  const stat = (l) => { const m = html.match(new RegExp('<stat>' + l + '\\|([^|]*)\\|([^<]*)</stat>')); return m ? { v: m[1], sub: m[2] } : null; };
  return { w, asked, fetched, html, text, phtml, ptext, dhtml, dtext, rows, dnights, ddrivers, stat };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });
const C = (body, status = 200) => ({ status, body });
const cents = (s) => (/^\$\d+\.\d\d$/.test(s) ? Math.round(parseFloat(s.slice(1)) * 100) : null);
const MINI = { from: '2026-11-01', to: '2026-11-30', nights: [{ day: '2026-11-28', sales_cents: 41250, tips_cents: 3875, checks: 9 }, { day: '2026-11-29', sales_cents: 12000, tips_cents: 0, checks: 2 }],
  totals: { sales_cents: 53250, tips_cents: 3875, checks: 11 } };
// The feed's answer (catering-feed.js v1), cut to what a day carries. Every night has DELIVERY tips beside its pickup
// ones, the day's own tip_cents is both added together, and Nov 26 had deliveries only: none of it is pickup tips.
const feedDay = (day, pOrders, pTips, dOrders = 1, dTips = 999) => ({ day, orders: pOrders + dOrders, tip_cents: (+pTips || 0) + dTips,
  pickup: { orders: pOrders, tip_cents: pTips }, delivery: { orders: dOrders, tip_cents: dTips } });
// The orders behind those nights: six DELIVERIES ($75.99, tying to the delivery nights), the three pickups, and a
// canceled delivery (never in a day, so never in a driver's tips). Made-up ids.
const ord = (id, day_out, kind, tip_cents, status = 'paid') => ({ id, source: id.startsWith('web-') ? 'web' : 'form', day_out, kind, status, tip_cents });
const ORDERS_DEFAULT = [ord('1734000000101', '2026-11-26', 'delivery', 2500), ord('1734000000102', '2026-11-26', 'delivery', 1500, 'unpaid'),
  ord('web-pi_TESTD3', '2026-11-27', 'delivery', 999), ord('1734000000201', '2026-11-27', 'pickup', 1500), ord('1734000000104', '2026-11-28', 'delivery', 1000),
  ord('1734000000105', '2026-11-28', 'delivery', 1000), ord('1734000000106', '2026-11-28', 'delivery', 600), ord('1734000000107', '2026-11-28', 'delivery', 5000, 'canceled'),
  ord('1734000000202', '2026-11-28', 'pickup', 1000), ord('1734000000203', '2026-11-28', 'pickup', 1250)];
// The order list (GET /api/orders): what the Dashboard typed next to each delivery. Names made up; one never typed.
const LIST = [{ id: '1734000000101', name: 'Test Guest', deliveryDriver: 'Test Driver A' }, { id: '1734000000102', deliveryDriver: 'test driver a' },
  { id: 'web-pi_TESTD3', deliveryDriver: 'Test Driver B' }, { id: '1734000000104' }, { id: '1734000000105', deliveryDriver: 'Test Driver B' },
  { id: '1734000000106', deliveryDriver: 'Test Driver A' }, { id: '1734000000107', deliveryDriver: 'Test Driver Z' }, { id: '1734000000201', deliveryDriver: 'Test Driver Y' }];
const FEED = (o = {}) => { const days = o.days || [feedDay('2026-11-26', 0, 0, 2, 4000), feedDay('2026-11-27', 1, 1500), feedDay('2026-11-28', 2, 2250, 3, 2600)];
  const sum = (k, f) => days.reduce((s, d) => s + (+(d[k] && d[k][f]) || 0), 0);
  return { v: 1, from: '2026-11-01', to: '2026-11-30', capped: false, basis: 'day_out', generated_at: 1766000000000, orders: o.orders || (o.days ? [] : ORDERS_DEFAULT), days,
    totals: { orders: sum('pickup', 'orders') + sum('delivery', 'orders'), tip_cents: sum('pickup', 'tip_cents') + sum('delivery', 'tip_cents'),
      pickup: { orders: sum('pickup', 'orders'), tip_cents: sum('pickup', 'tip_cents') }, delivery: { orders: sum('delivery', 'orders'), tip_cents: sum('delivery', 'tip_cents') } },
    flags: [{ id: '1734000000009', day_out: '2026-11-28', kind: 'delivery', reason: 'the saved pieces don’t add up to its total' }], left_out: { test: 0, party: 1 }, ...o, ...(o.days ? { days } : {}) }; };
const CATR = FEED();

{ const r = await run(() => J(MINI), () => C(CATR));
  ok('it is on the report list as "Pickup tips" (the same report, key takeout)', r.w.POS_REPORTS.some((x) => x.k === 'takeout' && x.name === 'Pickup tips') && !r.w.POS_REPORTS.some((x) => /Takeout tips/.test(x.name)));
  ok('running it asks the mini for /api/reports/takeout with the picked dates, and nothing else from the mini', r.asked.length === 1 && r.asked[0] === '/api/reports/takeout?from=2026-11-01&to=2026-11-30', r.asked);
  ok('…and the catering server ONCE for the catering feed with the same dates — and the order list once more, only for the drivers’ names (this range has deliveries)', r.fetched.length === 2 && r.fetched[0].u === CAT + '?from=2026-11-01&to=2026-11-30' && r.fetched[1].u === ORDERS, r.fetched.map((f) => f.u));
  ok('…with the Sync key in the x-sync-token header (the real ordersReadHeaders), never in the address — both asks', r.fetched.length === 2 && r.fetched.every((f) => f.o?.headers?.['x-sync-token'] === 'sync-key-test' && !/sync-key-test/.test(f.u || '')));
  ok('the stats: Pickup tips $76.25 = To-go $38.75 + Catering pickup $37.50', r.stat('Pickup tips')?.v === '$76.25' && r.stat('To-go')?.v === '$38.75' && r.stat('Catering pickup')?.v === '$37.50', { s: [r.stat('Pickup tips'), r.stat('To-go'), r.stat('Catering pickup')] });
  ok('to-go says it is nobody’s and STAYS IN THE DRAWER, with its checks', /nobody’s tips · stays in the drawer · 11 checks/.test(r.stat('To-go')?.sub || ''), r.stat('To-go'));
  ok('catering pickup says what it is — pickup orders, by the day they go out — with its orders; no longer “card tips · no cash in the drawer” (a form order paid in cash has its tip in that cash)',
    /pickup orders, by the day they go out · 3 orders/.test(r.stat('Catering pickup')?.sub || '') && !/card tips|no cash in the drawer/.test(r.html), r.stat('Catering pickup'));
  ok('⛔ delivery tips never land in the PICKUP part: the delivery line on the same nights ($9.99, $26.00, $75.99 in all), the night’s tips added together ($48.50 · $113.49 · $152.24) and the deliveries-only night (Nov 26, $40.00) appear nowhere in its stats or table',
    !/\$9\.99|\$26\.00|\$75\.99|\$48\.50|\$40\.00|\$113\.49|\$152\.24|Nov 26/.test(r.ptext) && r.stat('Catering pickup')?.v === '$37.50' && !r.rows.some((x) => /Nov 26/.test(x.night)) && r.ptext.length > 200, { text: r.ptext.slice(0, 400) });
  ok('⛔ …nor a delivery’s flag (it can’t touch pickup tips)', !/1734000000009|not counted/.test(r.ptext));
  ok('nothing says "put to the side" any more', !/put to the side/.test(r.html));
  ok('one row per night with the to-go sales, to-go, catering and the tips total', JSON.stringify(r.rows) === JSON.stringify([
    { night: 'Fri, Nov 27', sales: '$0.00', toGo: '$0.00', cat: '$15.00', total: '$15.00' }, { night: 'Sat, Nov 28', sales: '$412.50', toGo: '$38.75', cat: '$22.50', total: '$61.25' },
    { night: 'Sun, Nov 29', sales: '$120.00', toGo: '$0.00', cat: '$0.00', total: '$0.00' }, { night: 'Total', sales: '$532.50', toGo: '$38.75', cat: '$37.50', total: '$76.25' }]), r.rows);
  ok('⛔ every row adds up: to-go + catering = total, night by night', r.rows.length > 1 && r.rows.every((x) => cents(x.toGo) + cents(x.cat) === cents(x.total)), r.rows);
  ok('⛔ …the Total row is the nights added up, column by column, and the Pickup tips stat is that total',
    (() => { if (r.rows.length < 2) return false; const n = r.rows.slice(0, -1), t = r.rows[r.rows.length - 1]; return ['sales', 'toGo', 'cat', 'total'].every((k) => n.reduce((s, x) => s + cents(x[k]), 0) === cents(t[k])) && r.stat('Pickup tips')?.v === t.total; })(), r.rows);
  ok('a night only one line had shows $0.00 for the other (it answered), never “—”', r.rows[0]?.toGo === '$0.00' && r.rows[2]?.cat === '$0.00');
  ok('the nights are in date order across both lines', r.text.indexOf('Nov 27') < r.text.indexOf('Nov 28') && r.text.indexOf('Nov 28') < r.text.indexOf('Nov 29'));
  ok('a full answer for the range asked carries no warning (in the pickup part; the delivery section lists its own flag)', !/⚠/.test(r.phtml)); }
{ const r = await run(() => J(MINI), () => C(CATR), { from: '2026-12-02', to: '2026-12-02', days: 1 });
  ok('one night (Tonight) asks both for that day', r.asked[0].startsWith('/api/reports/takeout?from=2026-12-02&to=2026-12-02') && r.fetched[0].u.startsWith(CAT + '?from=2026-12-02&to=2026-12-02')); }
{ const r = await run(() => J({ nights: [], totals: { sales_cents: 0, tips_cents: 0, checks: 0 } }), () => C(FEED({ days: [] })));
  ok('no pickup tips at all says so, not a table of zeros', /No pickup tips in this range/.test(r.text) && !/Total/.test(r.text)); }
{ const r = await run(() => J({ nights: [], totals: { sales_cents: 0, tips_cents: 0, checks: 0 } }), () => C(FEED({ days: [feedDay('2026-11-26', 0, 0, 2, 4000), feedDay('2026-11-29', 0, 0, 1, 500)] })));
  ok('⛔ a range of catering DELIVERIES only: still “No pickup tips in this range”, $0.00 for catering pickup — not a table of their nights',
    /No pickup tips in this range/.test(r.ptext) && !/Total|Nov 26|Nov 29|\$40\.00|\$5\.00/.test(r.ptext) && r.stat('Catering pickup')?.v === '$0.00', r.ptext.slice(0, 300));
  ok('…and those deliveries are in the delivery section below it, night by night (Nov 26 $40.00 · Nov 29 $5.00 · $45.00)', JSON.stringify(r.dnights.map((x) => [x.l, x.n, x.t])) === JSON.stringify([['Thu, Nov 26', '2', '$40.00'], ['Sun, Nov 29', '1', '$5.00'], ['Total', '3', '$45.00']]), r.dnights); }

// ── ⛔ BLANK IS NOT ZERO ─────────────────────────────────────────────────────────────────────────────────────────
const unavailable = (r, which) => { const col = which === 'To-go' ? 'toGo' : 'cat', T = r.rows.find((x) => x.night === 'Total');
  return r.stat(which)?.v === 'unavailable' && r.stat('Pickup tips')?.v === '—' && (!T || (T.total === '—' && T[col] === '—')); };   // its Total cell too: “—”, never $0.00
for (const [what, cat, why] of [['no Sync key (401)', () => C({ error: 'key required' }, 401), /no Sync key/],
  ['an older catering server (404)', () => C({ error: 'not found' }, 404), /once the catering server is updated/],
  ['the catering server down', () => new Error('offline'), /didn’t answer/],
  ['an answer with no nights in it', () => C({ totals: { tips_cents: 0 } }), /no nights in it/],
  ['a non-JSON answer', () => ({ status: 200, raw: true }), /no nights in it/],
  ['an answer that isn’t the feed’s v1', () => C({ ...CATR, v: 2 }), /no nights in it/],
  ['a night with no pickup line', () => C(FEED({ days: [feedDay('2026-11-27', 1, 1500), { day: '2026-11-28', orders: 1, tip_cents: 999, delivery: { orders: 1, tip_cents: 999 } }] })), /no nights in it/],
  ['a pickup tip that isn’t whole cents', () => C(FEED({ days: [feedDay('2026-11-27', 1, '15.00')] })), /no nights in it/],
  ['a night whose pickup line has no tip in it (and no orders)', () => C(FEED({ days: [feedDay('2026-11-27', 1, 1500), { day: '2026-11-28', orders: 1, tip_cents: 999, pickup: { orders: 0 }, delivery: { orders: 1, tip_cents: 999 } }] })), /no nights in it/],
  ['a night whose pickup line has no order count (and no tips)', () => C(FEED({ days: [feedDay('2026-11-27', 1, 1500), { day: '2026-11-28', orders: 1, tip_cents: 999, pickup: { tip_cents: 0 }, delivery: { orders: 1, tip_cents: 999 } }] })), /no nights in it/],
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
{ const r = await run(() => J({ ...MINI, totals: { ...MINI.totals, tips_cents: 9999 } }), () => C({ ...CATR, totals: { ...CATR.totals, pickup: { orders: 3, tip_cents: 1 } } }));
  ok('a total that disagrees with its own nights is called out, and the NIGHTS are what is added up', /mini’s own to-go total \(\$99\.99\) doesn’t match its nights \(\$38\.75\)/.test(r.text)
    && /catering server’s own total \(\$0\.01\) doesn’t match its nights \(\$37\.50\)/.test(r.text) && r.stat('Pickup tips')?.v === '$76.25'); }

// ── orders the catering server would not guess about ───────────────────────────────────────────────────────────
{ const r = await run(() => J(MINI), () => C({ ...CATR, flags: [{ id: 'web-pi_TEST1', day_out: '2026-11-28', kind: 'pickup', reason: 'a website order with no card payment on file' },
    { id: '1734000000005', day_out: null, kind: null, reason: 'no pickup date saved' }, ...CATR.flags] }));
  ok('flagged orders that could be pickups are listed to be looked up — night, reason, id; a delivery’s flag isn’t', /2 catering orders not counted \(could be pickups\) — look them up: Sat, Nov 28 · a website order with no card payment on file · web-pi_TEST1; no pickup date saved · 1734000000005/.test(r.text)
    && !/1734000000009/.test(r.ptext), r.ptext.slice(0, 400));
  ok('⛔ …and never added in: the catering line is still its nights, $37.50 from 3 orders', r.stat('Catering pickup')?.v === '$37.50' && r.stat('Pickup tips')?.v === '$76.25'
    && /· 3 orders$/.test(r.stat('Catering pickup')?.sub || ''), r.stat('Catering pickup')); }

// ── 92 nights ──────────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(() => J({ ...MINI, to: '2026-11-29' }), () => C({ ...CATR, to: '2026-11-30' }));
  ok('30 nights asked, last nights had no tips: NOT called cut short', !/⚠|92/.test(r.phtml) && !/92/.test(r.dhtml)); }
{ const R = { from: '2026-09-01', to: '2026-12-31', days: null };   // 122 nights
  const r = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-01' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true }), R);
  ok('more than 92 asked and `to` came back early: "only the first 92 nights" with the dates it covers', /Only the first 92 nights: Tue, Sep 1 – Tue, Dec 1/.test(r.text));
  const e = await run(() => J({ from: '2026-09-01', to: '2026-12-01', nights: [], totals: {} }), () => C(FEED({ from: '2026-09-01', to: '2026-12-01', capped: true, days: [] })), R);
  ok('…and it still says so when those 92 nights had no tips', /Only the first 92 nights/.test(e.text) && /No pickup tips/.test(e.text));
  const c = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-31' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true }), R);
  ok('…the catering server stopping at 92 says so too, even when the mini went all the way', /Only the first 92 nights: Tue, Sep 1 – Tue, Dec 1/.test(c.text));
  const f = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-31' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-31' }), R);
  ok('more than 92 asked but both went all the way: no warning', !/⚠/.test(f.phtml) && !/92/.test(f.dhtml)); }
{ const r = await run(() => J({ ...MINI, from: '2026-11-03' }), () => C(CATR));
  ok('a `from` echoed as the first night with tips raises no warning', !/⚠/.test(r.phtml)); }

// ── odd values ─────────────────────────────────────────────────────────────────────────────────────────────────
{ const r = await run(() => J({ nights: [{ day: '<b>x', sales_cents: 1, tips_cents: 1, checks: 1 }], totals: {} }),
    () => C({ ...CATR, flags: [{ id: '<i>id', day_out: null, kind: null, reason: '<b>why' }] }));
  ok('odd values from either server are escaped (nights, flags)', !/<b>x|<i>id|<b>why/.test(r.html) && /&lt;b&gt;x/.test(r.html), r.html.slice(0, 300));
  const e = await run(() => J({ error: '<b>no' }, 400), () => C({ error: '<i>no' }, 500));
  ok('…and so are their error messages', !/<b>no|<i>no/.test(e.html) && /&lt;b&gt;no/.test(e.html) && /&lt;i&gt;no/.test(e.html)); }
{ const r = await run(() => J({ nights: [{ day: '2026-11-28', sales_cents: 1, tips_cents: '38.75', checks: 1 }], totals: {} }), () => C(CATR));
  ok('a tip that isn’t whole cents makes the line unavailable — never a guessed number', r.stat('To-go')?.v === 'unavailable' && r.stat('Pickup tips')?.v === '—'); }

// ── 🚚 CATERING DELIVERY TIPS — below the pickup table, never in it (Jarvis 12/22: "paid to drivers on payroll") ─────────
const JS = JSON.stringify;
{ const r = await run(() => J(MINI), () => C(CATR));
  ok('a section of its own BELOW the pickup table: "Catering delivery tips · paid to the drivers on payroll", not pickup tips, not in the drawer',
    r.dhtml.length > 0 && r.html.indexOf('data-sec="delivery"') > r.html.indexOf('TIPS TOTAL') && /Catering delivery tips · paid to the drivers on payroll/.test(r.dtext) && /Not pickup tips, not in the drawer/.test(r.dtext));
  ok('night by night from the feed’s delivery line: Nov 26 2 · $40.00, Nov 27 1 · $9.99, Nov 28 3 · $26.00, Total 6 · $75.99',
    JS(r.dnights.map((x) => [x.l, x.n, x.t])) === JS([['Thu, Nov 26', '2', '$40.00'], ['Fri, Nov 27', '1', '$9.99'], ['Sat, Nov 28', '3', '$26.00'], ['Total', '6', '$75.99']]), r.dnights);
  ok('the Delivery tips stat is that total, “to the drivers · 6 deliveries”', r.stat('Delivery tips')?.v === '$75.99' && /to the drivers · 6 deliveries/.test(r.stat('Delivery tips')?.sub || ''), r.stat('Delivery tips'));
  ok('driver by driver, joined by order id to the name typed on the Dashboard: Test Driver A 3 · $46.00 (1 not paid yet), Test Driver B 2 · $19.99, no driver entered 1 · $10.00, Total 6 · $75.99',
    JS(r.ddrivers.map((x) => [x.l, x.sub, x.n, x.t])) === JS([['Test Driver A', '· 1 not paid yet', '3', '$46.00'], ['Test Driver B', '', '2', '$19.99'], ['no driver entered', '', '1', '$10.00'], ['Total', '', '6', '$75.99']]), r.ddrivers);
  ok('⛔ the drivers add up to the nights, row by row, and the same name typed in another case is ONE driver (“test driver a” is Test Driver A)',
    r.ddrivers.length > 1 && r.ddrivers.slice(0, -1).reduce((t, x) => t + cents(x.t), 0) === cents(r.dnights.at(-1)?.t) && cents(r.ddrivers.at(-1)?.t) === cents(r.dnights.at(-1)?.t) && !/test driver a/.test(r.dtext));
  ok('⛔ a canceled delivery is in nobody’s tips (Test Driver Z, $50.00), and a pickup’s typed name is no driver (Test Driver Y)', !/Test Driver Z|Test Driver Y|\$50\.00/.test(r.text));
  ok('the feed’s delivery flag is listed there to be looked up, never added', /1 catering delivery not counted — look it up: Sat, Nov 28 · the saved pieces don’t add up to its total · 1734000000009/.test(r.dtext) && r.stat('Delivery tips')?.v === '$75.99', r.dtext.slice(0, 500));
  ok('the pickup table scrolls inside its card on a phone, never the page', /overflow-x:auto"><div style="min-width:440px">/.test(r.phtml)); }
// ⛔ THE ONE THAT MATTERS: a delivery tip can't move a pickup figure. Every delivery tip ×10, nights and orders alike.
{ const big = FEED({ days: CATR.days.map((d) => ({ ...d, tip_cents: d.pickup.tip_cents + d.delivery.tip_cents * 10, delivery: { ...d.delivery, tip_cents: d.delivery.tip_cents * 10 } })),
    orders: ORDERS_DEFAULT.map((o) => (o.kind === 'delivery' ? { ...o, tip_cents: o.tip_cents * 10 } : o)) });
  const a = await run(() => J(MINI), () => C(CATR)), b = await run(() => J(MINI), () => C(big));
  ok('⛔ every delivery tip ×10: the pickup part (its stats, its table, Pickup tips $76.25) is byte for byte the same; only the delivery section moves ($75.99 → $759.90)',
    a.phtml === b.phtml && a.phtml.length > 500 && b.stat('Pickup tips')?.v === '$76.25' && b.stat('Delivery tips')?.v === '$759.90' && a.dhtml !== b.dhtml, { a: a.stat('Pickup tips'), b: b.stat('Delivery tips') }); }
{ const r = await run(() => J(MINI), () => C(FEED({ days: [feedDay('2026-11-27', 1, 1500, 0, 0)], orders: [ord('1734000000201', '2026-11-27', 'pickup', 1500)] })));
  ok('a range with no deliveries never asks the order list (one ask: the feed) and says “No catering deliveries in this range.” — no $0.00 table',
    r.fetched.length === 1 && r.fetched[0].u.startsWith(CAT) && /No catering deliveries in this range/.test(r.dtext) && !/\$/.test(r.dtext), r.fetched.map((f) => f.u)); }
for (const [what, cat, why] of [['no Sync key (401)', () => C({ error: 'key required' }, 401), /no Sync key/],
  ['an older catering server (404)', () => C({ error: 'not found' }, 404), /once the catering server is updated/],
  ['the catering server down', () => new Error('offline'), /didn’t answer/],
  ['an answer that isn’t the feed’s v1', () => C({ ...CATR, v: 2 }), /no delivery line in it/],
  ['an answer with no orders list', () => C({ ...CATR, orders: undefined }), /no delivery line in it/],
  ['a delivery tip that isn’t whole cents', () => C(FEED({ days: [feedDay('2026-11-27', 1, 1500, 1, '9.99')] })), /no delivery line in it/],
  ['a delivery order whose tip isn’t whole cents', () => C(FEED({ orders: ORDERS_DEFAULT.map((o) => (o.id === '1734000000104' ? { ...o, tip_cents: '10.00' } : o)) })), /no delivery line in it/]]) {
  const r = await run(() => J(MINI), cat);
  ok('⛔ delivery — ' + what + ': UNAVAILABLE with the reason, no money shown, no table, and the order list never asked',
    new RegExp('Catering delivery tips unavailable: .*' + why.source).test(r.dtext) && !/\$/.test(r.dtext) && !r.dnights.length && !r.fetched.some((f) => f.u === ORDERS), { d: r.dtext.slice(0, 200), f: r.fetched.map((f) => f.u) }); }
for (const [what, list, why] of [['no Sync key (401)', () => C({ error: 'key required' }, 401), /no Sync key for the order list/],
  ['a server error', () => C({ error: 'x' }, 500), /the order list said 500/], ['the order list down', () => new Error('offline'), /the order list didn’t answer/],
  ['an answer that isn’t a list', () => C({ orders: [] }), /no orders in it/], ['a non-JSON answer', () => ({ status: 200, raw: true }), /no orders in it/]]) {
  const r = await run(() => J(MINI), () => C(CATR), undefined, undefined, list);
  ok('⛔ the order list — ' + what + ': the nights still shown in full, the drivers say why, and nobody is called “no driver entered”',
    r.dnights.length === 4 && r.dnights[3]?.t === '$75.99' && new RegExp('Drivers unavailable: .*' + why.source).test(r.dtext) && !r.ddrivers.length && !/no driver entered/.test(r.dtext), r.dtext.slice(0, 300)); }
{ const r = await run(() => J(MINI), () => C(CATR), undefined, undefined, () => C(LIST.filter((o) => o.id !== '1734000000105')));
  ok('a delivery the order list no longer has says so — “(order no longer in the list)”, not “no driver entered” — and is still counted',
    JS(r.ddrivers.map((x) => [x.l, x.n, x.t])) === JS([['Test Driver A', '3', '$46.00'], ['Test Driver B', '1', '$9.99'], ['no driver entered', '1', '$10.00'], ['(order no longer in the list)', '1', '$10.00'], ['Total', '6', '$75.99']]), r.ddrivers); }
{ const r = await run(() => J(MINI), () => C(CATR), undefined, undefined, () => C(LIST.map((o) => (o.id === '1734000000104' ? { ...o, updatedAt: '2026-11-28T10:00:00.000Z' } : o))),
    { '1734000000104': { v: 'Test Driver C', at: '2026-11-28T11:00:00.000Z' } });
  ok('the name is read the Dashboard’s way (rqNameSaved): one this screen saved after its copy of the list was read wins — Test Driver C, not “no driver entered”',
    r.ddrivers.some((x) => x.l === 'Test Driver C' && x.n === '1' && x.t === '$10.00') && !/no driver entered/.test(r.dtext), r.ddrivers); }
{ const r = await run(() => J(MINI), () => C(FEED({ orders: ORDERS_DEFAULT.filter((o) => o.id !== '1734000000106') })));
  ok('deliveries that don’t add up to the nights are called out, and the nights stay the total', /The deliveries listed \(5, \$69\.99\) don’t add up to the nights \(6, \$75\.99\) — the nights are the total/.test(r.dtext) && r.stat('Delivery tips')?.v === '$75.99', r.dtext.slice(0, 400)); }
{ const r = await run(() => J({ ...MINI, from: '2026-09-01', to: '2026-12-01' }), () => C({ ...CATR, from: '2026-09-01', to: '2026-12-01', capped: true }), { from: '2026-09-01', to: '2026-12-31', days: null });
  ok('the catering server stopping at 92 nights is said in the delivery section too', /first 92 nights only/.test(r.dtext)); }
{ const r = await run(() => J(MINI), () => C(CATR), undefined, undefined, () => C(LIST.map((o) => (o.id === '1734000000104' ? { ...o, deliveryDriver: '<b>x' } : o))));
  ok('a typed name is escaped', !/<b>x/.test(r.dhtml) && /&lt;b&gt;x/.test(r.dhtml)); }

// ── TO-GO SALES (Vinny 12/03: takeout sales + tips each night) — a column of their own, never a tip ───────────────────
{ const r = await run(() => J(MINI), () => C(CATR));
  ok('to-go SALES in their own column ($412.50 · $120.00 · $532.50) and the To-go stat — never in a tip figure (Pickup tips still $76.25, TIPS TOTAL $76.25)',
    /11 checks · \$532\.50 in to-go sales/.test(r.stat('To-go')?.sub || '') && r.stat('Pickup tips')?.v === '$76.25' && r.stat('To-go')?.v === '$38.75' && r.rows.at(-1)?.sales === '$532.50' && r.rows.at(-1)?.total === '$76.25', r.stat('To-go')); }
{ const r = await run(() => J({ ...MINI, nights: MINI.nights.map(({ sales_cents, ...n }) => n) }), () => C(CATR));
  ok('⛔ a mini answer without sales: the sales column is “—” and says why; the tips are untouched',
    r.rows.length > 1 && r.rows.every((x) => x.sales === '—') && /To-go sales unavailable: the mini’s answer had no sales in it/.test(r.ptext) && r.stat('To-go')?.v === '$38.75' && !/in to-go sales/.test(r.stat('To-go')?.sub || '') && r.stat('Pickup tips')?.v === '$76.25', r.rows); }
{ const r = await run(() => J({ ...MINI, nights: [{ day: '2026-11-28', sales_cents: '412.50', tips_cents: 3875, checks: 9 }] }), () => C(CATR));
  ok('⛔ a sales figure that isn’t whole cents: sales unavailable, never a guessed number', r.rows.length > 1 && r.rows.every((x) => x.sales === '—') && /To-go sales unavailable/.test(r.ptext)); }
{ const r = await run(() => J({ ...MINI, totals: { ...MINI.totals, sales_cents: 1 } }), () => C(CATR));
  ok('a mini sales total that disagrees with its nights is called out; the nights are shown', /own to-go sales total \(\$0\.01\) doesn’t match its nights \(\$532\.50\)/.test(r.ptext) && r.rows.at(-1)?.sales === '$532.50'); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
