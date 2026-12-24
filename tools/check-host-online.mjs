// HOST MODE: the stands' 🛵 Online Orders card and the Busy buttons, back on the Watch Tower Dashboard (Jarvis 12/24).
// Vinny's 12/10 plan moves each Control Tower tab into the Watch Tower before the CT is retired. The host set had no
// Online Orders and no Busy buttons: both came off the owner's Dashboard on 7/8 (44527e5, 626b172) while the CT stayed
// on the iPads. They come back IN HOST MODE ONLY, as the CT draws them; the owner's Dashboard stays as he trimmed it.
// Jarvis's conditions on the orders key: in a header only, never ?key= in any address; kept nowhere new (only the
// existing ct_orders_key, now stored only by the key form's saveOrdersKey); host mode keeps dropping the Email and
// back-office keys; nothing asks for the key by itself.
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
    // the feed counts as running here: what the card says when it isn't is tools/check-orders-stale.mjs
    "function ordersStale(){return false}function ordersStaleHTML(){return ''}\n" +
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
ok('⛔ the orders key is kept nowhere new: one setItem(\'ct_orders_key\') in the page, in saveOrdersKey, only after /orders said yes',
  (src.match(/setItem\(\s*'ct_orders_key'/g) || []).length === 1 && /const res=await checkOrdersKey\(v\);\s*if\(res!=='connected'\)return res;\s*try\{localStorage\.setItem\('ct_orders_key',v\)\}/.test(brace('async function saveOrdersKey(raw){')));
// the real Busy block (busyRing, renderBusy, busyNote, busyNotSent, setBusy) on a device with a made-up key or none
const BUSY_AT = src.indexOf("let busyLevel = localStorage.getItem('ct_busy')||'normal';");
const SB_AT = src.indexOf('function setBusy(level){');
const BUSY_BLOCK = BUSY_AT >= 0 && SB_AT > BUSY_AT && P.setBusy ? src.slice(BUSY_AT, SB_AT + P.setBusy.length) : '';
ok('(the Busy block, from busyLevel to setBusy, is where this check expects it)', !!BUSY_BLOCK && /function busyNotSent\(\)/.test(BUSY_BLOCK));
const MINS = { normal: '20 min', busy: '25 min', really: '35 min' };
function busyDevice({ store = {}, answer = () => ({ ok: true, status: 200 }) } = {}) {
  const sent = [], timers = [], cfg = { answer }, els = {};
  for (const lv of Object.keys(MINS)) { els['btn-' + lv] = { style: { boxShadow: '' } }; els['btn-' + lv + '-min'] = { textContent: MINS[lv] }; }
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  let api = null;
  const fetch = (url, opts = {}) => {
    const h = new Headers(opts.headers || {});
    sent.push({ url: String(url), tok: h.get('x-orders-token'), levelThen: api.level(), savedThen: store.ct_busy });
    const a = cfg.answer(); return a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
  };
  api = new Function('fetch', 'localStorage', 'document', 'setTimeout', 'clearTimeout', 'Headers',
    [P.ascii, P.okey].join('\n') + '\n' + BUSY_BLOCK + '\nreturn { setBusy, level: () => busyLevel };')(
    fetch, ls, { getElementById: (id) => els[id] || null }, (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; }, Headers);
  return {
    ...api, sent, timers, store, setAnswer: (f) => { cfg.answer = f; },
    ring: () => Object.keys(MINS).filter((lv) => els['btn-' + lv].style.boxShadow.includes('0 0 0 3px')),
    mins: () => Object.keys(MINS).map((lv) => els['btn-' + lv + '-min'].textContent),
    later: () => timers.filter((t) => !t.cleared).forEach((t) => { t.cleared = true; t.fn(); }),
  };
}
const NOTE = 'Not sent: not connected', BACK = JSON.stringify(Object.values(MINS));
const looks = (D) => ({ sent: D.sent.length, level: D.level(), saved: D.store.ct_busy, ring: D.ring(), mins: D.mins() });
const sent = [];
const fake = (url, opts = {}) => { const h = new Headers(opts.headers || {}); sent.push({ url: String(url), tok: h.get('x-orders-token') }); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ orders: [], updatedAt: 1 }) }); };
const store = { ct_orders_key: KEY };
const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const K = new Function('fetch', 'localStorage', 'document', 'console', 'Headers',
  P.ordersApi + "\nconst ORDERS_HOLD_MS=180000;let liveOrders=null,liveOrdersAt=null,ordersSnapshot=null;" +
  'function snapshotFresh(){return false}function saveOrdersSnapshot(){}function noteOrdersFeed(){}function ordersUnreached(){}function ordersBadge(){return \'\'}\n' + [P.esc, P.ascii, P.okey, P.refused, P.list, P.load].join('\n') +
  '\nreturn {loadLiveOrders};')(fake, ls, { getElementById: () => null }, { error() {} }, Headers);
const D1 = busyDevice({ store: { ct_orders_key: KEY } });
await D1.setBusy('really');
await K.loadLiveOrders();
const both = [...D1.sent, ...sent];
ok('⛔ tapping Busy and loading the list each send the key in the x-orders-token header, and never in the address (no ?key=, no key text)',
  both.length === 2 && both.every((c) => c.tok === KEY && !/[?&]key=/.test(c.url) && !c.url.includes(KEY)) && /\/busy\/set\?level=really$/.test(both[0].url) && /\/orders$/.test(both[1].url), both);
delete store.ct_orders_key; sent.length = 0;
const D0 = busyDevice({ store: {} });
await D0.setBusy('busy'); await K.loadLiveOrders();
ok('…and with no key on the device, nothing is sent at all', D0.sent.length === 0 && sent.length === 0, [...D0.sent, ...sent]);
ok('the 10-second orders poll runs only where the list is drawn (host mode): the owner\'s Dashboard has none since 7/8',
  /setInterval\(\(\)=>\{if\(activeTab===DASH&&document\.getElementById\('live-orders-list'\)\)loadLiveOrders\(\)\},10000\)/.test(src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')) &&
  !/setInterval\(\(\)=>\{if\(activeTab===DASH\)loadLiveOrders\(\)\}/.test(src));

// ── 7. the ring marks only a level the server TOOK (Jarvis 12/24, on a31f873): send first, ring and ct_busy on a 2xx ──
// The WT Host icon likely keeps its own storage, so a stand can be without the orders key: its Busy tap must never ring
// Busy while nothing reaches Otter.
{
  const D = busyDevice({ store: {} });
  const r = await D.setBusy('busy');
  ok('⛔ no orders key on the device: nothing is sent, the ring stays on Normal, and ct_busy is not written', r === false && D.sent.length === 0 && D.level() === 'normal' && !('ct_busy' in D.store) && JSON.stringify(D.ring()) === '["normal"]', looks(D));
  ok('⛔ …and the buttons say "' + NOTE + '"', D.mins().every((m) => m === NOTE), D.mins());
  const t = D.timers.filter((x) => !x.cleared);
  D.later();
  ok('…for a few seconds (4), then show their minutes again', t.length === 1 && t[0].ms === 4000 && JSON.stringify(D.mins()) === BACK, { timers: t.map((x) => x.ms), mins: D.mins() });
}
{
  const D = busyDevice({ store: { ct_orders_key: 'made up key with spaces', ct_busy: 'busy' } });
  const r = await D.setBusy('really');
  ok('⛔ a refused key (saved, but one a header cannot carry): nothing is sent, the ring stays on the last level sent (Busy), "' + NOTE + '"',
    r === false && D.sent.length === 0 && D.level() === 'busy' && D.store.ct_busy === 'busy' && JSON.stringify(D.ring()) === '["busy"]' && D.mins().every((m) => m === NOTE), looks(D));
}
for (const [what, answer] of [['a 401 (a wrong key)', () => ({ ok: false, status: 401 })], ['no network', () => new TypeError('Failed to fetch')], ['the server down (503)', () => ({ ok: false, status: 503 })]]) {
  const D = busyDevice({ store: { ct_orders_key: KEY }, answer });
  const r = await D.setBusy('busy');
  ok('⛔ ' + what + ': sent once, by header; the ring stays on Normal, ct_busy is not written, and the buttons say "' + NOTE + '"',
    r === false && D.sent.length === 1 && D.sent[0].tok === KEY && D.level() === 'normal' && !('ct_busy' in D.store) && JSON.stringify(D.ring()) === '["normal"]' && D.mins().every((m) => m === NOTE), looks(D));
}
{
  const D = busyDevice({ store: { ct_orders_key: KEY }, answer: () => ({ ok: false, status: 401 }) });
  await D.setBusy('busy');                                   // refused first, so a note is showing
  D.setAnswer(() => ({ ok: true, status: 200 }));
  const r = await D.setBusy('really');
  ok('⛔ a 2xx answer: the ring moves to Really Busy and ct_busy is saved, only after the answer (at the send it was still Normal and unsaved)',
    r === true && D.level() === 'really' && D.store.ct_busy === 'really' && JSON.stringify(D.ring()) === '["really"]' && D.sent[1].levelThen === 'normal' && D.sent[1].savedThen === undefined, { ...looks(D), atSend: D.sent[1] });
  ok('…and the "' + NOTE + '" from the tap before goes away at once', JSON.stringify(D.mins()) === BACK, D.mins());
}

// ── 8. the orders key goes in through a real box (Jarvis 12/24): iPad Safari silently drops a paste into prompt() ──
// Nothing about the key is shown (no length, none of its characters); Save asks /orders once and keeps the key only on yes.
const SK = { check: brace('async function checkOrdersKey(k){'), save: brace('async function saveOrdersKey(raw){'), form: brace('function ordersKeyFormHTML(){'),
  set: brace('function setOrdersKey(){'), norm: brace('function ctNormKey(k){'), say: brace('const ORDERS_KEY_SAY={') };
ok('(checkOrdersKey, saveOrdersKey, ORDERS_KEY_SAY, ordersKeyFormHTML, setOrdersKey and ctNormKey are where this check expects them)', Object.values(SK).every(Boolean), Object.keys(SK).filter((k) => !SK[k]));
ok('⛔ setOrdersKey opens a real box (#orders-key-in): no prompt() in it', !!SK.set && !/prompt\(/.test(SK.set) && /getElementById\('orders-key-in'\)/.test(SK.set) && /id="orders-key-in"/.test(SK.form));
const OLD = 'old-Made-Up-Orders-Key', NEW = 'Made-Up_Orders.Key-31';
function keyDevice({ store = {}, answer = () => ({ ok: true, status: 200 }) } = {}) {
  const sent = []; let loads = 0;
  const fetch = (url, opts = {}) => { const h = new Headers(opts.headers || {}); sent.push({ url: String(url), tok: h.get('x-orders-token') }); const a = answer(h.get('x-orders-token')); return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); };
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const api = new Function('fetch', 'localStorage', 'Headers', 'loaded',
    P.ordersApi + "\nlet liveOrders='nokey';function loadLiveOrders(){loaded()}\n" + SK.say + ';\n' + [P.esc, P.ascii, P.okey, P.refused, SK.norm, SK.check, SK.save, SK.form].join('\n') +
    '\nreturn { saveOrdersKey, ordersKeyFormHTML, SAY: ORDERS_KEY_SAY, live: () => liveOrders };')(fetch, ls, Headers, () => { loads++; });
  return { ...api, sent, store, loads: () => loads };
}
{
  const D = keyDevice({ store: {} });
  const r = await D.saveOrdersKey('  ' + NEW.replace('-', '–') + '\n');   // pasted with spaces, a newline and an iPhone en dash
  ok('⛔ a key that works: "Connected"; one /orders call, the key in its header (cleaned of spaces and the iPhone dash), none in the address',
    r === 'connected' && D.sent.length === 1 && D.sent[0].tok === NEW && /\/orders$/.test(D.sent[0].url) && !D.sent[0].url.includes(NEW), { r, sent: D.sent });
  ok('…and only then it is saved, cleaned, and the orders card loads with it', D.store.ct_orders_key === NEW && D.live() === null && D.loads() === 1, { saved: D.store.ct_orders_key === NEW, live: D.live(), loads: D.loads() });
}
for (const [what, answer, code] of [['a 401', () => ({ ok: false, status: 401 }), 'refused'], ['no network', () => new TypeError('Failed to fetch'), 'unreachable'], ['the server down (503)', () => ({ ok: false, status: 503 }), 'unreachable']]) {
  const D = keyDevice({ store: { ct_orders_key: OLD }, answer });
  const r = await D.saveOrdersKey(NEW);
  ok('⛔ ' + what + ': "' + (code === 'refused' ? 'Key refused' : 'Couldn’t reach') + '", and the key already saved here stays', r === code && D.sent.length === 1 && D.sent[0].tok === NEW && D.store.ct_orders_key === OLD && D.loads() === 0, { r, sent: D.sent.length, checked: D.sent[0] && D.sent[0].tok === NEW, kept: D.store.ct_orders_key === OLD });
}
{
  // the server takes only the key already saved here: a mistyped new one must be checked itself, refused, and not saved
  const D = keyDevice({ store: { ct_orders_key: OLD }, answer: (tok) => (tok === OLD ? { ok: true, status: 200 } : { ok: false, status: 401 }) });
  const r = await D.saveOrdersKey('Made-Up-Typo');
  ok('⛔ the PASTED key is the one checked: with a working key saved, a wrong new one is "Key refused" and never replaces it', r === 'refused' && D.sent.length === 1 && D.sent[0].tok === 'Made-Up-Typo' && D.store.ct_orders_key === OLD, { r, checked: D.sent.map((x) => x.tok === 'Made-Up-Typo'), kept: D.store.ct_orders_key === OLD });
}
for (const [what, raw, code] of [['an empty box', '   \n', 'empty'], ['a character a header cannot carry (an iPhone “…”)', 'Made…Up-Key', 'badchar']]) {
  const D = keyDevice({ store: { ct_orders_key: OLD } });
  const r = await D.saveOrdersKey(raw);
  ok('⛔ ' + what + ': nothing is sent and nothing changes (' + code + ')', r === code && D.sent.length === 0 && D.store.ct_orders_key === OLD, { r, sent: D.sent.length });
}
{
  const D = keyDevice({ store: { ct_orders_key: NEW } });
  const html = D.ordersKeyFormHTML();
  ok('⛔ the box is masked and never filled with the saved key; it says only that a key is saved', /id="orders-key-in" type="text"[^>]*autocomplete="off"[^>]*-webkit-text-security:disc/.test(html) && !/value=/.test(html) && !html.includes(NEW) && /A key is saved here already/.test(html), html.slice(0, 200));
  const E = keyDevice({ store: {} });
  ok('…and with none saved, says so', /No key is saved here yet/.test(E.ordersKeyFormHTML()));
  const said = Object.values(D.SAY).map((x) => x[1]);
  ok('⛔ no message gives the key, its length or any number (Connected / Key refused / Couldn’t reach / …)', said.length === 6 && said.every((t) => !/\d/.test(t) && !t.includes(NEW)) &&
    /^Connected/.test(D.SAY.connected[1]) && /^Key refused/.test(D.SAY.refused[1]), said);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exitCode = bad ? 1 : 0;
