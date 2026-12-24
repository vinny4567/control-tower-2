// HOST MODE: the stands' 🛵 Online Orders card and the Busy buttons, back on the Watch Tower Dashboard (Jarvis 12/24).
// Vinny's 12/10 plan moves each Control Tower tab into the Watch Tower before the CT is retired. The host set had no
// Online Orders and no Busy buttons: both came off the owner's Dashboard on 7/8 (44527e5, 626b172) while the CT stayed
// on the iPads. They come back IN HOST MODE ONLY, as the CT draws them; the owner's Dashboard stays as he trimmed it.
// Jarvis's conditions on the orders key: in a header only, never ?key= in any address; kept nowhere new (only the
// existing prompt's ct_orders_key); host mode keeps dropping the Email and back-office keys; nothing prompts by itself.
//
//     node tools/check-host-online.mjs
//
// RUNS the real dashboardHTML, dashCard, hostOnlineHTML, liveOrdersHTML, busyRing, esc, setBusy and loadLiveOrders out
// of index.html, with the other two Dashboard cards stubbed. Made-up names and a made-up key only (public repo).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 400))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const KEY = 'orders-Made_Up.Key-7';      // made up; never a real key

const P = {
  esc: brace('function esc(s){'), dashCard: brace('function dashCard(build,id,title){'), host: brace('function hostOnlineHTML(){'),
  dash: brace('function dashboardHTML(){'), list: brace('function liveOrdersHTML(){'), ring: line('function busyRing(level){'),
  ascii: line('function ctAsciiKey(k){'), okey: line('function ordersKey(){'), refused: line('function ordersKeyRefused(){'),
  setBusy: brace('function setBusy(level){'), load: brace('async function loadLiveOrders(){'), busyApi: line("const BUSY_API='"),
  ordersApi: line("const ORDERS_API='"), drop: line('const HOST_DROP_KEYS='),
};
ok('(dashboardHTML, dashCard, hostOnlineHTML, liveOrdersHTML, busyRing, esc, setBusy, loadLiveOrders and HOST_DROP_KEYS are where this check expects them)',
  Object.values(P).every(Boolean), Object.keys(P).filter((k) => !P[k]));

// the Dashboard as a device in that mode draws it: the other two cards stand in as markers
function dashboard({ host, orders = 'nokey', level = 'normal', store = {} }) {
  let prompts = 0;
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const f = new Function('HOST', 'localStorage', 'prompt', 'setTimeout', 'console',
    "const cfg={panels:[{id:4,url:'https://order.example.test/catering-internal.html'}]};let liveOrders=null;let busyLevel='normal';" +
    "function startDashboardClock(){}function agendaEnsure(){}function setOrdersKey(){prompt('x')}" +
    "function readyCardHTML(){return '<div id=\"rq-card\">RQ</div>'}function agendaCardHTML(){return '<div id=\"ag-card\">AG</div>'}\n" +
    [P.esc, P.ascii, P.okey, P.refused, P.ring, P.list, P.dashCard, P.host, P.dash].join('\n') +
    '\nreturn (o,l)=>{liveOrders=o;busyLevel=l;return dashboardHTML()};');
  const run = f(host, ls, () => { prompts++; return null; }, () => 0, { error() {} });
  let html = '', err = '';
  try { html = run(orders, level); } catch (e) { err = String(e && e.message || e); }
  return { html, err, prompts: () => prompts };
}

// ── 1. host mode gets the card and the three buttons, first after the clock, as on the Control Tower ──
const H = dashboard({ host: true, orders: [{ name: 'Test Guest', items: '2 Made-Up Pizza', eta: '6:15 PM', fulfillment: 'Pickup' }] });
ok('⛔ host Dashboard: the 🛵 Online Orders card with its live list and its badge', !H.err && /🛵<\/span>Online Orders/.test(H.html) && H.html.includes('id="live-orders-list"') && H.html.includes('id="live-orders-badge"'), H.err || H.html.slice(0, 300));
ok('⛔ host Dashboard: Normal, Busy Mode and Really Busy, each sending its level', ["setBusy('normal')", "setBusy('busy')", "setBusy('really')"].every((x) => H.html.includes(x)) &&
  /id="btn-normal"[\s\S]*Normal<\/span>[\s\S]*20 min/.test(H.html) && /id="btn-busy"[\s\S]*Busy Mode<\/span>[\s\S]*25 min/.test(H.html) && /id="btn-really"[\s\S]*Really Busy<\/span>[\s\S]*35 min/.test(H.html));
ok('…and an order on the feed shows in the card', /Test Guest[\s\S]*2 Made-Up Pizza/.test(H.html));
ok('⛔ host Dashboard: Upcoming Orders and Coming Up are still there, after the new row', H.html.includes('RQ') && H.html.includes('AG') &&
  H.html.indexOf('id="host-online"') < H.html.indexOf('id="rq-card"') && H.html.indexOf('dash-clock-time') < H.html.indexOf('id="host-online"'));
ok('the phone rules ride along, as on the Control Tower (busy row above the orders, buttons side by side)',
  /@media\(max-width:720px\)\{[\s\S]{0,600}body\.phone \.dash-main\{flex-direction:column-reverse\}\s*body\.phone \.dash-busy\{flex-direction:row!important;width:auto!important\}\s*body\.phone \.dash-busy button\{font-size:14px!important;min-width:0\}/.test(src));

// ── 2. the owner's Dashboard stays as he trimmed it ──
const O = dashboard({ host: false, orders: [{ name: 'Test Guest', items: 'x' }] });
ok('⛔ owner Dashboard: no Online Orders card and no Busy buttons (they came off on 7/8; his stays that way)', !O.err && !O.html.includes('host-online') && !O.html.includes('live-orders-list') && !O.html.includes('setBusy(') && O.html.includes('RQ') && O.html.includes('AG'), O.err);

// ── 3. no key on the device: it says so, and nothing asks for one on its own ──
const N = dashboard({ host: true, orders: 'nokey' });
ok('⛔ host, no orders key: the card says "Not connected" with a link to connect the feed (asked only when somebody taps it)', /Not connected — <a href="#" onclick="setOrdersKey\(\);return false"/.test(N.html), N.html.slice(0, 200));
ok('⛔ …and drawing the Dashboard never prompts for the key', N.prompts() === 0);

// ── 4. one order that won't read can't blank the host Dashboard ──
const poison = { name: { toString() { throw new Error('a record that will not read'); } }, items: ['a', 'b'], eta: 5 };
const X = dashboard({ host: true, orders: [poison] });
ok('⛔ an order that won\'t read: the Dashboard still draws (the other cards are there), with a note where the card was', !X.err && X.html.includes('RQ') && X.html.includes('AG') && /id="host-online"[\s\S]*couldn’t be drawn/.test(X.html), X.err || X.html.slice(0, 300));
const W = dashboard({ host: true, orders: [{ name: 12345, items: ['Made-Up Wings'], eta: 5, fulfillment: { kind: 'x' } }] });
ok('an order whose fields are not text still draws as a row', !W.err && /12345/.test(W.html) && !/couldn’t be drawn/.test(W.html), W.err);

// ── 5. the ring marks the level this device last set ──
const B = dashboard({ host: true, level: 'busy' });
const btn = (id) => (B.html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>')) || [''])[0];
ok('the Busy button carries the ring when the level is Busy, and the other two do not', btn('btn-busy').includes('0 0 0 3px var(--text),') && !btn('btn-normal').includes('0 0 0 3px') && !btn('btn-really').includes('0 0 0 3px'));

// ── 6. Jarvis's conditions on the orders key ──
const dropped = (() => { try { return eval(P.drop.replace('const HOST_DROP_KEYS=', '').replace(/;\s*$/, '')); } catch (e) { return null; } })();
ok('⛔ host mode still drops the Email and back-office keys (and their cached inbox lists), and only those',
  JSON.stringify(dropped) === JSON.stringify(['ct_mail_key', 'ct_office_key', 'ct_mail_snap', 'ct_mail_labels']), dropped);
ok('⛔ the orders key is kept nowhere new: setOrdersKey\'s prompt is the only place that stores ct_orders_key', (src.match(/setItem\(\s*'ct_orders_key'/g) || []).length === 1 && /function setOrdersKey\(\)\{const k=prompt\('[^']*'\);if\(k&&k\.trim\(\)\)\{localStorage\.setItem\('ct_orders_key',k\.trim\(\)\)/.test(src));
const sent = [];
const fake = (url, opts = {}) => { const h = new Headers(opts.headers || {}); sent.push({ url: String(url), tok: h.get('x-orders-token') }); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ orders: [], updatedAt: 1 }) }); };
const store = { ct_orders_key: KEY };
const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const doc = { getElementById: () => null };
const K = new Function('fetch', 'localStorage', 'document', 'console', 'Headers',
  P.busyApi + '\n' + P.ordersApi + "\nconst ORDERS_HOLD_MS=180000;let liveOrders=null,liveOrdersAt=null,ordersSnapshot=null;let busyLevel='normal';function renderBusy(){}" +
  'function snapshotFresh(){return false}function saveOrdersSnapshot(){}\n' + [P.esc, P.ascii, P.okey, P.refused, P.list, P.setBusy, P.load].join('\n') +
  '\nreturn {setBusy,loadLiveOrders};')(fake, ls, doc, { error() {} }, Headers);
K.setBusy('really');
await K.loadLiveOrders();
ok('⛔ tapping Busy and loading the list each send the key in the x-orders-token header, and never in the address (no ?key=, no key text)',
  sent.length === 2 && sent.every((c) => c.tok === KEY && !/[?&]key=/.test(c.url) && !c.url.includes(KEY)) && /\/busy\/set\?level=really$/.test(sent[0].url) && /\/orders$/.test(sent[1].url), sent);
delete store.ct_orders_key; sent.length = 0;
K.setBusy('busy'); await K.loadLiveOrders();
ok('…and with no key on the device, nothing is sent at all', sent.length === 0, sent);

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exitCode = bad ? 1 : 0;
