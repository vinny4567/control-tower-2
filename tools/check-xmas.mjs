// 🎄 XMAS EVE TAB — Vinny 12/02: "throw the xmas eve tab in the watch tower also". Ported from
// control-tower 5f40a3b; both towers show ONE sheet (server: angelis-app xmas-sheet.js).
//
//     node tools/check-xmas.mjs
//
// RUN, not read: the whole xm* block against a fake page and a fake server. Made-up names only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const a = src.indexOf('// ── XMAS EVE: pickup time sheet'), b = src.indexOf('// ── ONLINE TAB: Otter command bridge', a);
if (a < 0 || b < 0) throw new Error('missing the XMAS EVE block');
const block = src.slice(a, b), Y = new Date().getFullYear();
// The real helper every order-list read uses (the list is locked; it sends this device's sync key).
const ORH = (src.match(/function ordersReadHeaders\(\)\{[^\n]*\}/) || [''])[0];
// …and the real kv header helpers the Xmas calls share (users phase 2a: a person's token when there is no sync key).
const KVH = ['wtUserTok', 'kvHeaders'].map((n) => (src.match(new RegExp('function ' + n + '\\(\\)\\{[^\\n]*\\}')) || [''])[0]).join('\n');
if (!/function wtUserTok/.test(KVH) || !/function kvHeaders/.test(KVH)) throw new Error('missing the kv header helpers');

function page({ key = 'k', orders = [], marks = {}, status = 200, confirm = true } = {}) {
  const posts = [], gets = [], alerts = [], draws = [];
  // a redraw makes a NEW grid, back at the top — exactly what a browser does
  const el = { _h: '', scrollTop: 0, get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; draws.push(v); this.all = (v.match(/class="xm-(grid|list)"/g) || []).map((c) => ({ c, scrollTop: 0 })); }, all: [], querySelectorAll(q) { return this.all.filter((x) => q.split(',').some((c) => x.c.includes(`"${c.trim().slice(1)}"`))); } };
  const els = { 'xm-body': el };
  const J = (d, s = 200) => ({ ok: s < 300, status: s, json: async () => JSON.parse(JSON.stringify(d)) });
  const fetch = async (u, o = {}) => {
    if (o.method === 'POST') { posts.push({ u, body: JSON.parse(o.body), key: o.headers['x-sync-token'] }); if (status !== 200) return J({ error: 'nope' }, status);
      const q = JSON.parse(o.body); if (u.endsWith('/ticket')) { const m = { ...marks[q.id] }; delete m.paper; marks[q.id] = m; return J({ entries: marks }); }
      if (q.entry === null) delete marks[q.id]; else marks[q.id] = q.entry;
      return J({ entries: marks, order: q.ticket ? { id: q.id, pickupCold: q.entry.temp === 'cold', orderDesc: q.entry.temp === 'cold' ? 'PICKUP COLD' : '' } : undefined }); }
    if (u.includes('/api/xmas/')) return J({ entries: marks }, status);
    gets.push({ u, key: (o.headers || {})['x-sync-token'] });
    return J(orders);
  };
  const w = new Function('document', 'localStorage', 'fetch', 'confirm', 'alert', `
    const CATERING_ORDERS_API='https://order.angeliscatering.com/api/orders';
    ${ORH}
    const KV_TOKEN=()=>localStorage.getItem('ct_kv_key')||'';
    ${KVH}
    function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${block}
    return {load:async()=>{await xmLoadOrders();await xmLoadMarks()},xmRows,xmTemp,xmTicket,xmHTML,xmSave};`)(
    { getElementById: (i) => els[i] || null, activeElement: null }, { getItem: () => key, setItem() {} }, fetch, () => confirm, (t) => alerts.push(t));
  return { w, posts, gets, alerts, els, marks, draws };
}
const O = (id, extra = {}) => ({ id, name: 'Sample ' + id, eventDateRaw: Y + '-12-24T18:00:00Z', eventTimeValue: '12:30', serviceType: 'pickup', orderDesc: '', ...extra });
const row = (p, id) => p.w.xmRows().find((r) => r.id === id);
{ const p = page({ key: 'sync-key-test', orders: [] }); await p.w.load();
  const g = p.gets.find((x) => x.u.includes('/api/orders'));
  ok('⛔ the Xmas tab reads the (locked) order list WITH the sync key', ORH && g && g.key === 'sync-key-test', p.gets); }

{ const p = page({ orders: [O('a'), O('b', { pickupCold: true, orderDesc: 'PICKUP COLD' }), O('late', { eventTimeValue: '17:00' }), O('d25', { eventDateRaw: Y + '-12-25T18:00:00Z' }), O('party-1'), O('p9', { type: 'party-booking' }), O('dl', { serviceType: 'delivery' })], marks: { x1: { name: 'Phone Sample', time: '11:00', kind: 'Dinner', temp: '', note: '' } } });
  await p.w.load();
  ok('only Dec 24 catering orders and hand-added rows, by time', JSON.stringify(p.w.xmRows().map((r) => r.id)) === '["x1","a","b","dl","late"]');
  ok('a cold order starts as cold', row(p, 'b').temp === 'cold');
  ok('⛔ a catering pickup the customer did NOT mark cold shows as HOT (Vinny 12/08)', row(p, 'a').temp === 'hot' && row(p, 'late').temp === 'hot' && /Sample a<\/b>(?:(?!xm-row)[\s\S])*?<div class="xm-t"><button\s+class="h"[^>]*>Hot</.test(p.els['xm-body'].innerHTML));
  ok('…while a hand-added row with no mark stays "not sure"', row(p, 'x1').temp === '');
  ok('…and showing it hot writes nothing', p.posts.length === 0);
  await p.w.xmTemp('a', 'cold');
  ok('⛔ Cold on a real order: ONE entry, ticket:true, to /api/xmas/<year> with the key', p.posts.length === 1 && p.posts[0].u.endsWith('/api/xmas/' + Y) && p.posts[0].body.id === 'a' && p.posts[0].body.entry.temp === 'cold' && p.posts[0].body.ticket === true && p.posts[0].key === 'k');
  ok('…and the order on screen follows the server’s answer', row(p, 'a').temp === 'cold' && !row(p, 'a').bad);
  await p.w.xmTemp('a', 'cold'); ok('a second tap on Cold does nothing', p.posts.length === 1);
  await p.w.xmTemp('x1', 'hot'); ok('⛔ a hand-added row never touches a ticket', p.posts[1].body.id === 'x1' && p.posts[1].body.ticket === false);
  await p.w.xmTemp('late', 'hot'); await p.w.xmTemp('late', 'hot'); ok('a second tap on Hot clears the mark without touching the ticket', p.posts[2].body.ticket === true && p.posts[3].body.ticket === false && p.posts[3].body.entry.temp === ''); }
{ const p = page({ orders: [O('a')], marks: { a: { temp: 'cold' } } }); await p.w.load();
  ok('a staff Cold mark beats the hot default (and flags the order that doesn’t say cold)', row(p, 'a').temp === 'cold' && /doesn’t say cold/.test(row(p, 'a').bad) && p.posts.length === 0); }
{ const p = page({ orders: [O('a')], marks: { a: { temp: 'hot', paper: 'cold' } } }); await p.w.load();
  ok('an out-of-date paper ticket is flagged with both buttons', /still says COLD/.test(p.els['xm-body'].innerHTML) && /Print new ticket/.test(p.els['xm-body'].innerHTML) && /Already fixed/.test(p.els['xm-body'].innerHTML) && p.posts.length === 0);
  await p.w.xmTicket('a', true); ok('Already fixed records it and asks for no paper', p.posts.length === 1 && p.posts[0].u.endsWith('/ticket') && p.posts[0].body.printed === true && !row(p, 'a').old); }
{ const p = page({ orders: [O('a'), ...Array.from({ length: 15 }, (_, i) => O('f' + i, { eventTimeValue: '10:00' }))] }), el = p.els['xm-body']; await p.w.load();
  const heads = [...el.innerHTML.matchAll(/<h3>([^<]+)<small class="([^"]*)">([^<]*)/g)].map((m) => m.slice(1).join('|'));
  ok('9:30 to 1:45 every 15 minutes, used or not (Vinny 12/18: "cut the christmas eve pickup time at 145")', heads.length === 18 && heads[0] === '9:30||0 / 14' && heads[17] === '1:45||0 / 14');
  ok('a slot over 14 is flagged, and everyone in it is still listed', heads[2] === '10:00|over|15 / 14' && (el.innerHTML.match(/Sample f/g) || []).length === 15);
  const n = p.draws.length; el.all[0].scrollTop = 500; el.all[3].scrollTop = 40; await p.w.load(); ok('a check that finds nothing new does not redraw', p.draws.length === n);
  await p.w.xmTemp('a', 'cold'); ok('a redraw keeps the sheet AND a full slot scrolled where they were', p.draws.length > n && el.all.length === 19 && /grid/.test(el.all[0].c) && el.all.map((x) => x.scrollTop).filter(Boolean).join() === '500,40' && el.all[0].scrollTop === 500 && el.all[3].scrollTop === 40); }
{ const p = page({ orders: [O('a'), O('late230', { eventTimeValue: '14:30' })] }); await p.w.load();
  const heads = [...p.els['xm-body'].innerHTML.matchAll(/<h3>([^<]+)<small/g)].map((m) => m[1]);
  ok('⛔ an order already booked after 1:45 still gets its own box (2:30), and no empty 2:00/2:15 boxes', heads.includes('2:30') && !heads.includes('2:00') && !heads.includes('2:15') && heads.indexOf('2:30') > heads.indexOf('1:45')); }
{ const p = page({ orders: [O('a')], marks: { a: { temp: 'hot', paper: 'cold' } }, confirm: false }); await p.w.load(); await p.w.xmTicket('a'); ok('⛔ no kitchen print without a yes', p.posts.length === 0); }
for (const [t, opt, re] of [['no key', { key: '' }, /needs the sync key.*NOT showing/s], ['wrong key', { status: 401 }, /was rejected.*NOT showing/s], ['server down', { status: 500 }, /They are NOT showing/]]) {
  const p = page({ orders: [O('a')], ...opt }); await p.w.load(); ok(t + ': says the marks are not showing, and the Hot/Cold buttons are off', re.test(p.els['xm-body'].innerHTML) && /<button disabled class="" data-id="a" onclick="xmTemp\(this\.getAttribute\('data-id'\)/.test(p.els['xm-body'].innerHTML)); }

const code = block.replace(/^\s*\/\/.*$/gm, '');
ok('⛔ never writes the whole sheet through /api/kv, and never writes an order', !/kvPush|\/api\/kv|KV_URL/.test(code) && (code.match(/method:'POST'/g) || []).length === 2 && (code.match(/fetch\(XM_API[^)]*\)?[^;]*method:'POST'/g) || []).length === 2);
// hooks
const rv = src.slice(src.indexOf('function renderViewport(){'), src.indexOf('if(activeTab===WED)', src.indexOf('function renderViewport(){')));
const st = { cls: null }, e2 = { 'xm-page': {}, viewport: {} };
const run = (tab) => new Function('document', 'activeTab', `const XMAS='xmas',SPEC='specials';function xmPaint(){}function spHTML(){return '';}function rqNameFlush(){}function usersPwWatch(){} ${rv} }renderViewport();`)({ body: { classList: { toggle: (c, on) => { st.cls = on; } } }, getElementById: (i) => e2[i] }, tab);
run('xmas'); ok('its tab draws the sheet and prints sideways', st.cls === true && /landscape/.test(e2['xm-page'].textContent) && /xm-body/.test(e2.viewport.innerHTML));
run('pos'); ok('⛔ every other tab prints as before', st.cls === false && e2['xm-page'].textContent === '' && !/@page\{size:landscape;margin:8mm\}/.test(src.slice(0, src.indexOf('</style>'))));
ok('opening the tab, or reloading on it, loads it', /if\(id===XMAS\)xmLoad\(\);/.test(src.slice(src.indexOf('function loadTabData('), src.indexOf('function reloadActive('))));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
